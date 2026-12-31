import {
  clearAuthSession,
  loadAuthSession,
  saveAuthSession,
  type StoredAuthSession,
  type StoredUserProfile,
} from "@/lib/secure-storage";
import type { DatabaseHealth, MemoryHealth, WorkerHealth } from "@/lib/health";

export const RELAY_API_BASE =
  process.env.NEXT_PUBLIC_RELAY_API_URL?.trim() ||
  "https://api.relaymail.online";

export interface GoogleAccountInfo {
  id: string;
  googleEmail: string;
  displayName: string | null;
  avatarUrl: string | null;
  isActive: boolean;
  connectedAt: string;
}

export interface UserProfileResponse extends StoredUserProfile {
  createdAt?: string;
  googleAccounts?: GoogleAccountInfo[];
}

export interface StaffStatsResponse {
  users?: {
    totalUsers?: number;
    verifiedUsers?: number;
    staffUsers?: number;
    [key: string]: unknown;
  };
  sessions?: {
    activeSessions?: number;
    inactiveOver60DaysSessions?: number;
    revokedSessions?: number;
    expiredSessions?: number;
    cleanupEligibleRevokedOrExpired?: number;
    pushEnabledActiveSessions?: number;
    [key: string]: unknown;
  };
  gmailAccounts?:
    | number
    | {
        total?: number;
        totalAccounts?: number;
        connected?: number;
        active?: number;
        activeAccounts?: number;
        [key: string]: unknown;
      };
  database?: DatabaseHealth & Record<string, unknown>;
  workers?: Record<string, WorkerHealth>;
  gmailScheduler?: {
    totalCalls?: number;
    deduplicatedCalls?: number;
    rateLimitedCalls?: number;
    concurrency?: number;
    [key: string]: unknown;
  };
  system?: {
    uptime?: number;
    environment?: string;
    nodeVersion?: string;
    memory?: MemoryHealth;
    timestamp?: string;
    [key: string]: unknown;
  };
  [key: string]: unknown;
}

export type WorkerRunTarget =
  | "session-expiration"
  | "snooze"
  | "watch-renewal"
  | "all";

export class RelayApiError extends Error {
  status: number;
  code?: string;

  constructor(message: string, status: number, code?: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export function buildGoogleLoginUrl(webRedirectUrl: string): string {
  const params = new URLSearchParams({
    web: "true",
    webRedirectUrl,
  });
  return `${RELAY_API_BASE}/auth/google/login?${params.toString()}`;
}

export function parseOAuthCallbackParams(
  searchParams: URLSearchParams
): { session?: StoredAuthSession; error?: string } {
  const error =
    searchParams.get("error") || searchParams.get("error_description");
  if (error) {
    return { error };
  }

  const accessToken = searchParams.get("accessToken");
  const refreshToken = searchParams.get("refreshToken");
  const userId = searchParams.get("userId") || "";
  const email = searchParams.get("email") || "";
  const isStaffParam = searchParams.get("isStaff");
  const sessionId = searchParams.get("sessionId") || undefined;

  if (!accessToken || !refreshToken) {
    return {};
  }

  return {
    session: {
      accessToken,
      refreshToken,
      userId,
      email,
      isStaff: isStaffParam === "true" || isStaffParam === "1",
      sessionId,
      syncedAt: new Date().toISOString(),
    },
  };
}

async function tryRefreshSession(
  current: StoredAuthSession
): Promise<StoredAuthSession | null> {
  if (!current.refreshToken) return null;

  try {
    const res = await fetch(`${RELAY_API_BASE}/auth/refresh`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({ refreshToken: current.refreshToken }),
    });

    if (!res.ok) {
      clearAuthSession();
      return null;
    }

    const data = (await res.json()) as {
      accessToken?: string;
      refreshToken?: string;
      sessionId?: string;
    };

    if (!data.accessToken) {
      clearAuthSession();
      return null;
    }

    const updated: StoredAuthSession = {
      ...current,
      accessToken: data.accessToken,
      refreshToken: data.refreshToken || current.refreshToken,
      sessionId: data.sessionId || current.sessionId,
      syncedAt: new Date().toISOString(),
    };

    await saveAuthSession(updated);
    return updated;
  } catch {
    return null;
  }
}

async function syncHeaderAccessToken(
  res: Response,
  session: StoredAuthSession
): Promise<StoredAuthSession> {
  const freshToken = res.headers.get("x-access-token");
  if (!freshToken || freshToken === session.accessToken) {
    return session;
  }

  const updated: StoredAuthSession = {
    ...session,
    accessToken: freshToken,
    syncedAt: new Date().toISOString(),
  };
  await saveAuthSession(updated);
  return updated;
}

export async function relayFetch<T>(
  path: string,
  init: RequestInit = {}
): Promise<T> {
  const session = await loadAuthSession();
  if (!session?.accessToken) {
    throw new RelayApiError("Not authenticated.", 401);
  }

  const execute = (token: string) =>
    fetch(`${RELAY_API_BASE}${path}`, {
      ...init,
      headers: {
        Accept: "application/json",
        ...(init.body ? { "Content-Type": "application/json" } : {}),
        ...(init.headers || {}),
        Authorization: `Bearer ${token}`,
      },
    });

  let response = await execute(session.accessToken);
  let activeSession = await syncHeaderAccessToken(response, session);

  if (response.status === 401) {
    const refreshed = await tryRefreshSession(activeSession);
    if (!refreshed) {
      throw new RelayApiError("Session expired. Please sign in again.", 401);
    }
    activeSession = refreshed;
    response = await execute(activeSession.accessToken);
    activeSession = await syncHeaderAccessToken(response, activeSession);
  }

  if (!response.ok) {
    let message = `Request failed (${response.status})`;
    let code: string | undefined;
    try {
      const errJson = (await response.json()) as {
        message?: string;
        error?: string;
        code?: string;
      };
      message = errJson.message || errJson.error || message;
      code = errJson.code;
    } catch {
      // ignore non-JSON error body
    }

    if (response.status === 401) {
      clearAuthSession();
    }
    throw new RelayApiError(message, response.status, code);
  }

  return (await response.json()) as T;
}

export async function fetchAndSyncProfile(): Promise<UserProfileResponse> {
  const profile = await relayFetch<UserProfileResponse>("/auth/profile");
  const current = await loadAuthSession();
  if (current) {
    await saveAuthSession({
      ...current,
      userId: profile.id || current.userId,
      email: profile.email || current.email,
      isStaff: Boolean(profile.isStaff),
      profile: {
        id: profile.id,
        email: profile.email,
        username: profile.username,
        displayName: profile.displayName,
        avatarUrl: profile.avatarUrl,
        isVerified: profile.isVerified,
        isStaff: Boolean(profile.isStaff),
        badges: profile.badges,
      },
      syncedAt: new Date().toISOString(),
    });
  }
  return profile;
}

export async function logoutRelaySession(): Promise<void> {
  const session = await loadAuthSession();
  if (session?.accessToken) {
    try {
      await fetch(`${RELAY_API_BASE}/auth/logout`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${session.accessToken}`,
          Accept: "application/json",
        },
      });
    } catch {
      // Clear local session regardless of network errors
    }
  }
  clearAuthSession();
}

export function fetchStaffStats(): Promise<StaffStatsResponse> {
  return relayFetch<StaffStatsResponse>("/staff/stats");
}

export function runStaffWorker(
  workerName: WorkerRunTarget
): Promise<Record<string, unknown>> {
  return relayFetch<Record<string, unknown>>(
    `/staff/workers/${encodeURIComponent(workerName)}/run`,
    { method: "POST" }
  );
}

export function cleanupStaffSessions(
  includeInactive60Days: boolean
): Promise<Record<string, unknown>> {
  const query = includeInactive60Days ? "?includeInactive60Days=true" : "";
  return relayFetch<Record<string, unknown>>(`/staff/sessions/cleanup${query}`, {
    method: "DELETE",
  });
}
