export interface DatabaseHealth {
  connected: boolean;
  latencyMs: number;
}

export interface WorkerHealth {
  name?: string;
  status?: string;
  schedulerActive: boolean;
  isProcessing: boolean;
  pollIntervalMs?: number;
  batchSize?: number;
  batchDelayMs?: number;
  concurrency?: number;
  maxAttempts?: number;
  cronExpression?: string;
  timeZone?: string;
  nextRunAt?: string | null;
  inactivityThresholdDays?: number;
  renewalThresholdMs?: number;
  pubSubConfigured?: boolean;
  lastRunAt: string | null;
  lastSuccessAt?: string | null;
  lastErrorAt?: string | null;
  lastError?: string | null;
  lastRunDurationMs?: number | null;
  lastRunResult: unknown;
}

export interface MemoryHealth {
  rssMb: number;
  heapUsedMb: number;
  heapTotalMb: number;
}

export interface HealthResponse {
  status: string;
  service: string;
  timestamp: string;
  uptime: number;
  environment: string;
  nodeVersion: string;
  database: DatabaseHealth;
  workers: Record<string, WorkerHealth>;
  memory: MemoryHealth;
}

export type HealthFetchResult =
  | {
      ok: true;
      data: HealthResponse;
      checkedAt: string;
    }
  | {
      ok: false;
      error: string;
      statusCode?: number;
      checkedAt: string;
    };

export const HEALTH_ENDPOINT = "https://api.relaymail.online/health";

export async function fetchServerHealth(): Promise<HealthFetchResult> {
  try {
    const response = await fetch(HEALTH_ENDPOINT, {
      cache: "no-store",
      headers: {
        Accept: "application/json",
      },
      signal: AbortSignal.timeout(8000),
    });

    const checkedAt = new Date().toISOString();

    if (!response.ok) {
      return {
        ok: false,
        error: `Health endpoint returned HTTP ${response.status} ${response.statusText}`.trim(),
        statusCode: response.status,
        checkedAt,
      };
    }

    const data = (await response.json()) as HealthResponse;

    if (!data || typeof data !== "object" || !data.service || !data.database || !data.memory) {
      return {
        ok: false,
        error: "Received an unexpected payload shape from the health endpoint.",
        checkedAt,
      };
    }

    return {
      ok: true,
      data,
      checkedAt,
    };
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to reach health endpoint.";
    return {
      ok: false,
      error: message,
      checkedAt: new Date().toISOString(),
    };
  }
}

export function formatUptime(totalSeconds: number): string {
  if (!Number.isFinite(totalSeconds) || totalSeconds < 0) return "0s";

  const seconds = Math.floor(totalSeconds);
  const days = Math.floor(seconds / 86400);
  const hours = Math.floor((seconds % 86400) / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const secs = seconds % 60;

  const parts: string[] = [];
  if (days > 0) parts.push(`${days}d`);
  if (hours > 0) parts.push(`${hours}h`);
  if (minutes > 0) parts.push(`${minutes}m`);
  if (secs > 0 || parts.length === 0) parts.push(`${secs}s`);

  return parts.slice(0, 3).join(" ");
}

export function formatInterval(ms: number): string {
  if (!Number.isFinite(ms) || ms < 0) return "—";
  if (ms < 1000) return `${ms}ms`;

  const seconds = ms / 1000;
  if (seconds < 60) {
    return Number.isInteger(seconds) ? `${seconds}s` : `${seconds.toFixed(1)}s`;
  }

  const minutes = seconds / 60;
  if (minutes < 60) {
    return Number.isInteger(minutes) ? `${minutes}m` : `${minutes.toFixed(1)}m`;
  }

  const hours = minutes / 60;
  if (hours < 24) {
    return Number.isInteger(hours) ? `${hours}h` : `${hours.toFixed(1)}h`;
  }

  const days = hours / 24;
  return Number.isInteger(days) ? `${days}d` : `${days.toFixed(1)}d`;
}

export function formatDurationMs(ms: number | null | undefined): string {
  if (ms === null || ms === undefined || !Number.isFinite(ms)) return "—";
  if (ms < 1000) return `${ms.toFixed(0)} ms`;
  return `${(ms / 1000).toFixed(2)} s`;
}

export function formatTimestamp(iso: string | null | undefined): string {
  if (!iso) return "Never";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
    timeZone: "UTC",
    timeZoneName: "short",
  });
}

export function formatLastRunResult(result: unknown): string {
  if (result === null || result === undefined) return "None";
  if (typeof result === "string" || typeof result === "number" || typeof result === "boolean") {
    return String(result);
  }
  try {
    return JSON.stringify(result);
  } catch {
    return "Unavailable";
  }
}
