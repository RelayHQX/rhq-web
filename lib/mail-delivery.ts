import { NextResponse } from "next/server";

export const DEFAULT_SUPPORT_EMAIL = "sohamglxi@gmail.com";

export interface DeliveryResult {
  ok: boolean;
  delivery?: "email" | "webhook" | "mailto";
  recipient?: string;
  mailtoUrl?: string;
  summary?: string;
  error?: string;
}

interface DeliverOptions {
  subject: string;
  summary: string;
  webhookPayload: Record<string, unknown>;
  recipientEnvKey: string;
  webhookEnvKey: string;
  errorSubjectLabel: string;
}

export async function deliverRequest({
  subject,
  summary,
  webhookPayload,
  recipientEnvKey,
  webhookEnvKey,
  errorSubjectLabel,
}: DeliverOptions): Promise<NextResponse<DeliveryResult>> {
  const recipient =
    process.env[recipientEnvKey]?.trim() || DEFAULT_SUPPORT_EMAIL;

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
        return NextResponse.json<DeliveryResult>(
          {
            ok: false,
            error: `Could not send ${errorSubjectLabel} email. Please try again.`,
          },
          { status: 502 }
        );
      }

      return NextResponse.json<DeliveryResult>({
        ok: true,
        delivery: "email",
        recipient,
        summary,
      });
    } catch {
      return NextResponse.json<DeliveryResult>(
        {
          ok: false,
          error: "Email service timed out. Please try again.",
        },
        { status: 502 }
      );
    }
  }

  const webhookUrl = process.env[webhookEnvKey]?.trim();
  if (webhookUrl) {
    try {
      const webhookRes = await fetch(webhookUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(webhookPayload),
        signal: AbortSignal.timeout(8000),
      });

      if (!webhookRes.ok) {
        return NextResponse.json<DeliveryResult>(
          {
            ok: false,
            error: `Failed to submit ${errorSubjectLabel}. Please try again.`,
          },
          { status: 502 }
        );
      }

      return NextResponse.json<DeliveryResult>({
        ok: true,
        delivery: "webhook",
        recipient,
        summary,
      });
    } catch {
      return NextResponse.json<DeliveryResult>(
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

  return NextResponse.json<DeliveryResult>({
    ok: true,
    delivery: "mailto",
    recipient,
    mailtoUrl,
    summary,
  });
}
