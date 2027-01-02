"use client";

import { useEffect, type ReactNode } from "react";
import { HugeiconsIcon, type IconSvgElement } from "@hugeicons/react";
import {
  AlertCircleIcon,
  Cancel01Icon,
  CheckmarkCircle02Icon,
  RefreshIcon,
} from "@hugeicons/core-free-icons";

export interface ConfirmModalProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel: string;
  cancelLabel?: string;
  tone?: "default" | "danger" | "warning";
  icon?: IconSvgElement;
  isLoading?: boolean;
  children?: ReactNode;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmModal({
  open,
  title,
  description,
  confirmLabel,
  cancelLabel = "Cancel",
  tone = "default",
  icon,
  isLoading = false,
  children,
  onConfirm,
  onCancel,
}: ConfirmModalProps) {
  useEffect(() => {
    if (!open) return;

    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape" && !isLoading) {
        onCancel();
      }
    }

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [open, isLoading, onCancel]);

  if (!open) return null;

  const badgeStyles =
    tone === "danger"
      ? "bg-red-500/15 border-red-500/25 text-red-400"
      : tone === "warning"
        ? "bg-amber-500/15 border-amber-500/25 text-amber-400"
        : "bg-white/10 border-white/15 text-white";

  const confirmBtnStyles =
    tone === "danger"
      ? "bg-red-500 text-white hover:bg-red-400"
      : tone === "warning"
        ? "bg-amber-400 text-black hover:bg-amber-300"
        : "bg-white text-black hover:bg-neutral-200";

  const headerIcon =
    icon ??
    (tone === "danger" || tone === "warning"
      ? AlertCircleIcon
      : CheckmarkCircle02Icon);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-modal-title"
      onClick={() => {
        if (!isLoading) onCancel();
      }}
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4 sm:p-6"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-3xl bg-neutral-950 border border-white/15 shadow-2xl overflow-hidden"
      >
        <div className="px-6 pt-5 pb-4 border-b border-white/10 flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div
              className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 ${badgeStyles}`}
            >
              <HugeiconsIcon icon={headerIcon} size={18} />
            </div>
            <h2
              id="confirm-modal-title"
              className="text-base font-semibold text-white"
            >
              {title}
            </h2>
          </div>

          <button
            type="button"
            disabled={isLoading}
            onClick={onCancel}
            aria-label="Close confirmation"
            className="p-1.5 rounded-full text-neutral-400 hover:text-white hover:bg-white/10 transition-colors disabled:opacity-40 cursor-pointer"
          >
            <HugeiconsIcon icon={Cancel01Icon} size={16} />
          </button>
        </div>

        <div className="px-6 py-5 space-y-4">
          <p className="text-sm text-neutral-300 leading-relaxed">
            {description}
          </p>
          {children}
        </div>

        <div className="px-6 py-4 bg-white/3 border-t border-white/10 flex flex-wrap items-center justify-end gap-2.5">
          <button
            type="button"
            disabled={isLoading}
            onClick={onCancel}
            className="px-4 py-2 rounded-full text-xs sm:text-sm font-medium text-neutral-300 hover:text-white bg-white/5 hover:bg-white/10 border border-white/10 transition-colors disabled:opacity-40 cursor-pointer"
          >
            {cancelLabel}
          </button>

          <button
            type="button"
            disabled={isLoading}
            onClick={onConfirm}
            className={`inline-flex items-center gap-2 px-5 py-2 rounded-full text-xs sm:text-sm font-medium transition-all active:scale-95 disabled:opacity-50 cursor-pointer ${confirmBtnStyles}`}
          >
            {isLoading && (
              <HugeiconsIcon
                icon={RefreshIcon}
                size={14}
                className="animate-spin"
              />
            )}
            <span>{isLoading ? "Processing..." : confirmLabel}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
