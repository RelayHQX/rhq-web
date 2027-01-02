"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  AlertCircleIcon,
  ArrowLeft01Icon,
  Cancel01Icon,
  CheckmarkCircle02Icon,
  LockIcon,
  Logout01Icon,
  RefreshIcon,
  UserShield01Icon,
} from "@hugeicons/core-free-icons";
import { ConfirmModal } from "@/components/confirm-modal";
import {
  fetchAndSyncProfile,
  fetchStaffStats,
  logoutRelaySession,
  RelayApiError,
  type StaffStatsResponse,
} from "@/lib/relay-api";
import {
  loadAuthSession,
  subscribeAuthSession,
  type StoredAuthSession,
} from "@/lib/secure-storage";
import { formatTimestamp } from "@/lib/health";

type AuthGateState = "loading" | "denied" | "authorized";

export interface AdminFeedback {
  tone: "success" | "error";
  message: string;
}

interface AdminContextValue {
  session: StoredAuthSession | null;
  stats: StaffStatsResponse | null;
  isRefreshing: boolean;
  refreshStats: () => Promise<void>;
  setFeedback: (next: AdminFeedback | null) => void;
}

const AdminContext = createContext<AdminContextValue | null>(null);

export function useAdminContext(): AdminContextValue {
  const ctx = useContext(AdminContext);
  if (!ctx) {
    throw new Error("useAdminContext must be used inside AdminShell");
  }
  return ctx;
}

const NAV_TABS = [
  { href: "/admin", label: "Overview" },
  { href: "/admin/badges", label: "Badges" },
  { href: "/admin/system", label: "System & Workers" },
];

export function AdminShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [gate, setGate] = useState<AuthGateState>("loading");
  const [session, setSession] = useState<StoredAuthSession | null>(null);
  const [stats, setStats] = useState<StaffStatsResponse | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [confirmSignOut, setConfirmSignOut] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [feedback, setFeedback] = useState<AdminFeedback | null>(null);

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

  const refreshStats = useCallback(async () => {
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

  async function handleSignOut() {
    setSigningOut(true);
    await logoutRelaySession();
    setSigningOut(false);
    setConfirmSignOut(false);
    setSession(null);
    setStats(null);
    setGate("denied");
  }

  if (gate === "loading") {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-24 rounded-3xl bg-white/6 border border-white/10" />
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="h-44 rounded-3xl bg-white/4 border border-white/10" />
          <div className="h-44 rounded-3xl bg-white/4 border border-white/10" />
        </div>
        <div className="h-56 rounded-3xl bg-white/4 border border-white/10" />
      </div>
    );
  }

  if (gate === "denied") {
    return (
      <div className="max-w-lg mx-auto py-12">
        <div className="rounded-3xl bg-white/4 border border-white/10 p-6 sm:p-8 text-center space-y-4">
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

  return (
    <AdminContext.Provider
      value={{
        session,
        stats,
        isRefreshing,
        refreshStats,
        setFeedback,
      }}
    >
      <div className="space-y-6">
        {/* Top Segmented Pill Navigation + Identity Header */}
        <div className="flex flex-col gap-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            {/* Image-3 inspired pill tab bar */}
            <nav
              aria-label="Admin sections"
              className="inline-flex items-center gap-1.5 p-1.5 rounded-full bg-white/6 backdrop-blur-xl border border-white/10 self-start"
            >
              {NAV_TABS.map((tab) => {
                const isActive =
                  tab.href === "/admin"
                    ? pathname === "/admin"
                    : pathname?.startsWith(tab.href);

                return (
                  <Link
                    key={tab.href}
                    href={tab.href}
                    className={`px-5 py-2 rounded-full text-sm font-medium transition-all ${
                      isActive
                        ? "bg-white text-black shadow-sm"
                        : "text-neutral-400 hover:text-white"
                    }`}
                  >
                    {tab.label}
                  </Link>
                );
              })}
            </nav>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => void refreshStats()}
                disabled={isRefreshing}
                className="inline-flex items-center gap-2 px-4.5 py-2.5 rounded-full text-sm font-medium text-white bg-white/10 hover:bg-white/15 border border-white/10 transition-all active:scale-95 disabled:opacity-50 cursor-pointer"
              >
                <HugeiconsIcon
                  icon={RefreshIcon}
                  size={16}
                  className={isRefreshing ? "animate-spin" : ""}
                />
                <span>{isRefreshing ? "Syncing..." : "Refresh"}</span>
              </button>

              <button
                type="button"
                onClick={() => setConfirmSignOut(true)}
                className="inline-flex items-center gap-2 px-4.5 py-2.5 rounded-full text-sm font-medium text-neutral-300 hover:text-white bg-white/5 hover:bg-white/10 border border-white/10 transition-all active:scale-95 cursor-pointer"
              >
                <HugeiconsIcon icon={Logout01Icon} size={16} />
                <span>Sign out</span>
              </button>
            </div>
          </div>

          {/* Staff Identity Banner */}
          <div className="rounded-2xl bg-white/4 border border-white/10 px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="flex items-center gap-3.5">
              <div className="w-11 h-11 rounded-xl bg-emerald-500/10 border border-emerald-500/25 flex items-center justify-center shrink-0">
                <HugeiconsIcon
                  icon={UserShield01Icon}
                  size={20}
                  className="text-emerald-400"
                />
              </div>
              <div>
                <div className="flex items-center gap-2.5">
                  <span className="text-base font-medium text-white">
                    {session?.profile?.displayName || "Staff Console"}
                  </span>
                  <span className="px-2.5 py-0.5 rounded-full text-[11px] font-mono uppercase bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                    Staff
                  </span>
                </div>
                <p className="text-xs sm:text-sm font-mono text-neutral-400">
                  {session?.email}
                </p>
              </div>
            </div>

            <span className="text-xs font-mono text-neutral-500">
              Synced {formatTimestamp(session?.syncedAt)}
            </span>
          </div>
        </div>

        {/* Shared Feedback Banner */}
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

        {children}

        <ConfirmModal
          open={confirmSignOut}
          title="Sign out of Staff Console?"
          description="Your current Relay staff session will be revoked and encrypted tokens will be cleared from this browser."
          confirmLabel="Sign Out"
          tone="danger"
          icon={Logout01Icon}
          isLoading={signingOut}
          onConfirm={() => void handleSignOut()}
          onCancel={() => setConfirmSignOut(false)}
        />
      </div>
    </AdminContext.Provider>
  );
}
