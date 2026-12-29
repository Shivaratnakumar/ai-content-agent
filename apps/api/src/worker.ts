import "dotenv/config";

import { createContentWorker } from "./jobs/content.worker";
import { prisma } from "./config/prisma";

const worker = createContentWorker();

console.log("AI Content Worker started");

async function shutdown() {
  await worker.close();
  await prisma.$disconnect();
  process.exit(0);
}

process.on("SIGINT", () => {
  void shutdown();
});

process.on("SIGTERM", () => {
  void shutdown();
});