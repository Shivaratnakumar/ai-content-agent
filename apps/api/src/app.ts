import express from "express";
import { postRouter } from "./modules/posts/post.routes";
import { topicRouter } from "./modules/topics/topic.routes";
import { agentRouter } from "./modules/agents/agent.routes";
import { contentJobRouter } from "./jobs/content-job.routes";

export const app = express();

app.use(express.json({ limit: "16kb" }));

app.get("/health", (_req, res) => {
  res.json({
    status: "OK",
    service: "ai-content-agent"
  });
});

app.use("/api/posts", postRouter);
app.use("/api/topics", topicRouter);
app.use("/api/agents", agentRouter);
app.use("/api/content-jobs", contentJobRouter);
