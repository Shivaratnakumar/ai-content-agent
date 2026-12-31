import "dotenv/config";

import { randomUUID } from "node:crypto";

import { prisma } from "../config/prisma";
import { reserveGeneration } from "../modules/agents/generation-reservation.service";

async function main() {
  // 1. Find an active topic
  const topic = await prisma.topic.findFirst({
    where: { isActive: true }
  });

  if (!topic) {
    throw new Error("NO_ACTIVE_TOPIC_FOUND");
  }

  // Unique test key prevents interference with real schedules.
  const testId = randomUUID();

  const context = {
    jobId: `test-concurrent-${testId}`,
    triggerType: "SCHEDULED" as const,
    scheduledDate: "2099-01-01",
    idempotencyKey: `test:daily:${topic.id}:${testId}`
  };

  console.log("[TEST] Starting concurrent reservations", {
    topicId: topic.id,
    idempotencyKey: context.idempotencyKey
  });

  try {
    // 2. Simulate two workers starting together
    const results = await Promise.all([
      reserveGeneration(topic.id, context),
      reserveGeneration(topic.id, context)
    ]);

    console.log("[TEST] Reservation results", results);

    // 3. Verify only one worker can execute
    const executeCount = results.filter(
      result => result.action === "EXECUTE"
    ).length;

    const inProgressCount = results.filter(
      result => result.action === "IN_PROGRESS"
    ).length;

    if (executeCount !== 1) {
      throw new Error(
        `EXPECTED_ONE_EXECUTE_FOUND_${executeCount}`
      );
    }

    if (inProgressCount !== 1) {
      throw new Error(
        `EXPECTED_ONE_IN_PROGRESS_FOUND_${inProgressCount}`
      );
    }

    // 4. Verify only one DB record exists
    const runs = await prisma.generationRun.findMany({
      where: {
        idempotencyKey: context.idempotencyKey
      }
    });

    if (runs.length !== 1) {
      throw new Error(
        `EXPECTED_ONE_RUN_FOUND_${runs.length}`
      );
    }

    if (runs[0].attemptCount !== 1) {
      throw new Error("UNEXPECTED_ATTEMPT_COUNT");
    }

    console.log("[TEST PASSED] Concurrent reservation", {
      executeCount,
      inProgressCount,
      generationRunCount: runs.length,
      attemptCount: runs[0].attemptCount
    });

  } finally {
    // 5. Clean up only this test's temporary record
    await prisma.generationRun.deleteMany({
      where: {
        idempotencyKey: context.idempotencyKey,
        status: "RUNNING",
        post: { is: null }
      }
    });

    console.log("[TEST] Temporary test data cleaned up");
  }
}

main()
  .catch(error => {
    console.error("[TEST FAILED]", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });