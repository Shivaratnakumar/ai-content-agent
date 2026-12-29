import "dotenv/config";

import { registerDailySchedules } from "./jobs/content.scheduler";
import { contentQueue } from "./jobs/content.queue";
import { prisma } from "./config/prisma";

async function main() {
  try {
    await registerDailySchedules();

    console.log("Daily schedules registered successfully");
  } catch (error) {
    console.error("Scheduler registration failed:", error);
    process.exitCode = 1;
  } finally {
    await contentQueue.close();
    await prisma.$disconnect();
  }
}

void main();