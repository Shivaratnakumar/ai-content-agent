import { Router } from "express";
import { z } from "zod";
import { prisma } from "../../config/prisma";

import { researchTopic } from "./research.service";
import { selectTopicAngle } from "./selection.service";
import { generateReviewedPost } from "./revision.service";

export const agentRouter = Router();

const ResearchRequestSchema = z.object({
  topic: z.string().trim().min(3).max(200)
});

agentRouter.post("/research", async (req, res) => {
  const parsed = ResearchRequestSchema.safeParse(req.body);

  if (!parsed.success) {
    res.status(400).json({
      success: false,
      errors: parsed.error.issues
    });
    return;
  }

  try {
    const result = await researchTopic(parsed.data.topic);

    res.json({
      success: true,
      data: result
    });
  } catch (error) {
    console.error("Research failed:", error);

    res.status(500).json({
      success: false,
      message: "Unable to research topic"
    });
  }
});

const SelectionRequestSchema = z.object({
  topicId: z.string().uuid()
});

agentRouter.post("/select-angle", async (req, res) => {
  const parsed = SelectionRequestSchema.safeParse(
    req.body
  );

  if (!parsed.success) {
    res.status(400).json({
      success: false,
      errors: parsed.error.issues
    });
    return;
  }

  try {
    const { topicId } = parsed.data;

    const topic = await prisma.topic.findUnique({
      where: { id: topicId }
    });

    if (!topic) {
      res.status(404).json({
        success: false,
        message: "Topic not found"
      });
      return;
    }

    const research = await researchTopic(topic.name);

    const selection = await selectTopicAngle(
      topicId,
      research.summary
    );

    res.json({
      success: true,
      data: {
        topic: topic.name,
        researchSummary: research.summary,
        selection
      }
    });
  } catch (error) {
    console.error("Angle selection failed:", error);

    res.status(500).json({
      success: false,
      message: "Unable to select topic angle"
    });
  }
});

const ReviewWorkflowSchema = z.object({
  topicId: z.string().uuid()
});

agentRouter.post("/generate-reviewed", async (req, res) => {
  const parsed = ReviewWorkflowSchema.safeParse(req.body);

  if (!parsed.success) {
    res.status(400).json({
      success: false,
      errors: parsed.error.issues
    });
    return;
  }

  try {
    const { topicId } = parsed.data;

    const topic = await prisma.topic.findUnique({
      where: { id: topicId }
    });

    if (!topic) {
      res.status(404).json({
        success: false,
        message: "Topic not found"
      });
      return;
    }

    if (!topic.isActive) {
      res.status(409).json({
        success: false,
        message: "Topic is inactive"
      });
      return;
    }

    const research = await researchTopic(topic.name);

    const selection = await selectTopicAngle(
      topicId,
      research.summary
    );

    const result = await generateReviewedPost({
      topic: topic.name,
      audience: topic.audience,
      tone: topic.tone,
      selectedAngle: selection.selectedAngle,
      researchSummary: research.summary
    });

    res.json({
      success: true,
      data: {
        topic: topic.name,
        selectedAngle: selection.selectedAngle,
        selectionReason: selection.selectionReason,
        post: result.post,
        review: result.review,
        revisions: result.revisions,
        reviewPassed: result.reviewPassed
      }
    });
  } catch (error) {
    console.error("Reviewed generation failed:", error);

    res.status(500).json({
      success: false,
      message: "Unable to generate reviewed post"
    });
  }
});