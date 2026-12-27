import { zodTextFormat } from "openai/helpers/zod";

import { openai } from "../../config/openai";
import { prisma } from "../../config/prisma";

import { TopicSelectionSchema } from "./selection.schema";

export async function selectTopicAngle(
  topicId: string,
  researchSummary: string
) {
  const topic = await prisma.topic.findUnique({
    where: {
      id: topicId
    }
  });

  if (!topic) {
    throw new Error("TOPIC_NOT_FOUND");
  }

  const previousPosts = await prisma.post.findMany({
    where: {
      topicId
    },
    select: {
      angle: true
    },
    orderBy: {
      createdAt: "desc"
    },
    take: 20
  });

  const previousAngles = previousPosts.map(
    post => post.angle
  );

  const response = await openai.responses.parse({
    model: process.env.OPENAI_MODEL || "gpt-4o-mini",

    input: [
      {
        role: "system",
        content: `
You are an AI content strategist.

Your responsibility is to select the best
LinkedIn post angle for a technical audience.

Rules:

1. Generate exactly three candidate angles.
2. Evaluate relevance from 1 to 10.
3. Evaluate novelty from 1 to 10.
4. Avoid previously used angles.
5. Prioritize practical engineering insights.
6. Select exactly one candidate.
7. Explain the selection.
8. Base the angles on the supplied research.
9. Do not invent research findings.
        `
      },
      {
        role: "user",
        content: JSON.stringify({
          topic: topic.name,
          audience: topic.audience,
          tone: topic.tone,
          researchSummary,
          previousAngles
        })
      }
    ],

    text: {
      format: zodTextFormat(
        TopicSelectionSchema,
        "topic_selection"
      )
    }
  });

  if (!response.output_parsed) {
    throw new Error("TOPIC_SELECTION_FAILED");
  }

  const selection = response.output_parsed;

  if (
    !selection.candidates.some(
      candidate =>
        candidate.angle === selection.selectedAngle
    )
  ) {
    throw new Error(
      "Selected angle is not among the candidates"
    );
  }

  return selection;
}