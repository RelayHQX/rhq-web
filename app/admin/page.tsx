import type { Metadata } from "next";
import { Navbar } from "@/components/navbar";
import { AdminShell } from "@/components/admin-shell";
import { AdminOverview } from "@/components/admin-overview";

export const metadata: Metadata = {
  title: "Admin — Relay Mail",
  robots: {
    index: false,
    follow: false,
  },
};

export default function AdminPage() {
  return (
    <main className="min-h-screen w-full bg-black text-white selection:bg-white/20 selection:text-white">
      <Navbar title="Console" />

      <div className="max-w-6xl mx-auto px-6 pt-24 pb-28 sm:px-10 sm:pt-28 sm:pb-32">
        <AdminShell>
          <AdminOverview />
        </AdminShell>
      </div>
    </main>
  );
}
