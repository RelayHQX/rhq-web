"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { HugeiconsIcon, type IconSvgElement } from "@hugeicons/react";
import {
  Activity01Icon,
  AlertCircleIcon,
  ArrowLeft01Icon,
  Cancel01Icon,
  CheckmarkCircle02Icon,
  CpuChargeIcon,
  Delete02Icon,
  Key01Icon,
  LockIcon,
  Logout01Icon,
  Mail01Icon,
  PlayIcon,
  RefreshIcon,
  ServerStack01Icon,
  Settings02Icon,
  UserGroupIcon,
  UserShield01Icon,
} from "@hugeicons/core-free-icons";
import {
  cleanupStaffSessions,
  fetchAndSyncProfile,
  fetchStaffStats,
  logoutRelaySession,
  RelayApiError,
  runStaffWorker,
  type StaffStatsResponse,
  type WorkerRunTarget,
} from "@/lib/relay-api";
import {
  loadAuthSession,
  subscribeAuthSession,
  type StoredAuthSession,
} from "@/lib/secure-storage";
import { formatTimestamp, formatUptime } from "@/lib/health";

type AuthGateState = "loading" | "denied" | "authorized";

interface MetricRowProps {
  label: string;
  value: string | number;
  muted?: boolean;
}

function MetricRow({ label, value, muted = false }: MetricRowProps) {
  return (
    <div className="flex items-center justify-between gap-4 py-2 text-sm">
      <span className="text-neutral-400">{label}</span>
      <span
        className={`font-mono ${
          muted ? "text-neutral-500" : "text-white font-medium"
        }`}
      >
        {value}
      </span>
    </div>
  );
}

interface CardHeaderProps {
  icon: IconSvgElement;
  title: string;
  badge?: string;
}

function CardHeader({ icon, title, badge }: CardHeaderProps) {
  return (
    <div className="flex items-center justify-between gap-3 pb-3 border-b border-white/10">
      <div className="flex items-center gap-2.5">
        <div className="w-8 h-8 rounded-lg bg-white/10 border border-white/10 flex items-center justify-center">
          <HugeiconsIcon icon={icon} size={16} className="text-white" />
        </div>
        <h2 className="text-sm font-medium text-white">{title}</h2>
      </div>
      {badge && (
        <span className="text-xs font-mono text-neutral-400">{badge}</span>
      )}
    </div>
  );
}

function formatNumber(val: unknown): string {
  if (typeof val === "number" && Number.isFinite(val)) {
    return val.toLocaleString("en-US");
  }
  return "—";
}

function getGmailAccountsCount(
  gmailAccounts: StaffStatsResponse["gmailAccounts"]
): { total: string; active?: string } {
  if (typeof gmailAccounts === "number") {
    return { total: formatNumber(gmailAccounts) };
  }
  if (gmailAccounts && typeof gmailAccounts === "object") {
    const totalVal =
      gmailAccounts.total ??
      gmailAccounts.totalAccounts ??
      gmailAccounts.connected;
    const activeVal = gmailAccounts.active ?? gmailAccounts.activeAccounts;
    return {
      total: formatNumber(totalVal),
      active: activeVal !== undefined ? formatNumber(activeVal) : undefined,
    };
  }
  return { total: "—" };
}

function formatActionFeedback(
  prefix: string,
  payload: Record<string, unknown>
): string {
  const keys = Object.keys(payload);
  if (keys.length === 0) return `${prefix} completed.`;
  try {
    return `${prefix}: ${JSON.stringify(payload)}`;
  } catch {
    return `${prefix} completed.`;
  }
}

export function AdminDashboard() {
  const [gate, setGate] = useState<AuthGateState>("loading");
  const [session, setSession] = useState<StoredAuthSession | null>(null);
  const [stats, setStats] = useState<StaffStatsResponse | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [runningWorker, setRunningWorker] = useState<WorkerRunTarget | null>(
    null
  );
  const [cleaningMode, setCleaningMode] = useState<"purge" | "expire" | null>(
    null
  );
  const [confirmExpireIdle, setConfirmExpireIdle] = useState(false);
  const [feedback, setFeedback] = useState<{
    tone: "success" | "error";
    message: string;
  } | null>(null);

  const fetchDashboardState = useCallback(async () => {
    const stored = await loadAuthSession();
    if (!stored?.accessToken) {
      return {
        gate: "denied" as const,
        session: null,
        stats: null,
        error: null as string | null,
      };
    }

    try {
      await fetchAndSyncProfile();
      const freshSession = await loadAuthSession();
      if (!freshSession?.isStaff) {
        return {
          gate: "denied" as const,
          session: freshSession,
          stats: null,
          error: null as string | null,
        };
      }

      const staffStats = await fetchStaffStats();
      return {
        gate: "authorized" as const,
        session: freshSession,
        stats: staffStats,
        error: null as string | null,
      };
    } catch (err) {
      if (
        err instanceof RelayApiError &&
        (err.status === 401 || err.status === 403)
      ) {
        return {
          gate: "denied" as const,
          session: null,
          stats: null,
          error: null as string | null,
        };
      }

      const fallbackSession = await loadAuthSession();
      if (fallbackSession?.isStaff) {
        return {
          gate: "authorized" as const,
          session: fallbackSession,
          stats: null,
          error:
            err instanceof Error
              ? err.message
              : "Failed to load staff metrics.",
        };
      }

      return {
        gate: "denied" as const,
        session: null,
        stats: null,
        error: null as string | null,
      };
    }
  }, []);

  const refreshDashboard = useCallback(async () => {
    setIsRefreshing(true);
    const next = await fetchDashboardState();
    setSession(next.session);
    if (next.stats !== null) {
      setStats(next.stats);
    }
    setGate(next.gate);
    if (next.error) {
      setFeedback({ tone: "error", message: next.error });
    }
    setIsRefreshing(false);
  }, [fetchDashboardState]);

  useEffect(() => {
    let cancelled = false;

    void fetchDashboardState().then((next) => {
      if (cancelled) return;
      setSession(next.session);
      setStats(next.stats);
      setGate(next.gate);
      if (next.error) {
        setFeedback({ tone: "error", message: next.error });
      }
    });

    const unsubscribe = subscribeAuthSession(() => {
      void loadAuthSession().then((next) => {
        if (cancelled) return;
        if (!next || !next.isStaff) {
          setSession(next);
          setStats(null);
          setGate("denied");
        }
      });
    });

    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, [fetchDashboardState]);

  async function handleRunWorker(target: WorkerRunTarget, label: string) {
    setRunningWorker(target);
    setFeedback(null);
    try {
      const result = await runStaffWorker(target);
      setFeedback({
        tone: "success",
        message: formatActionFeedback(`${label} worker executed`, result),
      });
      await refreshDashboard();
    } catch (err) {
      setFeedback({
        tone: "error",
        message:
          err instanceof Error
            ? err.message
            : `Failed to run ${label} worker.`,
      });
    } finally {
      setRunningWorker(null);
    }
  }

  async function handleCleanup(includeInactive60Days: boolean) {
    setCleaningMode(includeInactive60Days ? "expire" : "purge");
    setConfirmExpireIdle(false);
    setFeedback(null);
    try {
      const result = await cleanupStaffSessions(includeInactive60Days);
      setFeedback({
        tone: "success",
        message: formatActionFeedback(
          includeInactive60Days
            ? "Expired idle & purged sessions"
            : "Purged revoked/expired sessions",
          result
        ),
      });
      await refreshDashboard();
    } catch (err) {
      setFeedback({
        tone: "error",
        message:
          err instanceof Error ? err.message : "Session cleanup failed.",
      });
    } finally {
      setCleaningMode(null);
    }
  }

  async function handleSignOut() {
    await logoutRelaySession();
    setSession(null);
    setStats(null);
    setGate("denied");
  }

  if (gate === "loading") {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-24 rounded-2xl bg-white/6 border border-white/10" />
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="h-44 rounded-2xl bg-white/4 border border-white/10" />
          <div className="h-44 rounded-2xl bg-white/4 border border-white/10" />
          <div className="h-44 rounded-2xl bg-white/4 border border-white/10" />
        </div>
        <div className="h-48 rounded-2xl bg-white/4 border border-white/10" />
      </div>
    );
  }

  if (gate === "denied") {
    return (
      <div className="max-w-lg mx-auto py-12">
        <div className="rounded-2xl bg-white/4 border border-white/10 p-6 sm:p-8 text-center space-y-4">
          <div className="w-11 h-11 rounded-xl bg-white/8 border border-white/10 flex items-center justify-center mx-auto">
            <HugeiconsIcon
              icon={LockIcon}
              size={20}
              className="text-neutral-300"
            />
          </div>
          <div className="space-y-1.5">
            <h1 className="text-lg font-semibold text-white">
              Restricted Access
            </h1>
            <p className="text-sm text-neutral-400">
              An authorized staff session is required to view this page.
            </p>
          </div>
          <div className="pt-2">
            <Link
              href="/"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-full text-xs font-medium text-white bg-white/10 hover:bg-white/15 border border-white/10 transition-colors"
            >
              <HugeiconsIcon icon={ArrowLeft01Icon} size={14} />
              <span>Back to Home</span>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const gmailInfo = getGmailAccountsCount(stats?.gmailAccounts);
  const workerEntries = Object.entries(stats?.workers ?? {});
  const systemMemory = stats?.system?.memory;

  return (
    <div className="space-y-6">
      {/* Staff Identity & Controls Bar */}
      <div className="rounded-2xl bg-white/6 backdrop-blur-xl border border-white/10 p-5 sm:p-6 shadow-2xl">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-xl bg-emerald-500/10 border border-emerald-500/25 flex items-center justify-center shrink-0">
              <HugeiconsIcon
                icon={UserShield01Icon}
                size={21}
                className="text-emerald-400"
              />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-lg sm:text-xl font-semibold tracking-tight text-white">
                  {session?.profile?.displayName || "Staff Console"}
                </h1>
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-mono uppercase bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                  Staff
                </span>
              </div>
              <p className="text-xs text-neutral-400 font-mono mt-1">
                {session?.email} · Synced {formatTimestamp(session?.syncedAt)}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void refreshDashboard()}
              disabled={isRefreshing}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-full text-xs font-medium text-white bg-white/10 hover:bg-white/20 border border-white/10 transition-all active:scale-95 disabled:opacity-50 cursor-pointer"
            >
              <HugeiconsIcon
                icon={RefreshIcon}
                size={14}
                className={isRefreshing ? "animate-spin" : ""}
              />
              <span>{isRefreshing ? "Refreshing..." : "Refresh"}</span>
            </button>

            <button
              type="button"
              onClick={() => void handleSignOut()}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-full text-xs font-medium text-neutral-300 hover:text-white bg-white/5 hover:bg-white/10 border border-white/10 transition-all active:scale-95 cursor-pointer"
            >
              <HugeiconsIcon icon={Logout01Icon} size={14} />
              <span>Sign out</span>
            </button>
          </div>
        </div>
      </div>

      {/* Action Feedback Banner */}
      {feedback && (
        <div
          className={`rounded-2xl px-4 py-3 border flex items-start justify-between gap-3 text-xs ${
            feedback.tone === "success"
              ? "bg-emerald-500/10 border-emerald-500/20 text-emerald-300"
              : "bg-red-500/10 border-red-500/20 text-red-300"
          }`}
        >
          <div className="flex items-start gap-2.5 min-w-0">
            <HugeiconsIcon
              icon={
                feedback.tone === "success"
                  ? CheckmarkCircle02Icon
                  : AlertCircleIcon
              }
              size={16}
              className="shrink-0 mt-0.5"
            />
            <span className="font-mono break-all leading-relaxed">
              {feedback.message}
            </span>
          </div>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            aria-label="Dismiss notification"
            className="p-1 rounded-full hover:bg-white/10 transition-colors cursor-pointer shrink-0"
          >
            <HugeiconsIcon icon={Cancel01Icon} size={14} />
          </button>
        </div>
      )}

      {/* Primary KPI Grid: Users, Sessions, Gmail & DB */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <section className="rounded-2xl bg-white/4 border border-white/10 p-5 space-y-2">
          <CardHeader icon={UserGroupIcon} title="Users" />
          <div className="divide-y divide-white/10">
            <MetricRow
              label="Total Users"
              value={formatNumber(stats?.users?.totalUsers)}
            />
            <MetricRow
              label="Verified Users"
              value={formatNumber(stats?.users?.verifiedUsers)}
            />
            <MetricRow
              label="Staff Users"
              value={formatNumber(stats?.users?.staffUsers)}
            />
          </div>
        </section>

        <section className="rounded-2xl bg-white/4 border border-white/10 p-5 space-y-2">
          <CardHeader icon={Key01Icon} title="Sessions" />
          <div className="divide-y divide-white/10">
            <MetricRow
              label="Active"
              value={formatNumber(stats?.sessions?.activeSessions)}
            />
            <MetricRow
              label="Push-Enabled"
              value={formatNumber(stats?.sessions?.pushEnabledActiveSessions)}
            />
            <MetricRow
              label="Inactive (>60d)"
              value={formatNumber(stats?.sessions?.inactiveOver60DaysSessions)}
            />
            <MetricRow
              label="Cleanup Eligible"
              value={formatNumber(
                stats?.sessions?.cleanupEligibleRevokedOrExpired
              )}
            />
            <MetricRow
              label="Revoked / Expired"
              value={`${formatNumber(stats?.sessions?.revokedSessions)} / ${formatNumber(
                stats?.sessions?.expiredSessions
              )}`}
              muted
            />
          </div>
        </section>

        <section className="rounded-2xl bg-white/4 border border-white/10 p-5 space-y-2">
          <CardHeader icon={Mail01Icon} title="Gmail & Database" />
          <div className="divide-y divide-white/10">
            <MetricRow label="Connected Accounts" value={gmailInfo.total} />
            {gmailInfo.active !== undefined && (
              <MetricRow label="Active Accounts" value={gmailInfo.active} />
            )}
            <MetricRow
              label="Database"
              value={
                stats?.database?.connected === undefined
                  ? "—"
                  : stats.database.connected
                    ? "Connected"
                    : "Disconnected"
              }
            />
            <MetricRow
              label="DB Latency"
              value={
                typeof stats?.database?.latencyMs === "number"
                  ? `${stats.database.latencyMs.toFixed(2)} ms`
                  : "—"
              }
            />
          </div>
        </section>
      </div>

      {/* Operations: Run Workers & Session Cleanup */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <section className="rounded-2xl bg-white/4 border border-white/10 p-5 space-y-4">
          <CardHeader icon={PlayIcon} title="Run Workers On Demand" />
          <div className="grid grid-cols-2 gap-2.5">
            {(
              [
                { id: "snooze", label: "Snooze" },
                { id: "session-expiration", label: "Session Expiration" },
                { id: "watch-renewal", label: "Watch Renewal" },
                { id: "all", label: "Run All Workers" },
              ] as const
            ).map((item) => {
              const isRunning = runningWorker === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  disabled={runningWorker !== null}
                  onClick={() => void handleRunWorker(item.id, item.label)}
                  className={`inline-flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl text-xs font-medium border transition-all active:scale-95 disabled:opacity-50 cursor-pointer ${
                    item.id === "all"
                      ? "bg-white text-black border-white hover:bg-neutral-200"
                      : "bg-white/8 hover:bg-white/14 text-white border-white/10"
                  }`}
                >
                  <HugeiconsIcon
                    icon={isRunning ? RefreshIcon : PlayIcon}
                    size={13}
                    className={isRunning ? "animate-spin" : ""}
                  />
                  <span>{isRunning ? "Running..." : item.label}</span>
                </button>
              );
            })}
          </div>
        </section>

        <section className="rounded-2xl bg-white/4 border border-white/10 p-5 space-y-4">
          <CardHeader icon={Delete02Icon} title="Session Cleanup" />
          <div className="space-y-2.5">
            <button
              type="button"
              disabled={cleaningMode !== null}
              onClick={() => void handleCleanup(false)}
              className="w-full inline-flex items-center justify-between px-4 py-2.5 rounded-xl text-xs font-medium text-white bg-white/8 hover:bg-white/14 border border-white/10 transition-colors disabled:opacity-50 cursor-pointer"
            >
              <span>
                {cleaningMode === "purge"
                  ? "Purging dead sessions..."
                  : "Purge Revoked & Expired Sessions"}
              </span>
              <HugeiconsIcon icon={Delete02Icon} size={14} />
            </button>

            {confirmExpireIdle ? (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={cleaningMode !== null}
                  onClick={() => void handleCleanup(true)}
                  className="flex-1 inline-flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl text-xs font-medium bg-red-500/20 hover:bg-red-500/30 text-red-300 border border-red-500/30 transition-colors cursor-pointer"
                >
                  <span>Confirm Expire 60d Idle + Purge</span>
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmExpireIdle(false)}
                  className="px-3.5 py-2.5 rounded-xl text-xs text-neutral-400 hover:text-white bg-white/5 border border-white/10 transition-colors cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <button
                type="button"
                disabled={cleaningMode !== null}
                onClick={() => setConfirmExpireIdle(true)}
                className="w-full inline-flex items-center justify-between px-4 py-2.5 rounded-xl text-xs font-medium text-amber-300 bg-amber-500/10 hover:bg-amber-500/15 border border-amber-500/20 transition-colors disabled:opacity-50 cursor-pointer"
              >
                <span>
                  {cleaningMode === "expire"
                    ? "Running 60d idle sweep..."
                    : "Expire 60d Idle Sessions & Purge"}
                </span>
                <HugeiconsIcon icon={AlertCircleIcon} size={14} />
              </button>
            )}
          </div>
        </section>
      </div>

      {/* Gmail Scheduler & System Diagnostics */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <section className="rounded-2xl bg-white/4 border border-white/10 p-5 space-y-2">
          <CardHeader icon={Activity01Icon} title="Gmail Scheduler" />
          <div className="divide-y divide-white/10">
            <MetricRow
              label="Total Calls"
              value={formatNumber(stats?.gmailScheduler?.totalCalls)}
            />
            <MetricRow
              label="Deduplicated Calls"
              value={formatNumber(stats?.gmailScheduler?.deduplicatedCalls)}
            />
            <MetricRow
              label="Rate-Limited Calls"
              value={formatNumber(stats?.gmailScheduler?.rateLimitedCalls)}
            />
            <MetricRow
              label="Concurrency"
              value={formatNumber(stats?.gmailScheduler?.concurrency)}
            />
          </div>
        </section>

        <section className="rounded-2xl bg-white/4 border border-white/10 p-5 space-y-2">
          <CardHeader
            icon={systemMemory ? CpuChargeIcon : ServerStack01Icon}
            title="System & Memory"
          />
          <div className="divide-y divide-white/10">
            <MetricRow
              label="Uptime"
              value={
                typeof stats?.system?.uptime === "number"
                  ? formatUptime(stats.system.uptime)
                  : "—"
              }
            />
            <MetricRow
              label="Environment / Node"
              value={`${stats?.system?.environment ?? "—"} · ${
                stats?.system?.nodeVersion ?? "—"
              }`}
            />
            <MetricRow
              label="RSS Memory"
              value={
                typeof systemMemory?.rssMb === "number"
                  ? `${systemMemory.rssMb.toFixed(2)} MB`
                  : "—"
              }
            />
            <MetricRow
              label="Heap Used / Total"
              value={
                typeof systemMemory?.heapUsedMb === "number" &&
                typeof systemMemory?.heapTotalMb === "number"
                  ? `${systemMemory.heapUsedMb.toFixed(
                      2
                    )} / ${systemMemory.heapTotalMb.toFixed(2)} MB`
                  : "—"
              }
            />
          </div>
        </section>
      </div>

      {/* Workers Snapshot */}
      {workerEntries.length > 0 && (
        <section className="rounded-2xl bg-white/4 border border-white/10 p-5 space-y-3">
          <CardHeader
            icon={Settings02Icon}
            title="Workers Snapshot"
            badge={`${workerEntries.length} registered`}
          />
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {workerEntries.map(([id, worker]) => (
              <div
                key={id}
                className="rounded-xl bg-black/50 border border-white/10 p-3.5 space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-white font-mono">
                    {worker.name || id}
                  </span>
                  <span className="text-[11px] font-mono text-neutral-400">
                    {worker.status || (worker.schedulerActive ? "active" : "idle")}
                  </span>
                </div>
                <div className="text-[11px] text-neutral-500 font-mono space-y-0.5">
                  <div>Last run: {formatTimestamp(worker.lastRunAt)}</div>
                  <div>
                    Last success: {formatTimestamp(worker.lastSuccessAt)}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
