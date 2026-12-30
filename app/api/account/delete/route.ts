import { NextResponse } from "next/server";
import { deliverRequest, type DeliveryResult } from "@/lib/mail-delivery";

export interface AccountDeletePayload {
  userId?: unknown;
  reason?: unknown;
}

export type AccountDeleteResponse = DeliveryResult;

function buildRequestText(userId: string, reason: string, requestedAt: string) {
  return [
    "Account Deletion Request — Relay Mail",
    "",
    `User ID (RelayID): ${userId}`,
    `Reason: ${reason || "Not provided"}`,
    `Requested At (UTC): ${requestedAt}`,
  ].join("\n");
}

export async function POST(request: Request) {
  let body: AccountDeletePayload;

  try {
    body = (await request.json()) as AccountDeletePayload;
  } catch {
    return NextResponse.json<AccountDeleteResponse>(
      { ok: false, error: "Invalid request payload." },
      { status: 400 }
    );
  }

  const userId =
    typeof body.userId === "string" ? body.userId.trim().slice(0, 200) : "";
  const reason =
    typeof body.reason === "string" ? body.reason.trim().slice(0, 2000) : "";

  if (!userId) {
    return NextResponse.json<AccountDeleteResponse>(
      { ok: false, error: "Please enter your Relay User ID." },
      { status: 400 }
    );
  }

  const requestedAt = new Date().toISOString();
  const subject = `Account Deletion Request — ${userId}`;
  const summary = buildRequestText(userId, reason, requestedAt);

  return deliverRequest({
    subject,
    summary,
    webhookPayload: { userId, reason: reason || null, requestedAt },
    recipientEnvKey: "ACCOUNT_DELETE_TO_EMAIL",
    webhookEnvKey: "ACCOUNT_DELETE_WEBHOOK_URL",
    errorSubjectLabel: "deletion request",
  });
}
