import { zodTextFormat } from "openai/helpers/zod";

import { openai } from "../../config/openai";
import { prisma } from "../../config/prisma";
import { GeneratedPostSchema } from "./post.schema";

export async function generatePostForTopic(
  topicId: string
) {
  const topic = await prisma.topic.findUnique({
    where: { id: topicId }
  });

  if (!topic) {
    throw new Error("TOPIC_NOT_FOUND");
  }

  if (!topic.isActive) {
    throw new Error("TOPIC_INACTIVE");
  }

  const previousPosts = await prisma.post.findMany({
    where: { topicId },
    select: { angle: true },
    orderBy: { createdAt: "desc" },
    take: 10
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
You write insightful technical LinkedIn posts.

Requirements:
- Professional, natural language.
- Practical engineering insights.
- 150 to 250 words.
- Engaging opening hook.
- Short paragraphs.
- 3 to 5 relevant hashtags.
- Avoid generic motivational statements.
- Avoid fabricated facts and statistics.
- Do not invent personal experiences.
- Do not claim to have researched current news.
- Avoid repeating previously used angles.
        `
      },
      {
        role: "user",
        content: JSON.stringify({
          topic: topic.name,
          audience: topic.audience,
          tone: topic.tone,
          previousAngles
        })
      }
    ],

    text: {
      format: zodTextFormat(
        GeneratedPostSchema,
        "generated_post"
      )
    }
  });

  const generated = response.output_parsed;

  if (!generated) {
    throw new Error("GENERATION_FAILED");
  }

  const post = await prisma.post.create({
    data: {
      topicId,
      title: generated.title,
      angle: generated.angle,
      content: generated.content,
      hashtags: generated.hashtags,
      status: "DRAFT"
    }
  });

  return post;
}