import "dotenv/config";

import { randomUUID } from "node:crypto";
import { Queue } from "bullmq";

import { queueRedisOptions } from "../config/redis";

const QUEUE_NAME = "content-crash-test";

const TOPIC_ID =
  "229beab8-0f55-4dc5-8aa6-13740c21c828";

async function main() {
  const queue = new Queue(QUEUE_NAME, {
    connection: queueRedisOptions
  });

  try {
    const testId = randomUUID();

    const idempotencyKey =
      `crash-test:${testId}`;

    const job = await queue.add(
      "test-worker-crash",
      {
        topicId: TOPIC_ID,
        scheduledDate: "2099-01-01",
        idempotencyKey
      },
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

    console.log("[CRASH TEST] Job created", {
      jobId: job.id,
      idempotencyKey
    });

  } finally {
    await queue.close();
  }
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});