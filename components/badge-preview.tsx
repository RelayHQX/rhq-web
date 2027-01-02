"use client";

import { useEffect, useState } from "react";
import { HugeiconsIcon, type IconSvgElement } from "@hugeicons/react";
import { Award01Icon } from "@hugeicons/core-free-icons";

type IconRegistry = Record<string, IconSvgElement>;

let cachedRegistry: IconRegistry | null = null;
let registryPromise: Promise<IconRegistry> | null = null;

function loadIconRegistry(): Promise<IconRegistry> {
  if (cachedRegistry) return Promise.resolve(cachedRegistry);
  if (!registryPromise) {
    registryPromise = import("@hugeicons/core-free-icons").then((mod) => {
      cachedRegistry = mod as unknown as IconRegistry;
      return cachedRegistry;
    });
  }
  return registryPromise;
}

function resolveIconFromRegistry(
  registry: IconRegistry,
  rawName?: string | null
): { icon: IconSvgElement; matchedName: string | null } {
  const input = rawName?.trim();
  if (!input) {
    return { icon: Award01Icon, matchedName: null };
  }

  if (registry[input]) {
    return { icon: registry[input], matchedName: input };
  }

  const withSuffix = input.endsWith("Icon") ? input : `${input}Icon`;
  if (registry[withSuffix]) {
    return { icon: registry[withSuffix], matchedName: withSuffix };
  }

  const lower = input.toLowerCase();
  const lowerWithSuffix = withSuffix.toLowerCase();
  const keys = Object.keys(registry);
  const foundKey = keys.find((k) => {
    const kl = k.toLowerCase();
    return (
      (kl === lower || kl === lowerWithSuffix) &&
      !kl.endsWith("freeicons")
    );
  });

  if (foundKey && registry[foundKey]) {
    return { icon: registry[foundKey], matchedName: foundKey };
  }

  return { icon: Award01Icon, matchedName: null };
}

export function useHugeiconLookup(iconName?: string | null): {
  icon: IconSvgElement;
  matchedName: string | null;
  loaded: boolean;
} {
  const [registry, setRegistry] = useState<IconRegistry | null>(cachedRegistry);

  useEffect(() => {
    if (registry) return;
    let cancelled = false;
    void loadIconRegistry().then((reg) => {
      if (!cancelled) setRegistry(reg);
    });
    return () => {
      cancelled = true;
    };
  }, [registry]);

  if (!registry) {
    return { icon: Award01Icon, matchedName: null, loaded: false };
  }

  const resolved = resolveIconFromRegistry(registry, iconName);
  return { ...resolved, loaded: true };
}

export interface BadgePreviewProps {
  name: string;
  color?: string | null;
  icon?: string | null;
  image?: boolean;
  iconUrl?: string | null;
  size?: "sm" | "md";
}

function toSubtleTint(hex?: string | null): string {
  const clean = hex?.trim();
  if (clean && /^#[0-9a-fA-F]{6}$/.test(clean)) {
    return `${clean}18`;
  }
  return "rgba(255, 255, 255, 0.07)";
}

function toBorderTint(hex?: string | null): string {
  const clean = hex?.trim();
  if (clean && /^#[0-9a-fA-F]{6}$/.test(clean)) {
    return `${clean}55`;
  }
  return "rgba(255, 255, 255, 0.16)";
}

export function BadgePillPreview({
  name,
  color,
  icon,
  image,
  iconUrl,
  size = "md",
}: BadgePreviewProps) {
  const { icon: resolvedIcon } = useHugeiconLookup(image ? null : icon);
  const [imgError, setImgError] = useState(false);

  const accent = color?.trim() || "#FBBF24";
  const iconSize = size === "sm" ? 14 : 17;
  const showImage = Boolean(image && iconUrl?.trim() && !imgError);

  return (
    <span
      className={`inline-flex items-center gap-2 rounded-full border font-medium text-white ${
        size === "sm" ? "px-3 py-1 text-xs" : "px-3.5 py-1.5 text-sm"
      }`}
      style={{
        backgroundColor: toSubtleTint(accent),
        borderColor: toBorderTint(accent),
      }}
    >
      {showImage ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={iconUrl!}
          alt={name || "Badge icon"}
          onError={() => setImgError(true)}
          className="rounded-full object-cover shrink-0"
          style={{ width: iconSize, height: iconSize }}
        />
      ) : (
        <HugeiconsIcon
          icon={resolvedIcon}
          size={iconSize}
          style={{ color: accent }}
          className="shrink-0"
        />
      )}
      <span>{name || "Badge Preview"}</span>
    </span>
  );
}
