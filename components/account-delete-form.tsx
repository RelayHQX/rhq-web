"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { HugeiconsIcon, type IconSvgElement } from "@hugeicons/react";
import {
  AlertCircleIcon,
  ArrowRight01Icon,
  Cancel01Icon,
  CheckmarkCircle02Icon,
  Clock01Icon,
  Copy01Icon,
  Delete02Icon,
  InformationCircleIcon,
  Mail01Icon,
  MailOpenIcon,
  MailSend01Icon,
  Settings02Icon,
  Shield01Icon,
  UserAccountIcon,
  UserIdVerificationIcon,
  Wrench01Icon,
} from "@hugeicons/core-free-icons";
import type { AccountDeleteResponse } from "@/app/api/account/delete/route";

interface DeletionStep {
  icon: IconSvgElement;
  title: string;
  description: string;
}

const DELETION_STEPS: DeletionStep[] = [
  {
    icon: Clock01Icon,
    title: "Takes up to 7 business days",
    description:
      "Account deletion gradually takes around 7 business days, and sometimes a little longer depending on verification and cleanup.",
  },
  {
    icon: Wrench01Icon,
    title: "We'll try to help first",
    description:
      "If you share a reason we can fix, we will email you first and try to resolve the issue for you.",
  },
  {
    icon: MailOpenIcon,
    title: "Confirmation email",
    description:
      "If you still want to delete your account, we will send you a confirmation email to verify before proceeding.",
  },
  {
    icon: Shield01Icon,
    title: "Sessions revoked & expired first",
    description:
      "First, we immediately revoke and expire all of your active Relay Mail sessions.",
  },
  {
    icon: Delete02Icon,
    title: "Profile & associated data removed",
    description:
      "Then we remove your entire user profile, connected Google account data, OAuth credentials, and extra data around it such as snoozed email data.",
  },
];

export function AccountDeleteForm() {
  const [userId, setUserId] = useState("");
  const [reason, setReason] = useState("");
  const [showInfo, setShowInfo] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState<AccountDeleteResponse | null>(null);
  const [copied, setCopied] = useState(false);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);

    const trimmedId = userId.trim();
    if (!trimmedId) {
      setError("Please enter your RelayID to submit a deletion request.");
      return;
    }

    setIsSubmitting(true);
    try {
      const response = await fetch("/api/account/delete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId: trimmedId,
          reason: reason.trim(),
        }),
      });

      const data = (await response.json()) as AccountDeleteResponse;

      if (!response.ok || !data.ok) {
        setError(data.error || "Unable to submit your request. Please try again.");
        return;
      }

      setSubmitted(data);

      if (data.delivery === "mailto" && data.mailtoUrl) {
        window.location.href = data.mailtoUrl;
      }
    } catch {
      setError("Network error while submitting your request. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleCopySummary() {
    if (!submitted?.summary) return;
    try {
      await navigator.clipboard.writeText(submitted.summary);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard unavailable in this context
    }
  }

  function handleReset() {
    setSubmitted(null);
    setError(null);
    setCopied(false);
    setUserId("");
    setReason("");
  }

  return (
    <div className="space-y-5">
      {/* Header + Info Button */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-white">
            Account Deletion
          </h1>
          <p className="text-sm text-neutral-400 mt-1.5">
            Request permanent removal of your Relay Mail account and data.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowInfo((prev) => !prev)}
          aria-expanded={showInfo}
          aria-controls="deletion-process-info"
          className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-full text-xs font-medium border transition-all active:scale-95 shrink-0 cursor-pointer ${
            showInfo
              ? "bg-white text-black border-white"
              : "bg-white/10 hover:bg-white/15 text-white border-white/10"
          }`}
        >
          <HugeiconsIcon icon={InformationCircleIcon} size={15} />
          <span>How Deletion Works</span>
        </button>
      </div>

      {/* Expandable Deletion Process Info Panel */}
      {showInfo && (
        <section
          id="deletion-process-info"
          className="rounded-2xl bg-white/6 backdrop-blur-xl border border-white/15 overflow-hidden shadow-2xl"
        >
          <div className="px-5 py-3.5 border-b border-white/10 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-sm font-medium text-white">
              <HugeiconsIcon
                icon={InformationCircleIcon}
                size={16}
                className="text-neutral-300"
              />
              <span>What happens when you request deletion</span>
            </div>
            <button
              type="button"
              onClick={() => setShowInfo(false)}
              aria-label="Close deletion info"
              className="p-1 rounded-full text-neutral-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
            >
              <HugeiconsIcon icon={Cancel01Icon} size={15} />
            </button>
          </div>

          <div className="divide-y divide-white/10">
            {DELETION_STEPS.map((step) => (
              <div key={step.title} className="px-5 py-4 flex items-start gap-3.5">
                <div className="w-8 h-8 rounded-lg bg-white/10 border border-white/10 flex items-center justify-center shrink-0 mt-0.5">
                  <HugeiconsIcon
                    icon={step.icon}
                    size={16}
                    className="text-white"
                  />
                </div>
                <div className="space-y-1">
                  <h2 className="text-sm font-medium text-white">
                    {step.title}
                  </h2>
                  <p className="text-xs sm:text-sm text-neutral-400 leading-relaxed">
                    {step.description}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Main Card: Submitted State vs Form */}
      {submitted ? (
        <div className="rounded-2xl bg-white/6 backdrop-blur-xl border border-white/10 p-6 space-y-5 shadow-2xl">
          <div className="flex items-start gap-3.5">
            <div className="w-10 h-10 rounded-xl bg-emerald-500/10 border border-emerald-500/25 flex items-center justify-center shrink-0">
              <HugeiconsIcon
                icon={CheckmarkCircle02Icon}
                size={20}
                className="text-emerald-400"
              />
            </div>
            <div className="space-y-1">
              <h2 className="text-base font-semibold text-white">
                {submitted.delivery === "mailto"
                  ? "Send Your Deletion Email"
                  : "Deletion Request Received"}
              </h2>
              <p className="text-sm text-neutral-300 leading-relaxed">
                {submitted.delivery === "mailto" ? (
                  <>
                    Your email draft to{" "}
                    <span className="font-mono text-white">
                      {submitted.recipient}
                    </span>{" "}
                    has been prepared. Send the email from your mail app to
                    complete your request.
                  </>
                ) : (
                  <>
                    Your request has been forwarded to{" "}
                    <span className="font-mono text-white">
                      {submitted.recipient}
                    </span>
                    . Please allow up to 7 business days for processing.
                  </>
                )}
              </p>
            </div>
          </div>

          {submitted.summary && (
            <pre className="rounded-xl bg-black/60 border border-white/10 p-4 text-xs font-mono text-neutral-300 whitespace-pre-wrap wrap-break-word">
              {submitted.summary}
            </pre>
          )}

          <div className="flex flex-wrap items-center gap-2.5">
            {submitted.delivery === "mailto" && submitted.mailtoUrl && (
              <a
                href={submitted.mailtoUrl}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full text-xs font-medium bg-white text-black hover:bg-neutral-200 transition-colors"
              >
                <HugeiconsIcon icon={MailSend01Icon} size={14} />
                <span>Open Email App</span>
              </a>
            )}

            {submitted.summary && (
              <button
                type="button"
                onClick={handleCopySummary}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full text-xs font-medium text-white bg-white/10 hover:bg-white/15 border border-white/10 transition-colors cursor-pointer"
              >
                <HugeiconsIcon icon={Copy01Icon} size={14} />
                <span>{copied ? "Copied!" : "Copy Details"}</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleReset}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full text-xs font-medium text-neutral-300 hover:text-white bg-transparent hover:bg-white/5 border border-white/10 transition-colors cursor-pointer"
            >
              <span>Submit Another Request</span>
            </button>
          </div>
        </div>
      ) : (
        <form
          onSubmit={handleSubmit}
          noValidate
          className="rounded-2xl bg-white/6 backdrop-blur-xl border border-white/10 p-5 sm:p-6 space-y-5 shadow-2xl"
        >
          {/* User ID Input */}
          <div className="space-y-2">
            <label
              htmlFor="relay-user-id"
              className="flex items-center gap-2 text-sm font-medium text-white"
            >
              <HugeiconsIcon
                icon={UserIdVerificationIcon}
                size={16}
                className="text-neutral-300"
              />
              <span>User ID (RelayID)</span>
              <span className="text-xs font-normal text-red-400">*</span>
            </label>

            <input
              id="relay-user-id"
              name="userId"
              type="text"
              required
              autoComplete="off"
              spellCheck={false}
              value={userId}
              onChange={(e) => {
                setUserId(e.target.value);
                if (error) setError(null);
              }}
              placeholder="Paste your RelayID here"
              className="w-full rounded-xl bg-black/50 border border-white/15 px-3.5 py-2.5 text-sm font-mono text-white placeholder:text-neutral-500 focus:outline-none focus:border-white/40 transition-colors"
            />

            {/* How to find RelayID helper */}
            <div className="rounded-xl bg-white/4 border border-white/10 p-3.5 space-y-2">
              <div className="text-xs font-medium text-neutral-300">
                How to find your RelayID:
              </div>
              <div className="flex flex-wrap items-center gap-1.5 text-xs text-neutral-300">
                <span className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-white/8 border border-white/10">
                  <HugeiconsIcon icon={Settings02Icon} size={12} />
                  Settings
                </span>
                <HugeiconsIcon
                  icon={ArrowRight01Icon}
                  size={12}
                  className="text-neutral-500"
                />
                <span className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-white/8 border border-white/10">
                  <HugeiconsIcon icon={UserAccountIcon} size={12} />
                  Account
                </span>
                <HugeiconsIcon
                  icon={ArrowRight01Icon}
                  size={12}
                  className="text-neutral-500"
                />
                <span className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-white/8 border border-white/10 text-white font-medium">
                  <HugeiconsIcon icon={Copy01Icon} size={12} />
                  RelayID
                </span>
              </div>
              <p className="text-xs text-neutral-400 leading-relaxed">
                Click the <span className="text-white font-medium">RelayID</span>{" "}
                button in your account settings to copy or share your ID, then
                paste it above.
              </p>
            </div>
          </div>

          {/* Reason Input (Optional) */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="delete-reason"
                className="flex items-center gap-2 text-sm font-medium text-white"
              >
                <HugeiconsIcon
                  icon={Mail01Icon}
                  size={16}
                  className="text-neutral-300"
                />
                <span>Reason</span>
              </label>
              <span className="text-xs text-neutral-500">Optional</span>
            </div>

            <textarea
              id="delete-reason"
              name="reason"
              rows={4}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="You can leave this blank. If there's something we can fix, let us know and we'll email you to help."
              className="w-full rounded-xl bg-black/50 border border-white/15 px-3.5 py-2.5 text-sm text-white placeholder:text-neutral-500 focus:outline-none focus:border-white/40 transition-colors resize-y"
            />
          </div>

          {error && (
            <div className="rounded-xl bg-red-500/10 border border-red-500/20 px-3.5 py-2.5 flex items-center gap-2.5 text-xs text-red-300">
              <HugeiconsIcon
                icon={AlertCircleIcon}
                size={15}
                className="text-red-400 shrink-0"
              />
              <span>{error}</span>
            </div>
          )}

          <div className="pt-1 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <p className="text-xs text-neutral-500">
              Processing takes up to 7 business days.{" "}
              <Link
                href="/privacy"
                className="text-neutral-300 underline underline-offset-2 hover:text-white transition-colors"
              >
                Privacy Policy
              </Link>
            </p>

            <button
              type="submit"
              disabled={isSubmitting}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full text-xs font-medium bg-white text-black hover:bg-neutral-200 transition-all active:scale-95 disabled:opacity-50 shrink-0 cursor-pointer"
            >
              <HugeiconsIcon icon={MailSend01Icon} size={14} />
              <span>
                {isSubmitting ? "Submitting..." : "Request Account Deletion"}
              </span>
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
