import { createHmac } from "node:crypto";
import type { NextRequest, NextResponse } from "next/server";
import { SESSION_COOKIE_NAME, SESSION_TTL_SECONDS } from "./env";

export { SESSION_COOKIE_NAME, SESSION_TTL_SECONDS };

/** Creates a signed `<userId>.<expiry>.<hmac>` session token. */
export function signSessionToken(
  secret: string,
  userId: string,
  ttlSeconds: number = SESSION_TTL_SECONDS
): string {
  const expiry = Math.floor(Date.now() / 1000) + ttlSeconds;
  const signature = createHmac("sha256", secret)
    .update(`${userId}.${expiry}`)
    .digest("base64url");
  return `${userId}.${expiry}.${signature}`;
}

/**
 * Derives cookie security from the actual request so the app also works over
 * plain HTTP on a LAN, while still using Secure cookies behind a TLS proxy.
 */
function isSecureRequest(request: NextRequest): boolean {
  return (
    request.headers.get("x-forwarded-proto") === "https" ||
    new URL(request.url).protocol === "https:"
  );
}

export function attachSessionCookie(
  response: NextResponse,
  request: NextRequest,
  token: string
): NextResponse {
  response.cookies.set({
    name: SESSION_COOKIE_NAME,
    value: token,
    httpOnly: true,
    sameSite: "lax",
    secure: isSecureRequest(request),
    path: "/",
    maxAge: SESSION_TTL_SECONDS,
  });
  response.headers.set("Cache-Control", "no-store");
  return response;
}

export function clearSessionCookie(
  response: NextResponse,
  request: NextRequest
): NextResponse {
  response.cookies.set({
    name: SESSION_COOKIE_NAME,
    value: "",
    httpOnly: true,
    sameSite: "lax",
    secure: isSecureRequest(request),
    path: "/",
    maxAge: 0,
  });
  response.headers.set("Cache-Control", "no-store");
  return response;
}
