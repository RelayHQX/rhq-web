import type { Metadata } from "next";
import { Navbar } from "@/components/navbar";
import { AdminShell } from "@/components/admin-shell";
import { AdminSystemView } from "@/components/admin-system";

export const metadata: Metadata = {
  title: "System & Workers — Admin — Relay Mail",
  robots: {
    index: false,
    follow: false,
  },
};

export default function AdminSystemPage() {
  return (
    <main className="min-h-screen w-full bg-black text-white selection:bg-white/20 selection:text-white">
      <Navbar title="System" />

      <div className="max-w-6xl mx-auto px-6 pt-24 pb-28 sm:px-10 sm:pt-28 sm:pb-32">
        <AdminShell>
          <AdminSystemView />
        </AdminShell>
      </div>
    </main>
  );
}
