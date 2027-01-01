import "dotenv/config";

import { randomUUID } from "node:crypto";

import { prisma } from "../config/prisma";

import {
  reserveGeneration
} from "../modules/agents/generation-reservation.service";

import {
  runWithLeaseRecovery
} from "../jobs/lease-aware-execution";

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
    jobId: `early-redelivery-${testId}`,
    scheduledDate: "2099-01-01",
    idempotencyKey: `test:early-redelivery:${testId}`
  };

  // Create the original reservation.
  const first = await reserveGeneration(
    topic.id,
    context
  );

  if (first.action !== "EXECUTE") {
    throw new Error("INITIAL_RESERVATION_FAILED");
  }

  const original = await prisma.generationRun.findUniqueOrThrow({
    where: { id: first.runId }
  });

  if (
    original.status !== "RUNNING" ||
    original.attemptCount !== 1 ||
    !original.leaseExpiresAt ||
    original.leaseExpiresAt <= new Date()
  ) {
    throw new Error("INVALID_INITIAL_LEASE");
  }

  console.log("[TEST] Original reservation", {
    runId: original.id,
    attemptCount: original.attemptCount,
    leaseExpiresAt: original.leaseExpiresAt
  });

  // Simulate a second worker receiving the same job
  // while the original lease is still valid.
  const second = await reserveGeneration(
    topic.id,
    context
  );

  if (
    second.action !== "IN_PROGRESS" ||
    second.runId !== first.runId
  ) {
    throw new Error("VALID_LEASE_NOT_PROTECTED");
  }

  console.log("[TEST PASSED] Valid lease blocks duplicate execution");

  // Simulate an abandoned worker by shortening only
  // this test record's lease.
  await prisma.generationRun.update({
    where: { id: first.runId },
    data: {
      leaseExpiresAt: new Date(Date.now() + 5000)
    }
  });

  console.log("[TEST] Starting lease-aware recovery");

  // This calls the real agent after lease reclamation.
  const result = await runWithLeaseRecovery(
    topic.id,
    context
  );

  const recovered = await prisma.generationRun.findUniqueOrThrow({
    where: { id: first.runId },
    include: { post: true }
  });

  const runCount = await prisma.generationRun.count({
    where: { idempotencyKey: context.idempotencyKey }
  });

  const postCount = await prisma.post.count({
    where: { generationRunId: first.runId }
  });

  if (
    result.runId !== first.runId ||
    recovered.status !== "COMPLETED" ||
    recovered.attemptCount !== 2 ||
    recovered.leaseExpiresAt !== null ||
    !recovered.post ||
    runCount !== 1 ||
    postCount !== 1
  ) {
    throw new Error("EARLY_REDELIVERY_VERIFICATION_FAILED");
  }

  console.log("[TEST PASSED] Early redelivery recovery", {
    sameRunId: true,
    status: recovered.status,
    attemptCount: recovered.attemptCount,
    runCount,
    postCount,
    postId: recovered.post.id
  });
}

main()
  .catch(error => {
    console.error("[TEST FAILED]", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });