import { Suspense } from "react";
import { LinkCard, type LinkItem } from "@/components/link-card";
import { HomeShowcase } from "@/components/home-showcase";
import {
  HomeStatusBadge,
  HomeStatusBadgeFallback,
} from "@/components/home-status-badge";

import {
  Github01Icon,
  PolicyIcon,
  News01Icon,
  Agreement03Icon,
} from "@hugeicons/core-free-icons";

const links: LinkItem[] = [
  {
    title: "Blogs",
    href: "https://blogs.relaymail.online",
    icon: News01Icon,
    isExternal: true,
  },
  {
    title: "Privacy Policy",
    href: "/privacy",
    icon: PolicyIcon,
  },
  {
    title: "Terms & Condition",
    href: "/terms",
    icon: Agreement03Icon,
  },
  {
    title: "GitHub",
    href: "https://github.com/relayhqx",
    icon: Github01Icon,
    isExternal: true,
  },
];

export default function Home() {
  return (
    <main className="min-h-screen w-full flex flex-col justify-between px-6 pb-24 sm:px-8 bg-black text-white selection:bg-white/20 selection:text-white relative">
      <div className="w-full">
        <HomeShowcase />
      </div>

      {/* Bottom Links & Legal Footer Section */}
      <footer className="w-full max-w-5xl mx-auto pt-12 border-t border-white/10 space-y-6">
        <div className="px-1">
          <p className="text-sm font-medium text-white">Resources &amp; Legal</p>
          <p className="text-xs text-neutral-500">
            Read updates, review our policies, or explore RelayHQ open source.
          </p>
        </div>

        <div className="w-full rounded-2xl bg-white/8 backdrop-blur-xl border border-white/10 overflow-hidden shadow-2xl">
          <div className="flex flex-col sm:flex-row divide-y sm:divide-y-0 sm:divide-x divide-white/10">
            {links.map((link) => (
              <LinkCard key={link.title} item={link} />
            ))}
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-1 text-xs text-neutral-500">
          <span>RelayHQ — Independent Developer Team</span>
          <span>© 2026 RelayHQ. All rights reserved.</span>
        </div>
      </footer>

      <Suspense fallback={<HomeStatusBadgeFallback />}>
        <HomeStatusBadge />
      </Suspense>
    </main>
  );
}
