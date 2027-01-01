export const GENERATION_LEASE = {
  durationMs: 120_000,
  heartbeatIntervalMs: 30_000
} as const;

export function getLeaseExpiry(): Date {
  return new Date(
    Date.now() + GENERATION_LEASE.durationMs
  );
}