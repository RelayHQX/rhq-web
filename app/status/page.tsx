import { Suspense } from "react";
import type { Metadata } from "next";
import { connection } from "next/server";
import { Navbar } from "@/components/navbar";
import {
  StatusDashboard,
  StatusSkeleton,
} from "@/components/status-dashboard";
import { StatusAccountCheck } from "@/components/status-account-check";
import { fetchServerHealth } from "@/lib/health";

export const metadata: Metadata = {
  title: "System Status — Relay Mail",
  description: "Live server health, database, memory, and worker status for Relay Mail.",
};

async function StatusLoader() {
  await connection();
  const result = await fetchServerHealth();
  return <StatusDashboard initialResult={result} />;
}

export default function StatusPage() {
  return (
    <main className="min-h-screen w-full bg-black text-white selection:bg-white/20 selection:text-white">
      <Navbar title="Status" />

      <div className="max-w-4xl mx-auto px-6 pt-24 pb-28 sm:px-8 sm:pt-28 sm:pb-32">
        <header className="mb-8">
          <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-white">
            System Status
          </h1>
          <p className="text-sm text-neutral-400 mt-1.5">
            Real-time health metrics from{" "}
            <span className="font-mono text-neutral-300">
              api.relaymail.online
            </span>
          </p>
        </header>

        <Suspense fallback={<StatusSkeleton />}>
          <StatusLoader />
        </Suspense>

        <StatusAccountCheck />
      </div>
    </main>
  );
}
