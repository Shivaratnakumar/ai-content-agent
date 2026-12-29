import { Queue } from "bullmq";
import { queueRedisOptions } from "../config/redis";

export interface ContentJobData {
  topicId: string;
}

export interface ContentJobResult {
  runId: string;
  postId: string;
  reviewPassed: boolean;
}

export const CONTENT_QUEUE_NAME = "content-generation";

export const contentQueue = new Queue<
  ContentJobData,
  ContentJobResult
>(CONTENT_QUEUE_NAME, {
  connection: queueRedisOptions,
  defaultJobOptions: {
    attempts: 1,
    removeOnComplete: 100,
    removeOnFail: 100
  }
});