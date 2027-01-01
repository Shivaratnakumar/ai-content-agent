import "dotenv/config";

import { contentQueue } from "../jobs/content.queue";

async function main() {
  try {
    const schedulers =
      await contentQueue.getJobSchedulers();

    const dailySchedulers = schedulers.filter(
      scheduler =>
        scheduler.key.startsWith("daily-content-")
    );

    if (dailySchedulers.length === 0) {
      throw new Error("NO_DAILY_SCHEDULERS_FOUND");
    }

    for (const scheduler of dailySchedulers) {
      const options = scheduler.template?.opts;

      console.log("[TEST] Scheduler", {
        key: scheduler.key,
        attempts: options?.attempts,
        backoff: options?.backoff,
        pattern: scheduler.pattern,
        timezone: scheduler.tz
      });

      if (options?.attempts !== 3) {
        throw new Error("INVALID_ATTEMPTS_CONFIGURATION");
      }

      const backoff = options?.backoff;

      if (
        !backoff ||
        typeof backoff !== "object" ||
        backoff.type !== "exponential" ||
        backoff.delay !== 30000
      ) {
        throw new Error("INVALID_BACKOFF_CONFIGURATION");
      }

      if (
        scheduler.pattern !== "0 9 * * *" ||
        scheduler.tz !== "Asia/Kolkata"
      ) {
        throw new Error("INVALID_SCHEDULE_CONFIGURATION");
      }
    }

    console.log(
      "[TEST PASSED] All daily schedulers have correct retry configuration"
    );

  } finally {
    await contentQueue.close();
  }
}

main().catch(error => {
  console.error("[TEST FAILED]", error);
  process.exitCode = 1;
});