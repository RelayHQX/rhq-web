"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  AlertCircleIcon,
  ArrowRight01Icon,
  CheckmarkCircle02Icon,
  Logout01Icon,
  UserCheck01Icon,
} from "@hugeicons/core-free-icons";
import {
  buildGoogleLoginUrl,
  fetchAndSyncProfile,
  logoutRelaySession,
  parseOAuthCallbackParams,
} from "@/lib/relay-api";
import {
  loadAuthSession,
  saveAuthSession,
  subscribeAuthSession,
  type StoredAuthSession,
} from "@/lib/secure-storage";

export function StatusAccountCheck() {
  const router = useRouter();
  const [session, setSession] = useState<StoredAuthSession | null>(null);
  const [ready, setReady] = useState(false);
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function hydrate() {
      const params = new URLSearchParams(window.location.search);
      const authError = params.get("authError");
      const callback = parseOAuthCallbackParams(params);

      if (authError || callback.error || callback.session) {
        window.history.replaceState(
          window.history.state,
          "",
          window.location.pathname
        );
        router.replace(window.location.pathname, { scroll: false });
      }

      if (authError) {
        if (!cancelled) setError(authError);
      } else if (callback.error) {
        if (!cancelled) setError(callback.error);
      } else if (callback.session) {
        await saveAuthSession(callback.session);
        try {
          await fetchAndSyncProfile();
        } catch {
          // Keep callback session if profile fetch temporarily fails
        }
      }

      const current = await loadAuthSession();
      if (!cancelled) {
        setSession(current);
        setReady(true);
      }
    }

    void hydrate();

    const unsubscribe = subscribeAuthSession(() => {
      void loadAuthSession().then((next) => {
        if (!cancelled) {
          setSession(next);
        }
      });
    });

    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, [router]);

  function handleCheckAccount() {
    setError(null);
    setChecking(true);
    const redirectUrl = `${window.location.origin}/auth/callback`;
    window.location.href = buildGoogleLoginUrl(redirectUrl);
  }

  async function handleSignOut() {
    await logoutRelaySession();
    setSession(null);
    setError(null);
  }

  if (!ready) {
    return null;
  }

  return (
    <div className="mt-10 pt-6 border-t border-white/10">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-1">
        {session ? (
          <>
            <div className="flex items-center gap-2.5 text-xs text-neutral-400">
              <HugeiconsIcon
                icon={CheckmarkCircle02Icon}
                size={15}
                className="text-emerald-400 shrink-0"
              />
              <span>
                Registered Relay user
                {session.email ? (
                  <>
                    {" · "}
                    <span className="font-mono text-neutral-300">
                      {session.email}
                    </span>
                  </>
                ) : null}
              </span>
            </div>

            <div className="flex items-center gap-3">
              {session.isStaff && (
                <Link
                  href="/admin"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium text-white bg-white/10 hover:bg-white/15 border border-white/15 transition-colors"
                >
                  <span>Staff Login</span>
                  <HugeiconsIcon icon={ArrowRight01Icon} size={13} />
                </Link>
              )}

              <button
                type="button"
                onClick={handleSignOut}
                className="inline-flex items-center gap-1.5 text-xs text-neutral-500 hover:text-neutral-300 transition-colors cursor-pointer"
              >
                <HugeiconsIcon icon={Logout01Icon} size={13} />
                <span>Sign out</span>
              </button>
            </div>
          </>
        ) : (
          <>
            <div className="flex items-center gap-2 text-xs text-neutral-500">
              <HugeiconsIcon icon={UserCheck01Icon} size={14} />
              <span>Account verification</span>
            </div>

            <button
              type="button"
              onClick={handleCheckAccount}
              disabled={checking}
              className="inline-flex items-center gap-1.5 text-xs text-neutral-400 hover:text-white transition-colors disabled:opacity-50 cursor-pointer self-start sm:self-auto"
            >
              <span>
                {checking ? "Redirecting..." : "Check account status"}
              </span>
              <HugeiconsIcon icon={ArrowRight01Icon} size={13} />
            </button>
          </>
        )}
      </div>

      {error && (
        <div className="mt-3 rounded-xl bg-red-500/10 border border-red-500/20 px-3.5 py-2 flex items-center gap-2 text-xs text-red-300">
          <HugeiconsIcon
            icon={AlertCircleIcon}
            size={14}
            className="text-red-400 shrink-0"
          />
          <span>{error}</span>
        </div>
      )}
    </div>
  );
}
