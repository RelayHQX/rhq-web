import { NextResponse } from "next/server";
import { fetchServerHealth } from "@/lib/health";

export async function GET() {
  const result = await fetchServerHealth();

  return NextResponse.json(result, {
    status: result.ok ? 200 : result.statusCode ?? 502,
    headers: {
      "Cache-Control": "no-store",
    },
  });
}
