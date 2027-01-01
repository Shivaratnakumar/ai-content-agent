import { contentQueue } from "./content.queue";
import { prisma } from "../config/prisma";

const DAILY_CRON = "0 9 * * *";
const TIMEZONE = "Asia/Kolkata";

const SCHEDULER_PREFIX = "daily-content-";

const SCHEDULED_JOB_OPTIONS = {
  attempts: 3,

  backoff: {
    type: "exponential" as const,
    delay: 30_000
  },

  removeOnComplete: 100,
  removeOnFail: 100
};

export async function registerDailySchedules() {
  // 1. Retrieve active topics
  const activeTopics = await prisma.topic.findMany({
    where: {
      isActive: true
    },
    select: {
      id: true,
      name: true
    }
  });

  // 2. Build expected scheduler identifiers
  const activeSchedulerKeys = new Set(
    activeTopics.map(
      topic => `${SCHEDULER_PREFIX}${topic.id}`
    )
  );

  // 3. Retrieve existing schedulers
  const existingSchedulers =
    await contentQueue.getJobSchedulers();

  // 4. Remove schedulers for inactive/deleted topics
  for (const scheduler of existingSchedulers) {
    const schedulerKey = scheduler.key;

    if (!schedulerKey.startsWith(SCHEDULER_PREFIX)) {
      continue;
    }

    if (!activeSchedulerKeys.has(schedulerKey)) {
      await contentQueue.removeJobScheduler(
        schedulerKey
      );

      console.log(
        `[SCHEDULER] Removed inactive schedule: ${schedulerKey}`
      );
    }
  }

  // 5. Create or update schedules for active topics
  for (const topic of activeTopics) {
    const schedulerKey =
      `${SCHEDULER_PREFIX}${topic.id}`;

    await contentQueue.upsertJobScheduler(
      schedulerKey,
      {
        pattern: DAILY_CRON,
        tz: TIMEZONE
      },
      {
        name: "generate-content",

        data: {
          topicId: topic.id
        },

        opts: SCHEDULED_JOB_OPTIONS
      }
    );

    console.log("[SCHEDULER] Registered", {
      topic: topic.name,
      schedulerKey,
      pattern: DAILY_CRON,
      timezone: TIMEZONE,
      attempts: SCHEDULED_JOB_OPTIONS.attempts,
      backoff: SCHEDULED_JOB_OPTIONS.backoff
    });
  }

  console.log("[SCHEDULER] Synchronization completed", {
    activeTopics: activeTopics.length
  });
}