import { zodTextFormat } from "openai/helpers/zod";
import { openai } from "../../config/openai";
import {
  GeneratedPostSchema
} from "./post.schema";

export async function generatePost(
  topic: string,
  audience = "Software engineers and tech leads"
) {
  const response = await openai.responses.parse({
    model: process.env.OPENAI_MODEL || "gpt-4o-mini",

    input: [
      {
        role: "system",
        content: `
You are an experienced technical content writer.

Write professional LinkedIn posts.

Rules:
- Use a conversational, insightful tone.
- Avoid generic motivational content.
- Include practical engineering perspectives.
- Start with an engaging hook.
- Keep the post between 150 and 250 words.
- Use short paragraphs.
- Include 3 to 5 relevant hashtags.
- Do not invent statistics or citations.
- Do not claim to have researched current events.
- Do not invent personal experiences.
- Return the requested structured output.
        `
      },
      {
        role: "user",
        content: `
Topic: ${topic}

Target audience: ${audience}

Generate one original LinkedIn post.
        `
      }
    ],

    text: {
      format: zodTextFormat(
        GeneratedPostSchema,
        "generated_post"
      )
    }
  });

  if (!response.output_parsed) {
    throw new Error(
      "AI did not return a valid generated post"
    );
  }

  return response.output_parsed;
}