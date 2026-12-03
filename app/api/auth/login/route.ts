import { NextRequest, NextResponse } from "next/server";
import { getSessionSecret } from "@/lib/auth/env";
import { verifyPassword } from "@/lib/auth/password";
import { isSecretCorrect } from "@/lib/auth/secret";
import { attachSessionCookie, signSessionToken } from "@/lib/auth/session";
import { FixedWindowRateLimiter } from "@/lib/auth/rate-limit";
import { userRepository } from "@/lib/supabase/users";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const WINDOW_MS = 10 * 60 * 1000;
const MAX_ATTEMPTS = 8;
const loginLimiter = new FixedWindowRateLimiter(MAX_ATTEMPTS, WINDOW_MS);

// Used when the email does not exist so both failure paths cost the same.
const DUMMY_HASH =
  "scrypt:00000000000000000000000000000000:00000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000";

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
  const email =
    typeof payload.email === "string" ? payload.email.trim().toLowerCase() : "";
  const password = typeof payload.password === "string" ? payload.password : "";

  if (!email || !password) {
    return NextResponse.json(
      { success: false, error: "Email and password are required." },
      { status: 400 }
    );
  }

  try {
    const user = await userRepository.findByEmail(email);

    // Always run a hash verification so a missing account is not faster.
    const passwordCorrect = verifyPassword(
      password,
      user?.passwordHash ?? DUMMY_HASH
    );
    const emailCorrect = user ? isSecretCorrect(email, user.email) : false;

    if (!user || !passwordCorrect || !emailCorrect) {
      loginLimiter.recordFailure(key);
      return NextResponse.json(
        { success: false, error: "Incorrect email or password." },
        { status: 401 }
      );
    }

    loginLimiter.reset(key);
    const response = NextResponse.json({
      success: true,
      data: { id: user.id, email: user.email, name: user.name },
    });
    return attachSessionCookie(response, request, signSessionToken(secret, user.id));
  } catch (error: unknown) {
    console.error("[POST /api/auth/login] Error:", error);
    return NextResponse.json(
      { success: false, error: "Unable to sign in right now." },
      { status: 500 }
    );
  }
}
