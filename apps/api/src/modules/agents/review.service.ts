import { zodTextFormat } from "openai/helpers/zod";

import { openai } from "../../config/openai";

import {
  ReviewSchema,
  type PostReview
} from "./review.schema";

import type { GeneratedPost } from "../posts/post.schema";

export interface ReviewInput {
  topic: string;
  audience: string;
  selectedAngle: string;
  researchSummary: string;
  post: GeneratedPost;
}

export async function reviewPost(
  input: ReviewInput
): Promise<PostReview> {
  const response = await openai.responses.parse({
    model: process.env.OPENAI_MODEL || "gpt-4o-mini",

    input: [
      {
        role: "system",
        content: `
You are a critical technical content reviewer.

Evaluate the LinkedIn post against the
provided research.

Review criteria:

1. Accuracy:
   Identify unsupported factual claims.
   Do not assume supplied research is correct.

2. Technical depth:
   Prefer concrete engineering insights.

3. Clarity:
   Check readability and structure.

4. Relevance:
   Ensure the content fits the audience.

5. Originality:
   Identify generic or repetitive writing.

Score each criterion from 1 to 10.

Recommend approval only when:
- Accuracy score >= 8.
- Technical depth score >= 7.
- Clarity score >= 7.
- Relevance score >= 8.
- Originality score >= 7.
- No important unsupported claims remain.

Provide specific issues and actionable suggestions.

Return structured output only.
        `
      },
      {
        role: "user",
        content: JSON.stringify(input)
      }
    ],

    text: {
      format: zodTextFormat(
        ReviewSchema,
        "post_review"
      )
    }
  });

  if (!response.output_parsed) {
    throw new Error("POST_REVIEW_FAILED");
  }

  return response.output_parsed;
}
