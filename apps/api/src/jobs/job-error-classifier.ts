export interface ClassifiedJobError {
  retryable: boolean;
  reason: string;
}

export function classifyJobError(
  error: unknown
): ClassifiedJobError {
  if (!(error instanceof Error)) {
    return {
      retryable: false,
      reason: "UNKNOWN_ERROR"
    };
  }

  const errorName = error.name;
  const message = error.message;

  // OpenAI connection failures
  if (
    errorName === "APIConnectionError" ||
    errorName === "APIConnectionTimeoutError"
  ) {
    return {
      retryable: true,
      reason: "TRANSIENT_CONNECTION_FAILURE"
    };
  }

  // The connection error previously observed in our logs
  if (message === "Connection error.") {
    return {
      retryable: true,
      reason: "CONNECTION_FAILURE"
    };
  }

  // HTTP status-based classification
  const status = (
    error as Error & { status?: number }
  ).status;

  if (
    status === 408 ||
    status === 409 ||
    status === 429 ||
    (typeof status === "number" && status >= 500)
  ) {
    return {
      retryable: true,
      reason: `RETRYABLE_HTTP_${status}`
    };
  }

  // Known permanent application errors
  const permanentErrors = new Set([
    "TOPIC_NOT_FOUND",
    "TOPIC_INACTIVE",
    "INVALID_SCHEDULED_EXECUTION_CONTEXT",
    "GENERATION_ALREADY_IN_PROGRESS",
    "GENERATION_OWNERSHIP_LOST",
    "COMPLETED_GENERATION_NOT_FOUND",
    "GENERATION_LEASE_NOT_ACTIVE",
    "GENERATION_TOPIC_MISMATCH",
    "UNSUPPORTED_GENERATION_STATUS",
    "COMPLETED_RUN_WITHOUT_POST",
    "GENERATION_LEGACY_LEASE_MISSING",
    "GENERATION_LEASE_WAIT_TIMEOUT"
  ]);

  if (permanentErrors.has(message)) {
    return {
      retryable: false,
      reason: message
    };
  }

  return {
    retryable: false,
    reason: "NON_RETRYABLE_ERROR"
  };
}