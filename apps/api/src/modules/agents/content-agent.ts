import { Prisma } from "@prisma/client";

import { prisma } from "../../config/prisma";

import { researchTopic } from "./research.service";
import { selectTopicAngle } from "./selection.service";
import { generateReviewedPost } from "./revision.service";

import type {
  AgentExecutionContext
} from "./agent-execution.types";

export async function runContentAgent(
  topicId: string,
  context: AgentExecutionContext = {
    triggerType: "MANUAL"
  }
) {
  // STEP 1: Validate topic

  const topic = await prisma.topic.findUnique({
    where: { id: topicId }
  });

  if (!topic) {
    throw new Error("TOPIC_NOT_FOUND");
  }

  if (!topic.isActive) {
    throw new Error("TOPIC_INACTIVE");
  }

  // STEP 2: Validate scheduled execution context

  if (context.triggerType === "SCHEDULED") {
    if (
      !context.jobId ||
      !context.scheduledDate ||
      !context.idempotencyKey
    ) {
      throw new Error(
        "INVALID_SCHEDULED_EXECUTION_CONTEXT"
      );
    }
  }

  // STEP 3: Reserve generation run

  let run;

  try {
    run = await prisma.generationRun.create({
      data: {
        topicId,
        status: "RUNNING",

        jobId: context.jobId,
        triggerType: context.triggerType,
        scheduledDate: context.scheduledDate,
        idempotencyKey: context.idempotencyKey
      }
    });

    console.log("[AGENT] Generation run created", {
      runId: run.id,
      jobId: context.jobId,
      triggerType: context.triggerType
    });

  } catch (error) {

    // STEP 4: Handle duplicate scheduled generation

    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002" &&
      context.idempotencyKey
    ) {
      const existing =
        await prisma.generationRun.findUnique({
          where: {
            idempotencyKey: context.idempotencyKey
          },
          include: {
            post: true
          }
        });

      // Already generated successfully
      if (
        existing?.status === "COMPLETED" &&
        existing.post
      ) {
        console.log(
          "[AGENT] Reusing existing generation",
          {
            runId: existing.id,
            postId: existing.post.id
          }
        );

        return {
          runId: existing.id,
          status: "COMPLETED" as const,
          post: existing.post,
          reviewPassed:
            existing.post.reviewPassed ?? false,
          revisions: existing.revisions,
          sources: []
        };
      }

      // Existing run is RUNNING or FAILED
      throw new Error(
        "DAILY_GENERATION_ALREADY_IN_PROGRESS_OR_FAILED"
      );
    }

    throw error;
  }

  // STEP 5: Execute the AI workflow

  try {

    // 5.1 Research

    console.log("[AGENT] Research started");

    const research = await researchTopic(topic.name);

    console.log("[AGENT] Research completed");

    // 5.2 Select angle

    const selection = await selectTopicAngle(
      topicId,
      research.summary
    );

    console.log("[AGENT] Selected angle", {
      angle: selection.selectedAngle
    });

    // 5.3 Generate and review

    const result = await generateReviewedPost({
      topic: topic.name,
      audience: topic.audience,
      tone: topic.tone,
      selectedAngle: selection.selectedAngle,
      researchSummary: research.summary
    });

    console.log("[AGENT] Review completed", {
      reviewPassed: result.reviewPassed,
      revisions: result.revisions
    });

    // STEP 6: Convert data for Prisma JSON fields

    const sourcesJson: Prisma.InputJsonValue =
      research.sources.map(source => ({
        title: source.title,
        url: source.url
      }));

    const reviewJson: Prisma.InputJsonValue = {
      accuracyScore: result.review.accuracyScore,
      technicalDepthScore:
        result.review.technicalDepthScore,
      clarityScore: result.review.clarityScore,
      relevanceScore: result.review.relevanceScore,
      originalityScore: result.review.originalityScore,
      approved: result.review.approved,
      issues: result.review.issues,
      suggestions: result.review.suggestions
    };

    // STEP 7: Persist post and complete run atomically

    const savedPost = await prisma.$transaction(
      async tx => {

        const post = await tx.post.create({
          data: {
            topicId,
            generationRunId: run.id,

            title: result.post.title,
            angle: selection.selectedAngle,
            content: result.post.content,
            hashtags: result.post.hashtags,

            status: "DRAFT",

            reviewPassed: result.reviewPassed,
            reviewResult: reviewJson
          }
        });

        await tx.generationRun.update({
          where: {
            id: run.id
          },
          data: {
            status: "COMPLETED",

            selectedAngle: selection.selectedAngle,

            researchSummary: research.summary,
            researchSources: sourcesJson,

            reviewResult: reviewJson,
            revisions: result.revisions,

            completedAt: new Date()
          }
        });

        return post;
      }
    );

    console.log("[AGENT] Post saved", {
      runId: run.id,
      postId: savedPost.id
    });

    // STEP 8: Return successful result

    return {
      runId: run.id,
      status: "COMPLETED" as const,
      post: savedPost,
      reviewPassed: result.reviewPassed,
      revisions: result.revisions,
      sources: research.sources
    };

  } catch (error) {

    // STEP 9: Record failure

    const errorMessage =
      error instanceof Error
        ? error.message
        : "Unknown generation error";

    console.error("[AGENT] Generation failed", {
      runId: run.id,
      errorMessage
    });

    try {
      await prisma.generationRun.update({
        where: {
          id: run.id
        },
        data: {
          status: "FAILED",
          errorMessage,
          completedAt: new Date()
        }
      });
    } catch (trackingError) {
      console.error(
        "[AGENT] Failed to update run status",
        trackingError
      );
    }

    throw error;
  }
}