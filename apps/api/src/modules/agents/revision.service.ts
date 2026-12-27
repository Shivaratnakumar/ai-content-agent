import { writePost, type WriterInput } from "./writer.service";
import { reviewPost } from "./review.service";
import { passesReviewPolicy } from "./review-policy";

const MAX_REVISIONS = 2;

export async function generateReviewedPost(
  input: Omit<WriterInput, "feedback">
) {
  let post = await writePost(input);

  let review = await reviewPost({
    topic: input.topic,
    audience: input.audience,
    selectedAngle: input.selectedAngle,
    researchSummary: input.researchSummary,
    post
  });

  let revisions = 0;

  while (
        !passesReviewPolicy(review) &&
        revisions < MAX_REVISIONS
    )
    {
    const feedback = [
      ...review.issues,
      ...review.suggestions
    ];

    post = await writePost({
      ...input,
      feedback
    });

    revisions++;

    review = await reviewPost({
      topic: input.topic,
      audience: input.audience,
      selectedAngle: input.selectedAngle,
      researchSummary: input.researchSummary,
      post
    });
  }

  return {
    post,
    review,
    revisions,
    reviewPassed: passesReviewPolicy(review)
  };
}