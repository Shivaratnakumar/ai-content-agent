import { openai } from "../../config/openai";

export async function researchTopic(topic: string) {
  const response = await openai.responses.create({
    model: process.env.OPENAI_MODEL || "gpt-4o-mini",

    tools: [
      {
        type: "web_search"
      }
    ],

    input: `
Research the following topic for a technical
LinkedIn post:

Topic: ${topic}

Find:
1. Important concepts.
2. Recent developments, if verifiable.
3. Practical engineering challenges.
4. Three interesting content angles.

Prioritize reliable sources.

Distinguish verified information from opinions.
Do not invent sources.
    `
  });

  return {
    summary: response.output_text,
    rawResponse: response
  };
}