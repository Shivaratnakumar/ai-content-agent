import { Router } from "express";
import { z, ZodError } from "zod";

import { prisma } from "../../config/prisma";
import { generatePostForTopic } from "./post.service";

export const postRouter = Router();

const GenerateRequestSchema = z.object({
  topicId: z.string().uuid()
});

postRouter.post("/generate", async (req, res) => {
  try {
    const { topicId } =
      GenerateRequestSchema.parse(req.body);

    const post = await generatePostForTopic(topicId);

    res.status(201).json({
      success: true,
      data: post
    });
  } catch (error) {
    if (error instanceof ZodError) {
      res.status(400).json({
        success: false,
        errors: error.issues
      });
      return;
    }

    if (
      error instanceof Error &&
      error.message === "TOPIC_NOT_FOUND"
    ) {
      res.status(404).json({
        success: false,
        message: "Topic not found"
      });
      return;
    }

    if (
      error instanceof Error &&
      error.message === "TOPIC_INACTIVE"
    ) {
      res.status(409).json({
        success: false,
        message: "Topic is inactive"
      });
      return;
    }

    console.error(error);

    res.status(500).json({
      success: false,
      message: "Unable to generate post"
    });
  }
});

postRouter.get("/", async (_req, res) => {
  try {
    const posts = await prisma.post.findMany({
      include: {
        topic: {
          select: {
            id: true,
            name: true
          }
        }
      },
      orderBy: {
        createdAt: "desc"
      }
    });

    res.json({
      success: true,
      data: posts
    });
  } catch (error) {
    console.error(error);

    res.status(500).json({
      success: false,
      message: "Unable to fetch posts"
    });
  }
});

postRouter.patch("/:id/approve", async (req, res) => {
  try {
    const { id } = z.object({
      id: z.string().uuid()
    }).parse(req.params);

    const result = await prisma.post.updateMany({
      where: {
        id,
        status: "DRAFT"
      },
      data: {
        status: "APPROVED"
      }
    });

    if (result.count === 0) {
      res.status(409).json({
        success: false,
        message: "Post not found or not in DRAFT state"
      });
      return;
    }

    res.json({
      success: true,
      message: "Post approved"
    });
  } catch (error) {
    if (error instanceof ZodError) {
      res.status(400).json({
        success: false,
        errors: error.issues
      });
      return;
    }

    console.error(error);
    res.status(500).json({
      success: false,
      message: "Unable to approve post"
    });
  }
});

postRouter.patch("/:id/reject", async (req, res) => {
  try {
    const { id } = z.object({
      id: z.string().uuid()
    }).parse(req.params);

    const result = await prisma.post.updateMany({
      where: {
        id,
        status: "DRAFT"
      },
      data: {
        status: "REJECTED"
      }
    });

    if (result.count === 0) {
      res.status(409).json({
        success: false,
        message: "Post not found or not in DRAFT state"
      });
      return;
    }

    res.json({
      success: true,
      message: "Post rejected"
    });
  } catch (error) {
    if (error instanceof ZodError) {
      res.status(400).json({
        success: false,
        errors: error.issues
      });
      return;
    }

    console.error(error);
    res.status(500).json({
      success: false,
      message: "Unable to reject post"
    });
  }
});