import { NextRequest, NextResponse } from "next/server";
import { resolveUserId, unauthorizedResponse } from "@/lib/api/auth";
import { hashPassword, verifyPassword } from "@/lib/auth/password";
import { userRepository } from "@/lib/supabase/users";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Changes the signed-in user's password. */
export async function PATCH(request: NextRequest) {
  const userId = await resolveUserId(request);
  if (!userId) return unauthorizedResponse();

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { success: false, error: "Invalid JSON body." },
      { status: 400 }
    );
  }

  const payload = (body ?? {}) as {
    currentPassword?: unknown;
    newPassword?: unknown;
  };
  const currentPassword =
    typeof payload.currentPassword === "string" ? payload.currentPassword : "";
  const newPassword =
    typeof payload.newPassword === "string" ? payload.newPassword : "";

  if (!currentPassword || !newPassword) {
    return NextResponse.json(
      { success: false, error: "Current and new password are required." },
      { status: 400 }
    );
  }

  if (newPassword.length < 8) {
    return NextResponse.json(
      { success: false, error: "New password must be at least 8 characters." },
      { status: 400 }
    );
  }

  if (newPassword.length > 200) {
    return NextResponse.json(
      { success: false, error: "New password is too long." },
      { status: 400 }
    );
  }

  try {
    const user = await userRepository.getByIdWithPassword(userId);
    if (!user) return unauthorizedResponse();

    if (!verifyPassword(currentPassword, user.passwordHash)) {
      return NextResponse.json(
        { success: false, error: "Current password is incorrect." },
        { status: 401 }
      );
    }

    await userRepository.updatePassword(userId, hashPassword(newPassword));
    return NextResponse.json({ success: true });
  } catch (error: unknown) {
    console.error("[PATCH /api/auth/password] Error:", error);
    return NextResponse.json(
      { success: false, error: "Unable to change the password right now." },
      { status: 500 }
    );
  }
}
