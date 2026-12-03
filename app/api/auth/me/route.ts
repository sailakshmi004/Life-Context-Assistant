import { NextRequest, NextResponse } from "next/server";
import { resolveUserId, unauthorizedResponse } from "@/lib/api/auth";
import { userRepository } from "@/lib/supabase/users";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Returns the signed-in user's profile. */
export async function GET(request: NextRequest) {
  const userId = await resolveUserId(request);
  if (!userId) return unauthorizedResponse();

  try {
    const user = await userRepository.getById(userId);
    if (!user) return unauthorizedResponse();
    return NextResponse.json({ success: true, data: user });
  } catch (error: unknown) {
    console.error("[GET /api/auth/me] Error:", error);
    return NextResponse.json(
      { success: false, error: "Unable to load your profile." },
      { status: 500 }
    );
  }
}
