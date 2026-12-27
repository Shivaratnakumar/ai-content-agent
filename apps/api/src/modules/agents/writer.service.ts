import { zodTextFormat } from "openai/helpers/zod";

import { openai } from "../../config/openai";
import {
  GeneratedPostSchema,
  type GeneratedPost
} from "../posts/post.schema";

export interface WriterInput {
  topic: string;
  audience: string;
  tone: string;
  selectedAngle: string;
  researchSummary: string;
  feedback?: string[];
}

export async function writePost(
  input: WriterInput
): Promise<GeneratedPost> {
  const response = await openai.responses.parse({
    model: process.env.OPENAI_MODEL || "gpt-4o-mini",

    input: [
      {
        role: "system",
        content: `
You are a technical LinkedIn content writer.

Write insightful posts for experienced engineers.

Requirements:
- Focus on the selected angle.
- Use the supplied research as factual grounding.
- Do not invent facts, statistics, sources,
  quotes, or personal experiences.
- Do not claim firsthand experience.
- Use a compelling opening hook.
- Include practical technical insights.
- Keep the main content between 150 and 250 words.
- Use short paragraphs.
- Include 3 to 5 relevant hashtags.
- Match the requested tone.
- Do not include hashtags in the content field.
- If feedback is provided, address it.
- Return the requested structured output.
        `
      },
      {
        role: "user",
        content: JSON.stringify(input)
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
    throw new Error("POST_WRITING_FAILED");
  }

  return response.output_parsed;
}