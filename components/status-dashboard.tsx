"use client";

import { useState } from "react";
import { HugeiconsIcon, type IconSvgElement } from "@hugeicons/react";
import {
  Activity01Icon,
  AlarmClockIcon,
  AlertCircleIcon,
  CheckmarkCircle02Icon,
  Clock01Icon,
  CpuChargeIcon,
  DashboardSpeed01Icon,
  Database02Icon,
  Globe02Icon,
  Layers01Icon,
  PauseIcon,
  PlayIcon,
  RefreshIcon,
  ServerStack01Icon,
  Settings02Icon,
  TerminalIcon,
  Timer02Icon,
  ZapIcon,
} from "@hugeicons/core-free-icons";
import {
  formatInterval,
  formatLastRunResult,
  formatTimestamp,
  formatUptime,
  type HealthFetchResult,
  type WorkerHealth,
} from "@/lib/health";

interface StatusDashboardProps {
  initialResult: HealthFetchResult;
}

interface StatCellProps {
  icon: IconSvgElement;
  label: string;
  value: string;
  mono?: boolean;
}

function StatCell({ icon, label, value, mono = false }: StatCellProps) {
  return (
    <div className="p-4 sm:p-5 flex flex-col justify-between gap-2.5">
      <div className="flex items-center gap-2 text-xs text-neutral-400">
        <HugeiconsIcon icon={icon} size={15} className="text-neutral-400 shrink-0" />
        <span>{label}</span>
      </div>
      <div
        className={`text-sm sm:text-base font-medium text-white truncate ${mono ? "font-mono" : ""
          }`}
      >
        {value}
      </div>
    </div>
  );
}

interface KeyValueRowProps {
  icon: IconSvgElement;
  label: string;
  value: string;
  mono?: boolean;
  muted?: boolean;
}

function KeyValueRow({
  icon,
  label,
  value,
  mono = true,
  muted = false,
}: KeyValueRowProps) {
  return (
    <div className="flex items-center justify-between gap-4 py-2.5 text-sm">
      <div className="flex items-center gap-2 text-neutral-400 min-w-0">
        <HugeiconsIcon icon={icon} size={15} className="text-neutral-500 shrink-0" />
        <span className="truncate">{label}</span>
      </div>
      <span
        className={`${mono ? "font-mono" : ""} ${muted ? "text-neutral-500" : "text-white font-medium"
          } text-right shrink-0`}
      >
        {value}
      </span>
    </div>
  );
}

function getLatencyStatus(latencyMs: number): {
  label: string;
  badgeClass: string;
} {
  if (latencyMs < 150) {
    return {
      label: "Fast",
      badgeClass: "bg-emerald-500/10 text-emerald-400 border-emerald-500/20",
    };
  }
  if (latencyMs < 600) {
    return {
      label: "Moderate",
      badgeClass: "bg-amber-500/10 text-amber-400 border-amber-500/20",
    };
  }
  return {
    label: "Elevated",
    badgeClass: "bg-amber-500/10 text-amber-300 border-amber-500/25",
  };
}

function formatWorkerTitle(name: string): string {
  return name
    .replace(/[-_]+/g, " ")
    .replace(/\b\w/g, (ch) => ch.toUpperCase());
}

function WorkerCard({ name, worker }: { name: string; worker: WorkerHealth }) {
  const icon = name.toLowerCase().includes("snooze")
    ? AlarmClockIcon
    : Settings02Icon;

  return (
    <div className="rounded-2xl bg-white/4 border border-white/10 overflow-hidden">
      <div className="px-5 py-4 border-b border-white/10 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-white/10 border border-white/10 flex items-center justify-center">
            <HugeiconsIcon icon={icon} size={16} className="text-white" />
          </div>
          <div>
            <h3 className="text-sm font-medium text-white">
              {formatWorkerTitle(name)} Worker
            </h3>
            <p className="text-xs text-neutral-500 font-mono">{name}</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border ${worker.schedulerActive
                ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/20"
                : "bg-white/5 text-neutral-400 border-white/10"
              }`}
          >
            <HugeiconsIcon
              icon={worker.schedulerActive ? PlayIcon : PauseIcon}
              size={12}
            />
            Scheduler {worker.schedulerActive ? "Active" : "Inactive"}
          </span>

          <span
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border ${worker.isProcessing
                ? "bg-sky-500/10 text-sky-400 border-sky-500/20"
                : "bg-white/5 text-neutral-400 border-white/10"
              }`}
          >
            <span
              className={`w-1.5 h-1.5 rounded-full ${worker.isProcessing ? "bg-sky-400 animate-pulse" : "bg-neutral-500"
                }`}
            />
            {worker.isProcessing ? "Processing" : "Idle"}
          </span>
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-white/10 border-b border-white/10">
        <StatCell
          icon={Timer02Icon}
          label="Poll Interval"
          value={formatInterval(worker.pollIntervalMs)}
          mono
        />
        <StatCell
          icon={Layers01Icon}
          label="Batch Size"
          value={String(worker.batchSize)}
          mono
        />
        <StatCell
          icon={ZapIcon}
          label="Concurrency"
          value={String(worker.concurrency)}
          mono
        />
        <StatCell
          icon={RefreshIcon}
          label="Max Attempts"
          value={String(worker.maxAttempts)}
          mono
        />
      </div>

      <div className="px-5 py-1 divide-y divide-white/10">
        <KeyValueRow
          icon={Clock01Icon}
          label="Last Run"
          value={formatTimestamp(worker.lastRunAt)}
          muted={!worker.lastRunAt}
        />
        <KeyValueRow
          icon={Activity01Icon}
          label="Last Run Result"
          value={formatLastRunResult(worker.lastRunResult)}
          muted={worker.lastRunResult === null || worker.lastRunResult === undefined}
        />
      </div>
    </div>
  );
}

export function StatusDashboard({ initialResult }: StatusDashboardProps) {
  const [result, setResult] = useState<HealthFetchResult>(initialResult);
  const [isRefreshing, setIsRefreshing] = useState(false);

  async function handleRefresh() {
    if (isRefreshing) return;
    setIsRefreshing(true);
    try {
      const response = await fetch("/api/health", { cache: "no-store" });
      const nextResult = (await response.json()) as HealthFetchResult;
      setResult(nextResult);
    } catch (err) {
      setResult({
        ok: false,
        error:
          err instanceof Error
            ? err.message
            : "Unable to refresh server status.",
        checkedAt: new Date().toISOString(),
      });
    } finally {
      setIsRefreshing(false);
    }
  }

  if (!result.ok) {
    return (
      <div className="space-y-6">
        <div className="rounded-2xl bg-red-500/10 border border-red-500/20 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="w-10 h-10 rounded-xl bg-red-500/15 border border-red-500/25 flex items-center justify-center shrink-0">
              <HugeiconsIcon
                icon={AlertCircleIcon}
                size={20}
                className="text-red-400"
              />
            </div>
            <div>
              <h2 className="text-base font-semibold text-white">
                Service Unreachable
              </h2>
              <p className="text-sm text-neutral-300 mt-1">{result.error}</p>
              <p className="text-xs text-neutral-500 font-mono mt-2">
                Checked {formatTimestamp(result.checkedAt)}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleRefresh}
            disabled={isRefreshing}
            className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-full text-xs font-medium text-white bg-white/10 hover:bg-white/20 border border-white/15 transition-all active:scale-95 disabled:opacity-50 shrink-0 cursor-pointer"
          >
            <HugeiconsIcon
              icon={RefreshIcon}
              size={14}
              className={isRefreshing ? "animate-spin" : ""}
            />
            <span>{isRefreshing ? "Checking..." : "Retry"}</span>
          </button>
        </div>
      </div>
    );
  }

  const { data } = result;
  const isHealthy = data.status.toLowerCase() === "ok" && data.database.connected;
  const heapPercent =
    data.memory.heapTotalMb > 0
      ? Math.min(
        100,
        Math.round((data.memory.heapUsedMb / data.memory.heapTotalMb) * 100)
      )
      : 0;
  const latencyMeta = getLatencyStatus(data.database.latencyMs);
  const workerEntries = Object.entries(data.workers ?? {});

  return (
    <div className="space-y-6">
      {/* Overall Status Hero */}
      <div className="rounded-2xl bg-white/6 backdrop-blur-xl border border-white/10 p-5 sm:p-6 shadow-2xl">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div
              className={`w-11 h-11 rounded-xl border flex items-center justify-center shrink-0 ${isHealthy
                  ? "bg-emerald-500/10 border-emerald-500/25 text-emerald-400"
                  : "bg-amber-500/10 border-amber-500/25 text-amber-400"
                }`}
            >
              <HugeiconsIcon
                icon={isHealthy ? CheckmarkCircle02Icon : AlertCircleIcon}
                size={22}
              />
            </div>

            <div>
              <div className="flex flex-wrap items-center gap-2.5">
                <h2 className="text-lg sm:text-xl font-semibold tracking-tight text-white">
                  {isHealthy
                    ? "All Systems Operational"
                    : "Degraded Performance"}
                </h2>
                <span
                  className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-mono uppercase border ${isHealthy
                      ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/20"
                      : "bg-amber-500/10 text-amber-400 border-amber-500/20"
                    }`}
                >
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${isHealthy ? "bg-emerald-400 animate-pulse" : "bg-amber-400"
                      }`}
                  />
                  {data.status}
                </span>
              </div>
              <p className="text-xs text-neutral-400 font-mono mt-1">
                Snapshot {formatTimestamp(data.timestamp)}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleRefresh}
            disabled={isRefreshing}
            className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-full text-xs font-medium text-white bg-white/10 hover:bg-white/20 border border-white/10 transition-all active:scale-95 disabled:opacity-50 shrink-0 cursor-pointer"
          >
            <HugeiconsIcon
              icon={RefreshIcon}
              size={14}
              className={isRefreshing ? "animate-spin" : ""}
            />
            <span>{isRefreshing ? "Refreshing..." : "Refresh"}</span>
          </button>
        </div>
      </div>

      {/* Core Metadata Strip */}
      <div className="rounded-2xl bg-white/4 border border-white/10 overflow-hidden">
        <div className="grid grid-cols-2 sm:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-white/10">
          <StatCell
            icon={ServerStack01Icon}
            label="Service"
            value={data.service}
            mono
          />
          <StatCell
            icon={Clock01Icon}
            label="Uptime"
            value={formatUptime(data.uptime)}
            mono
          />
          <StatCell
            icon={Globe02Icon}
            label="Environment"
            value={data.environment}
            mono
          />
          <StatCell
            icon={TerminalIcon}
            label="Node Runtime"
            value={data.nodeVersion}
            mono
          />
        </div>
      </div>

      {/* Database & Memory Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Database Card */}
        <section className="rounded-2xl bg-white/4 border border-white/10 p-5 flex flex-col justify-between gap-4">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-white/10 border border-white/10 flex items-center justify-center">
                <HugeiconsIcon
                  icon={Database02Icon}
                  size={16}
                  className="text-white"
                />
              </div>
              <h3 className="text-sm font-medium text-white">Database</h3>
            </div>

            <span
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border ${data.database.connected
                  ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/20"
                  : "bg-red-500/10 text-red-400 border-red-500/20"
                }`}
            >
              {data.database.connected ? "Connected" : "Disconnected"}
            </span>
          </div>

          <div className="divide-y divide-white/10 border-t border-white/10 pt-1">
            <KeyValueRow
              icon={
                data.database.connected
                  ? CheckmarkCircle02Icon
                  : AlertCircleIcon
              }
              label="Connection State"
              value={data.database.connected ? "Healthy" : "Offline"}
            />
            <div className="flex items-center justify-between gap-4 py-2.5 text-sm">
              <div className="flex items-center gap-2 text-neutral-400">
                <HugeiconsIcon
                  icon={DashboardSpeed01Icon}
                  size={15}
                  className="text-neutral-500 shrink-0"
                />
                <span>Query Latency</span>
              </div>
              <div className="flex items-center gap-2">
                <span
                  className={`px-2 py-0.5 rounded-full text-[11px] font-medium border ${latencyMeta.badgeClass}`}
                >
                  {latencyMeta.label}
                </span>
                <span className="font-mono text-white font-medium">
                  {data.database.latencyMs.toFixed(2)} ms
                </span>
              </div>
            </div>
          </div>
        </section>

        {/* Memory Card */}
        <section className="rounded-2xl bg-white/4 border border-white/10 p-5 flex flex-col justify-between gap-4">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-white/10 border border-white/10 flex items-center justify-center">
                <HugeiconsIcon
                  icon={CpuChargeIcon}
                  size={16}
                  className="text-white"
                />
              </div>
              <h3 className="text-sm font-medium text-white">Memory</h3>
            </div>
            <span className="text-xs font-mono text-neutral-400">
              {heapPercent}% heap used
            </span>
          </div>

          <div className="space-y-3 border-t border-white/10 pt-3">
            <div>
              <div className="h-2 w-full rounded-full bg-white/10 overflow-hidden">
                <div
                  className="h-full rounded-full bg-white transition-all duration-500"
                  style={{ width: `${heapPercent}%` }}
                />
              </div>
            </div>

            <div className="divide-y divide-white/10">
              <KeyValueRow
                icon={Layers01Icon}
                label="RSS Memory"
                value={`${data.memory.rssMb.toFixed(2)} MB`}
              />
              <KeyValueRow
                icon={Activity01Icon}
                label="Heap Used / Total"
                value={`${data.memory.heapUsedMb.toFixed(
                  2
                )} / ${data.memory.heapTotalMb.toFixed(2)} MB`}
              />
            </div>
          </div>
        </section>
      </div>

      {/* Workers Section */}
      <section className="space-y-3">
        <div className="flex items-center justify-between px-1">
          <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-neutral-400">
            <HugeiconsIcon icon={Settings02Icon} size={14} />
            <span>Background Workers</span>
          </div>
          <span className="text-xs font-mono text-neutral-500">
            {workerEntries.length} registered
          </span>
        </div>

        {workerEntries.length > 0 ? (
          <div className="space-y-4">
            {workerEntries.map(([name, worker]) => (
              <WorkerCard key={name} name={name} worker={worker} />
            ))}
          </div>
        ) : (
          <div className="rounded-2xl bg-white/4 border border-white/10 p-6 text-center text-sm text-neutral-500">
            No background workers reported.
          </div>
        )}
      </section>
    </div>
  );
}

export function StatusSkeleton() {
  return (
    <div className="space-y-6 animate-pulse">
      <div className="h-24 rounded-2xl bg-white/6 border border-white/10" />
      <div className="h-24 rounded-2xl bg-white/4 border border-white/10" />
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="h-44 rounded-2xl bg-white/4 border border-white/10" />
        <div className="h-44 rounded-2xl bg-white/4 border border-white/10" />
      </div>
      <div className="h-52 rounded-2xl bg-white/4 border border-white/10" />
    </div>
  );
}
