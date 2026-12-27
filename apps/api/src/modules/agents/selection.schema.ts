import { z } from "zod";

export const TopicSelectionSchema = z.object({
  candidates: z.array(
    z.object({
      angle: z.string(),
      relevanceScore: z.number().min(1).max(10),
      noveltyScore: z.number().min(1).max(10),
      reasoning: z.string()
    })
  ).length(3),

  selectedAngle: z.string(),
  selectionReason: z.string()
});

export type TopicSelection = z.infer<
  typeof TopicSelectionSchema
>;