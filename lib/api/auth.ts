import { NextRequest, NextResponse } from "next/server";
import { getSessionUserId } from "@/lib/auth/request";

/**
 * Resolves the signed-in user for a route handler. Middleware already blocks
 * unauthenticated `/api/*` requests, but checking here keeps every handler safe
 * if it is ever invoked through a different path (e.g. internal rewrites).
 */
export async function resolveUserId(
  request: NextRequest
): Promise<string | null> {
  return getSessionUserId(request);
}

export function unauthorizedResponse(): NextResponse {
  return NextResponse.json(
    { success: false, error: "Unauthorized. Sign in first." },
    { status: 401 }
  );
}
