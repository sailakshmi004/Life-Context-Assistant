import { NextRequest, NextResponse } from "next/server";
import { isAuthorizedRequest, isCronRequest, getSessionUserId } from "@/lib/auth/request";
import { syncNotifications } from "@/lib/notifications/sync";
import { publicErrorMessage } from "@/lib/api/error";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * POST /api/notifications/sync
 *
 * Idempotent. Called by the dashboard after data changes and by the scheduler
 * container every 10 minutes (authenticated with x-cron-secret).
 */
export async function POST(request: NextRequest) {
  if (!(await isAuthorizedRequest(request))) {
    return NextResponse.json(
      { success: false, error: "Unauthorized." },
      { status: 401 }
    );
  }

  try {
    // The scheduler runs every account; a signed-in user only refreshes theirs.
    const cron = isCronRequest(request);
    const userId = cron ? undefined : (await getSessionUserId(request)) ?? undefined;
    const result = await syncNotifications(userId);
    return NextResponse.json({ success: true, data: result });
  } catch (error: unknown) {
    console.error("[POST /api/notifications/sync] Error:", error);
    return NextResponse.json(
      {
        success: false,
        error: publicErrorMessage(error, "Failed to sync notifications"),
      },
      { status: 500 }
    );
  }
}
