import "dotenv/config";

import { prisma } from "../config/prisma";
import { runContentAgent } from "../modules/agents/content-agent";

const RUN_ID = "5d2d2c44-2693-4e58-ac2c-3760d83a4b20";

async function main() {
  // 1. Retrieve the completed generation
  const existing = await prisma.generationRun.findUnique({
    where: { id: RUN_ID },
    include: { post: true }
  });

  if (!existing) {
    throw new Error("GENERATION_RUN_NOT_FOUND");
  }

  if (existing.status !== "COMPLETED" || !existing.post) {
    throw new Error("RUN_IS_NOT_COMPLETED");
  }

  if (
    !existing.jobId ||
    !existing.scheduledDate ||
    !existing.idempotencyKey
  ) {
    throw new Error("MISSING_SCHEDULED_METADATA");
  }

  const originalPostId = existing.post.id;
  const originalAttemptCount = existing.attemptCount;

  console.log("[TEST] Original generation", {
    runId: existing.id,
    postId: originalPostId,
    attemptCount: originalAttemptCount
  });

  // 2. Execute using the same scheduled context
  const result = await runContentAgent(
    existing.topicId,
    {
      jobId: existing.jobId,
      triggerType: "SCHEDULED",
      scheduledDate: existing.scheduledDate,
      idempotencyKey: existing.idempotencyKey
    }
  );

  // 3. Verify the returned IDs
  if (result.runId !== existing.id) {
    throw new Error("DUPLICATE_RUN_CREATED");
  }

  if (result.post.id !== originalPostId) {
    throw new Error("DUPLICATE_POST_CREATED");
  }

  // 4. Verify database state
  const updated = await prisma.generationRun.findUniqueOrThrow({
    where: { id: RUN_ID },
    include: { post: true }
  });

  if (updated.attemptCount !== originalAttemptCount) {
    throw new Error("ATTEMPT_COUNT_CHANGED");
  }

  const postCount = await prisma.post.count({
    where: { generationRunId: RUN_ID }
  });

  if (postCount !== 1) {
    throw new Error(`EXPECTED_ONE_POST_FOUND_${postCount}`);
  }

  console.log("[TEST PASSED] Completed-run reuse", {
    sameRunId: true,
    samePostId: true,
    attemptCountUnchanged: true,
    postCount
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