import { NextResponse } from "next/server";
import { deliverRequest, type DeliveryResult } from "@/lib/mail-delivery";

export interface TesterPayload {
  name?: unknown;
  email?: unknown;
}

export type TesterResponse = DeliveryResult;

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function buildTesterText(name: string, email: string, requestedAt: string) {
  return [
    "Beta Tester Request — Relay Mail",
    "",
    `Name: ${name}`,
    `Email: ${email}`,
    `Requested At (UTC): ${requestedAt}`,
  ].join("\n");
}

export async function POST(request: Request) {
  let body: TesterPayload;

  try {
    body = (await request.json()) as TesterPayload;
  } catch {
    return NextResponse.json<TesterResponse>(
      { ok: false, error: "Invalid request payload." },
      { status: 400 }
    );
  }

  const name =
    typeof body.name === "string" ? body.name.trim().slice(0, 120) : "";
  const email =
    typeof body.email === "string" ? body.email.trim().slice(0, 200) : "";

  if (!name) {
    return NextResponse.json<TesterResponse>(
      { ok: false, error: "Please enter your name." },
      { status: 400 }
    );
  }

  if (!email || !EMAIL_REGEX.test(email)) {
    return NextResponse.json<TesterResponse>(
      { ok: false, error: "Please enter a valid email address." },
      { status: 400 }
    );
  }

  const requestedAt = new Date().toISOString();
  const subject = `Relay Mail Beta Tester Request — ${name}`;
  const summary = buildTesterText(name, email, requestedAt);

  return deliverRequest({
    subject,
    summary,
    webhookPayload: { name, email, requestedAt },
    recipientEnvKey: "TESTER_TO_EMAIL",
    webhookEnvKey: "TESTER_WEBHOOK_URL",
    errorSubjectLabel: "tester request",
  });
}
