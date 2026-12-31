import type { Metadata } from "next";
import { Navbar } from "@/components/navbar";
import { AdminDashboard } from "@/components/admin-dashboard";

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

      <div className="max-w-5xl mx-auto px-6 pt-24 pb-28 sm:px-8 sm:pt-28 sm:pb-32">
        <AdminDashboard />
      </div>
    </main>
  );
}
