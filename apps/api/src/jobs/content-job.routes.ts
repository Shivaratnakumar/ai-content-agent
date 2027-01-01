import { Router } from "express";
import { z } from "zod";

import { prisma } from "../config/prisma";
import { contentQueue } from "./content.queue";

export const contentJobRouter = Router();

const JobRequestSchema = z.object({
  topicId: z.string().uuid()
});

contentJobRouter.post("/", async (req, res) => {
  const parsed = JobRequestSchema.safeParse(req.body);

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

    const job = await contentQueue.add(
      "generate-content",
      { topicId }
    );

    res.status(202).json({
      success: true,
      data: {
        jobId: job.id,
        topicId
      }
    });
  } catch (error) {
    console.error(error);

    res.status(500).json({
      success: false,
      message: "Unable to enqueue job"
    });
  }
});

contentJobRouter.get("/schedules", async (_req, res) => {
  try {
    const schedules =
      await contentQueue.getJobSchedulers();

    const result = schedules.map(scheduler => ({
      schedulerKey: scheduler.key,
      name: scheduler.name,
      pattern: scheduler.pattern,
      timezone: scheduler.tz,

      nextRunIST:
        scheduler.next !== undefined
          ? new Date(scheduler.next).toLocaleString(
              "en-IN",
              {
                timeZone: "Asia/Kolkata",
                dateStyle: "medium",
                timeStyle: "medium"
              }
            )
          : null,

      attempts: scheduler.template?.opts?.attempts,
      backoff: scheduler.template?.opts?.backoff
    }));

    res.json({
      success: true,
      data: result
    });
  } catch (error) {
    console.error(
      "[SCHEDULER] Unable to fetch schedules:",
      error
    );

    res.status(500).json({
      success: false,
      message: "Unable to fetch schedules"
    });
  }
});

contentJobRouter.get("/:jobId", async (req, res) => {
  try {
    const jobId = String(req.params.jobId);
    const job = await contentQueue.getJob(jobId);

    if (!job) {
      res.status(404).json({
        success: false,
        message: "Job not found"
      });
      return;
    }

    const state = await job.getState();

    res.json({
      success: true,
      data: {
        jobId: job.id,
        state,
        result: state === "completed"
          ? job.returnvalue
          : null,
        failedReason: state === "failed"
          ? job.failedReason
          : null
      }
    });
  } catch (error) {
    console.error(error);

    res.status(500).json({
      success: false,
      message: "Unable to retrieve job"
    });
  }
});

