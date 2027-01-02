"use client";

import { useState } from "react";
import Link from "next/link";
import { HugeiconsIcon, type IconSvgElement } from "@hugeicons/react";
import {
  Activity01Icon,
  ArrowRight01Icon,
  Award01Icon,
  CpuChargeIcon,
  Database02Icon,
  Key01Icon,
  Mail01Icon,
  Settings02Icon,
  UserGroupIcon,
} from "@hugeicons/core-free-icons";
import { useAdminContext } from "@/components/admin-shell";
import { DotMatrixChart, type DotColumnItem } from "@/components/dot-matrix-chart";
import { formatUptime } from "@/lib/health";

type ChartTab = "sessions" | "users" | "gmail";

function formatNumber(val: unknown): string {
  if (typeof val === "number" && Number.isFinite(val)) {
    return val.toLocaleString("en-US");
  }
  return "—";
}

function asNumber(val: unknown): number {
  return typeof val === "number" && Number.isFinite(val) ? val : 0;
}

function getGmailTotal(
  gmailAccounts: NonNullable<ReturnType<typeof useAdminContext>["stats"]>["gmailAccounts"]
): number {
  if (typeof gmailAccounts === "number") return gmailAccounts;
  if (gmailAccounts && typeof gmailAccounts === "object") {
    return asNumber(
      gmailAccounts.total ??
        gmailAccounts.totalAccounts ??
        gmailAccounts.connected ??
        gmailAccounts.active ??
        gmailAccounts.activeAccounts
    );
  }
  return 0;
}

interface KpiCardProps {
  icon: IconSvgElement;
  label: string;
  value: string;
  statusLabel: string;
  statusValue: string;
  dotColor: string;
  statusTextColor: string;
  href: string;
}

function KpiCard({
  icon,
  label,
  value,
  statusLabel,
  statusValue,
  dotColor,
  statusTextColor,
  href,
}: KpiCardProps) {
  return (
    <div className="rounded-3xl bg-white/4 border border-white/10 overflow-hidden shadow-2xl flex flex-col">
      {/* Top Section: Icon + Label + Big Number */}
      <div className="p-6 flex items-center gap-4.5">
        <div className="w-14 h-14 rounded-2xl bg-white/8 border border-white/10 flex items-center justify-center shrink-0">
          <HugeiconsIcon icon={icon} size={26} className="text-neutral-200" />
        </div>
        <div className="min-w-0">
          <div className="text-sm text-neutral-400">{label}</div>
          <div className="text-3xl sm:text-4xl font-semibold tracking-tight text-white mt-0.5">
            {value}
          </div>
        </div>
      </div>

      {/* Middle Status Band */}
      <div className="px-6 py-3 bg-white/3 border-y border-white/10 flex items-center justify-between gap-2 text-xs sm:text-sm">
        <div className="flex items-center gap-2.5 text-neutral-400">
          <span className={`w-2 h-2 rounded-full ${dotColor}`} />
          <span>{statusLabel}</span>
        </div>
        <span className={`font-mono font-medium ${statusTextColor}`}>
          {statusValue}
        </span>
      </div>

      {/* Footer Action */}
      <Link
        href={href}
        className="px-6 py-3.5 flex items-center justify-between text-xs sm:text-sm font-medium text-neutral-300 hover:text-white hover:bg-white/5 transition-colors"
      >
        <span>See in details</span>
        <HugeiconsIcon icon={ArrowRight01Icon} size={16} />
      </Link>
    </div>
  );
}

export function AdminOverview() {
  const { stats } = useAdminContext();
  const [chartTab, setChartTab] = useState<ChartTab>("sessions");

  const totalUsers = asNumber(stats?.users?.totalUsers);
  const verifiedUsers = asNumber(stats?.users?.verifiedUsers);
  const staffUsers = asNumber(stats?.users?.staffUsers);

  const activeSessions = asNumber(stats?.sessions?.activeSessions);
  const pushSessions = asNumber(stats?.sessions?.pushEnabledActiveSessions);
  const idle60Sessions = asNumber(stats?.sessions?.inactiveOver60DaysSessions);
  const cleanupEligible = asNumber(
    stats?.sessions?.cleanupEligibleRevokedOrExpired
  );
  const revokedSessions = asNumber(stats?.sessions?.revokedSessions);
  const expiredSessions = asNumber(stats?.sessions?.expiredSessions);

  const gmailTotal = getGmailTotal(stats?.gmailAccounts);
  const dbConnected = Boolean(stats?.database?.connected);
  const dbLatency =
    typeof stats?.database?.latencyMs === "number"
      ? `${stats.database.latencyMs.toFixed(0)} ms`
      : "—";

  const schedulerTotal = asNumber(stats?.gmailScheduler?.totalCalls);
  const schedulerDeduped = asNumber(stats?.gmailScheduler?.deduplicatedCalls);
  const schedulerLimited = asNumber(stats?.gmailScheduler?.rateLimitedCalls);
  const schedulerConcurrency = asNumber(stats?.gmailScheduler?.concurrency);

  const workerEntries = Object.entries(stats?.workers ?? {});
  const activeWorkers = workerEntries.filter(
    ([, w]) =>
      w.schedulerActive ||
      w.isProcessing ||
      (w.status &&
        ["active", "enabled", "running"].includes(w.status.toLowerCase()))
  ).length;

  const verifiedPct =
    totalUsers > 0 ? Math.round((verifiedUsers / totalUsers) * 100) : 0;
  const pushPct =
    activeSessions > 0 ? Math.round((pushSessions / activeSessions) * 100) : 0;

  let chartConfig: {
    title: string;
    headline: string;
    subtitle: string;
    items: DotColumnItem[];
  };

  if (chartTab === "users") {
    chartConfig = {
      title: "Users & Connected Accounts",
      headline: `${verifiedPct}% Verified`,
      subtitle: `${formatNumber(totalUsers)} registered Relay users across ${formatNumber(gmailTotal)} Gmail mailboxes`,
      items: [
        {
          label: "Total",
          value: totalUsers,
          formattedValue: formatNumber(totalUsers),
          accent: "white",
        },
        {
          label: "Verified",
          value: verifiedUsers,
          formattedValue: formatNumber(verifiedUsers),
          accent: "emerald",
        },
        {
          label: "Gmail",
          value: gmailTotal,
          formattedValue: formatNumber(gmailTotal),
          accent: "sky",
        },
        {
          label: "Staff",
          value: staffUsers,
          formattedValue: formatNumber(staffUsers),
          accent: "amber",
        },
      ],
    };
  } else if (chartTab === "gmail") {
    chartConfig = {
      title: "Gmail API Scheduler",
      headline: `${formatNumber(schedulerTotal)} Calls`,
      subtitle: `${formatNumber(schedulerDeduped)} deduplicated · ${formatNumber(schedulerLimited)} rate-limited`,
      items: [
        {
          label: "Total",
          value: schedulerTotal,
          formattedValue: formatNumber(schedulerTotal),
          accent: "white",
        },
        {
          label: "Deduped",
          value: schedulerDeduped,
          formattedValue: formatNumber(schedulerDeduped),
          accent: "emerald",
        },
        {
          label: "Limited",
          value: schedulerLimited,
          formattedValue: formatNumber(schedulerLimited),
          accent: "amber",
        },
        {
          label: "Conc.",
          value: schedulerConcurrency,
          formattedValue: formatNumber(schedulerConcurrency),
          accent: "sky",
        },
      ],
    };
  } else {
    chartConfig = {
      title: "Session Distribution",
      headline: `${formatNumber(activeSessions)} Active`,
      subtitle: `${pushPct}% of active sessions have push notifications enabled`,
      items: [
        {
          label: "Active",
          value: activeSessions,
          formattedValue: formatNumber(activeSessions),
          accent: "emerald",
        },
        {
          label: "Push",
          value: pushSessions,
          formattedValue: formatNumber(pushSessions),
          accent: "sky",
        },
        {
          label: "Idle 60d",
          value: idle60Sessions,
          formattedValue: formatNumber(idle60Sessions),
          accent: "amber",
        },
        {
          label: "Cleanup",
          value: cleanupEligible,
          formattedValue: formatNumber(cleanupEligible),
          accent: "white",
        },
        {
          label: "Revoked",
          value: revokedSessions,
          formattedValue: formatNumber(revokedSessions),
          accent: "muted",
        },
        {
          label: "Expired",
          value: expiredSessions,
          formattedValue: formatNumber(expiredSessions),
          accent: "muted",
        },
      ],
    };
  }

  const systemMemory = stats?.system?.memory;

  return (
    <div className="space-y-6">
      {/* 4 Big Segmented KPI Cards (Image 1 Style) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <KpiCard
          icon={UserGroupIcon}
          label="Total Users"
          value={formatNumber(stats?.users?.totalUsers)}
          statusLabel="Verified Users:"
          statusValue={formatNumber(stats?.users?.verifiedUsers)}
          dotColor="bg-emerald-400"
          statusTextColor="text-emerald-400"
          href="/admin/badges"
        />

        <KpiCard
          icon={Key01Icon}
          label="Active Sessions"
          value={formatNumber(stats?.sessions?.activeSessions)}
          statusLabel="Push Enabled:"
          statusValue={formatNumber(stats?.sessions?.pushEnabledActiveSessions)}
          dotColor="bg-sky-400"
          statusTextColor="text-sky-400"
          href="/admin/system"
        />

        <KpiCard
          icon={Mail01Icon}
          label="Connected Gmail Accounts"
          value={formatNumber(gmailTotal)}
          statusLabel="DB Latency:"
          statusValue={dbLatency}
          dotColor={dbConnected ? "bg-emerald-400" : "bg-red-400"}
          statusTextColor={dbConnected ? "text-emerald-400" : "text-red-400"}
          href="/admin/system"
        />

        <KpiCard
          icon={Award01Icon}
          label="Cleanup & Idle Sessions"
          value={formatNumber(stats?.sessions?.cleanupEligibleRevokedOrExpired)}
          statusLabel="Inactive (>60d):"
          statusValue={formatNumber(
            stats?.sessions?.inactiveOver60DaysSessions
          )}
          dotColor="bg-amber-400"
          statusTextColor="text-amber-400"
          href="/admin/system"
        />
      </div>

      {/* Dotted Matrix Visual Graph (Image 2 Style) */}
      <DotMatrixChart
        title={chartConfig.title}
        headline={chartConfig.headline}
        subtitle={chartConfig.subtitle}
        items={chartConfig.items}
        tabs={[
          { id: "sessions", label: "Sessions" },
          { id: "users", label: "Users" },
          { id: "gmail", label: "Gmail API" },
        ]}
        activeTab={chartTab}
        onTabChange={(id) => setChartTab(id as ChartTab)}
      />

      {/* API & Infrastructure Snapshot Card (Image 3 Style Breakdown Rows) */}
      <section className="rounded-3xl bg-white/4 border border-white/10 p-6 sm:p-7 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div className="text-xs font-mono uppercase tracking-wider text-neutral-400">
            API &amp; Infrastructure Health
          </div>
          <Link
            href="/admin/system"
            className="inline-flex items-center gap-1.5 text-xs sm:text-sm text-neutral-300 hover:text-white transition-colors"
          >
            <span>Manage system</span>
            <HugeiconsIcon icon={ArrowRight01Icon} size={15} />
          </Link>
        </div>

        <div className="divide-y divide-white/10">
          <div className="py-4 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <div className="w-11 h-11 rounded-xl bg-emerald-500/15 border border-emerald-500/25 flex items-center justify-center">
                <HugeiconsIcon
                  icon={Database02Icon}
                  size={20}
                  className="text-emerald-400"
                />
              </div>
              <div>
                <div className="text-sm sm:text-base font-medium text-white">
                  PostgreSQL Database
                </div>
                <div className="text-xs sm:text-sm text-neutral-500">
                  Identity, sessions &amp; encrypted OAuth tokens
                </div>
              </div>
            </div>
            <div className="text-right">
              <div className="text-sm sm:text-base font-medium text-white">
                {dbConnected ? "Connected" : "Offline"}
              </div>
              <div className="text-xs sm:text-sm font-mono text-neutral-400">
                {dbLatency}
              </div>
            </div>
          </div>

          <div className="py-4 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <div className="w-11 h-11 rounded-xl bg-sky-500/15 border border-sky-500/25 flex items-center justify-center">
                <HugeiconsIcon
                  icon={Settings02Icon}
                  size={20}
                  className="text-sky-400"
                />
              </div>
              <div>
                <div className="text-sm sm:text-base font-medium text-white">
                  Background Workers
                </div>
                <div className="text-xs sm:text-sm text-neutral-500">
                  Snooze, session expiration &amp; watch renewal
                </div>
              </div>
            </div>
            <div className="text-right">
              <div className="text-sm sm:text-base font-medium text-white">
                {workerEntries.length} registered
              </div>
              <div className="text-xs sm:text-sm font-mono text-neutral-400">
                {activeWorkers} active
              </div>
            </div>
          </div>

          <div className="py-4 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <div className="w-11 h-11 rounded-xl bg-amber-500/15 border border-amber-500/25 flex items-center justify-center">
                <HugeiconsIcon
                  icon={systemMemory ? CpuChargeIcon : Activity01Icon}
                  size={20}
                  className="text-amber-400"
                />
              </div>
              <div>
                <div className="text-sm sm:text-base font-medium text-white">
                  Server Runtime &amp; Memory
                </div>
                <div className="text-xs sm:text-sm text-neutral-500">
                  {stats?.system?.environment ?? "production"} ·{" "}
                  {stats?.system?.nodeVersion ?? "Node"}
                </div>
              </div>
            </div>
            <div className="text-right">
              <div className="text-sm sm:text-base font-medium font-mono text-white">
                {typeof stats?.system?.uptime === "number"
                  ? formatUptime(stats.system.uptime)
                  : "—"}
              </div>
              <div className="text-xs sm:text-sm font-mono text-neutral-400">
                {typeof systemMemory?.rssMb === "number"
                  ? `${systemMemory.rssMb.toFixed(1)} MB RSS`
                  : "—"}
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
