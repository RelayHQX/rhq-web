"use client";

import { useState } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  Activity01Icon,
  AlarmClockIcon,
  AlertCircleIcon,
  CpuChargeIcon,
  Database02Icon,
  Delete02Icon,
  PlayIcon,
  RefreshIcon,
  RepeatIcon,
  ServerStack01Icon,
  Settings02Icon,
  UserRemove01Icon,
} from "@hugeicons/core-free-icons";
import { useAdminContext } from "@/components/admin-shell";
import { ConfirmModal } from "@/components/confirm-modal";
import {
  cleanupStaffSessions,
  runStaffWorker,
  type WorkerRunTarget,
} from "@/lib/relay-api";
import {
  formatDurationMs,
  formatInterval,
  formatLastRunResult,
  formatTimestamp,
  formatUptime,
  type WorkerHealth,
} from "@/lib/health";

function formatNumber(val: unknown): string {
  if (typeof val === "number" && Number.isFinite(val)) {
    return val.toLocaleString("en-US");
  }
  return "—";
}

function formatWorkerTitle(id: string): string {
  return id
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replace(/[-_]+/g, " ")
    .replace(/\b\w/g, (ch) => ch.toUpperCase());
}

function getWorkerIcon(id: string, name?: string) {
  const key = `${id} ${name ?? ""}`.toLowerCase();
  if (key.includes("snooze")) return AlarmClockIcon;
  if (key.includes("session") || key.includes("expir")) return UserRemove01Icon;
  if (key.includes("watch") || key.includes("renew")) return RepeatIcon;
  return Settings02Icon;
}

function getWorkerTarget(id: string): WorkerRunTarget | null {
  const key = id.toLowerCase();
  if (key.includes("snooze")) return "snooze";
  if (key.includes("session")) return "session-expiration";
  if (key.includes("watch")) return "watch-renewal";
  return null;
}

function formatActionFeedback(
  prefix: string,
  payload: Record<string, unknown>
): string {
  if (Object.keys(payload).length === 0) return `${prefix} completed.`;
  try {
    return `${prefix}: ${JSON.stringify(payload)}`;
  } catch {
    return `${prefix} completed.`;
  }
}

function WorkerDiagnosticCard({
  id,
  worker,
  isRunning,
  disabled,
  onRun,
}: {
  id: string;
  worker: WorkerHealth;
  isRunning: boolean;
  disabled: boolean;
  onRun: ((target: WorkerRunTarget, label: string) => void) | null;
}) {
  const icon = getWorkerIcon(id, worker.name);
  const target = getWorkerTarget(id);
  const title = formatWorkerTitle(id);

  return (
    <div className="rounded-3xl bg-white/4 border border-white/10 overflow-hidden">
      <div className="px-6 py-5 border-b border-white/10 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-white/10 border border-white/10 flex items-center justify-center">
            <HugeiconsIcon icon={icon} size={18} className="text-white" />
          </div>
          <div>
            <h3 className="text-base font-medium text-white">{title} Worker</h3>
            <p className="text-xs font-mono text-neutral-500">
              {worker.name || id}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <span
            className={`px-3 py-1 rounded-full text-xs font-medium border ${
              worker.schedulerActive
                ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/20"
                : "bg-white/5 text-neutral-400 border-white/10"
            }`}
          >
            {worker.status || (worker.schedulerActive ? "Active" : "Disabled")}
          </span>

          {target && onRun && (
            <button
              type="button"
              disabled={disabled}
              onClick={() => onRun(target, title)}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-medium text-white bg-white/10 hover:bg-white/20 border border-white/15 transition-colors disabled:opacity-50 cursor-pointer"
            >
              <HugeiconsIcon
                icon={isRunning ? RefreshIcon : PlayIcon}
                size={13}
                className={isRunning ? "animate-spin" : ""}
              />
              <span>{isRunning ? "Running..." : "Run"}</span>
            </button>
          )}
        </div>
      </div>

      <div className="px-6 py-4 grid grid-cols-2 sm:grid-cols-4 gap-4 border-b border-white/10 text-xs sm:text-sm">
        <div>
          <div className="text-neutral-500">Scheduler</div>
          <div className="font-mono text-white mt-0.5">
            {worker.schedulerActive ? "Active" : "Inactive"}
          </div>
        </div>
        <div>
          <div className="text-neutral-500">State</div>
          <div className="font-mono text-white mt-0.5">
            {worker.isProcessing ? "Processing" : "Idle"}
          </div>
        </div>
        {worker.pollIntervalMs !== undefined && (
          <div>
            <div className="text-neutral-500">Poll Interval</div>
            <div className="font-mono text-white mt-0.5">
              {formatInterval(worker.pollIntervalMs)}
            </div>
          </div>
        )}
        {worker.cronExpression !== undefined && (
          <div>
            <div className="text-neutral-500">Cron</div>
            <div className="font-mono text-white mt-0.5">
              {worker.cronExpression}
            </div>
          </div>
        )}
        {worker.batchSize !== undefined && (
          <div>
            <div className="text-neutral-500">Batch Size</div>
            <div className="font-mono text-white mt-0.5">
              {worker.batchSize}
            </div>
          </div>
        )}
        {worker.renewalThresholdMs !== undefined && (
          <div>
            <div className="text-neutral-500">Renewal Window</div>
            <div className="font-mono text-white mt-0.5">
              {formatInterval(worker.renewalThresholdMs)}
            </div>
          </div>
        )}
        {worker.pubSubConfigured !== undefined && (
          <div>
            <div className="text-neutral-500">Pub/Sub</div>
            <div className="font-mono text-white mt-0.5">
              {worker.pubSubConfigured ? "Configured" : "Not Set"}
            </div>
          </div>
        )}
      </div>

      <div className="px-5 py-2.5 grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-1.5 text-xs">
        <div className="flex items-center justify-between gap-2">
          <span className="text-neutral-500">Last Run</span>
          <span className="font-mono text-neutral-300">
            {formatTimestamp(worker.lastRunAt)}
          </span>
        </div>
        <div className="flex items-center justify-between gap-2">
          <span className="text-neutral-500">Last Success</span>
          <span className="font-mono text-neutral-300">
            {formatTimestamp(worker.lastSuccessAt)}
          </span>
        </div>
        <div className="flex items-center justify-between gap-2">
          <span className="text-neutral-500">Duration</span>
          <span className="font-mono text-neutral-300">
            {formatDurationMs(worker.lastRunDurationMs)}
          </span>
        </div>
        <div className="flex items-center justify-between gap-2">
          <span className="text-neutral-500">Last Error</span>
          <span
            className={`font-mono ${
              worker.lastError ? "text-red-400" : "text-neutral-400"
            }`}
          >
            {worker.lastError || "None"}
          </span>
        </div>
        <div className="sm:col-span-2 flex items-center justify-between gap-2 pt-1 border-t border-white/5">
          <span className="text-neutral-500">Last Result</span>
          <span className="font-mono text-neutral-300 break-all">
            {formatLastRunResult(worker.lastRunResult)}
          </span>
        </div>
      </div>
    </div>
  );
}

type PendingSystemAction =
  | { kind: "worker"; target: WorkerRunTarget; label: string }
  | { kind: "cleanup"; includeInactive60Days: boolean };

export function AdminSystemView() {
  const { stats, refreshStats, setFeedback } = useAdminContext();
  const [runningWorker, setRunningWorker] = useState<WorkerRunTarget | null>(
    null
  );
  const [cleaningMode, setCleaningMode] = useState<"purge" | "expire" | null>(
    null
  );
  const [pendingAction, setPendingAction] =
    useState<PendingSystemAction | null>(null);

  async function executePendingAction() {
    if (!pendingAction) return;

    if (pendingAction.kind === "worker") {
      const { target, label } = pendingAction;
      setRunningWorker(target);
      setFeedback(null);
      try {
        const result = await runStaffWorker(target);
        setFeedback({
          tone: "success",
          message: formatActionFeedback(`${label} executed`, result),
        });
        await refreshStats();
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
        setPendingAction(null);
      }
      return;
    }

    const { includeInactive60Days } = pendingAction;
    setCleaningMode(includeInactive60Days ? "expire" : "purge");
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
      await refreshStats();
    } catch (err) {
      setFeedback({
        tone: "error",
        message:
          err instanceof Error ? err.message : "Session cleanup failed.",
      });
    } finally {
      setCleaningMode(null);
      setPendingAction(null);
    }
  }

  const workerEntries = Object.entries(stats?.workers ?? {});
  const systemMemory = stats?.system?.memory;

  return (
    <div className="space-y-6">
      {/* Infrastructure, Gmail Scheduler & Session Cleanup */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Gmail Scheduler & DB */}
        <section className="rounded-3xl bg-white/4 border border-white/10 p-6 space-y-3">
          <div className="flex items-center gap-3 pb-3.5 border-b border-white/10">
            <div className="w-10 h-10 rounded-xl bg-white/10 border border-white/10 flex items-center justify-center">
              <HugeiconsIcon
                icon={Activity01Icon}
                size={18}
                className="text-white"
              />
            </div>
            <h2 className="text-base font-medium text-white">
              Gmail Scheduler &amp; DB
            </h2>
          </div>

          <div className="divide-y divide-white/10 text-sm">
            <div className="py-2 flex items-center justify-between">
              <span className="text-neutral-400">Database</span>
              <span
                className={`font-mono font-medium ${
                  stats?.database?.connected
                    ? "text-emerald-400"
                    : "text-red-400"
                }`}
              >
                {stats?.database?.connected ? "Connected" : "Offline"}{" "}
                {typeof stats?.database?.latencyMs === "number"
                  ? `(${stats.database.latencyMs.toFixed(1)} ms)`
                  : ""}
              </span>
            </div>
            <div className="py-2 flex items-center justify-between">
              <span className="text-neutral-400">Total Gmail Calls</span>
              <span className="font-mono text-white">
                {formatNumber(stats?.gmailScheduler?.totalCalls)}
              </span>
            </div>
            <div className="py-2 flex items-center justify-between">
              <span className="text-neutral-400">Deduplicated Calls</span>
              <span className="font-mono text-white">
                {formatNumber(stats?.gmailScheduler?.deduplicatedCalls)}
              </span>
            </div>
            <div className="py-2 flex items-center justify-between">
              <span className="text-neutral-400">Rate-Limited Calls</span>
              <span className="font-mono text-white">
                {formatNumber(stats?.gmailScheduler?.rateLimitedCalls)}
              </span>
            </div>
            <div className="py-2 flex items-center justify-between">
              <span className="text-neutral-400">Scheduler Concurrency</span>
              <span className="font-mono text-white">
                {formatNumber(stats?.gmailScheduler?.concurrency)}
              </span>
            </div>
          </div>
        </section>

        {/* System Runtime + Session Cleanup */}
        <section className="rounded-3xl bg-white/4 border border-white/10 p-6 flex flex-col justify-between gap-4">
          <div className="space-y-3">
            <div className="flex items-center gap-3 pb-3.5 border-b border-white/10">
              <div className="w-10 h-10 rounded-xl bg-white/10 border border-white/10 flex items-center justify-center">
                <HugeiconsIcon
                  icon={systemMemory ? CpuChargeIcon : ServerStack01Icon}
                  size={18}
                  className="text-white"
                />
              </div>
              <h2 className="text-base font-medium text-white">
                Runtime &amp; Session Cleanup
              </h2>
            </div>

            <div className="divide-y divide-white/10 text-sm">
              <div className="py-2 flex items-center justify-between">
                <span className="text-neutral-400">Uptime / Node</span>
                <span className="font-mono text-white">
                  {typeof stats?.system?.uptime === "number"
                    ? formatUptime(stats.system.uptime)
                    : "—"}{" "}
                  · {stats?.system?.nodeVersion ?? "—"}
                </span>
              </div>
              <div className="py-2 flex items-center justify-between">
                <span className="text-neutral-400">Memory (RSS / Heap)</span>
                <span className="font-mono text-white">
                  {typeof systemMemory?.rssMb === "number"
                    ? `${systemMemory.rssMb.toFixed(1)} MB`
                    : "—"}{" "}
                  /{" "}
                  {typeof systemMemory?.heapUsedMb === "number"
                    ? `${systemMemory.heapUsedMb.toFixed(1)} MB`
                    : "—"}
                </span>
              </div>
            </div>
          </div>

          <div className="space-y-2.5 pt-2 border-t border-white/10">
            <button
              type="button"
              disabled={cleaningMode !== null}
              onClick={() =>
                setPendingAction({
                  kind: "cleanup",
                  includeInactive60Days: false,
                })
              }
              className="w-full inline-flex items-center justify-between px-4 py-2.5 rounded-xl text-xs sm:text-sm font-medium text-white bg-white/8 hover:bg-white/14 border border-white/10 transition-colors disabled:opacity-50 cursor-pointer"
            >
              <span>
                {cleaningMode === "purge"
                  ? "Purging dead sessions..."
                  : "Purge Revoked & Expired Sessions"}
              </span>
              <HugeiconsIcon icon={Delete02Icon} size={15} />
            </button>

            <button
              type="button"
              disabled={cleaningMode !== null}
              onClick={() =>
                setPendingAction({
                  kind: "cleanup",
                  includeInactive60Days: true,
                })
              }
              className="w-full inline-flex items-center justify-between px-4 py-2.5 rounded-xl text-xs sm:text-sm font-medium text-amber-300 bg-amber-500/10 hover:bg-amber-500/15 border border-amber-500/20 transition-colors disabled:opacity-50 cursor-pointer"
            >
              <span>
                {cleaningMode === "expire"
                  ? "Running 60d idle sweep..."
                  : "Expire 60d Idle Sessions & Purge"}
              </span>
              <HugeiconsIcon icon={AlertCircleIcon} size={15} />
            </button>
          </div>
        </section>
      </div>

      {/* Background Workers Full Diagnostics + Triggers */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 px-1">
          <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-neutral-400">
            <HugeiconsIcon icon={Database02Icon} size={14} />
            <span>Background Workers ({workerEntries.length})</span>
          </div>

          <button
            type="button"
            disabled={runningWorker !== null}
            onClick={() =>
              setPendingAction({
                kind: "worker",
                target: "all",
                label: "All workers",
              })
            }
            className="inline-flex items-center gap-2 px-4.5 py-2 rounded-full text-xs sm:text-sm font-medium bg-white text-black hover:bg-neutral-200 transition-all active:scale-95 disabled:opacity-50 cursor-pointer"
          >
            <HugeiconsIcon
              icon={runningWorker === "all" ? RefreshIcon : PlayIcon}
              size={14}
              className={runningWorker === "all" ? "animate-spin" : ""}
            />
            <span>
              {runningWorker === "all" ? "Running All..." : "Run All Workers"}
            </span>
          </button>
        </div>

        {workerEntries.length > 0 ? (
          <div className="space-y-4">
            {workerEntries.map(([id, worker]) => (
              <WorkerDiagnosticCard
                key={id}
                id={id}
                worker={worker}
                isRunning={runningWorker === getWorkerTarget(id)}
                disabled={runningWorker !== null}
                onRun={(target, label) =>
                  setPendingAction({ kind: "worker", target, label })
                }
              />
            ))}
          </div>
        ) : (
          <div className="rounded-2xl bg-white/4 border border-white/10 p-6 text-center text-sm text-neutral-500">
            No worker diagnostics reported.
          </div>
        )}
      </section>

      <ConfirmModal
        open={pendingAction !== null}
        title={
          pendingAction?.kind === "worker"
            ? `Run ${pendingAction.label}?`
            : pendingAction?.includeInactive60Days
              ? "Expire 60-day idle sessions & purge?"
              : "Purge revoked & expired sessions?"
        }
        description={
          pendingAction?.kind === "worker"
            ? `This will immediately trigger the ${pendingAction.label} background job on the server.`
            : pendingAction?.includeInactive60Days
              ? "This will expire all sessions inactive for more than 60 days and permanently purge revoked and expired session rows."
              : "This will permanently delete all already-revoked and expired session rows from the database."
        }
        confirmLabel={
          pendingAction?.kind === "worker"
            ? "Run Now"
            : pendingAction?.includeInactive60Days
              ? "Expire & Purge"
              : "Purge Sessions"
        }
        tone={
          pendingAction?.kind === "cleanup"
            ? pendingAction.includeInactive60Days
              ? "danger"
              : "warning"
            : "default"
        }
        icon={
          pendingAction?.kind === "worker" ? PlayIcon : Delete02Icon
        }
        isLoading={runningWorker !== null || cleaningMode !== null}
        onConfirm={() => void executePendingAction()}
        onCancel={() => setPendingAction(null)}
      />
    </div>
  );
}
