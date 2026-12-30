import { Worker } from "bullmq";

import {
  CONTENT_QUEUE_NAME,
  type ContentJobData,
  type ContentJobResult
} from "./content.queue";

import { workerRedisOptions } from "../config/redis";

import { runContentAgent } from "../modules/agents/content-agent";
import { getISTDate } from "./job-date";

export function createContentWorker() {
  const worker = new Worker<
    ContentJobData,
    ContentJobResult
  >(
    CONTENT_QUEUE_NAME,

    async job => {
      console.log(`Processing job: ${job.id}`);
      const jobId = String(job.id);

      const isScheduled = jobId.startsWith("repeat:");

      const scheduledDate = getISTDate(
        isScheduled
          ? new Date(Number(jobId.split(":").at(-1)))
          : new Date()
      );

      const result = await runContentAgent(
        job.data.topicId,
        {
          jobId,
          triggerType: isScheduled
            ? "SCHEDULED"
            : "MANUAL",
          scheduledDate,
          idempotencyKey: isScheduled
            ? `daily:${job.data.topicId}:${scheduledDate}`
            : undefined
        }
      );

      return {
        runId: result.runId,
        postId: result.post.id,
        reviewPassed: result.reviewPassed
      };
    },

    {
      connection: workerRedisOptions,
      concurrency: 1
    }
  );

  worker.on("completed", job => {
    console.log(`Job ${job.id} completed`);
  });

  worker.on("failed", (job, error) => {
    console.error(
      `Job ${job?.id} failed: ${error.message}`
    );
  });

  worker.on("error", error => {
    console.error("Worker error:", error);
  });

  worker.on("active", job => {
    console.log("[JOB ACTIVE]", {
      jobId: job.id,
      actualStart: new Date().toISOString(),
      scheduledTimestamp: job.timestamp,
      delay: job.delay
    });
  });

  worker.on("stalled", jobId => {
    console.warn("[JOB STALLED]", {
      jobId,
      detectedAt: new Date().toISOString()
    });
  });

  return worker;
}