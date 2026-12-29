import { NextResponse } from "next/server";

const DEFAULT_RECIPIENT_EMAIL = "sohamglxi@gmail.com";

export interface AccountDeletePayload {
  userId?: unknown;
  reason?: unknown;
}

export interface AccountDeleteResponse {
  ok: boolean;
  delivery?: "email" | "webhook" | "mailto";
  recipient?: string;
  mailtoUrl?: string;
  summary?: string;
  error?: string;
}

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

  const recipient =
    process.env.ACCOUNT_DELETE_TO_EMAIL?.trim() || DEFAULT_RECIPIENT_EMAIL;
  const requestedAt = new Date().toISOString();
  const subject = `Account Deletion Request — ${userId}`;
  const summary = buildRequestText(userId, reason, requestedAt);

  const resendApiKey = process.env.RESEND_API_KEY?.trim();
  if (resendApiKey) {
    const fromEmail =
      process.env.RESEND_FROM_EMAIL?.trim() ||
      "Relay Mail <onboarding@resend.dev>";

    try {
      const resendRes = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${resendApiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from: fromEmail,
          to: [recipient],
          subject,
          text: summary,
        }),
        signal: AbortSignal.timeout(8000),
      });

      if (!resendRes.ok) {
        return NextResponse.json<AccountDeleteResponse>(
          {
            ok: false,
            error: "Could not send deletion request email. Please try again.",
          },
          { status: 502 }
        );
      }

      return NextResponse.json<AccountDeleteResponse>({
        ok: true,
        delivery: "email",
        recipient,
        summary,
      });
    } catch {
      return NextResponse.json<AccountDeleteResponse>(
        {
          ok: false,
          error: "Email service timed out. Please try again.",
        },
        { status: 502 }
      );
    }
  }

  const webhookUrl = process.env.ACCOUNT_DELETE_WEBHOOK_URL?.trim();
  if (webhookUrl) {
    try {
      const webhookRes = await fetch(webhookUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId, reason: reason || null, requestedAt }),
        signal: AbortSignal.timeout(8000),
      });

      if (!webhookRes.ok) {
        return NextResponse.json<AccountDeleteResponse>(
          {
            ok: false,
            error: "Failed to submit deletion request. Please try again.",
          },
          { status: 502 }
        );
      }

      return NextResponse.json<AccountDeleteResponse>({
        ok: true,
        delivery: "webhook",
        recipient,
        summary,
      });
    } catch {
      return NextResponse.json<AccountDeleteResponse>(
        {
          ok: false,
          error: "Request timed out. Please try again.",
        },
        { status: 502 }
      );
    }
  }

  const mailtoUrl = `mailto:${encodeURIComponent(recipient)}?subject=${encodeURIComponent(
    subject
  )}&body=${encodeURIComponent(summary)}`;

  return NextResponse.json<AccountDeleteResponse>({
    ok: true,
    delivery: "mailto",
    recipient,
    mailtoUrl,
    summary,
  });
}
