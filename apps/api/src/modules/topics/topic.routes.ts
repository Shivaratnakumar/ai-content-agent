import { Router } from "express";
import { ZodError } from "zod";

import { prisma } from "../../config/prisma";
import { CreateTopicSchema } from "./topic.schema";

export const topicRouter = Router();

topicRouter.post("/", async (req, res) => {
  try {
    const input = CreateTopicSchema.parse(req.body);

    const topic = await prisma.topic.create({
      data: input
    });

    res.status(201).json({
      success: true,
      data: topic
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
      message: "Unable to create topic"
    });
  }
});

topicRouter.get("/", async (_req, res) => {
  try {
    const topics = await prisma.topic.findMany({
      orderBy: {
        createdAt: "desc"
      }
    });

    res.json({
      success: true,
      data: topics
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({
      success: false,
      message: "Unable to fetch topics"
    });
  }
});