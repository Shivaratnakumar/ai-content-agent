import { classifyJobError } from "../jobs/job-error-classifier";

const cases = [
  {
    error: new Error("Connection error."),
    expected: true
  },
  {
    error: new Error("TOPIC_NOT_FOUND"),
    expected: false
  },
  {
    error: new Error("GENERATION_ALREADY_IN_PROGRESS"),
    expected: false
  },
  {
    error: Object.assign(
      new Error("Service unavailable"),
      { status: 503 }
    ),
    expected: true
  },
  {
    error: Object.assign(
      new Error("Invalid API key"),
      { status: 401 }
    ),
    expected: false
  }
];

for (const testCase of cases) {
  const result = classifyJobError(
    testCase.error
  );

  if (result.retryable !== testCase.expected) {
    throw new Error(
      `Unexpected classification: ${testCase.error.message}`
    );
  }

  console.log("[PASSED]", {
    message: testCase.error.message,
    retryable: result.retryable
  });
}