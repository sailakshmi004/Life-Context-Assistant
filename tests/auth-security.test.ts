/**
 * Authentication, session, rate-limit, and error-sanitisation tests.
 */

import {
  getLoginEmail,
  getPasswordHash,
  getSessionSecret,
} from "@/lib/auth/env";
import { signSessionToken } from "@/lib/auth/session";
import { isSecretCorrect } from "@/lib/auth/secret";
import { hashPassword, verifyPassword } from "@/lib/auth/password";
import { verifySessionToken } from "@/lib/auth/token";
import { constantTimeEqual } from "@/lib/auth/compare";
import { FixedWindowRateLimiter } from "@/lib/auth/rate-limit";
import { publicErrorMessage } from "@/lib/api/error";
import { DatabaseNotConfiguredError } from "@/lib/supabase/require-client";

type Result = { test: string; passed: boolean; error?: string };

export async function testAuthSecurity(): Promise<Result[]> {
  const results: Result[] = [];

  const assert = (name: string, condition: boolean, errorMsg?: string) => {
    results.push({
      test: name,
      passed: condition,
      error: condition ? undefined : errorMsg || "Assertion failed",
    });
  };

  const secret = "test-session-secret-with-enough-length";
  const userId = "11111111-2222-3333-4444-555555555555";

  // Session token round trip.
  const validToken = signSessionToken(secret, userId, 60);
  const claims = await verifySessionToken(validToken, secret);
  assert("Valid session token verifies", claims !== null);
  assert("Token carries the user id", claims?.userId === userId);
  assert(
    "Wrong secret rejects token",
    !(await verifySessionToken(validToken, "different-secret"))
  );
  assert(
    "Malformed token is rejected",
    !(await verifySessionToken("not-a-token", secret))
  );
  assert(
    "Token without a user id is rejected",
    !(await verifySessionToken("123.456.789", secret))
  );
  assert(
    "Empty token is rejected",
    !(await verifySessionToken(undefined, secret))
  );

  const expiredToken = signSessionToken(secret, userId, -1);
  assert(
    "Expired token is rejected",
    !(await verifySessionToken(expiredToken, secret))
  );

  const tampered = `${validToken.slice(0, -1)}${validToken.endsWith("A") ? "B" : "A"}`;
  assert(
    "Tampered token is rejected",
    !(await verifySessionToken(tampered, secret))
  );

  // Password hashing and constant-time helpers.
  assert("Secret comparison accepts a match", isSecretCorrect("abc", "abc"));
  assert(
    "Secret comparison rejects a mismatch",
    !isSecretCorrect("abc", "abd")
  );

  const passwordHash = hashPassword("correct horse battery staple");
  assert(
    "Correct password verifies against its hash",
    verifyPassword("correct horse battery staple", passwordHash)
  );
  assert(
    "Wrong password is rejected",
    !verifyPassword("wrong password", passwordHash)
  );
  assert(
    "Malformed password hash is rejected",
    !verifyPassword("anything", "not-a-valid-hash")
  );
  assert("Empty password hash is rejected", !verifyPassword("anything", ""));
  assert(
    "Hash uses the scrypt scheme with a salt",
    /^scrypt:[0-9a-f]{32}:[0-9a-f]{128}$/.test(passwordHash)
  );
  assert(
    "Same password hashes differently (unique salt)",
    hashPassword("same password") !== hashPassword("same password")
  );

  assert(
    "Constant-time comparison accepts a match",
    await constantTimeEqual("secret", "secret")
  );
  assert(
    "Constant-time comparison rejects a mismatch",
    !(await constantTimeEqual("secret", "other"))
  );

  // Fixed-window rate limiter.
  const limiter = new FixedWindowRateLimiter(2, 1_000);
  const now = 1_000;
  assert("New rate-limit key is not limited", !limiter.isLimited("ip", now));
  limiter.recordFailure("ip", now);
  assert(
    "One failure is below the limit",
    !limiter.isLimited("ip", now)
  );
  limiter.recordFailure("ip", now);
  assert("Two failures hit the limit", limiter.isLimited("ip", now));
  assert(
    "Rate limit expires after the window",
    !limiter.isLimited("ip", now + 1_001)
  );
  limiter.recordFailure("ip", now);
  limiter.reset("ip");
  assert("Reset clears the rate limit", !limiter.isLimited("ip", now));

  // Error sanitisation.
  assert(
    "Internal errors are replaced with a fallback",
    publicErrorMessage(new Error("relation public.secret does not exist"), "Safe message") ===
      "Safe message"
  );
  assert(
    "Database configuration errors remain actionable",
    publicErrorMessage(new DatabaseNotConfiguredError(), "Safe message").includes(
      "SUPABASE_URL"
    )
  );

  // Production placeholder hardening.
  const originalEnv = process.env.NODE_ENV;
  const originalEmail = process.env.APP_LOGIN_EMAIL;
  const originalHash = process.env.APP_PASSWORD_HASH;
  const originalSessionSecret = process.env.APP_SESSION_SECRET;
  const env = process.env as Record<string, string | undefined>;
  try {
    env.NODE_ENV = "production";
    env.APP_LOGIN_EMAIL = "you@your-domain.com";
    env.APP_PASSWORD_HASH =
      "replace-with-scrypt-hash-from-hash-password-script";
    env.APP_SESSION_SECRET = "replace-with-64-hex-characters";
    assert("Template login email fails closed", getLoginEmail() === "");
    assert("Template password hash fails closed", getPasswordHash() === "");
    assert(
      "Template session secret fails closed in production",
      getSessionSecret() === ""
    );
  } finally {
    if (originalEnv === undefined) delete env.NODE_ENV;
    else env.NODE_ENV = originalEnv;
    if (originalEmail === undefined) delete env.APP_LOGIN_EMAIL;
    else env.APP_LOGIN_EMAIL = originalEmail;
    if (originalHash === undefined) delete env.APP_PASSWORD_HASH;
    else env.APP_PASSWORD_HASH = originalHash;
    if (originalSessionSecret === undefined) delete env.APP_SESSION_SECRET;
    else env.APP_SESSION_SECRET = originalSessionSecret;
  }

  return results;
}
