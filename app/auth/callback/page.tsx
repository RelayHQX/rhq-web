"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  fetchAndSyncProfile,
  parseOAuthCallbackParams,
} from "@/lib/relay-api";
import { saveAuthSession } from "@/lib/secure-storage";

export default function AuthCallbackPage() {
  const router = useRouter();
  const [statusMessage, setStatusMessage] = useState("Completing verification...");

  useEffect(() => {
    let cancelled = false;

    async function completeAuth() {
      const params = new URLSearchParams(window.location.search);
      const callback = parseOAuthCallbackParams(params);

      // Immediately remove query parameters containing tokens from the URL bar
      if (window.location.search) {
        window.history.replaceState(
          window.history.state,
          "",
          window.location.pathname
        );
      }

      if (callback.error) {
        if (!cancelled) {
          setStatusMessage("Authentication cancelled or failed.");
          router.replace(
            `/status?authError=${encodeURIComponent(callback.error)}`
          );
        }
        return;
      }

      if (callback.session) {
        await saveAuthSession(callback.session);
        try {
          await fetchAndSyncProfile();
        } catch {
          // Session is already encrypted and saved; profile can sync later
        }
      }

      if (!cancelled) {
        router.replace("/status");
      }
    }

    void completeAuth();

    return () => {
      cancelled = true;
    };
  }, [router]);

  return (
    <main className="min-h-screen w-full bg-black text-white flex items-center justify-center p-6">
      <div className="rounded-2xl bg-white/4 border border-white/10 px-6 py-5 text-center space-y-2">
        <div className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse mx-auto" />
        <p className="text-xs font-mono text-neutral-400">{statusMessage}</p>
      </div>
    </main>
  );
}
