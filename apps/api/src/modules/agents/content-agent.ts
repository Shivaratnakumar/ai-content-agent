import { Prisma } from "@prisma/client";

import { prisma } from "../../config/prisma";

import { researchTopic } from "./research.service";
import { selectTopicAngle } from "./selection.service";
import { generateReviewedPost } from "./revision.service";
import { reserveGeneration } from "./generation-reservation.service";

import type {
  AgentExecutionContext
} from "./agent-execution.types";

import {
  startGenerationHeartbeat
} from "./generation-lease.service";

export async function runContentAgent(
  topicId: string,
  context: AgentExecutionContext = {
    triggerType: "MANUAL"
  },
  dependencies: {
    researchTopic?: typeof researchTopic;
  } = {}
) {
  // --------------------------------------------------
  // STEP 1: Validate topic
  // --------------------------------------------------

  const topic = await prisma.topic.findUnique({
    where: {
      id: topicId
    }
  });

  if (!topic) {
    throw new Error("TOPIC_NOT_FOUND");
  }

  if (!topic.isActive) {
    throw new Error("TOPIC_INACTIVE");
  }

  // --------------------------------------------------
  // STEP 2: Validate scheduled execution context
  // --------------------------------------------------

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

  // --------------------------------------------------
  // STEP 3: Reserve generation
  // --------------------------------------------------

  const reservation = await reserveGeneration(
    topicId,
    context
  );

  // Another worker currently owns this generation.
  if (reservation.action === "IN_PROGRESS") {
    throw new Error("GENERATION_ALREADY_IN_PROGRESS");
  }

  // --------------------------------------------------
  // STEP 4: Reuse existing completed generation
  // --------------------------------------------------

  if (reservation.action === "REUSE") {
    const existing = await prisma.generationRun.findUnique({
      where: {
        id: reservation.runId
      },
      include: {
        post: true
      }
    });

    if (
      !existing ||
      existing.status !== "COMPLETED" ||
      !existing.post
    ) {
      throw new Error("COMPLETED_GENERATION_NOT_FOUND");
    }

    console.log("[AGENT] Reusing completed generation", {
      runId: existing.id,
      postId: existing.post.id
    });

    return {
      runId: existing.id,
      status: "COMPLETED" as const,
      post: existing.post,
      reviewPassed: existing.post.reviewPassed ?? false,
      revisions: existing.revisions,
      sources: []
    };
  }

  // --------------------------------------------------
  // STEP 5: Load reserved run and attempt version
  // --------------------------------------------------

  const run = await prisma.generationRun.findUniqueOrThrow({
    where: {
      id: reservation.runId
    }
  });

  const attemptVersion = run.attemptCount;

  if (
    run.status !== "RUNNING" ||
    !run.leaseExpiresAt ||
    run.leaseExpiresAt <= new Date()
  ) {
    throw new Error("GENERATION_LEASE_NOT_ACTIVE");
  }

  const heartbeat = startGenerationHeartbeat(
    run.id,
    attemptVersion
  );

  console.log("[AGENT] Generation started", {
    runId: run.id,
    topicId,
    jobId: context.jobId,
    triggerType: context.triggerType,
    attemptVersion,
    startedAt: new Date().toISOString()
  });

  try {
    // --------------------------------------------------
    // STEP 6: Research topic
    // --------------------------------------------------

    console.log("[AGENT] Research started", {
      runId: run.id
    });

    const research = await (
      dependencies.researchTopic ?? researchTopic
    )(topic.name);

    console.log("[AGENT] Research completed", {
      runId: run.id,
      sourceCount: research.sources.length
    });

    // --------------------------------------------------
    // STEP 7: Select content angle
    // --------------------------------------------------

    const selection = await selectTopicAngle(
      topicId,
      research.summary
    );

    console.log("[AGENT] Angle selected", {
      runId: run.id,
      selectedAngle: selection.selectedAngle
    });

    // --------------------------------------------------
    // STEP 8: Generate and review content
    // --------------------------------------------------

    const result = await generateReviewedPost({
      topic: topic.name,
      audience: topic.audience,
      tone: topic.tone,
      selectedAngle: selection.selectedAngle,
      researchSummary: research.summary
    });

    console.log("[AGENT] Review completed", {
      runId: run.id,
      reviewPassed: result.reviewPassed,
      revisions: result.revisions
    });

    // --------------------------------------------------
    // STEP 9: Prepare Prisma-compatible JSON
    // --------------------------------------------------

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

    // --------------------------------------------------
    // STEP 10: Save post and complete run atomically
    // --------------------------------------------------

    const savedPost = await prisma.$transaction(
      async tx => {
        // Only the current attempt may complete the run.
        const claimed = await tx.generationRun.updateMany({
          where: {
            id: run.id,
            status: "RUNNING",
            attemptCount: attemptVersion,
            leaseExpiresAt: {
              gt: new Date()
            }
          },
          data: {
            status: "COMPLETED",
            selectedAngle: selection.selectedAngle,
            researchSummary: research.summary,
            researchSources: sourcesJson,
            reviewResult: reviewJson,
            revisions: result.revisions,
            errorMessage: null,
            completedAt: new Date(),
            leaseExpiresAt: null
          }
        });

        if (claimed.count !== 1) {
          throw new Error("GENERATION_OWNERSHIP_LOST");
        }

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

        return post;
      }
    );

    // --------------------------------------------------
    // STEP 11: Return successful result
    // --------------------------------------------------

    console.log("[AGENT] Generation completed", {
      runId: run.id,
      postId: savedPost.id,
      attemptVersion,
      completedAt: new Date().toISOString()
    });

    return {
      runId: run.id,
      status: "COMPLETED" as const,
      post: savedPost,
      reviewPassed: result.reviewPassed,
      revisions: result.revisions,
      sources: research.sources
    };

  } catch (error) {
    // --------------------------------------------------
    // STEP 12: Record failure
    // --------------------------------------------------

    const errorMessage =
      error instanceof Error
        ? error.message
        : "Unknown generation error";

    console.error("[AGENT] Generation failed", {
      runId: run.id,
      attemptVersion,
      errorMessage
    });

    try {
      // Only the current attempt may mark the run FAILED.
      const updated = await prisma.generationRun.updateMany({
        where: {
          id: run.id,
          status: "RUNNING",
          attemptCount: attemptVersion,
          leaseExpiresAt: {
            gt: new Date()
          }
        },
        data: {
          status: "FAILED",
          errorMessage,
          completedAt: new Date(),
          leaseExpiresAt: null
        }
      });

      if (updated.count === 0) {
        console.warn(
          "[AGENT] Failure status not updated; ownership may have changed",
          {
            runId: run.id,
            attemptVersion
          }
        );
      }

    } catch (trackingError) {
      console.error(
        "[AGENT] Unable to record generation failure",
        trackingError
      );
    }

    throw error;
  }
  finally {
    await heartbeat.stop();

    console.log("[LEASE] Heartbeat stopped", {
      runId: run.id,
      attemptVersion
    });
  }
}