import { Router } from "express";
import { ZodError } from "zod";

import { generatePost } from "./post.service";
import {
  GeneratePostRequestSchema
} from "./post.schema";

export const postRouter = Router();

postRouter.post("/generate", async (req, res) => {
  try {
    const input =
      GeneratePostRequestSchema.parse(req.body);

    const post = await generatePost(
      input.topic,
      input.audience
    );

    res.status(200).json({
      success: true,
      data: post
    });
  } catch (error) {
    if (error instanceof ZodError) {
      res.status(400).json({
        success: false,
        message: "Invalid request",
        errors: error.issues
      });
      return;
    }

    console.error("Post generation failed:", error);

    res.status(500).json({
      success: false,
      message: "Post generation failed"
    });
  }
});