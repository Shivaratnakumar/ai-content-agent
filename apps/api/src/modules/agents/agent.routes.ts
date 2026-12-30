import { Router } from "express";
import { z } from "zod";

import { prisma } from "../../config/prisma";

import { researchTopic } from "./research.service";
import { selectTopicAngle } from "./selection.service";
import { generateReviewedPost } from "./revision.service";
import { runContentAgent } from "./content-agent";

export const agentRouter = Router();

// --------------------------------------------------
// Request validation schemas
// --------------------------------------------------

const ResearchRequestSchema = z.object({
  topic: z.string().trim().min(3).max(200)
});

const TopicIdSchema = z.object({
  topicId: z.string().uuid()
});

// --------------------------------------------------
// 1. Research a topic
// POST /api/agents/research
// --------------------------------------------------

agentRouter.post("/research", async (req, res) => {
  const parsed = ResearchRequestSchema.safeParse(req.body);

  if (!parsed.success) {
    res.status(400).json({
      success: false,
      message: "Invalid research request",
      errors: parsed.error.issues
    });
    return;
  }

  try {
    const research = await researchTopic(
      parsed.data.topic
    );

    res.status(200).json({
      success: true,
      data: research
    });
  } catch (error) {
    console.error("[AGENT] Research failed:", error);

    res.status(500).json({
      success: false,
      message: "Unable to research topic"
    });
  }
});

// --------------------------------------------------
// 2. Research and select a topic angle
// POST /api/agents/select-angle
// --------------------------------------------------

agentRouter.post("/select-angle", async (req, res) => {
  const parsed = TopicIdSchema.safeParse(req.body);

  if (!parsed.success) {
    res.status(400).json({
      success: false,
      message: "Invalid topic ID",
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

    res.status(200).json({
      success: true,
      data: {
        topic: topic.name,
        researchSummary: research.summary,
        sources: research.sources,
        selection
      }
    });
  } catch (error) {
    console.error("[AGENT] Angle selection failed:", error);

    res.status(500).json({
      success: false,
      message: "Unable to select topic angle"
    });
  }
});

// --------------------------------------------------
// 3. Generate, review and revise a post
// POST /api/agents/generate-reviewed
// --------------------------------------------------

agentRouter.post("/generate-reviewed", async (req, res) => {
  const parsed = TopicIdSchema.safeParse(req.body);

  if (!parsed.success) {
    res.status(400).json({
      success: false,
      message: "Invalid topic ID",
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

    res.status(200).json({
      success: true,
      data: {
        topic: topic.name,
        selectedAngle: selection.selectedAngle,
        selectionReason: selection.selectionReason,
        sources: research.sources,
        post: result.post,
        review: result.review,
        revisions: result.revisions,
        reviewPassed: result.reviewPassed
      }
    });
  } catch (error) {
    console.error("[AGENT] Reviewed generation failed:", error);

    res.status(500).json({
      success: false,
      message: "Unable to generate reviewed post"
    });
  }
});

// --------------------------------------------------
// 4. Execute complete AI agent workflow
// POST /api/agents/run
// --------------------------------------------------

agentRouter.post("/run", async (req, res) => {
  const parsed = TopicIdSchema.safeParse(req.body);

  if (!parsed.success) {
    res.status(400).json({
      success: false,
      message: "Invalid topic ID",
      errors: parsed.error.issues
    });
    return;
  }

  try {
    const result = await runContentAgent(
      parsed.data.topicId
    );

    res.status(201).json({
      success: true,
      data: result
    });
  } catch (error) {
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

    console.error("[AGENT] Execution failed:", error);

    res.status(500).json({
      success: false,
      message: "Agent execution failed"
    });
  }
});

// --------------------------------------------------
// 5. Retrieve execution history
// GET /api/agents/runs
// --------------------------------------------------

agentRouter.get("/runs", async (_req, res) => {
  try {
    const runs = await prisma.generationRun.findMany({
      select: {
        id: true,
        topicId: true,

        jobId: true,
        triggerType: true,
        scheduledDate: true,
        idempotencyKey: true,

        status: true,
        selectedAngle: true,
        revisions: true,
        errorMessage: true,

        startedAt: true,
        completedAt: true,

        topic: {
          select: {
            id: true,
            name: true
          }
        },

        post: {
          select: {
            id: true,
            title: true,
            status: true,
            reviewPassed: true
          }
        }
      },

      orderBy: {
        startedAt: "desc"
      },

      take: 50
    });

    res.status(200).json({
      success: true,
      data: runs
    });
  } catch (error) {
    console.error(
      "[AGENT] Unable to fetch generation runs:",
      error
    );

    res.status(500).json({
      success: false,
      message: "Unable to fetch generation runs"
    });
  }
});