import { NextRequest, NextResponse } from "next/server";
import { verifySessionToken } from "@/lib/auth/token";
import {
  SESSION_COOKIE_NAME,
  getSessionSecret,
  isTemplateValue,
} from "@/lib/auth/env";
import { constantTimeEqual } from "@/lib/auth/compare";

/**
 * Paths that remain reachable without a session. Everything else — including
 * every `/api/*` route — requires the signed session cookie.
 */
const PUBLIC_PATHS = new Set([
  "/",
  "/login",
  "/signup",
  "/unlock",
  "/api/auth/login",
  "/api/auth/signup",
  "/api/health",
  "/sw.js",
  "/manifest.webmanifest",
  "/robots.txt",
  "/icon.svg",
  "/apple-icon.svg",
  "/favicon.ico",
]);

function getRequestOrigin(request: NextRequest): string {
  const forwardedProto = request.headers
    .get("x-forwarded-proto")
    ?.split(",")[0]
    ?.trim();
  const forwardedHost = request.headers
    .get("x-forwarded-host")
    ?.split(",")[0]
    ?.trim();
  const host = forwardedHost || request.headers.get("host");

  if (host) {
    return `${forwardedProto || "http"}://${host}`;
  }
  return request.nextUrl.origin;
}

async function isCronRequest(request: NextRequest): Promise<boolean> {
  if (request.nextUrl.pathname !== "/api/notifications/sync") return false;
  const header = request.headers.get("x-cron-secret");
  const expected = process.env.CRON_SECRET;
  if (!expected || isTemplateValue(expected) || !header) return false;
  return constantTimeEqual(header, expected);
}

export async function middleware(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const token = request.cookies.get(SESSION_COOKIE_NAME)?.value;
  const secret = getSessionSecret();
  const authenticated = await verifySessionToken(token, secret);

  if (authenticated) {
    if (
      pathname === "/login" ||
      pathname === "/signup" ||
      pathname === "/unlock"
    ) {
      return NextResponse.redirect(new URL("/dashboard", getRequestOrigin(request)));
    }
    return NextResponse.next();
  }

  if (PUBLIC_PATHS.has(pathname) || (await isCronRequest(request))) {
    if (pathname === "/unlock") {
      // Legacy URL from the passcode era.
      const loginUrl = new URL("/login", getRequestOrigin(request));
      loginUrl.search = search;
      return NextResponse.redirect(loginUrl);
    }
    return NextResponse.next();
  }

  if (pathname.startsWith("/api/")) {
    return NextResponse.json(
      { success: false, error: "Unauthorized. Sign in first." },
      { status: 401 }
    );
  }

  const loginUrl = new URL("/login", getRequestOrigin(request));
  const nextPath = `${pathname}${search}`;
  if (nextPath && nextPath !== "/" && !nextPath.startsWith("//")) {
    loginUrl.searchParams.set("next", nextPath);
  }
  return NextResponse.redirect(loginUrl);
}

export const config = {
  // Everything except Next.js internals. Public assets are allow-listed in code.
  matcher: ["/((?!_next).*)"],
};
