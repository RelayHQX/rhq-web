import type { Metadata } from "next";
import { Navbar } from "@/components/navbar";
import { AccountDeleteForm } from "@/components/account-delete-form";

export const metadata: Metadata = {
  title: "Account Deletion — Relay Mail",
  description:
    "Request permanent deletion of your Relay Mail account and associated data.",
};

export default function AccountDeletePage() {
  return (
    <main className="min-h-screen w-full bg-black text-white selection:bg-white/20 selection:text-white">
      <Navbar title="Account Deletion" />

      <div className="max-w-2xl mx-auto px-6 pt-24 pb-28 sm:px-8 sm:pt-28 sm:pb-32">
        <AccountDeleteForm />
      </div>
    </main>
  );
}
