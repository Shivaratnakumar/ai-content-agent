import { Prisma } from "@prisma/client";
import { prisma } from "../../config/prisma";

import type {
  AgentExecutionContext
} from "./agent-execution.types";

import {
  getLeaseExpiry
} from "./generation-lease.config";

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

  // Manual executions use independent generation runs.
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
        lastAttemptAt: new Date(),
        leaseExpiresAt: getLeaseExpiry()
      }
    });

    return {
      action: "EXECUTE",
      runId: run.id
    };
  }

  // Attempt to create the scheduled generation.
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
        lastAttemptAt: new Date(),
        leaseExpiresAt: getLeaseExpiry()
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

  // Existing generation with the same idempotency key.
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

  if (existing.topicId !== topicId) {
    throw new Error("GENERATION_TOPIC_MISMATCH");
  }

  // Completed generation: reuse its existing post.
  if (existing.status === "COMPLETED") {
    if (!existing.post) {
      throw new Error("COMPLETED_RUN_WITHOUT_POST");
    }

    return {
      action: "REUSE",
      runId: existing.id
    };
  }

  // A FAILED generation may be retried.
  if (existing.status === "FAILED") {
    const claimed = await prisma.generationRun.updateMany({
      where: {
        id: existing.id,
        status: "FAILED",
        attemptCount: existing.attemptCount
      },
      data: {
        status: "RUNNING",
        errorMessage: null,
        completedAt: null,
        jobId: context.jobId,
        attemptCount: {
          increment: 1
        },
        lastAttemptAt: new Date(),
        leaseExpiresAt: getLeaseExpiry()
      }
    });

    return {
      action: claimed.count === 1
        ? "EXECUTE"
        : "IN_PROGRESS",
      runId: existing.id
    };
  }

  // RUNNING generations require lease validation.
  if (existing.status === "RUNNING") {

    // Legacy runs without leases are not reclaimed automatically.
    if (!existing.leaseExpiresAt) {
      return {
        action: "IN_PROGRESS",
        runId: existing.id
      };
    }

    const now = new Date();

    // Another worker still holds a valid lease.
    if (existing.leaseExpiresAt > now) {
      return {
        action: "IN_PROGRESS",
        runId: existing.id
      };
    }

    // The lease has expired. Attempt atomic recovery.
    const claimed = await prisma.generationRun.updateMany({
      where: {
        id: existing.id,
        status: "RUNNING",
        attemptCount: existing.attemptCount,
        leaseExpiresAt: {
          lte: now
        }
      },
      data: {
        attemptCount: {
          increment: 1
        },
        jobId: context.jobId,
        lastAttemptAt: new Date(),
        leaseExpiresAt: getLeaseExpiry(),
        errorMessage: null,
        completedAt: null
      }
    });

    if (claimed.count === 1) {
      console.log("[LEASE] Expired generation reclaimed", {
        runId: existing.id,
        previousAttempt: existing.attemptCount,
        newAttempt: existing.attemptCount + 1
      });

      return {
        action: "EXECUTE",
        runId: existing.id
      };
    }

    return {
      action: "IN_PROGRESS",
      runId: existing.id
    };
  }

  throw new Error(
    `UNSUPPORTED_GENERATION_STATUS_${existing.status}`
  );
}