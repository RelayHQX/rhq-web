import Link from "next/link";
import { connection } from "next/server";
import { fetchServerHealth } from "@/lib/health";

interface StatusPillProps {
  label: string;
  dotClass: string;
  textClass: string;
  ariaLabel: string;
}

function StatusPill({
  label,
  dotClass,
  textClass,
  ariaLabel,
}: StatusPillProps) {
  return (
    <Link
      href="/status"
      aria-label={ariaLabel}
      className="fixed bottom-4 right-4 sm:bottom-6 sm:right-6 z-40 inline-flex items-center gap-2 px-3.5 py-2 rounded-full text-xs font-medium bg-white/6 hover:bg-white/12 backdrop-blur-xl border border-white/10 shadow-2xl transition-all active:scale-95"
    >
      <span className="text-neutral-300">RelayHQ</span>
      <span className={`inline-flex items-center gap-1.5 ${textClass}`}>
        <span className={`w-1.5 h-1.5 rounded-full ${dotClass}`} />
        <span>{label}</span>
      </span>
    </Link>
  );
}

export function HomeStatusBadgeFallback() {
  return (
    <StatusPill
      label="Checking"
      dotClass="bg-neutral-500 animate-pulse"
      textClass="text-neutral-400"
      ariaLabel="RelayHQ status: Checking"
    />
  );
}

export async function HomeStatusBadge() {
  await connection();
  const result = await fetchServerHealth();

  let label = "Offline";
  let dotClass = "bg-red-400";
  let textClass = "text-red-400";

  if (result.ok) {
    const isHealthy =
      result.data.status.toLowerCase() === "ok" &&
      result.data.database.connected;

    if (isHealthy) {
      label = "Operational";
      dotClass = "bg-emerald-400 animate-pulse";
      textClass = "text-emerald-400";
    } else {
      label = "Degraded";
      dotClass = "bg-amber-400";
      textClass = "text-amber-400";
    }
  }

  return (
    <StatusPill
      label={label}
      dotClass={dotClass}
      textClass={textClass}
      ariaLabel={`RelayHQ status: ${label}`}
    />
  );
}
