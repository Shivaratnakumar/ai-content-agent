import "dotenv/config";

import { Worker } from "bullmq";

import { workerRedisOptions } from "../config/redis";

import { reserveGeneration } from "../modules/agents/generation-reservation.service";

import { runWithLeaseRecovery } from "../jobs/lease-aware-execution";

const QUEUE_NAME = "content-crash-test";

type CrashTestJobData = {
  topicId: string;
  scheduledDate: string;
  idempotencyKey: string;
};

const mode = process.argv[2];

if (mode !== "A" && mode !== "B") {
  throw new Error("Specify worker mode A or B");
}

console.log("[CRASH TEST] Starting worker", {
  mode,
  pid: process.pid
});

const worker = new Worker<CrashTestJobData>(
  QUEUE_NAME,

  async job => {
    const context = {
      triggerType: "SCHEDULED" as const,
      jobId: String(job.id),
      scheduledDate: job.data.scheduledDate,
      idempotencyKey: job.data.idempotencyKey
    };

    console.log("[CRASH TEST] Job received", {
      mode,
      jobId: job.id,
      attemptsMade: job.attemptsMade
    });

    if (mode === "A") {
      const reservation = await reserveGeneration(
        job.data.topicId,
        context
      );

      if (reservation.action !== "EXECUTE") {
        throw new Error(
          `EXPECTED_EXECUTE_FOUND_${reservation.action}`
        );
      }

      console.log("[CRASH TEST] WORKER_A_RESERVED", {
        runId: reservation.runId,
        pid: process.pid
      });

      // Keep the job active until this process is killed.
      await new Promise<void>(() => {});
    }

    const result = await runWithLeaseRecovery(
      job.data.topicId,
      context
    );

    console.log("[CRASH TEST] WORKER_B_COMPLETED", {
      runId: result.runId,
      postId: result.post.id
    });

    return {
      runId: result.runId,
      postId: result.post.id
    };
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

worker.on("stalled", jobId => {
  console.log("[CRASH TEST] JOB_STALLED", {
    jobId
  });
});

worker.on("completed", job => {
  console.log("[CRASH TEST] JOB_COMPLETED", {
    jobId: job.id
  });
});

worker.on("failed", (job, error) => {
  console.error("[CRASH TEST] JOB_FAILED", {
    jobId: job?.id,
    error: error.message
  });
});

worker.on("error", error => {
  console.error("[CRASH TEST] WORKER_ERROR", error);
});