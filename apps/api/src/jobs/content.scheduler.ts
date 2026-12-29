import { contentQueue } from "./content.queue";
import { prisma } from "../config/prisma";

const DAILY_CRON = "0 9 * * *";
const TIMEZONE = "Asia/Kolkata";

const SCHEDULER_PREFIX = "daily-content-";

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

  // 2. Build expected scheduler IDs
  const activeSchedulerIds = new Set(
    activeTopics.map(
      topic => `${SCHEDULER_PREFIX}${topic.id}`
    )
  );

  // 3. Retrieve existing BullMQ schedulers
  const existingSchedulers =
    await contentQueue.getJobSchedulers();

  // 4. Remove schedules for inactive/deleted topics
  for (const scheduler of existingSchedulers) {
    const schedulerId = scheduler.id;

    // Skip entries without a valid scheduler ID
    if (typeof schedulerId !== "string") {
        console.warn(
        "Skipping scheduler with missing ID:",
            scheduler
            );
            continue;
        }

        const isContentScheduler =
        schedulerId.startsWith(SCHEDULER_PREFIX);

        const isActive =
        activeSchedulerIds.has(schedulerId);

        if (isContentScheduler && !isActive) {
            await contentQueue.removeJobScheduler(
            schedulerId
            );

            console.log(
                `Removed inactive scheduler: ${schedulerId}`
                );
        }
    }

  // 5. Register or update schedules for active topics
  for (const topic of activeTopics) {
    const schedulerId =
      `${SCHEDULER_PREFIX}${topic.id}`;

    await contentQueue.upsertJobScheduler(
      schedulerId,
      {
        pattern: DAILY_CRON,
        tz: TIMEZONE
      },
      {
        name: "generate-content",
        data: {
          topicId: topic.id
        },
        opts: {
          attempts: 1,
          removeOnComplete: 100,
          removeOnFail: 100
        }
      }
    );

    console.log(
      `Registered daily schedule for: ${topic.name}`
    );
  }

  console.log(
    `Schedule synchronization completed. Active topics: ${activeTopics.length}`
  );
}