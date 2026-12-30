"use client";

import { useEffect, useState, type FormEvent } from "react";
import Image from "next/image";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  AlertCircleIcon,
  ArrowLeft01Icon,
  ArrowRight01Icon,
  Cancel01Icon,
  CheckmarkCircle02Icon,
  Copy01Icon,
  Download01Icon,
  Mail01Icon,
  MailSend01Icon,
  MaximizeScreenIcon,
  SmartPhone01Icon,
  UserCheck01Icon,
  UserIcon,
} from "@hugeicons/core-free-icons";
import { RelayLogo } from "@/components/relay-logo";
import type { TesterResponse } from "@/app/api/tester/route";

export const RELAY_APK_URL =
  "https://github.com/RelayHQX/Releases/releases/download/1.0.0/Relay.apk";

interface FeatureItem {
  src: string;
  title: string;
  description: string;
  width: number;
  height: number;
}

const HERO_FEATURE: FeatureItem = {
  src: "/your_inbox_reimagined_7_inch_tablet.jpeg",
  title: "Relay Mail — Your inbox, reimagined",
  description:
    "Focused inbox categories, quick unread filtering, and seamless composition across mobile and tablet.",
  width: 1600,
  height: 900,
};

const FEATURES: FeatureItem[] = [
  {
    src: "/compose_with_ease_play_store_screenshot.jpeg",
    title: "Compose with ease",
    description:
      "Floating inline composer with seamless attachments, formatting, and voice notes.",
    width: 900,
    height: 1600,
  },
  {
    src: "/read_without_distractions_play_store_screenshot.jpeg",
    title: "Read without distractions",
    description:
      "Clean message rendering with instant reply, forward, and reaction actions.",
    width: 900,
    height: 1600,
  },
  {
    src: "/dedicated_sender_subscription_pages_play_store_screenshot.jpeg",
    title: "Dedicated sender & subscription pages",
    description:
      "View every thread from a sender and block or unsubscribe in a single tap.",
    width: 900,
    height: 1600,
  },
];

export function HomeShowcase() {
  const [showTesterForm, setShowTesterForm] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState<TesterResponse | null>(null);
  const [copied, setCopied] = useState(false);

  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const [heroExpanded, setHeroExpanded] = useState(false);

  useEffect(() => {
    if (activeIndex === null && !heroExpanded) return;

    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setActiveIndex(null);
        setHeroExpanded(false);
      } else if (activeIndex !== null && e.key === "ArrowRight") {
        setActiveIndex((prev) =>
          prev === null ? null : (prev + 1) % FEATURES.length
        );
      } else if (activeIndex !== null && e.key === "ArrowLeft") {
        setActiveIndex((prev) =>
          prev === null
            ? null
            : (prev - 1 + FEATURES.length) % FEATURES.length
        );
      }
    }

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [activeIndex, heroExpanded]);

  async function handleTesterSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);

    const trimmedName = name.trim();
    const trimmedEmail = email.trim();

    if (!trimmedName) {
      setError("Please enter your name.");
      return;
    }

    if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setError("Please enter a valid email address.");
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await fetch("/api/tester", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: trimmedName, email: trimmedEmail }),
      });

      const data = (await res.json()) as TesterResponse;
      if (!res.ok || !data.ok) {
        setError(data.error || "Unable to submit your request. Please try again.");
        return;
      }

      setSubmitted(data);
      if (data.delivery === "mailto" && data.mailtoUrl) {
        window.location.href = data.mailtoUrl;
      }
    } catch {
      setError("Network error while submitting. Please try again.");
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
      // Clipboard unavailable
    }
  }

  function resetTesterForm() {
    setSubmitted(null);
    setError(null);
    setCopied(false);
    setName("");
    setEmail("");
  }

  const activeFeature = heroExpanded
    ? HERO_FEATURE
    : activeIndex !== null
      ? FEATURES[activeIndex]
      : null;

  function closeLightbox() {
    setActiveIndex(null);
    setHeroExpanded(false);
  }

  return (
    <>
      {/* Hero Section: Full first-screen height, two-column split */}
      <section className="w-full min-h-screen flex items-center py-10 sm:py-14">
        <div className="w-full max-w-6xl mx-auto flex flex-col lg:flex-row lg:items-center gap-8 lg:gap-10">
          {/* Left Side: Details & Action Buttons */}
          <div className="lg:w-[36%] text-left space-y-5">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-[11px] font-medium bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
              <span>Ready to Install · v1.0.0</span>
            </div>

            <div className="space-y-2.5">
              <div className="flex items-center justify-start">
                <RelayLogo className="h-7 sm:h-8 w-auto text-white" />
                <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight text-white">
                  elay Mail
                </h1>
              </div>

              <p className="text-xs sm:text-sm text-neutral-400 leading-relaxed max-w-sm">
                Private on your device — nothing stored on RelayHQ servers. Your
                mail belongs to you. Email in your flow.
              </p>
            </div>

            {/* Primary Action Buttons */}
            <div className="flex flex-wrap items-center justify-start gap-2.5">
              <a
                href={RELAY_APK_URL}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full text-xs sm:text-sm font-medium bg-white text-black hover:bg-neutral-200 transition-all active:scale-95 shadow-2xl"
              >
                <HugeiconsIcon icon={Download01Icon} size={15} />
                <span>Download Now</span>
              </a>

              <button
                type="button"
                onClick={() => setShowTesterForm((prev) => !prev)}
                aria-expanded={showTesterForm}
                aria-controls="tester-signup-panel"
                className={`inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full text-xs sm:text-sm font-medium border transition-all active:scale-95 cursor-pointer ${
                  showTesterForm
                    ? "bg-white/18 text-white border-white/25"
                    : "bg-white/8 hover:bg-white/14 text-white border-white/12"
                }`}
              >
                <HugeiconsIcon icon={UserCheck01Icon} size={15} />
                <span>Be a Tester</span>
              </button>
            </div>

            <div className="pt-1">
              <a
                href="https://www.producthunt.com/products/relay-mail?embed=true&utm_source=badge-featured&utm_medium=badge&utm_campaign=badge-relay-mail"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-block transition-opacity hover:opacity-90"
              >
                <Image
                  unoptimized
                  alt="Relay Mail - Email in your flow | Product Hunt"
                  width={250}
                  height={54}
                  src="https://api.producthunt.com/widgets/embed-image/v1/featured.svg?post_id=1392076&theme=dark&t=1798646083497"
                  className="h-11 w-auto"
                />
              </a>
            </div>

            {/* Expandable Tester Form */}
            {showTesterForm && (
              <div
                id="tester-signup-panel"
                className="w-full max-w-lg text-left rounded-2xl bg-white/6 backdrop-blur-xl border border-white/12 p-5 shadow-2xl"
              >
                <div className="flex items-start justify-between gap-3 mb-4">
                  <div>
                    <h2 className="text-base font-semibold text-white">
                      Join Beta Testing
                    </h2>
                    <p className="text-xs text-neutral-400 mt-1">
                      Enter your name and email to get early tester updates and
                      Play Store testing access.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowTesterForm(false)}
                    aria-label="Close tester form"
                    className="p-1.5 rounded-full text-neutral-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                  >
                    <HugeiconsIcon icon={Cancel01Icon} size={15} />
                  </button>
                </div>

                {submitted ? (
                  <div className="space-y-4">
                    <div className="flex items-start gap-3">
                      <div className="w-9 h-9 rounded-xl bg-emerald-500/10 border border-emerald-500/25 flex items-center justify-center shrink-0">
                        <HugeiconsIcon
                          icon={CheckmarkCircle02Icon}
                          size={18}
                          className="text-emerald-400"
                        />
                      </div>
                      <div>
                        <h3 className="text-sm font-semibold text-white">
                          {submitted.delivery === "mailto"
                            ? "Send Your Tester Request"
                            : "Tester Request Sent"}
                        </h3>
                        <p className="text-xs text-neutral-300 mt-1 leading-relaxed">
                          {submitted.delivery === "mailto" ? (
                            <>
                              Your email draft to{" "}
                              <span className="font-mono text-white">
                                {submitted.recipient}
                              </span>{" "}
                              is ready. Send it from your mail app to join the
                              testing list.
                            </>
                          ) : (
                            <>
                              Thanks! Your details have been sent to{" "}
                              <span className="font-mono text-white">
                                {submitted.recipient}
                              </span>
                              .
                            </>
                          )}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {submitted.delivery === "mailto" && submitted.mailtoUrl && (
                        <a
                          href={submitted.mailtoUrl}
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-medium bg-white text-black hover:bg-neutral-200 transition-colors"
                        >
                          <HugeiconsIcon icon={MailSend01Icon} size={14} />
                          <span>Open Email App</span>
                        </a>
                      )}
                      {submitted.summary && (
                        <button
                          type="button"
                          onClick={handleCopySummary}
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-medium text-white bg-white/10 hover:bg-white/15 border border-white/10 transition-colors cursor-pointer"
                        >
                          <HugeiconsIcon icon={Copy01Icon} size={14} />
                          <span>{copied ? "Copied!" : "Copy Details"}</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={resetTesterForm}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-medium text-neutral-300 hover:text-white border border-white/10 hover:bg-white/5 transition-colors cursor-pointer"
                      >
                        <span>Reset</span>
                      </button>
                    </div>
                  </div>
                ) : (
                  <form onSubmit={handleTesterSubmit} noValidate className="space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="space-y-1.5">
                        <label
                          htmlFor="tester-name"
                          className="flex items-center gap-1.5 text-xs font-medium text-neutral-300"
                        >
                          <HugeiconsIcon icon={UserIcon} size={13} />
                          <span>Name</span>
                        </label>
                        <input
                          id="tester-name"
                          type="text"
                          required
                          value={name}
                          onChange={(e) => {
                            setName(e.target.value);
                            if (error) setError(null);
                          }}
                          placeholder="Your name"
                          className="w-full rounded-xl bg-black/50 border border-white/15 px-3.5 py-2.5 text-sm text-white placeholder:text-neutral-500 focus:outline-none focus:border-white/40 transition-colors"
                        />
                      </div>

                      <div className="space-y-1.5">
                        <label
                          htmlFor="tester-email"
                          className="flex items-center gap-1.5 text-xs font-medium text-neutral-300"
                        >
                          <HugeiconsIcon icon={Mail01Icon} size={13} />
                          <span>Email</span>
                        </label>
                        <input
                          id="tester-email"
                          type="email"
                          required
                          value={email}
                          onChange={(e) => {
                            setEmail(e.target.value);
                            if (error) setError(null);
                          }}
                          placeholder="you@gmail.com"
                          className="w-full rounded-xl bg-black/50 border border-white/15 px-3.5 py-2.5 text-sm text-white placeholder:text-neutral-500 focus:outline-none focus:border-white/40 transition-colors"
                        />
                      </div>
                    </div>

                    {error && (
                      <div className="rounded-xl bg-red-500/10 border border-red-500/20 px-3.5 py-2 flex items-center gap-2 text-xs text-red-300">
                        <HugeiconsIcon
                          icon={AlertCircleIcon}
                          size={14}
                          className="text-red-400 shrink-0"
                        />
                        <span>{error}</span>
                      </div>
                    )}

                    <div className="flex items-center justify-end gap-2 pt-1">
                      <button
                        type="submit"
                        disabled={isSubmitting}
                        className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full text-xs font-medium bg-white text-black hover:bg-neutral-200 transition-all active:scale-95 disabled:opacity-50 cursor-pointer"
                      >
                        <HugeiconsIcon icon={MailSend01Icon} size={14} />
                        <span>
                          {isSubmitting ? "Submitting..." : "Request Tester Access"}
                        </span>
                      </button>
                    </div>
                  </form>
                )}
              </div>
            )}
          </div>

          {/* Right Side: Hero Feature Image */}
          <div className="lg:w-[64%] flex-1">
            <button
              type="button"
              onClick={() => setHeroExpanded(true)}
              className="group relative w-full block rounded-2xl sm:rounded-3xl bg-black border border-white/12 hover:border-white/25 overflow-hidden shadow-2xl transition-all cursor-pointer focus:outline-none focus:border-white/40"
            >
              <Image
                src={HERO_FEATURE.src}
                alt={HERO_FEATURE.title}
                width={HERO_FEATURE.width}
                height={HERO_FEATURE.height}
                priority
                className="w-full h-auto object-cover transition-transform duration-300 group-hover:scale-[1.015]"
              />
              <span className="absolute top-3.5 right-3.5 w-9 h-9 rounded-full bg-black/70 backdrop-blur-md border border-white/15 flex items-center justify-center text-white/80 group-hover:text-white group-hover:bg-black/90 transition-colors">
                <HugeiconsIcon icon={MaximizeScreenIcon} size={15} />
              </span>
            </button>
          </div>
        </div>
      </section>

      {/* Feature Screenshots Gallery: Full-screen showcase section */}
      <section className="w-full min-h-screen flex flex-col justify-center py-12 sm:py-16">
        <div className="w-full max-w-5xl mx-auto">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 mb-5 px-1">
            <div>
              <div className="inline-flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wider text-neutral-400 mb-1">
                <HugeiconsIcon icon={SmartPhone01Icon} size={13} />
                <span>Inside Relay Mail</span>
              </div>
              <h2 className="text-lg sm:text-xl font-semibold tracking-tight text-white">
                Built for focus, speed &amp; clarity
              </h2>
            </div>
            <p className="text-xs text-neutral-500">
              Click any preview to expand
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
            {FEATURES.map((feature, index) => (
              <button
                key={feature.src}
                type="button"
                onClick={() => setActiveIndex(index)}
                className="group text-left rounded-2xl bg-white/4 hover:bg-white/8 border border-white/10 hover:border-white/20 overflow-hidden transition-all flex flex-col cursor-pointer focus:outline-none focus:border-white/40"
              >
                <div className="relative w-full aspect-9/16 bg-black overflow-hidden">
                  <Image
                    src={feature.src}
                    alt={feature.title}
                    width={feature.width}
                    height={feature.height}
                    className="w-full h-full object-cover object-top transition-transform duration-300 group-hover:scale-[1.03]"
                  />
                  <span className="absolute top-3 right-3 w-8 h-8 rounded-full bg-black/70 backdrop-blur-md border border-white/15 flex items-center justify-center text-white/80 group-hover:text-white group-hover:bg-black/90 transition-colors">
                    <HugeiconsIcon icon={MaximizeScreenIcon} size={14} />
                  </span>
                </div>

                <div className="p-3.5 sm:p-4 border-t border-white/10 space-y-1 flex-1">
                  <h3 className="text-sm font-medium text-white leading-snug">
                    {feature.title}
                  </h3>
                  <p className="text-xs text-neutral-400 leading-relaxed">
                    {feature.description}
                  </p>
                </div>
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Lightbox Overlay */}
      {activeFeature && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={activeFeature.title}
          onClick={closeLightbox}
          className="fixed inset-0 z-50 bg-black/90 backdrop-blur-xl flex items-center justify-center p-4 sm:p-8"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-5xl max-h-[92vh] rounded-3xl bg-neutral-950/95 border border-white/15 shadow-2xl overflow-hidden flex flex-col"
          >
            {/* Top Bar */}
            <div className="px-5 py-3.5 border-b border-white/10 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3 min-w-0">
                {activeIndex !== null && (
                  <span className="text-xs font-mono text-neutral-400 px-2.5 py-1 rounded-full bg-white/5 border border-white/10 shrink-0">
                    {activeIndex + 1} / {FEATURES.length}
                  </span>
                )}
                <h3 className="text-sm sm:text-base font-medium text-white truncate">
                  {activeFeature.title}
                </h3>
              </div>

              <button
                type="button"
                onClick={closeLightbox}
                aria-label="Close preview"
                className="p-2 rounded-full text-neutral-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer shrink-0"
              >
                <HugeiconsIcon icon={Cancel01Icon} size={18} />
              </button>
            </div>

            {/* Image Stage */}
            <div className="relative flex-1 min-h-0 bg-black flex items-center justify-center p-3 sm:p-5">
              {activeIndex !== null && (
                <button
                  type="button"
                  onClick={() =>
                    setActiveIndex(
                      (activeIndex - 1 + FEATURES.length) % FEATURES.length
                    )
                  }
                  aria-label="Previous screenshot"
                  className="absolute left-3 sm:left-5 z-10 w-10 h-10 rounded-full bg-white/10 hover:bg-white/20 backdrop-blur-md border border-white/15 flex items-center justify-center text-white transition-all active:scale-95 cursor-pointer"
                >
                  <HugeiconsIcon icon={ArrowLeft01Icon} size={18} />
                </button>
              )}

              <Image
                src={activeFeature.src}
                alt={activeFeature.title}
                width={activeFeature.width}
                height={activeFeature.height}
                className="max-h-[72vh] w-auto h-auto object-contain rounded-2xl border border-white/10 shadow-2xl"
                priority
              />

              {activeIndex !== null && (
                <button
                  type="button"
                  onClick={() =>
                    setActiveIndex((activeIndex + 1) % FEATURES.length)
                  }
                  aria-label="Next screenshot"
                  className="absolute right-3 sm:right-5 z-10 w-10 h-10 rounded-full bg-white/10 hover:bg-white/20 backdrop-blur-md border border-white/15 flex items-center justify-center text-white transition-all active:scale-95 cursor-pointer"
                >
                  <HugeiconsIcon icon={ArrowRight01Icon} size={18} />
                </button>
              )}
            </div>

            {/* Bottom Caption & Download CTA */}
            <div className="px-5 py-4 border-t border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white/3">
              <p className="text-xs sm:text-sm text-neutral-300 leading-relaxed">
                {activeFeature.description}
              </p>

              <a
                href={RELAY_APK_URL}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full text-xs font-medium bg-white text-black hover:bg-neutral-200 transition-all active:scale-95 shrink-0"
              >
                <HugeiconsIcon icon={Download01Icon} size={15} />
                <span>Download Now</span>
              </a>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
