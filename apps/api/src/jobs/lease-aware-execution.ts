import { prisma } from "../config/prisma";

import { runContentAgent } from "../modules/agents/content-agent";

import type {
  AgentExecutionContext
} from "../modules/agents/agent-execution.types";

const MAX_LEASE_WAIT_MS = 180_000;
const POLL_INTERVAL_MS = 2_000;

function sleep(ms: number): Promise<void> {
  return new Promise(resolve => {
    setTimeout(resolve, ms);
  });
}

export async function runWithLeaseRecovery(
  topicId: string,
  context: AgentExecutionContext
) {
  const startedAt = Date.now();

  while (true) {
    try {
      return await runContentAgent(topicId, context);

    } catch (error) {
      if (
        !(error instanceof Error) ||
        error.message !== "GENERATION_ALREADY_IN_PROGRESS"
      ) {
        throw error;
      }

      if (
        context.triggerType !== "SCHEDULED" ||
        !context.idempotencyKey
      ) {
        throw error;
      }

      const run = await prisma.generationRun.findUnique({
        where: {
          idempotencyKey: context.idempotencyKey
        },
        select: {
          id: true,
          status: true,
          attemptCount: true,
          leaseExpiresAt: true
        }
      });

      if (!run) {
        throw new Error("GENERATION_RESERVATION_NOT_FOUND");
      }

      // A legacy RUNNING record without a lease cannot
      // be safely reclaimed automatically.
      if (
        run.status === "RUNNING" &&
        !run.leaseExpiresAt
      ) {
        throw new Error("GENERATION_LEGACY_LEASE_MISSING");
      }

      const elapsed = Date.now() - startedAt;

      if (elapsed >= MAX_LEASE_WAIT_MS) {
        throw new Error("GENERATION_LEASE_WAIT_TIMEOUT");
      }

      console.log("[LEASE] Waiting for ownership", {
        runId: run.id,
        status: run.status,
        attemptCount: run.attemptCount,
        leaseExpiresAt: run.leaseExpiresAt,
        elapsedMs: elapsed
      });

      // Retry reservation. If the lease expired,
      // reserveGeneration() can atomically reclaim it.
      await sleep(
        Math.min(
          POLL_INTERVAL_MS,
          MAX_LEASE_WAIT_MS - elapsed
        )
      );
    }
  }
}