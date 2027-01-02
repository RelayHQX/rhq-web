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

export const RESERVED_BADGE_SLUGS = new Set([
  "staff",
  "relay_staff",
  "relay_team",
  "verified",
]);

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

export interface BadgeDefinition {
  id: string | null;
  slug: string;
  name: string;
  description?: string | null;
  color?: string | null;
  icon?: string | null;
  image?: boolean;
  iconUrl?: string | null;
  kind?: string;
  displayOrder?: number;
  isSystem?: boolean;
  isActive?: boolean;
  holderCount?: number | string;
  holdersCount?: number | string;
  userCount?: number | string;
  usersCount?: number | string;
  assignedCount?: number | string;
  totalHolders?: number | string;
  count?: number | string;
  _count?: { users?: number | string; holders?: number | string };
  metadata?: Record<string, unknown> | null;
  updatedAt?: string;
}

export interface BadgeCreatePayload {
  slug: string;
  name: string;
  description?: string;
  color?: string;
  icon?: string;
  image?: boolean;
  iconUrl?: string;
  displayOrder?: number;
  isActive?: boolean;
}

export interface BadgeHolderUser {
  id: string;
  email: string;
  username?: string;
  displayName?: string | null;
  avatarUrl?: string | null;
  isVerified?: boolean;
  isStaff?: boolean;
  badges?: string[];
  googleEmail?: string | null;
}

export interface UserBadgeLookupResult {
  user?: BadgeHolderUser;
  id?: string;
  email?: string;
  displayName?: string | null;
  badges?: string[];
  badgeDetails?: BadgeDefinition[];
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

/* -------------------------------------------------------------------------- */
/* Staff-Only Badges & Early Supporter APIs                                   */
/* -------------------------------------------------------------------------- */

function toFiniteNumber(val: unknown): number | undefined {
  if (typeof val === "number" && Number.isFinite(val)) return val;
  if (typeof val === "string" && val.trim() !== "") {
    const parsed = Number(val);
    if (Number.isFinite(parsed)) return parsed;
  }
  return undefined;
}

export function resolveBadgeHolderCount(badge: BadgeDefinition): number | undefined {
  const candidates = [
    badge.holderCount,
    badge.holdersCount,
    badge.userCount,
    badge.usersCount,
    badge.assignedCount,
    badge.totalHolders,
    badge.count,
    badge._count?.users,
    badge._count?.holders,
  ];
  for (const val of candidates) {
    const num = toFiniteNumber(val);
    if (num !== undefined) {
      return num;
    }
  }
  return undefined;
}

function extractPaginationMeta(
  obj: Record<string, unknown>,
  fallbackCount: number,
  page: number,
  limit: number
): { total: number; totalPages: number; hasMore: boolean } {
  const pagination = obj.pagination as Record<string, unknown> | undefined;
  const meta = obj.meta as Record<string, unknown> | undefined;

  const totalCandidates = [
    obj.total,
    obj.totalUsers,
    obj.totalBadges,
    obj.totalCount,
    obj.count,
    pagination?.total,
    meta?.total,
  ];

  let total: number | undefined;
  for (const val of totalCandidates) {
    const num = toFiniteNumber(val);
    if (num !== undefined) {
      total = num;
      break;
    }
  }

  const resolvedTotal = total ?? fallbackCount;
  const totalPages =
    toFiniteNumber(pagination?.totalPages ?? meta?.totalPages ?? obj.totalPages) ??
    Math.max(1, Math.ceil(resolvedTotal / Math.max(1, limit)));

  const hasMoreFlag =
    typeof obj.hasMore === "boolean"
      ? obj.hasMore
      : typeof pagination?.hasMore === "boolean"
        ? pagination.hasMore
        : page < totalPages || (total === undefined && fallbackCount >= limit);

  return { total: resolvedTotal, totalPages, hasMore: hasMoreFlag };
}

export async function fetchStaffBadges(options?: {
  page?: number;
  limit?: number;
  includeInactive?: boolean;
  search?: string;
}): Promise<{
  badges: BadgeDefinition[];
  total: number;
  totalPages: number;
  hasMore: boolean;
}> {
  const page = options?.page ?? 1;
  const limit = options?.limit ?? 10;
  const params = new URLSearchParams({
    page: String(page),
    limit: String(limit),
  });
  if (options?.includeInactive) params.set("includeInactive", "true");
  if (options?.search) params.set("search", options.search);

  const data = await relayFetch<
    | BadgeDefinition[]
    | {
        badges?: BadgeDefinition[];
        items?: BadgeDefinition[];
        data?: BadgeDefinition[];
        total?: number | string;
        holderCounts?: Record<string, number | string>;
      }
  >(`/staff/badges?${params.toString()}`);

  const rawList = Array.isArray(data)
    ? data
    : (data.badges ?? data.items ?? data.data ?? []);
  const holderCountsMap =
    !Array.isArray(data) && data.holderCounts ? data.holderCounts : undefined;

  const normalized = rawList.map((badge) => {
    const fromMap = toFiniteNumber(holderCountsMap?.[badge.slug]);
    const resolved = fromMap ?? resolveBadgeHolderCount(badge);
    return {
      ...badge,
      holderCount: resolved,
    };
  });

  if (Array.isArray(data)) {
    return {
      badges: normalized,
      total: normalized.length,
      totalPages: 1,
      hasMore: normalized.length >= limit,
    };
  }

  const meta = extractPaginationMeta(
    data as Record<string, unknown>,
    normalized.length,
    page,
    limit
  );

  return {
    badges: normalized,
    total: meta.total,
    totalPages: meta.totalPages,
    hasMore: meta.hasMore,
  };
}

export function createStaffBadge(
  payload: BadgeCreatePayload
): Promise<BadgeDefinition | { badge: BadgeDefinition }> {
  return relayFetch<BadgeDefinition | { badge: BadgeDefinition }>(
    "/staff/badges",
    {
      method: "POST",
      body: JSON.stringify(payload),
    }
  );
}

export function updateStaffBadge(
  slugOrId: string,
  payload: Partial<BadgeCreatePayload>
): Promise<BadgeDefinition | { badge: BadgeDefinition }> {
  return relayFetch<BadgeDefinition | { badge: BadgeDefinition }>(
    `/staff/badges/${encodeURIComponent(slugOrId)}`,
    {
      method: "PATCH",
      body: JSON.stringify(payload),
    }
  );
}

export function deleteStaffBadge(
  slugOrId: string,
  removeFromUsers = true
): Promise<Record<string, unknown>> {
  const query = removeFromUsers ? "" : "?removeFromUsers=false";
  return relayFetch<Record<string, unknown>>(
    `/staff/badges/${encodeURIComponent(slugOrId)}${query}`,
    { method: "DELETE" }
  );
}

export async function fetchBadgeHolders(
  slugOrId: string,
  page = 1,
  limit = 10
): Promise<{
  users: BadgeHolderUser[];
  total: number;
  totalPages: number;
  hasMore: boolean;
}> {
  const params = new URLSearchParams({
    page: String(page),
    limit: String(limit),
  });
  const data = await relayFetch<
    | BadgeHolderUser[]
    | {
        users?: BadgeHolderUser[];
        items?: BadgeHolderUser[];
        data?: BadgeHolderUser[];
        total?: number | string;
      }
  >(`/staff/badges/${encodeURIComponent(slugOrId)}/users?${params.toString()}`);

  if (Array.isArray(data)) {
    return {
      users: data,
      total: data.length,
      totalPages: 1,
      hasMore: data.length >= limit,
    };
  }

  const users = data.users ?? data.items ?? data.data ?? [];
  const meta = extractPaginationMeta(
    data as Record<string, unknown>,
    users.length,
    page,
    limit
  );
  return {
    users,
    total: meta.total,
    totalPages: meta.totalPages,
    hasMore: meta.hasMore,
  };
}

export function assignBadgeUsers(
  slugOrId: string,
  payload: { emails?: string[]; userIds?: string[] }
): Promise<Record<string, unknown>> {
  return relayFetch<Record<string, unknown>>(
    `/staff/badges/${encodeURIComponent(slugOrId)}/assign`,
    {
      method: "POST",
      body: JSON.stringify(payload),
    }
  );
}

export function revokeBadgeUsers(
  slugOrId: string,
  payload: { emails?: string[]; userIds?: string[] }
): Promise<Record<string, unknown>> {
  return relayFetch<Record<string, unknown>>(
    `/staff/badges/${encodeURIComponent(slugOrId)}/revoke`,
    {
      method: "POST",
      body: JSON.stringify(payload),
    }
  );
}

export function lookupUserBadges(params: {
  email?: string;
  userId?: string;
}): Promise<UserBadgeLookupResult> {
  const query = new URLSearchParams();
  if (params.email?.trim()) query.set("email", params.email.trim());
  if (params.userId?.trim()) query.set("userId", params.userId.trim());
  return relayFetch<UserBadgeLookupResult>(
    `/staff/badges/user/lookup?${query.toString()}`
  );
}
