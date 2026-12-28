import { Prisma } from "@prisma/client";

import { prisma } from "../../config/prisma";
import { researchTopic } from "./research.service";
import { selectTopicAngle } from "./selection.service";
import { generateReviewedPost } from "./revision.service";

export async function runContentAgent(topicId: string) {
  // 1. Validate topic
  const topic = await prisma.topic.findUnique({
    where: { id: topicId }
  });

  if (!topic) {
    throw new Error("TOPIC_NOT_FOUND");
  }

  if (!topic.isActive) {
    throw new Error("TOPIC_INACTIVE");
  }

  // 2. Create generation run
  const run = await prisma.generationRun.create({
    data: {
      topicId,
      status: "RUNNING"
    }
  });

  try {
    // 3. Research topic
    const research = await researchTopic(topic.name);

    // 4. Select angle using research and post history
    const selection = await selectTopicAngle(
      topicId,
      research.summary
    );

    // 5. Generate and review content
    const result = await generateReviewedPost({
      topic: topic.name,
      audience: topic.audience,
      tone: topic.tone,
      selectedAngle: selection.selectedAngle,
      researchSummary: research.summary
    });

    // 6. Convert research sources into Prisma-compatible JSON
    const sourcesJson: Prisma.InputJsonValue =
      research.sources.map(source => ({
        title: source.title,
        url: source.url
      }));

    // 7. Convert review result into Prisma-compatible JSON
    const reviewJson: Prisma.InputJsonValue = {
      accuracyScore: result.review.accuracyScore,
      technicalDepthScore: result.review.technicalDepthScore,
      clarityScore: result.review.clarityScore,
      relevanceScore: result.review.relevanceScore,
      originalityScore: result.review.originalityScore,
      approved: result.review.approved,
      issues: result.review.issues,
      suggestions: result.review.suggestions
    };

    // 8. Save post and complete generation run atomically
    const savedPost = await prisma.$transaction(async tx => {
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
        where: { id: run.id },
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
    });

    // 9. Return execution result
    return {
      runId: run.id,
      status: "COMPLETED" as const,
      post: savedPost,
      reviewPassed: result.reviewPassed,
      revisions: result.revisions,
      sources: research.sources
    };
  } catch (error) {
    // 10. Record failure
    const errorMessage =
      error instanceof Error
        ? error.message
        : "Unknown generation error";

    try {
      await prisma.generationRun.update({
        where: { id: run.id },
        data: {
          status: "FAILED",
          errorMessage,
          completedAt: new Date()
        }
      });
    } catch (trackingError) {
      console.error(
        "Unable to record generation failure:",
        trackingError
      );
    }

    // Preserve the original error
    throw error;
  }
}