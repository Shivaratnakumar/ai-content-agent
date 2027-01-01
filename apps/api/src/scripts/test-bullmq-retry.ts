import "dotenv/config";

import { randomUUID } from "node:crypto";
import {
  Queue,
  Worker,
  QueueEvents
} from "bullmq";

import { workerRedisOptions } from "../config/redis";

async function main() {
  const queueName = `test-retry-${randomUUID()}`;

  const queue = new Queue(queueName, {
    connection: workerRedisOptions
  });

  const queueEvents = new QueueEvents(queueName, {
    connection: workerRedisOptions
  });

  let worker: Worker | undefined;
  let executionCount = 0;

  try {
    await queueEvents.waitUntilReady();

    worker = new Worker(
      queueName,
      async job => {
        executionCount++;

        console.log("[TEST] Processing", {
          jobId: job.id,
          executionCount,
          attemptsMade: job.attemptsMade
        });

        if (executionCount === 1) {
          console.log(
            "[TEST] Simulating transient connection failure"
          );

          throw new Error("Connection error.");
        }

        return {
          success: true,
          executionCount
        };
      },
      {
        connection: workerRedisOptions,
        concurrency: 1
      }
    );

    worker.on("error", error => {
      console.error("[WORKER ERROR]", error);
    });

    const job = await queue.add(
      "test-retry",
      { test: true },
      {
        attempts: 3,
        backoff: {
          type: "exponential",
          delay: 1000
        },
        removeOnComplete: false,
        removeOnFail: false
      }
    );

    console.log("[TEST] Job created", {
      jobId: job.id
    });

    const result = await job.waitUntilFinished(
      queueEvents,
      30000
    );

    const finalJob = await queue.getJob(job.id!);

    if (!finalJob) {
      throw new Error("TEST_JOB_NOT_FOUND");
    }

    const state = await finalJob.getState();

    if (state !== "completed") {
      throw new Error(`UNEXPECTED_STATE_${state}`);
    }

    if (executionCount !== 2) {
      throw new Error(
        `EXPECTED_TWO_EXECUTIONS_FOUND_${executionCount}`
      );
    }

    if (finalJob.attemptsMade !== 2) {
      throw new Error(
        `EXPECTED_TWO_ATTEMPTS_FOUND_${finalJob.attemptsMade}`
      );
    }

    console.log("[TEST PASSED]", {
      state,
      executionCount,
      attemptsMade: finalJob.attemptsMade,
      result
    });

  } finally {
    if (worker) {
      await worker.close();
    }

    await queueEvents.close();

    await queue.obliterate({
      force: true
    });

    await queue.close();
  }
}

main().catch(error => {
  console.error("[TEST FAILED]", error);
  process.exitCode = 1;
});