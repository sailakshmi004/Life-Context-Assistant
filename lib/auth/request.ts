import type { NextRequest } from "next/server";
import { verifySessionToken } from "./token";
import { isValidCronSecret } from "./secret";
import { SESSION_COOKIE_NAME, getSessionSecret } from "./env";

/**
 * Returns the signed-in user's id, or null when the request has no valid
 * session cookie.
 */
export async function getSessionUserId(
  request: NextRequest
): Promise<string | null> {
  const token = request.cookies.get(SESSION_COOKIE_NAME)?.value;
  const claims = await verifySessionToken(token, getSessionSecret());
  return claims?.userId ?? null;
}

/**
 * Server-side authorization check for route handlers that may be invoked by
 * either the browser (session cookie) or the scheduler (cron secret).
 */
export async function isAuthorizedRequest(
  request: NextRequest
): Promise<boolean> {
  if (isValidCronSecret(request.headers.get("x-cron-secret"))) return true;
  return (await getSessionUserId(request)) !== null;
}

/** True when the request carries the scheduler secret. */
export function isCronRequest(request: NextRequest): boolean {
  return isValidCronSecret(request.headers.get("x-cron-secret"));
}
