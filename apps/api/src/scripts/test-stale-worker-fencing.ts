import "dotenv/config";

import { randomUUID } from "node:crypto";

import { prisma } from "../config/prisma";

import {
  reserveGeneration
} from "../modules/agents/generation-reservation.service";

async function main() {
  const topic = await prisma.topic.findFirst({
    where: { isActive: true }
  });

  if (!topic) {
    throw new Error("NO_ACTIVE_TOPIC_FOUND");
  }

  const testId = randomUUID();

  const context = {
    triggerType: "SCHEDULED" as const,
    jobId: `fencing-test-${testId}`,
    scheduledDate: "2099-01-01",
    idempotencyKey: `test:fencing:${testId}`
  };

  let runId: string | undefined;

  try {
    // Worker A reserves the generation.
    const first = await reserveGeneration(
      topic.id,
      context
    );

    if (first.action !== "EXECUTE") {
      throw new Error("INITIAL_RESERVATION_FAILED");
    }

    runId = first.runId;

    const original = await prisma.generationRun.findUniqueOrThrow({
      where: { id: runId }
    });

    const staleAttemptVersion = original.attemptCount;

    if (staleAttemptVersion !== 1) {
      throw new Error("UNEXPECTED_INITIAL_ATTEMPT");
    }

    console.log("[TEST] Worker A reserved", {
      runId,
      attemptVersion: staleAttemptVersion
    });

    // Simulate Worker A's lease expiring.
    await prisma.generationRun.update({
      where: { id: runId },
      data: {
        leaseExpiresAt: new Date(Date.now() - 1000)
      }
    });

    // Worker B reclaims the same generation.
    const second = await reserveGeneration(
      topic.id,
      context
    );

    if (
      second.action !== "EXECUTE" ||
      second.runId !== runId
    ) {
      throw new Error("WORKER_B_RECLAIM_FAILED");
    }

    const current = await prisma.generationRun.findUniqueOrThrow({
      where: { id: runId }
    });

    if (current.attemptCount !== 2) {
      throw new Error("ATTEMPT_VERSION_NOT_INCREMENTED");
    }

    console.log("[TEST] Worker B reclaimed", {
      runId,
      attemptVersion: current.attemptCount
    });

    // Worker A attempts to complete the run.
    // This mirrors the ownership guard used by the agent.
    const staleUpdate = await prisma.generationRun.updateMany({
      where: {
        id: runId,
        status: "RUNNING",
        attemptCount: staleAttemptVersion,
        leaseExpiresAt: {
          gt: new Date()
        }
      },
      data: {
        status: "COMPLETED",
        completedAt: new Date(),
        leaseExpiresAt: null
      }
    });

    if (staleUpdate.count !== 0) {
      throw new Error("STALE_WORKER_MODIFIED_GENERATION");
    }

    console.log("[TEST PASSED] Stale completion rejected");

    // Verify that a stale attempt cannot create a post
    // inside the same guarded transaction.
    let rejected = false;

    try {
      await prisma.$transaction(async tx => {
        const claimed = await tx.generationRun.updateMany({
          where: {
            id: runId!,
            status: "RUNNING",
            attemptCount: staleAttemptVersion,
            leaseExpiresAt: {
              gt: new Date()
            }
          },
          data: {
            status: "COMPLETED",
            completedAt: new Date(),
            leaseExpiresAt: null
          }
        });

        if (claimed.count !== 1) {
          throw new Error("GENERATION_OWNERSHIP_LOST");
        }

        // In the real agent, post.create() follows here.
        // This branch must never execute for a stale worker.
        throw new Error("STALE_WORKER_REACHED_POST_CREATION");
      });
    } catch (error) {
      if (
        error instanceof Error &&
        error.message === "GENERATION_OWNERSHIP_LOST"
      ) {
        rejected = true;
      } else {
        throw error;
      }
    }

    if (!rejected) {
      throw new Error("STALE_TRANSACTION_NOT_REJECTED");
    }

    const postCount = await prisma.post.count({
      where: { generationRunId: runId }
    });

    if (postCount !== 0) {
      throw new Error("UNEXPECTED_POST_CREATED");
    }

    const finalRun = await prisma.generationRun.findUniqueOrThrow({
      where: { id: runId }
    });

    if (
      finalRun.status !== "RUNNING" ||
      finalRun.attemptCount !== 2
    ) {
      throw new Error("CURRENT_OWNER_STATE_CORRUPTED");
    }

    console.log("[TEST PASSED] Stale-worker fencing", {
      staleUpdateCount: staleUpdate.count,
      staleTransactionRejected: rejected,
      currentAttemptVersion: finalRun.attemptCount,
      currentStatus: finalRun.status,
      postCount
    });

  } finally {
    if (runId) {
      await prisma.generationRun.deleteMany({
        where: {
          id: runId,
          post: { is: null }
        }
      });
    }

    await prisma.$disconnect();
  }
}

main().catch(error => {
  console.error("[TEST FAILED]", error);
  process.exitCode = 1;
});