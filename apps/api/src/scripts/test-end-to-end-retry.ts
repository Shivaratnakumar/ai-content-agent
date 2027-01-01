import "dotenv/config";

import { randomUUID } from "node:crypto";

import {
  Queue,
  Worker,
  QueueEvents
} from "bullmq";

import { prisma } from "../config/prisma";

import {
  queueRedisOptions,
  workerRedisOptions
} from "../config/redis";

import { runContentAgent } from "../modules/agents/content-agent";

import { researchTopic } from "../modules/agents/research.service";

import { classifyJobError } from "../jobs/job-error-classifier";

type TestJobData = {
  topicId: string;
  idempotencyKey: string;
  scheduledDate: string;
};

type TestJobResult = {
  runId: string;
  postId: string;
};

async function main() {
  const topic = await prisma.topic.findFirst({
    where: {
      isActive: true
    }
  });

  if (!topic) {
    throw new Error("NO_ACTIVE_TOPIC_FOUND");
  }

  const testId = randomUUID();

  const queueName = `integration-retry-${testId}`;

  const idempotencyKey =
    `integration:retry:${testId}`;

  const scheduledDate = "2099-01-01";

  const queue = new Queue<
    TestJobData,
    TestJobResult
  >(queueName, {
    connection: queueRedisOptions
  });

  const queueEvents = new QueueEvents(
    queueName,
    {
      connection: workerRedisOptions
    }
  );

  let worker: Worker<
    TestJobData,
    TestJobResult
  > | undefined;

  let researchAttempts = 0;

  try {
    await queueEvents.waitUntilReady();

    worker = new Worker<
      TestJobData,
      TestJobResult
    >(
      queueName,

      async job => {
        console.log("[TEST] BullMQ execution", {
          jobId: job.id,
          attemptNumber: job.attemptsMade + 1
        });

        try {
          const result = await runContentAgent(
            job.data.topicId,
            {
              jobId: String(job.id),
              triggerType: "SCHEDULED",
              scheduledDate: job.data.scheduledDate,
              idempotencyKey: job.data.idempotencyKey
            },
            {
              researchTopic: async topicName => {
                researchAttempts++;

                if (researchAttempts === 1) {
                  console.log(
                    "[TEST] Simulating research connection failure"
                  );

                  throw new Error("Connection error.");
                }

                console.log(
                  "[TEST] Running real research service"
                );

                return researchTopic(topicName);
              }
            }
          );

          return {
            runId: result.runId,
            postId: result.post.id
          };

        } catch (error) {
          const classification =
            classifyJobError(error);

          console.log("[TEST] Error classification", {
            retryable: classification.retryable,
            reason: classification.reason
          });

          if (!classification.retryable) {
            throw new Error(
              `NON_RETRYABLE: ${
                error instanceof Error
                  ? error.message
                  : String(error)
              }`
            );
          }

          throw error;
        }
      },

      {
        connection: workerRedisOptions,
        concurrency: 1
      }
    );

    worker.on("error", error => {
      console.error("[TEST WORKER ERROR]", error);
    });

    const job = await queue.add(
      "test-generation-retry",
      {
        topicId: topic.id,
        idempotencyKey,
        scheduledDate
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

    console.log("[TEST] Job submitted", {
      jobId: job.id,
      idempotencyKey
    });

    const result = await job.waitUntilFinished(
      queueEvents,
      180000
    );

    console.log("[TEST] BullMQ completed", result);

    const finalJob = await queue.getJob(job.id!);

    if (!finalJob) {
      throw new Error("JOB_NOT_FOUND");
    }

    const finalState = await finalJob.getState();

    if (finalState !== "completed") {
      throw new Error(
        `UNEXPECTED_JOB_STATE_${finalState}`
      );
    }

    if (finalJob.attemptsMade !== 2) {
      throw new Error(
        `EXPECTED_TWO_ATTEMPTS_FOUND_${finalJob.attemptsMade}`
      );
    }

    const runs = await prisma.generationRun.findMany({
      where: {
        idempotencyKey
      },
      include: {
        post: true
      }
    });

    if (runs.length !== 1) {
      throw new Error(
        `EXPECTED_ONE_RUN_FOUND_${runs.length}`
      );
    }

    const run = runs[0];

    if (run.status !== "COMPLETED") {
      throw new Error(
        `UNEXPECTED_RUN_STATUS_${run.status}`
      );
    }

    if (run.attemptCount !== 2) {
      throw new Error(
        `EXPECTED_ATTEMPT_COUNT_2_FOUND_${run.attemptCount}`
      );
    }

    if (!run.post) {
      throw new Error("POST_NOT_CREATED");
    }

    if (
      result.runId !== run.id ||
      result.postId !== run.post.id
    ) {
      throw new Error("RESULT_DATABASE_MISMATCH");
    }

    const postCount = await prisma.post.count({
      where: {
        generationRunId: run.id
      }
    });

    if (postCount !== 1) {
      throw new Error(
        `EXPECTED_ONE_POST_FOUND_${postCount}`
      );
    }

    if (researchAttempts !== 2) {
      throw new Error(
        `EXPECTED_TWO_RESEARCH_ATTEMPTS_FOUND_${researchAttempts}`
      );
    }

    console.log("\n[TEST PASSED] End-to-end retry", {
      bullmqState: finalState,
      bullmqAttempts: finalJob.attemptsMade,
      researchAttempts,
      generationRunId: run.id,
      generationStatus: run.status,
      generationAttemptCount: run.attemptCount,
      postId: run.post.id,
      postCount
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

    await prisma.$disconnect();
  }
}

main().catch(error => {
  console.error("[TEST FAILED]", error);
  process.exitCode = 1;
});