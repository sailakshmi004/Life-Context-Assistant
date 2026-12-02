import { NextRequest, NextResponse } from "next/server";
import { clearSessionCookie } from "@/lib/auth/session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Signs out by clearing the session cookie. */
export async function POST(request: NextRequest) {
  return clearSessionCookie(NextResponse.json({ success: true }), request);
}
