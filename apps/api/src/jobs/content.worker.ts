import { Worker, UnrecoverableError } from "bullmq";

import {
  CONTENT_QUEUE_NAME,
  type ContentJobData,
  type ContentJobResult
} from "./content.queue";

import { workerRedisOptions } from "../config/redis";

// import { runContentAgent } from "../modules/agents/content-agent";
import {
  runWithLeaseRecovery
} from "./lease-aware-execution";
import { getISTDate } from "./job-date";
import { classifyJobError } from "./job-error-classifier";

export function createContentWorker() {
  const worker = new Worker<
    ContentJobData,
    ContentJobResult
  >(
    CONTENT_QUEUE_NAME,

    async job => {
      const startedAt = Date.now();
      const jobId = String(job.id);

      const isScheduled = jobId.startsWith("repeat:");

      const timestamp = isScheduled
        ? Number(jobId.split(":").at(-1))
        : Date.now();

      if (!Number.isFinite(timestamp)) {
        throw new UnrecoverableError(
          "INVALID_JOB_TIMESTAMP"
        );
      }

      const scheduledDate = getISTDate(
        new Date(timestamp)
      );

      console.log("[JOB STARTED]", {
        jobId,
        topicId: job.data.topicId,
        attemptNumber: job.attemptsMade + 1,
        maxAttempts: job.opts.attempts,
        scheduledDate,
        actualStart: new Date().toISOString()
      });

      try {
        const result = await runWithLeaseRecovery(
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

        console.log("[JOB COMPLETED]", {
          jobId,
          runId: result.runId,
          postId: result.post.id,
          durationMs: Date.now() - startedAt
        });

        return {
          runId: result.runId,
          postId: result.post.id,
          reviewPassed: result.reviewPassed
        };

      } catch (error) {
        const classification = classifyJobError(error);

        console.error("[JOB EXECUTION ERROR]", {
          jobId,
          attemptNumber: job.attemptsMade + 1,
          retryable: classification.retryable,
          reason: classification.reason,
          durationMs: Date.now() - startedAt,
          message:
            error instanceof Error
              ? error.message
              : String(error)
        });

        if (!classification.retryable) {
          throw new UnrecoverableError(
            error instanceof Error
              ? error.message
              : "NON_RETRYABLE_ERROR"
          );
        }

        throw error;
      }
    },

    {
      connection: workerRedisOptions,
      concurrency: 1,
      lockDuration: 120_000,
      lockRenewTime: 30_000,
      stalledInterval: 30_000,
      maxStalledCount: 1
    }
  );

  worker.on("active", job => {
    console.log("[JOB ACTIVE]", {
      jobId: job.id,
      actualStart: new Date().toISOString(),
      scheduledTimestamp: job.timestamp,
      delay: job.delay
    });
  });

  worker.on("completed", job => {
    console.log("[JOB FINISHED]", {
      jobId: job.id,
      attemptsMade: job.attemptsMade
    });
  });

  worker.on("failed", (job, error) => {
    console.error("[JOB FAILED]", {
      jobId: job?.id,
      attemptsMade: job?.attemptsMade,
      error: error.message
    });
  });

  worker.on("stalled", jobId => {
    console.warn("[JOB STALLED]", {
      jobId,
      detectedAt: new Date().toISOString()
    });
  });

  worker.on("error", error => {
    console.error("[WORKER ERROR]", error);
  });

  return worker;
}