import { NextRequest, NextResponse } from "next/server";
import { isPushConfigured, sendPushToUser } from "@/lib/push/server";
import { publicErrorMessage } from "@/lib/api/error";
import { resolveUserId, unauthorizedResponse } from "@/lib/api/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  const userId = await resolveUserId(request);
  if (!userId) return unauthorizedResponse();

  if (!isPushConfigured()) {
    return NextResponse.json(
      {
        success: false,
        error:
          "Push is not configured. Set VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY and VAPID_SUBJECT.",
      },
      { status: 503 }
    );
  }

  try {
    const result = await sendPushToUser(userId, {
      title: "Awarely test notification",
      body: "Push notifications are working. You will receive weather conflicts and reminders here.",
      url: "/notifications",
      tag: "awarely-test",
    });

    return NextResponse.json({
      success: true,
      data: result,
      message:
        result.attempted === 0
          ? "No subscribed devices found. Enable notifications on this device first."
          : `Sent to ${result.sent} of ${result.attempted} device(s).`,
    });
  } catch (error: unknown) {
    console.error("[POST /api/push/test] Error:", error);
    return NextResponse.json(
      {
        success: false,
        error: publicErrorMessage(error, "Failed to send test notification"),
      },
      { status: 500 }
    );
  }
}
