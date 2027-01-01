import "dotenv/config";

import { randomUUID } from "node:crypto";

import { prisma } from "../config/prisma";

import {
  reserveGeneration
} from "../modules/agents/generation-reservation.service";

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

  const context = {
    triggerType: "SCHEDULED" as const,
    jobId: `test-lease-${testId}`,
    scheduledDate: "2099-01-01",
    idempotencyKey: `test:lease:${testId}`
  };

  try {
    const first = await reserveGeneration(
      topic.id,
      context
    );

    if (first.action !== "EXECUTE") {
      throw new Error("INITIAL_RESERVATION_FAILED");
    }

    const firstRun =
      await prisma.generationRun.findUniqueOrThrow({
        where: {
          id: first.runId
        }
      });

    if (
      firstRun.status !== "RUNNING" ||
      firstRun.attemptCount !== 1 ||
      !firstRun.leaseExpiresAt
    ) {
      throw new Error("INVALID_INITIAL_LEASE");
    }

    console.log("[TEST] Initial reservation", {
      runId: firstRun.id,
      attemptCount: firstRun.attemptCount,
      leaseExpiresAt: firstRun.leaseExpiresAt
    });

    // Simulate an abandoned lease in this isolated test record.
    await prisma.generationRun.update({
      where: {
        id: first.runId
      },
      data: {
        leaseExpiresAt: new Date(
          Date.now() - 60_000
        )
      }
    });

    const recovered = await reserveGeneration(
      topic.id,
      context
    );

    if (recovered.action !== "EXECUTE") {
      throw new Error("EXPIRED_LEASE_NOT_RECLAIMED");
    }

    if (recovered.runId !== first.runId) {
      throw new Error("DUPLICATE_GENERATION_RUN");
    }

    const updated =
      await prisma.generationRun.findUniqueOrThrow({
        where: {
          id: first.runId
        }
      });

    if (
      updated.status !== "RUNNING" ||
      updated.attemptCount !== 2 ||
      !updated.leaseExpiresAt ||
      updated.leaseExpiresAt <= new Date()
    ) {
      throw new Error("INVALID_RECOVERED_LEASE");
    }

    const runCount = await prisma.generationRun.count({
      where: {
        idempotencyKey: context.idempotencyKey
      }
    });

    if (runCount !== 1) {
      throw new Error("DUPLICATE_RUN_CREATED");
    }

    console.log("[TEST PASSED] Expired lease recovery", {
      sameRunId: true,
      attemptCount: updated.attemptCount,
      status: updated.status,
      runCount
    });

  } finally {
    await prisma.generationRun.deleteMany({
      where: {
        idempotencyKey: context.idempotencyKey,
        post: {
          is: null
        }
      }
    });

    await prisma.$disconnect();
  }
}

main().catch(error => {
  console.error("[TEST FAILED]", error);
  process.exitCode = 1;
});