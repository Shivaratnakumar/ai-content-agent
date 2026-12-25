import { z } from "zod";

export const CreateTopicSchema = z.object({
  name: z.string().trim().min(3).max(200),
  audience: z.string().trim().min(3).max(200),
  tone: z.string().trim().min(3).max(100)
    .default("Professional")
});