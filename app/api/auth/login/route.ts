import { NextRequest, NextResponse } from "next/server";
import {
  getLoginEmail,
  getPasswordHash,
  getSessionSecret,
} from "@/lib/auth/env";
import { verifyPassword } from "@/lib/auth/password";
import { isSecretCorrect } from "@/lib/auth/secret";
import { attachSessionCookie, signSessionToken } from "@/lib/auth/session";
import { FixedWindowRateLimiter } from "@/lib/auth/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const WINDOW_MS = 10 * 60 * 1000;
const MAX_ATTEMPTS = 8;
const loginLimiter = new FixedWindowRateLimiter(MAX_ATTEMPTS, WINDOW_MS);

function getClientKey(request: NextRequest): string {
  // Nginx sets X-Real-IP to the actual peer address. Prefer it, and use the
  // *last* X-Forwarded-For entry (the one our proxy appended) rather than the
  // first, which a client can spoof to bypass rate limiting.
  const realIp = request.headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;

  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const parts = forwarded
      .split(",")
      .map((part) => part.trim())
      .filter(Boolean);
    if (parts.length > 0) return parts[parts.length - 1];
  }

  return "unknown";
}

export async function POST(request: NextRequest) {
  const email = getLoginEmail();
  const passwordHash = getPasswordHash();
  const secret = getSessionSecret();

  if (!email || !passwordHash || !secret) {
    return NextResponse.json(
      {
        success: false,
        error:
          "Server is not configured. Set APP_LOGIN_EMAIL, APP_PASSWORD_HASH and APP_SESSION_SECRET.",
      },
      { status: 503 }
    );
  }

  const key = getClientKey(request);
  if (loginLimiter.isLimited(key)) {
    return NextResponse.json(
      { success: false, error: "Too many attempts. Try again in a few minutes." },
      { status: 429 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { success: false, error: "Invalid request body." },
      { status: 400 }
    );
  }

  const payload = (body ?? {}) as { email?: unknown; password?: unknown };
  const candidateEmail =
    typeof payload.email === "string" ? payload.email.trim().toLowerCase() : "";
  const candidatePassword =
    typeof payload.password === "string" ? payload.password : "";

  // Both checks always run so a wrong email and a wrong password take a
  // similar amount of time (no account-enumeration oracle).
  const emailCorrect = isSecretCorrect(candidateEmail, email);
  const passwordCorrect = verifyPassword(candidatePassword, passwordHash);

  if (!emailCorrect || !passwordCorrect) {
    loginLimiter.recordFailure(key);
    return NextResponse.json(
      { success: false, error: "Incorrect email or password." },
      { status: 401 }
    );
  }

  loginLimiter.reset(key);

  const response = NextResponse.json({ success: true });
  return attachSessionCookie(response, request, signSessionToken(secret));
}
