import "dotenv/config";

import { contentQueue } from "../jobs/content.queue";

async function main() {
  try {
    const delayedJobs = await contentQueue.getDelayed(
      0,
      20
    );

    for (const job of delayedJobs) {
      console.log({
        id: job.id,
        name: job.name,
        attempts: job.opts.attempts,
        backoff: job.opts.backoff,
        delay: job.delay
      });
    }
  } finally {
    await contentQueue.close();
  }
}

void main();