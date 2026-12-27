import type { PostReview } from "./review.schema";

export function passesReviewPolicy(
  review: PostReview
): boolean {
  return (
    review.approved &&
    review.accuracyScore >= 8 &&
    review.technicalDepthScore >= 7 &&
    review.clarityScore >= 7 &&
    review.relevanceScore >= 8 &&
    review.originalityScore >= 7 &&
    review.issues.length === 0
  );
}