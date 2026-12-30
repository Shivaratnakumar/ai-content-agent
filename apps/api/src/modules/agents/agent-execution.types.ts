export interface AgentExecutionContext {
  jobId?: string;
  triggerType: "MANUAL" | "SCHEDULED";
  scheduledDate?: string;
  idempotencyKey?: string;
}