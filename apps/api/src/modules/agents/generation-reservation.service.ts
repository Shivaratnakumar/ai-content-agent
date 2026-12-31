import { Prisma } from "@prisma/client";
import { prisma } from "../../config/prisma";

import type {
  AgentExecutionContext
} from "./agent-execution.types";

export type ReservationResult =
  | {
      action: "EXECUTE";
      runId: string;
    }
  | {
      action: "REUSE";
      runId: string;
    }
  | {
      action: "IN_PROGRESS";
      runId: string;
    };

export async function reserveGeneration(
  topicId: string,
  context: AgentExecutionContext
): Promise<ReservationResult> {

  // Manual executions do not use daily idempotency.
  if (
    context.triggerType === "MANUAL" ||
    !context.idempotencyKey
  ) {
    const run = await prisma.generationRun.create({
      data: {
        topicId,
        jobId: context.jobId,
        triggerType: "MANUAL",
        status: "RUNNING",
        attemptCount: 1,
        lastAttemptAt: new Date()
      }
    });

    return {
      action: "EXECUTE",
      runId: run.id
    };
  }

  // Try to reserve the daily generation key.
  try {
    const run = await prisma.generationRun.create({
      data: {
        topicId,
        jobId: context.jobId,
        triggerType: "SCHEDULED",
        scheduledDate: context.scheduledDate,
        idempotencyKey: context.idempotencyKey,
        status: "RUNNING",
        attemptCount: 1,
        lastAttemptAt: new Date()
      }
    });

    return {
      action: "EXECUTE",
      runId: run.id
    };

  } catch (error) {

    if (
      !(error instanceof Prisma.PrismaClientKnownRequestError) ||
      error.code !== "P2002"
    ) {
      throw error;
    }
  }

  // The daily key already exists.
  const existing = await prisma.generationRun.findUnique({
    where: {
      idempotencyKey: context.idempotencyKey
    },
    include: {
      post: true
    }
  });

  if (!existing) {
    throw new Error("GENERATION_RESERVATION_NOT_FOUND");
  }

  // Already completed successfully.
  if (existing.status === "COMPLETED") {
    if (!existing.post) {
      throw new Error("COMPLETED_RUN_WITHOUT_POST");
    }

    return {
      action: "REUSE",
      runId: existing.id
    };
  }

  // Another worker may still be executing.
  if (existing.status === "RUNNING") {
    return {
      action: "IN_PROGRESS",
      runId: existing.id
    };
  }

  // Retry only an explicitly FAILED run.
  const claimed = await prisma.generationRun.updateMany({
    where: {
      id: existing.id,
      status: "FAILED"
    },
    data: {
      status: "RUNNING",
      errorMessage: null,
      completedAt: null,
      jobId: context.jobId,
      attemptCount: {
        increment: 1
      },
      lastAttemptAt: new Date()
    }
  });

  if (claimed.count === 1) {
    return {
      action: "EXECUTE",
      runId: existing.id
    };
  }

  // Another worker changed the state first.
  return {
    action: "IN_PROGRESS",
    runId: existing.id
  };
}