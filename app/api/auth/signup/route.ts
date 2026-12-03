import { NextRequest, NextResponse } from "next/server";
import { getSessionSecret } from "@/lib/auth/env";
import { hashPassword } from "@/lib/auth/password";
import { attachSessionCookie, signSessionToken } from "@/lib/auth/session";
import { FixedWindowRateLimiter } from "@/lib/auth/rate-limit";
import { userRepository } from "@/lib/supabase/users";
import { settingsRepository } from "@/lib/supabase/settings";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const WINDOW_MS = 60 * 60 * 1000;
const MAX_ATTEMPTS = 6;
const signupLimiter = new FixedWindowRateLimiter(MAX_ATTEMPTS, WINDOW_MS);

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function getClientKey(request: NextRequest): string {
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
  const secret = getSessionSecret();
  if (!secret) {
    return NextResponse.json(
      {
        success: false,
        error: "Server is not configured. Set APP_SESSION_SECRET.",
      },
      { status: 503 }
    );
  }

  const key = getClientKey(request);
  if (signupLimiter.isLimited(key)) {
    return NextResponse.json(
      {
        success: false,
        error: "Too many sign-up attempts. Try again later.",
      },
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

  const payload = (body ?? {}) as {
    email?: unknown;
    password?: unknown;
    name?: unknown;
  };

  const email =
    typeof payload.email === "string" ? payload.email.trim().toLowerCase() : "";
  const password = typeof payload.password === "string" ? payload.password : "";
  const name =
    typeof payload.name === "string" ? payload.name.trim().slice(0, 80) : "";

  if (!EMAIL_PATTERN.test(email) || email.length > 254) {
    return NextResponse.json(
      { success: false, error: "Enter a valid email address." },
      { status: 400 }
    );
  }

  if (password.length < 8) {
    return NextResponse.json(
      { success: false, error: "Password must be at least 8 characters." },
      { status: 400 }
    );
  }

  if (password.length > 200) {
    return NextResponse.json(
      { success: false, error: "Password must be at most 200 characters." },
      { status: 400 }
    );
  }

  try {
    const user = await userRepository.create({
      email,
      name: name || null,
      passwordHash: hashPassword(password),
    });

    // Create the default per-user settings row immediately so every later
    // request has a settings record to read.
    await settingsRepository.get(user.id).catch(() => undefined);

    signupLimiter.recordFailure(key);
    const response = NextResponse.json(
      {
        success: true,
        data: { id: user.id, email: user.email, name: user.name },
      },
      { status: 201 }
    );
    return attachSessionCookie(
      response,
      request,
      signSessionToken(secret, user.id)
    );
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "";
    if (message.includes("already exists")) {
      return NextResponse.json(
        { success: false, error: "An account with this email already exists." },
        { status: 409 }
      );
    }
    console.error("[POST /api/auth/signup] Error:", error);
    return NextResponse.json(
      { success: false, error: "Unable to create the account right now." },
      { status: 500 }
    );
  }
}
