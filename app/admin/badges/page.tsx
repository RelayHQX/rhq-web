import type { Metadata } from "next";
import { Navbar } from "@/components/navbar";
import { AdminShell } from "@/components/admin-shell";
import { AdminBadgesView } from "@/components/admin-badges";

export const metadata: Metadata = {
  title: "Badges — Admin — Relay Mail",
  robots: {
    index: false,
    follow: false,
  },
};

export default function AdminBadgesPage() {
  return (
    <main className="min-h-screen w-full bg-black text-white selection:bg-white/20 selection:text-white">
      <Navbar title="Badges" />

      <div className="max-w-6xl mx-auto px-6 pt-24 pb-28 sm:px-10 sm:pt-28 sm:pb-32">
        <AdminShell>
          <AdminBadgesView />
        </AdminShell>
      </div>
    </main>
  );
}
