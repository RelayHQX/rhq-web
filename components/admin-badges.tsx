"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  AlertCircleIcon,
  ArrowLeft01Icon,
  ArrowRight01Icon,
  Award01Icon,
  Cancel01Icon,
  CheckmarkCircle02Icon,
  Delete02Icon,
  Edit02Icon,
  Image01Icon,
  PlusSignIcon,
  RefreshIcon,
  Search01Icon,
  SparklesIcon,
  UserCheck01Icon,
  UserGroupIcon,
} from "@hugeicons/core-free-icons";
import { useAdminContext } from "@/components/admin-shell";
import { BadgePillPreview, useHugeiconLookup } from "@/components/badge-preview";
import { ConfirmModal } from "@/components/confirm-modal";
import {
  assignBadgeUsers,
  createStaffBadge,
  deleteStaffBadge,
  fetchBadgeHolders,
  fetchStaffBadges,
  lookupUserBadges,
  RESERVED_BADGE_SLUGS,
  resolveBadgeHolderCount,
  revokeBadgeUsers,
  updateStaffBadge,
  type BadgeCreatePayload,
  type BadgeDefinition,
  type BadgeHolderUser,
  type UserBadgeLookupResult,
} from "@/lib/relay-api";

const BADGE_PAGE_SIZE = 10;
const HOLDERS_PAGE_SIZE = 10;

const ICON_SUGGESTIONS = [
  "Award01Icon",
  "Rocket01Icon",
  "SparklesIcon",
  "CrownIcon",
  "FireIcon",
  "StarIcon",
  "CdIcon",
  "HeartCheckIcon",
];

interface BadgeFormState {
  slug: string;
  name: string;
  description: string;
  color: string;
  icon: string;
  image: boolean;
  iconUrl: string;
  displayOrder: string;
  isActive: boolean;
}

const DEFAULT_FORM: BadgeFormState = {
  slug: "",
  name: "",
  description: "",
  color: "#FBBF24",
  icon: "Rocket01Icon",
  image: false,
  iconUrl: "",
  displayOrder: "4",
  isActive: true,
};

function parseTargets(raw: string): {
  emails: string[];
  userIds: string[];
  total: number;
} {
  const tokens = Array.from(
    new Set(
      raw
        .split(/[\s,;]+/)
        .map((t) => t.trim())
        .filter(Boolean)
    )
  );
  const emails = tokens.filter((t) => t.includes("@"));
  const userIds = tokens.filter((t) => !t.includes("@"));
  return { emails, userIds, total: tokens.length };
}

function getHolderCount(badge: BadgeDefinition): number {
  return resolveBadgeHolderCount(badge) ?? 0;
}

type PendingBadgeAction =
  | {
      kind: "saveBadge";
      slug: string;
      isEdit: boolean;
      payload: BadgeCreatePayload;
    }
  | { kind: "deleteBadge"; slug: string; name: string }
  | {
      kind: "batch";
      action: "assign" | "revoke";
      slug: string;
      emails: string[];
      userIds: string[];
      total: number;
    }
  | {
      kind: "revokeSingle";
      slug: string;
      user: { email?: string; id?: string; displayName?: string | null };
    };

export function AdminBadgesView() {
  const { setFeedback } = useAdminContext();

  // Paginated badge catalog state
  const [badges, setBadges] = useState<BadgeDefinition[]>([]);
  const [badgesPage, setBadgesPage] = useState(1);
  const [badgesTotal, setBadgesTotal] = useState(0);
  const [badgesTotalPages, setBadgesTotalPages] = useState(1);
  const [badgesHasMore, setBadgesHasMore] = useState(false);
  const [loadingCatalog, setLoadingCatalog] = useState(true);
  const [searchInput, setSearchInput] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [includeInactive, setIncludeInactive] = useState(false);

  // Create / Edit Badge Form state
  const [showForm, setShowForm] = useState(false);
  const [editingSlug, setEditingSlug] = useState<string | null>(null);
  const [form, setForm] = useState<BadgeFormState>(DEFAULT_FORM);
  const [savingBadge, setSavingBadge] = useState(false);

  // Live icon preview lookup
  const iconLookup = useHugeiconLookup(form.image ? null : form.icon);

  // Batch Assign / Revoke state
  const [targetBadgeSlug, setTargetBadgeSlug] = useState("early_supporter");
  const [targetUsersInput, setTargetUsersInput] = useState("");
  const [mutatingTargets, setMutatingTargets] = useState<
    "assign" | "revoke" | null
  >(null);

  // User Lookup state
  const [lookupInput, setLookupInput] = useState("");
  const [lookingUp, setLookingUp] = useState(false);
  const [lookupResult, setLookupResult] =
    useState<UserBadgeLookupResult | null>(null);

  // Paginated holders viewer state
  const [holdersSlug, setHoldersSlug] = useState<string | null>(null);
  const [holders, setHolders] = useState<BadgeHolderUser[]>([]);
  const [holdersPage, setHoldersPage] = useState(1);
  const [holdersTotal, setHoldersTotal] = useState(0);
  const [holdersTotalPages, setHoldersTotalPages] = useState(1);
  const [holdersHasMore, setHoldersHasMore] = useState(false);
  const [loadingHolders, setLoadingHolders] = useState(false);

  // Modal confirmation state
  const [removeFromUsersOnDelete, setRemoveFromUsersOnDelete] = useState(true);
  const [revokingSingle, setRevokingSingle] = useState(false);
  const [deletingSlug, setDeletingSlug] = useState<string | null>(null);
  const [pendingAction, setPendingAction] =
    useState<PendingBadgeAction | null>(null);

  // Debounce search so typing never spams the server
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
      setBadgesPage(1);
    }, 350);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const loadBadges = useCallback(
    async (page = badgesPage) => {
      setLoadingCatalog(true);
      try {
        const res = await fetchStaffBadges({
          page,
          limit: BADGE_PAGE_SIZE,
          includeInactive,
          search: debouncedSearch || undefined,
        });
        setBadges(res.badges);
        setBadgesTotal(res.total);
        setBadgesTotalPages(res.totalPages);
        setBadgesHasMore(res.hasMore);
      } catch (err) {
        setFeedback({
          tone: "error",
          message:
            err instanceof Error
              ? err.message
              : "Failed to load badge catalog.",
        });
      } finally {
        setLoadingCatalog(false);
      }
    },
    [badgesPage, debouncedSearch, includeInactive, setFeedback]
  );

  useEffect(() => {
    let cancelled = false;
    void fetchStaffBadges({
      page: badgesPage,
      limit: BADGE_PAGE_SIZE,
      includeInactive,
      search: debouncedSearch || undefined,
    })
      .then((res) => {
        if (cancelled) return;
        setBadges(res.badges);
        setBadgesTotal(res.total);
        setBadgesTotalPages(res.totalPages);
        setBadgesHasMore(res.hasMore);
        setLoadingCatalog(false);
      })
      .catch((err) => {
        if (cancelled) return;
        setLoadingCatalog(false);
        setFeedback({
          tone: "error",
          message:
            err instanceof Error
              ? err.message
              : "Failed to load badge catalog.",
        });
      });

    return () => {
      cancelled = true;
    };
  }, [badgesPage, debouncedSearch, includeInactive, setFeedback]);

  async function openHolders(slug: string, page = 1) {
    setHoldersSlug(slug);
    setHoldersPage(page);
    setLoadingHolders(true);
    try {
      const res = await fetchBadgeHolders(slug, page, HOLDERS_PAGE_SIZE);
      setHolders(res.users);
      setHoldersTotal(res.total);
      setHoldersTotalPages(res.totalPages);
      setHoldersHasMore(res.hasMore);
      setBadges((prev) =>
        prev.map((b) =>
          b.slug === slug ? { ...b, holderCount: res.total } : b
        )
      );
    } catch (err) {
      setFeedback({
        tone: "error",
        message:
          err instanceof Error ? err.message : "Failed to load badge holders.",
      });
    } finally {
      setLoadingHolders(false);
    }
  }

  function startCreateBadge() {
    setEditingSlug(null);
    setForm(DEFAULT_FORM);
    setShowForm(true);
  }

  function startEditBadge(badge: BadgeDefinition) {
    setEditingSlug(badge.slug);
    setForm({
      slug: badge.slug,
      name: badge.name,
      description: badge.description || "",
      color: badge.color || "#FBBF24",
      icon: badge.icon || "Award01Icon",
      image: Boolean(badge.image),
      iconUrl: badge.iconUrl || "",
      displayOrder:
        badge.displayOrder !== undefined ? String(badge.displayOrder) : "4",
      isActive: badge.isActive !== false,
    });
    setShowForm(true);
  }

  function handleSaveBadge(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setFeedback(null);

    const slug = form.slug.trim().toLowerCase();
    const name = form.name.trim();

    if (!editingSlug && !slug) {
      setFeedback({ tone: "error", message: "Badge slug is required." });
      return;
    }

    if (!editingSlug && RESERVED_BADGE_SLUGS.has(slug)) {
      setFeedback({
        tone: "error",
        message: `Slug "${slug}" is reserved and cannot be created as a custom badge.`,
      });
      return;
    }

    if (!name) {
      setFeedback({ tone: "error", message: "Badge name is required." });
      return;
    }

    if (form.image && !form.iconUrl.trim()) {
      setFeedback({
        tone: "error",
        message: "Provide an Icon Image URL when Image mode is enabled.",
      });
      return;
    }

    const orderNum = Number(form.displayOrder);
    const editingBadge = editingSlug
      ? badges.find((b) => b.slug === editingSlug)
      : undefined;
    const isSystemBadge = Boolean(editingBadge?.isSystem);

    if (!isSystemBadge && (!Number.isInteger(orderNum) || orderNum <= 3)) {
      setFeedback({
        tone: "error",
        message: "Display order must be greater than 3 (4 or higher; 1–3 are reserved).",
      });
      return;
    }

    const payload: BadgeCreatePayload = {
      slug,
      name,
      description: form.description.trim() || undefined,
      color: form.color.trim() || undefined,
      image: form.image,
      icon: form.image
        ? undefined
        : iconLookup.matchedName || form.icon.trim() || "Award01Icon",
      iconUrl: form.image ? form.iconUrl.trim() : undefined,
      displayOrder: Number.isFinite(orderNum) ? orderNum : 4,
      isActive: form.isActive,
    };

    setPendingAction({
      kind: "saveBadge",
      slug: editingSlug || slug,
      isEdit: Boolean(editingSlug),
      payload,
    });
  }

  function requestBatchMutation(action: "assign" | "revoke") {
    setFeedback(null);
    const slug = targetBadgeSlug.trim();
    if (!slug || RESERVED_BADGE_SLUGS.has(slug.toLowerCase())) {
      setFeedback({
        tone: "error",
        message: "Select a valid non-reserved badge slug.",
      });
      return;
    }

    const parsed = parseTargets(targetUsersInput);
    if (parsed.total === 0) {
      setFeedback({
        tone: "error",
        message: "Enter at least 1 Gmail/email address or user ID.",
      });
      return;
    }
    if (parsed.total > 10) {
      setFeedback({
        tone: "error",
        message: `Maximum 10 users per request (currently ${parsed.total}).`,
      });
      return;
    }

    setPendingAction({
      kind: "batch",
      action,
      slug,
      emails: parsed.emails,
      userIds: parsed.userIds,
      total: parsed.total,
    });
  }

  async function executePendingAction() {
    if (!pendingAction) return;

    if (pendingAction.kind === "saveBadge") {
      setSavingBadge(true);
      try {
        if (pendingAction.isEdit) {
          const { slug: _omitSlug, ...patch } = pendingAction.payload;
          void _omitSlug;
          await updateStaffBadge(pendingAction.slug, patch);
          setFeedback({
            tone: "success",
            message: `Updated badge "${pendingAction.slug}".`,
          });
        } else {
          await createStaffBadge(pendingAction.payload);
          setFeedback({
            tone: "success",
            message: `Created badge "${pendingAction.slug}".`,
          });
        }
        setShowForm(false);
        setEditingSlug(null);
        await loadBadges(badgesPage);
      } catch (err) {
        setFeedback({
          tone: "error",
          message:
            err instanceof Error ? err.message : "Failed to save badge.",
        });
      } finally {
        setSavingBadge(false);
        setPendingAction(null);
      }
      return;
    }

    if (pendingAction.kind === "deleteBadge") {
      setDeletingSlug(pendingAction.slug);
      setFeedback(null);
      try {
        await deleteStaffBadge(pendingAction.slug, removeFromUsersOnDelete);
        setFeedback({
          tone: "success",
          message: `Deleted badge "${pendingAction.slug}".`,
        });
        if (holdersSlug === pendingAction.slug) {
          setHoldersSlug(null);
        }
        await loadBadges(badgesPage);
      } catch (err) {
        setFeedback({
          tone: "error",
          message:
            err instanceof Error ? err.message : "Failed to delete badge.",
        });
      } finally {
        setDeletingSlug(null);
        setPendingAction(null);
      }
      return;
    }

    if (pendingAction.kind === "batch") {
      const { action, slug, emails, userIds, total } = pendingAction;
      const payload = {
        ...(emails.length > 0 ? { emails } : {}),
        ...(userIds.length > 0 ? { userIds } : {}),
      };
      setMutatingTargets(action);
      try {
        const res =
          action === "assign"
            ? await assignBadgeUsers(slug, payload)
            : await revokeBadgeUsers(slug, payload);
        setFeedback({
          tone: "success",
          message: `${
            action === "assign" ? "Assigned" : "Revoked"
          } "${slug}" (${total} target${total > 1 ? "s" : ""}): ${JSON.stringify(res)}`,
        });
        setTargetUsersInput("");
        await loadBadges(badgesPage);
        if (holdersSlug === slug) {
          await openHolders(slug, holdersPage);
        }
      } catch (err) {
        setFeedback({
          tone: "error",
          message:
            err instanceof Error
              ? err.message
              : `Failed to ${action} badge.`,
        });
      } finally {
        setMutatingTargets(null);
        setPendingAction(null);
      }
      return;
    }

    if (pendingAction.kind === "revokeSingle") {
      const { slug, user } = pendingAction;
      setRevokingSingle(true);
      setFeedback(null);
      try {
        await revokeBadgeUsers(
          slug,
          user.email ? { emails: [user.email] } : { userIds: [user.id!] }
        );
        setFeedback({
          tone: "success",
          message: `Removed "${slug}" from ${user.email || user.id}.`,
        });
        await loadBadges(badgesPage);
        if (holdersSlug === slug) {
          await openHolders(slug, holdersPage);
        }
        if (lookupInput.trim()) {
          const refreshedLookup = await lookupUserBadges(
            lookupInput.includes("@")
              ? { email: lookupInput.trim() }
              : { userId: lookupInput.trim() }
          );
          setLookupResult(refreshedLookup);
        }
      } catch (err) {
        setFeedback({
          tone: "error",
          message:
            err instanceof Error ? err.message : "Failed to remove badge.",
        });
      } finally {
        setRevokingSingle(false);
        setPendingAction(null);
      }
    }
  }

  async function handleUserLookup(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const raw = lookupInput.trim();
    if (!raw) return;

    setLookingUp(true);
    setFeedback(null);
    try {
      const res = await lookupUserBadges(
        raw.includes("@") ? { email: raw } : { userId: raw }
      );
      setLookupResult(res);
    } catch (err) {
      setLookupResult(null);
      setFeedback({
        tone: "error",
        message: err instanceof Error ? err.message : "User lookup failed.",
      });
    } finally {
      setLookingUp(false);
    }
  }

  const parsedTargets = parseTargets(targetUsersInput);
  const selectableSlugs = Array.from(
    new Set([
      "early_supporter",
      ...badges
        .map((b) => b.slug)
        .filter((s) => !RESERVED_BADGE_SLUGS.has(s.toLowerCase())),
    ])
  );

  const lookedUpUser = lookupResult?.user ?? {
    id: lookupResult?.id || "",
    email: lookupResult?.email || "",
    displayName: lookupResult?.displayName,
    badges: lookupResult?.badges ?? [],
  };

  const editingIsSystem = Boolean(
    editingSlug && badges.find((b) => b.slug === editingSlug)?.isSystem
  );

  const safeColorHex = /^#[0-9a-fA-F]{6}$/.test(form.color.trim())
    ? form.color.trim()
    : "#FBBF24";

  return (
    <div className="space-y-6">
      {/* Row 1: Quick Batch Assign/Revoke + User Lookup */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Batch Assign / Revoke (Early Supporter + Custom Badges) */}
        <section className="rounded-3xl bg-white/4 border border-white/10 p-6 space-y-4">
          <div className="flex items-center justify-between gap-2 pb-3.5 border-b border-white/10">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-amber-500/15 border border-amber-500/25 flex items-center justify-center">
                <HugeiconsIcon
                  icon={SparklesIcon}
                  size={18}
                  className="text-amber-400"
                />
              </div>
              <div>
                <h2 className="text-base font-medium text-white">
                  Assign / Revoke Badges
                </h2>
                <p className="text-xs text-neutral-500">
                  Gmail-first batch grant (1–10 users per request)
                </p>
              </div>
            </div>

            <span className="text-xs font-mono text-neutral-400">
              {parsedTargets.total} / 10
            </span>
          </div>

          <div className="space-y-3.5">
            <div className="space-y-1.5">
              <label
                htmlFor="target-badge-slug"
                className="block text-xs font-medium text-neutral-400"
              >
                Badge
              </label>
              <select
                id="target-badge-slug"
                value={targetBadgeSlug}
                onChange={(e) => setTargetBadgeSlug(e.target.value)}
                className="w-full rounded-xl bg-black/60 border border-white/15 px-3.5 py-2.5 text-sm font-mono text-white focus:outline-none focus:border-white/40"
              >
                {selectableSlugs.map((slug) => (
                  <option key={slug} value={slug} className="bg-neutral-950">
                    {slug}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="target-users-input"
                className="block text-xs font-medium text-neutral-400"
              >
                Gmail addresses or User IDs (comma or newline separated)
              </label>
              <textarea
                id="target-users-input"
                rows={3}
                value={targetUsersInput}
                onChange={(e) => setTargetUsersInput(e.target.value)}
                placeholder="alex@gmail.com, sam@gmail.com"
                className="w-full rounded-xl bg-black/60 border border-white/15 px-3.5 py-2.5 text-sm font-mono text-white placeholder:text-neutral-600 focus:outline-none focus:border-white/40 resize-y"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              <button
                type="button"
                disabled={mutatingTargets !== null}
                onClick={() => requestBatchMutation("assign")}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full text-xs sm:text-sm font-medium bg-white text-black hover:bg-neutral-200 transition-colors disabled:opacity-50 cursor-pointer"
              >
                <HugeiconsIcon icon={UserCheck01Icon} size={15} />
                <span>
                  {mutatingTargets === "assign" ? "Assigning..." : "Assign Badge"}
                </span>
              </button>

              <button
                type="button"
                disabled={mutatingTargets !== null}
                onClick={() => requestBatchMutation("revoke")}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full text-xs sm:text-sm font-medium text-red-300 bg-red-500/10 hover:bg-red-500/20 border border-red-500/25 transition-colors disabled:opacity-50 cursor-pointer"
              >
                <HugeiconsIcon icon={Delete02Icon} size={15} />
                <span>
                  {mutatingTargets === "revoke" ? "Revoking..." : "Revoke Badge"}
                </span>
              </button>
            </div>
          </div>
        </section>

        {/* User Badge Lookup */}
        <section className="rounded-3xl bg-white/4 border border-white/10 p-6 space-y-4">
          <div className="flex items-center gap-3 pb-3.5 border-b border-white/10">
            <div className="w-10 h-10 rounded-xl bg-white/10 border border-white/10 flex items-center justify-center">
              <HugeiconsIcon
                icon={Search01Icon}
                size={18}
                className="text-white"
              />
            </div>
            <div>
              <h2 className="text-base font-medium text-white">
                User Badge Lookup
              </h2>
              <p className="text-xs text-neutral-500">
                Inspect or remove a user&apos;s badges by Gmail or User ID
              </p>
            </div>
          </div>

          <form onSubmit={handleUserLookup} className="flex items-center gap-2.5">
            <input
              type="text"
              value={lookupInput}
              onChange={(e) => setLookupInput(e.target.value)}
              placeholder="user@gmail.com or user UUID"
              className="flex-1 rounded-xl bg-black/60 border border-white/15 px-3.5 py-2.5 text-sm font-mono text-white placeholder:text-neutral-600 focus:outline-none focus:border-white/40"
            />
            <button
              type="submit"
              disabled={lookingUp}
              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl text-xs sm:text-sm font-medium text-white bg-white/10 hover:bg-white/15 border border-white/15 transition-colors disabled:opacity-50 cursor-pointer shrink-0"
            >
              <span>{lookingUp ? "Searching..." : "Lookup"}</span>
            </button>
          </form>

          {lookupResult ? (
            <div className="rounded-2xl bg-black/50 border border-white/10 p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-sm font-medium text-white truncate">
                    {lookedUpUser.displayName || lookedUpUser.email || "User"}
                  </div>
                  <div className="text-xs font-mono text-neutral-400 truncate">
                    {lookedUpUser.email}
                  </div>
                </div>
                {lookedUpUser.isStaff && (
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-mono uppercase bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                    Staff
                  </span>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-white/10">
                {(lookupResult.badgeDetails && lookupResult.badgeDetails.length > 0
                  ? lookupResult.badgeDetails
                  : (lookedUpUser.badges ?? []).map(
                      (slug): BadgeDefinition => ({
                        id: null,
                        slug,
                        name: slug,
                      })
                    )
                ).map((b) => {
                  const isReserved = RESERVED_BADGE_SLUGS.has(
                    b.slug.toLowerCase()
                  );
                  return (
                    <div
                      key={b.slug}
                      className="inline-flex items-center gap-1"
                    >
                      <BadgePillPreview
                        name={b.name}
                        color={b.color}
                        icon={b.icon}
                        image={b.image}
                        iconUrl={b.iconUrl}
                        size="sm"
                      />
                      {!isReserved && (
                        <button
                          type="button"
                          onClick={() =>
                            setPendingAction({
                              kind: "revokeSingle",
                              slug: b.slug,
                              user: lookedUpUser,
                            })
                          }
                          aria-label={`Remove ${b.slug}`}
                          className="p-1 rounded-full text-neutral-500 hover:text-red-400 hover:bg-red-500/10 transition-colors cursor-pointer"
                        >
                          <HugeiconsIcon icon={Cancel01Icon} size={13} />
                        </button>
                      )}
                    </div>
                  );
                })}
                {(lookedUpUser.badges?.length ?? 0) === 0 &&
                  (lookupResult.badgeDetails?.length ?? 0) === 0 && (
                    <span className="text-xs text-neutral-500">
                      No badges assigned.
                    </span>
                  )}
              </div>
            </div>
          ) : (
            <div className="rounded-2xl bg-black/30 border border-white/5 p-4 text-xs text-neutral-500">
              Search any Relay user to view and manage their assigned badges.
            </div>
          )}
        </section>
      </div>

      {/* Create / Edit Badge Form with Live Icon Preview */}
      {showForm && (
        <section className="rounded-3xl bg-white/6 backdrop-blur-xl border border-white/15 p-6 space-y-5 shadow-2xl">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-white/10">
            <div>
              <h2 className="text-base font-semibold text-white">
                {editingSlug ? `Edit Badge: ${editingSlug}` : "Create Custom Badge"}
              </h2>
              <p className="text-xs text-neutral-400 mt-0.5">
                Type any Hugeicons icon name or switch to Image URL for a live
                in-app preview.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setShowForm(false);
                setEditingSlug(null);
              }}
              aria-label="Close badge editor"
              className="p-1.5 rounded-full text-neutral-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
            >
              <HugeiconsIcon icon={Cancel01Icon} size={16} />
            </button>
          </div>

          {/* Live Preview Banner */}
          <div className="rounded-2xl bg-black/60 border border-white/10 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1.5">
              <div className="text-[11px] font-mono uppercase tracking-wider text-neutral-500">
                Live Preview
              </div>
              <BadgePillPreview
                name={form.name || "Badge Preview"}
                color={form.color}
                icon={iconLookup.matchedName || form.icon}
                image={form.image}
                iconUrl={form.iconUrl}
              />
            </div>

            {!form.image && (
              <div className="text-xs font-mono">
                {iconLookup.matchedName ? (
                  <span className="inline-flex items-center gap-1.5 text-emerald-400">
                    <HugeiconsIcon icon={CheckmarkCircle02Icon} size={15} />
                    <span>Matched: {iconLookup.matchedName}</span>
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 text-amber-400">
                    <HugeiconsIcon icon={AlertCircleIcon} size={15} />
                    <span>Not found — using Award01Icon fallback</span>
                  </span>
                )}
              </div>
            )}
          </div>

          <form onSubmit={handleSaveBadge} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div className="space-y-1">
                <label
                  htmlFor="badge-slug"
                  className="block text-xs text-neutral-400"
                >
                  Slug *
                </label>
                <input
                  id="badge-slug"
                  type="text"
                  disabled={Boolean(editingSlug)}
                  required
                  value={form.slug}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, slug: e.target.value }))
                  }
                  placeholder="launch_partner"
                  className="w-full rounded-xl bg-black/60 border border-white/15 px-3.5 py-2.5 text-xs sm:text-sm font-mono text-white disabled:opacity-50 focus:outline-none focus:border-white/40"
                />
              </div>

              <div className="space-y-1">
                <label
                  htmlFor="badge-name"
                  className="block text-xs text-neutral-400"
                >
                  Display Name *
                </label>
                <input
                  id="badge-name"
                  type="text"
                  required
                  value={form.name}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, name: e.target.value }))
                  }
                  placeholder="Launch Partner"
                  className="w-full rounded-xl bg-black/60 border border-white/15 px-3.5 py-2.5 text-xs sm:text-sm text-white focus:outline-none focus:border-white/40"
                />
              </div>

              <div className="space-y-1">
                <label
                  htmlFor="badge-color"
                  className="block text-xs text-neutral-400"
                >
                  Color
                </label>
                <div className="flex items-center gap-2 rounded-xl bg-black/60 border border-white/15 px-3 py-1.5">
                  <input
                    type="color"
                    aria-label="Badge color picker"
                    value={safeColorHex}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, color: e.target.value }))
                    }
                    className="w-7 h-7 rounded-md bg-transparent border-0 cursor-pointer shrink-0 p-0"
                  />
                  <input
                    id="badge-color"
                    type="text"
                    value={form.color}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, color: e.target.value }))
                    }
                    placeholder="#FBBF24"
                    className="w-full bg-transparent text-xs sm:text-sm font-mono text-white focus:outline-none"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label
                  htmlFor="badge-order"
                  className="block text-xs text-neutral-400"
                >
                  Display Order {editingIsSystem ? "" : "(After 3)"}
                </label>
                <input
                  id="badge-order"
                  type="number"
                  min={editingIsSystem ? 1 : 4}
                  required
                  value={form.displayOrder}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      displayOrder: e.target.value,
                    }))
                  }
                  className="w-full rounded-xl bg-black/60 border border-white/15 px-3.5 py-2.5 text-xs sm:text-sm font-mono text-white focus:outline-none focus:border-white/40"
                />
              </div>
            </div>

            <div className="space-y-1">
              <label
                htmlFor="badge-description"
                className="block text-xs text-neutral-400"
              >
                Description
              </label>
              <input
                id="badge-description"
                type="text"
                value={form.description}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, description: e.target.value }))
                }
                placeholder="Verified Launch Partner for Relay Mail."
                className="w-full rounded-xl bg-black/60 border border-white/15 px-3.5 py-2.5 text-xs sm:text-sm text-white focus:outline-none focus:border-white/40"
              />
            </div>

            {/* Icon Mode Switcher */}
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs text-neutral-400">Icon Source</span>
                <div className="inline-flex items-center gap-1 p-1 rounded-full bg-black/60 border border-white/10">
                  <button
                    type="button"
                    onClick={() =>
                      setForm((prev) => ({ ...prev, image: false }))
                    }
                    className={`px-3.5 py-1 rounded-full text-xs font-medium transition-colors cursor-pointer ${
                      !form.image
                        ? "bg-white text-black"
                        : "text-neutral-400 hover:text-white"
                    }`}
                  >
                    Hugeicons Name
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setForm((prev) => ({ ...prev, image: true }))
                    }
                    className={`inline-flex items-center gap-1 px-3.5 py-1 rounded-full text-xs font-medium transition-colors cursor-pointer ${
                      form.image
                        ? "bg-white text-black"
                        : "text-neutral-400 hover:text-white"
                    }`}
                  >
                    <HugeiconsIcon icon={Image01Icon} size={13} />
                    <span>Image URL</span>
                  </button>
                </div>
              </div>

              {form.image ? (
                <div className="space-y-1">
                  <label
                    htmlFor="badge-icon-url"
                    className="block text-xs text-neutral-400"
                  >
                    Icon Image URL
                  </label>
                  <input
                    id="badge-icon-url"
                    type="url"
                    value={form.iconUrl}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, iconUrl: e.target.value }))
                    }
                    placeholder="https://cdn.relaymail.online/badges/founder-club.png"
                    className="w-full rounded-xl bg-black/60 border border-white/15 px-3.5 py-2.5 text-xs sm:text-sm font-mono text-white focus:outline-none focus:border-white/40"
                  />
                </div>
              ) : (
                <div className="space-y-2">
                  <label
                    htmlFor="badge-icon-name"
                    className="block text-xs text-neutral-400"
                  >
                    Hugeicons Export Name (live preview updates as you type)
                  </label>
                  <input
                    id="badge-icon-name"
                    type="text"
                    value={form.icon}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, icon: e.target.value }))
                    }
                    placeholder="Rocket01Icon"
                    className="w-full rounded-xl bg-black/60 border border-white/15 px-3.5 py-2.5 text-xs sm:text-sm font-mono text-white focus:outline-none focus:border-white/40"
                  />
                  <div className="flex flex-wrap items-center gap-1.5">
                    {ICON_SUGGESTIONS.map((suggestion) => (
                      <button
                        key={suggestion}
                        type="button"
                        onClick={() =>
                          setForm((prev) => ({ ...prev, icon: suggestion }))
                        }
                        className={`px-2.5 py-1 rounded-full text-[11px] font-mono border transition-colors cursor-pointer ${
                          form.icon === suggestion
                            ? "bg-white text-black border-white"
                            : "bg-white/5 text-neutral-400 hover:text-white border-white/10"
                        }`}
                      >
                        {suggestion}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-white/10">
              <label className="inline-flex items-center gap-2 text-xs sm:text-sm text-neutral-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.isActive}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, isActive: e.target.checked }))
                  }
                  className="rounded border-white/20 bg-black"
                />
                <span>Badge active</span>
              </label>

              <button
                type="submit"
                disabled={savingBadge}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full text-xs sm:text-sm font-medium bg-white text-black hover:bg-neutral-200 transition-colors disabled:opacity-50 cursor-pointer"
              >
                <span>
                  {savingBadge
                    ? "Saving..."
                    : editingSlug
                      ? "Save Changes"
                      : "Create Badge"}
                </span>
              </button>
            </div>
          </form>
        </section>
      )}

      {/* Badge Catalog */}
      <section className="rounded-3xl bg-white/4 border border-white/10 overflow-hidden">
        <div className="px-6 py-5 border-b border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-white/10 border border-white/10 flex items-center justify-center">
              <HugeiconsIcon
                icon={Award01Icon}
                size={18}
                className="text-white"
              />
            </div>
            <div>
              <h2 className="text-base font-medium text-white">
                Badge Catalog ({badgesTotal})
              </h2>
              <p className="text-xs text-neutral-500">
                Manage custom badges and inspect holders
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Filter badges..."
              className="rounded-full bg-black/60 border border-white/15 px-4 py-2 text-xs sm:text-sm text-white placeholder:text-neutral-600 focus:outline-none focus:border-white/40"
            />

            <label className="inline-flex items-center gap-1.5 text-xs sm:text-sm text-neutral-400 cursor-pointer px-2">
              <input
                type="checkbox"
                checked={includeInactive}
                onChange={(e) => {
                  setIncludeInactive(e.target.checked);
                  setBadgesPage(1);
                }}
              />
              <span>Inactive</span>
            </label>

            <button
              type="button"
              onClick={startCreateBadge}
              className="inline-flex items-center gap-1.5 px-4.5 py-2 rounded-full text-xs sm:text-sm font-medium bg-white text-black hover:bg-neutral-200 transition-colors cursor-pointer"
            >
              <HugeiconsIcon icon={PlusSignIcon} size={15} />
              <span>New Badge</span>
            </button>
          </div>
        </div>

        {loadingCatalog ? (
          <div className="p-6 space-y-3 animate-pulse">
            <div className="h-14 rounded-xl bg-white/5" />
            <div className="h-14 rounded-xl bg-white/5" />
          </div>
        ) : badges.length === 0 ? (
          <div className="p-8 text-center text-xs sm:text-sm text-neutral-500">
            No custom badges found. Note that{" "}
            <span className="font-mono text-neutral-300">early_supporter</span>{" "}
            can still be assigned directly above.
          </div>
        ) : (
          <>
            <div className="divide-y divide-white/10">
              {badges.map((badge) => {
                const count = getHolderCount(badge);
                const isProtectedBadge =
                  Boolean(badge.isSystem) ||
                  badge.slug === "early_supporter" ||
                  badge.slug === "early-supporter";

                return (
                  <div
                    key={badge.slug}
                    className="px-6 py-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <div className="space-y-2 min-w-0">
                      <div className="flex flex-wrap items-center gap-3">
                        <BadgePillPreview
                          name={badge.name}
                          color={badge.color}
                          icon={badge.icon}
                          image={badge.image}
                          iconUrl={badge.iconUrl}
                        />
                        <span className="text-xs sm:text-sm font-mono text-neutral-400">
                          {badge.slug}
                        </span>
                        {badge.displayOrder !== undefined && (
                          <span className="px-2 py-0.5 rounded-full text-[11px] font-mono bg-white/5 text-neutral-400 border border-white/10">
                            Order #{badge.displayOrder}
                          </span>
                        )}
                        {badge.isActive === false && (
                          <span className="px-2.5 py-0.5 rounded-full text-[11px] font-mono uppercase bg-white/5 text-neutral-500 border border-white/10">
                            Inactive
                          </span>
                        )}
                      </div>
                      {badge.description && (
                        <p className="text-xs sm:text-sm text-neutral-400">
                          {badge.description}
                        </p>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => void openHolders(badge.slug, 1)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs sm:text-sm text-neutral-300 hover:text-white bg-white/5 hover:bg-white/10 border border-white/10 transition-colors cursor-pointer"
                      >
                        <HugeiconsIcon icon={UserGroupIcon} size={15} />
                        <span>
                          {count} {count === 1 ? "holder" : "holders"}
                        </span>
                      </button>

                      {!isProtectedBadge && (
                        <>
                          <button
                            type="button"
                            onClick={() => startEditBadge(badge)}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs sm:text-sm text-neutral-300 hover:text-white bg-white/5 hover:bg-white/10 border border-white/10 transition-colors cursor-pointer"
                          >
                            <HugeiconsIcon icon={Edit02Icon} size={15} />
                            <span>Edit</span>
                          </button>

                          <button
                            type="button"
                            onClick={() =>
                              setPendingAction({
                                kind: "deleteBadge",
                                slug: badge.slug,
                                name: badge.name,
                              })
                            }
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs sm:text-sm text-red-300 hover:text-red-200 bg-red-500/10 hover:bg-red-500/20 border border-red-500/20 transition-colors cursor-pointer"
                          >
                            <HugeiconsIcon icon={Delete02Icon} size={15} />
                            <span>Delete</span>
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {(badgesPage > 1 || badgesHasMore || badgesTotalPages > 1) && (
              <div className="px-6 py-3.5 border-t border-white/10 flex items-center justify-between text-xs sm:text-sm text-neutral-400">
                <span className="font-mono">
                  Page {badgesPage} of {badgesTotalPages} · {badgesTotal} total
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={badgesPage <= 1}
                    onClick={() => setBadgesPage((p) => Math.max(1, p - 1))}
                    className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-full bg-white/5 hover:bg-white/10 border border-white/10 disabled:opacity-40 cursor-pointer"
                  >
                    <HugeiconsIcon icon={ArrowLeft01Icon} size={13} />
                    <span>Prev</span>
                  </button>
                  <button
                    type="button"
                    disabled={!badgesHasMore && badgesPage >= badgesTotalPages}
                    onClick={() => setBadgesPage((p) => p + 1)}
                    className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-full bg-white/5 hover:bg-white/10 border border-white/10 disabled:opacity-40 cursor-pointer"
                  >
                    <span>Next</span>
                    <HugeiconsIcon icon={ArrowRight01Icon} size={13} />
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </section>

      {/* Badge Holders Drawer / Panel (Paginated 10 users per page) */}
      {holdersSlug && (
        <section className="rounded-3xl bg-white/4 border border-white/10 overflow-hidden">
          <div className="px-6 py-4 border-b border-white/10 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 text-sm sm:text-base font-medium text-white">
              <HugeiconsIcon icon={UserGroupIcon} size={17} />
              <span>
                Holders of{" "}
                <span className="font-mono text-neutral-300">
                  {holdersSlug}
                </span>{" "}
                ({holdersTotal})
              </span>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => void openHolders(holdersSlug, holdersPage)}
                className="p-1.5 rounded-full text-neutral-400 hover:text-white hover:bg-white/10 cursor-pointer"
                aria-label="Refresh holders"
              >
                <HugeiconsIcon
                  icon={RefreshIcon}
                  size={15}
                  className={loadingHolders ? "animate-spin" : ""}
                />
              </button>
              <button
                type="button"
                onClick={() => setHoldersSlug(null)}
                className="p-1.5 rounded-full text-neutral-400 hover:text-white hover:bg-white/10 cursor-pointer"
                aria-label="Close holders panel"
              >
                <HugeiconsIcon icon={Cancel01Icon} size={16} />
              </button>
            </div>
          </div>

          {loadingHolders ? (
            <div className="p-6 text-xs sm:text-sm font-mono text-neutral-500">
              Loading holders...
            </div>
          ) : holders.length === 0 ? (
            <div className="p-6 text-xs sm:text-sm text-neutral-500">
              No users currently hold this badge.
            </div>
          ) : (
            <>
              <div className="divide-y divide-white/10">
                {holders.map((user) => (
                  <div
                    key={user.id}
                    className="px-6 py-3.5 flex items-center justify-between gap-4 text-xs sm:text-sm"
                  >
                    <div className="min-w-0">
                      <div className="text-white font-medium truncate">
                        {user.displayName || user.email}
                      </div>
                      <div className="font-mono text-neutral-400 truncate text-xs">
                        {user.email}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setPendingAction({
                          kind: "revokeSingle",
                          slug: holdersSlug,
                          user,
                        })
                      }
                      className="px-3.5 py-1.5 rounded-full text-xs text-red-300 bg-red-500/10 hover:bg-red-500/20 border border-red-500/20 transition-colors shrink-0 cursor-pointer"
                    >
                      Revoke
                    </button>
                  </div>
                ))}
              </div>

              {(holdersPage > 1 || holdersHasMore || holdersTotalPages > 1) && (
                <div className="px-6 py-3.5 border-t border-white/10 flex items-center justify-between text-xs sm:text-sm text-neutral-400">
                  <span className="font-mono">
                    Page {holdersPage} of {holdersTotalPages} · {holdersTotal}{" "}
                    total
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={holdersPage <= 1}
                      onClick={() =>
                        void openHolders(holdersSlug, holdersPage - 1)
                      }
                      className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-full bg-white/5 hover:bg-white/10 border border-white/10 disabled:opacity-40 cursor-pointer"
                    >
                      <HugeiconsIcon icon={ArrowLeft01Icon} size={13} />
                      <span>Prev</span>
                    </button>
                    <button
                      type="button"
                      disabled={!holdersHasMore && holdersPage >= holdersTotalPages}
                      onClick={() =>
                        void openHolders(holdersSlug, holdersPage + 1)
                      }
                      className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-full bg-white/5 hover:bg-white/10 border border-white/10 disabled:opacity-40 cursor-pointer"
                    >
                      <span>Next</span>
                      <HugeiconsIcon icon={ArrowRight01Icon} size={13} />
                    </button>
                  </div>
                </div>
              )}
            </>
          )}
        </section>
      )}

      {/* Confirmation Modal for all Badge Actions */}
      <ConfirmModal
        open={pendingAction !== null}
        title={
          pendingAction?.kind === "saveBadge"
            ? pendingAction.isEdit
              ? `Apply changes to "${pendingAction.slug}"?`
              : `Create badge "${pendingAction.slug}"?`
            : pendingAction?.kind === "deleteBadge"
              ? `Delete badge "${pendingAction.slug}"?`
              : pendingAction?.kind === "batch"
                ? `${
                    pendingAction.action === "assign" ? "Assign" : "Revoke"
                  } "${pendingAction.slug}"?`
                : pendingAction?.kind === "revokeSingle"
                  ? `Revoke "${pendingAction.slug}"?`
                  : ""
        }
        description={
          pendingAction?.kind === "saveBadge"
            ? pendingAction.isEdit
              ? "This will update the badge definition across Relay Mail and user profiles."
              : "This will publish a new custom badge in the Relay badge catalog."
            : pendingAction?.kind === "deleteBadge"
              ? `This will permanently delete "${pendingAction.name}" from the badge catalog.`
              : pendingAction?.kind === "batch"
                ? `This will ${pendingAction.action} "${pendingAction.slug}" ${
                    pendingAction.action === "assign" ? "to" : "from"
                  } ${pendingAction.total} user${
                    pendingAction.total > 1 ? "s" : ""
                  }.`
                : pendingAction?.kind === "revokeSingle"
                  ? `This will remove "${pendingAction.slug}" from ${
                      pendingAction.user.email || pendingAction.user.id
                    }.`
                  : ""
        }
        confirmLabel={
          pendingAction?.kind === "saveBadge"
            ? pendingAction.isEdit
              ? "Apply Changes"
              : "Create Badge"
            : pendingAction?.kind === "deleteBadge"
              ? "Delete Badge"
              : pendingAction?.kind === "batch"
                ? pendingAction.action === "assign"
                  ? "Assign Badge"
                  : "Revoke Badge"
                : "Revoke Badge"
        }
        tone={
          pendingAction?.kind === "deleteBadge" ||
          pendingAction?.kind === "revokeSingle" ||
          (pendingAction?.kind === "batch" &&
            pendingAction.action === "revoke")
            ? "danger"
            : "default"
        }
        icon={
          pendingAction?.kind === "deleteBadge" ||
          pendingAction?.kind === "revokeSingle" ||
          (pendingAction?.kind === "batch" &&
            pendingAction.action === "revoke")
            ? Delete02Icon
            : Award01Icon
        }
        isLoading={
          savingBadge ||
          deletingSlug !== null ||
          mutatingTargets !== null ||
          revokingSingle
        }
        onConfirm={() => void executePendingAction()}
        onCancel={() => setPendingAction(null)}
      >
        {pendingAction?.kind === "saveBadge" && (
          <div className="rounded-2xl bg-black/60 border border-white/10 p-3.5 flex items-center justify-center">
            <BadgePillPreview
              name={pendingAction.payload.name}
              color={pendingAction.payload.color}
              icon={pendingAction.payload.icon}
              image={pendingAction.payload.image}
              iconUrl={pendingAction.payload.iconUrl}
            />
          </div>
        )}

        {pendingAction?.kind === "deleteBadge" && (
          <label className="flex items-center gap-2.5 rounded-xl bg-white/5 border border-white/10 px-3.5 py-2.5 text-xs text-neutral-300 cursor-pointer">
            <input
              type="checkbox"
              checked={removeFromUsersOnDelete}
              onChange={(e) => setRemoveFromUsersOnDelete(e.target.checked)}
            />
            <span>Also strip this badge from all users who currently hold it</span>
          </label>
        )}

        {pendingAction?.kind === "batch" && (
          <div className="rounded-xl bg-black/60 border border-white/10 p-3 max-h-36 overflow-y-auto space-y-1 text-xs font-mono text-neutral-300">
            {[...pendingAction.emails, ...pendingAction.userIds].map((t) => (
              <div key={t} className="truncate">
                {t}
              </div>
            ))}
          </div>
        )}
      </ConfirmModal>
    </div>
  );
}
