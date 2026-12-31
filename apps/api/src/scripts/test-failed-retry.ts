import "dotenv/config";

import { prisma } from "../config/prisma";
import { runContentAgent } from "../modules/agents/content-agent";

const FAILED_RUN_ID =
  "5d2d2c44-2693-4e58-ac2c-3760d83a4b20";

async function main() {
  const run = await prisma.generationRun.findUnique({
    where: {
      id: FAILED_RUN_ID
    },
    include: {
      post: true
    }
  });

  if (!run) {
    throw new Error("GENERATION_RUN_NOT_FOUND");
  }

  if (run.status !== "FAILED") {
    throw new Error(
      `Expected FAILED run, found ${run.status}`
    );
  }

  if (run.triggerType !== "SCHEDULED") {
    throw new Error("NOT_A_SCHEDULED_RUN");
  }

  if (
    !run.jobId ||
    !run.scheduledDate ||
    !run.idempotencyKey
  ) {
    throw new Error("MISSING_EXECUTION_METADATA");
  }

  if (run.post) {
    throw new Error(
      "FAILED_RUN_ALREADY_HAS_POST"
    );
  }

  console.log("[TEST] Original run", {
    runId: run.id,
    status: run.status,
    attemptCount: run.attemptCount,
    scheduledDate: run.scheduledDate
  });

  const result = await runContentAgent(
    run.topicId,
    {
      jobId: run.jobId,
      triggerType: "SCHEDULED",
      scheduledDate: run.scheduledDate,
      idempotencyKey: run.idempotencyKey
    }
  );

  console.log("[TEST] Retry result", {
    runId: result.runId,
    postId: result.post.id,
    status: result.status,
    reviewPassed: result.reviewPassed
  });

  const updated = await prisma.generationRun.findUnique({
    where: {
      id: FAILED_RUN_ID
    },
    include: {
      post: true
    }
  });

  console.log("[TEST] Database state", {
    runId: updated?.id,
    status: updated?.status,
    attemptCount: updated?.attemptCount,
    postId: updated?.post?.id
  });
}

main()
  .catch(error => {
    console.error("[TEST] Failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
