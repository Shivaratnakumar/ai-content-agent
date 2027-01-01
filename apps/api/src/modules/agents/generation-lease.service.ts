import { prisma } from "../../config/prisma";

import {
  GENERATION_LEASE,
  getLeaseExpiry
} from "./generation-lease.config";

export async function renewGenerationLease(
  runId: string,
  attemptVersion: number
): Promise<boolean> {
  const now = new Date();

  const updated = await prisma.generationRun.updateMany({
    where: {
      id: runId,
      status: "RUNNING",
      attemptCount: attemptVersion,
      leaseExpiresAt: {
        gt: now
      }
    },
    data: {
      leaseExpiresAt: getLeaseExpiry()
    }
  });

  return updated.count === 1;
}

export function startGenerationHeartbeat(
  runId: string,
  attemptVersion: number
) {
  let stopped = false;
  let lostOwnership = false;
  let inFlight = false;

  const timer = setInterval(async () => {
    if (stopped || inFlight || lostOwnership) {
      return;
    }

    inFlight = true;

    try {
      const renewed = await renewGenerationLease(
        runId,
        attemptVersion
      );

      if (!renewed) {
        lostOwnership = true;

        console.error("[LEASE] Ownership lost", {
          runId,
          attemptVersion
        });
      }
    } catch (error) {
      console.error("[LEASE] Renewal failed", {
        runId,
        attemptVersion,
        error
      });

      // Treat an uncertain renewal as unsafe.
      lostOwnership = true;
    } finally {
      inFlight = false;
    }
  }, GENERATION_LEASE.heartbeatIntervalMs);

  timer.unref();

  return {
    hasOwnership: () => !lostOwnership,

    async stop() {
      stopped = true;
      clearInterval(timer);

      // Wait for any ongoing renewal before finalizing.
      while (inFlight) {
        await new Promise(resolve =>
          setTimeout(resolve, 10)
        );
      }
    }
  };
}