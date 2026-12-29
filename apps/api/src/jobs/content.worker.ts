import { Worker } from "bullmq";

import {
  CONTENT_QUEUE_NAME,
  type ContentJobData,
  type ContentJobResult
} from "./content.queue";

import { workerRedisOptions } from "../config/redis";

import { runContentAgent } from "../modules/agents/content-agent";

export function createContentWorker() {
  const worker = new Worker<
    ContentJobData,
    ContentJobResult
  >(
    CONTENT_QUEUE_NAME,

    async job => {
      console.log(`Processing job: ${job.id}`);

      const result = await runContentAgent(
        job.data.topicId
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

  return worker;
}