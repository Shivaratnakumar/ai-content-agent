import { z } from "zod";

export const ReviewSchema = z.object({
  accuracyScore: z.number().min(1).max(10),
  technicalDepthScore: z.number().min(1).max(10),
  clarityScore: z.number().min(1).max(10),
  relevanceScore: z.number().min(1).max(10),
  originalityScore: z.number().min(1).max(10),

  approved: z.boolean(),

  issues: z.array(z.string()),
  suggestions: z.array(z.string())
});

export type PostReview = z.infer<typeof ReviewSchema>;