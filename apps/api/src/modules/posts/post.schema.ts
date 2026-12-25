import { z } from "zod";

export const GeneratePostRequestSchema = z.object({
  topic: z.string().trim().min(3).max(200),
  audience: z.string().trim().max(200).optional()
});

export const GeneratedPostSchema = z.object({
  title: z.string(),
  angle: z.string(),
  content: z.string(),
  hashtags: z.array(z.string())
});

export type GeneratedPost = z.infer<
  typeof GeneratedPostSchema
>;