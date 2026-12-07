import { NextRequest, NextResponse } from "next/server";
import { getAdminStore, getUserProfileImage } from "@/server/admin-store";
import { getSessionUser } from "@/server/auth-store";

export async function GET(request: NextRequest) {
  const token = request.cookies.get("cinemahub_session")?.value;
  const user = getSessionUser(token);
  const profileImageUrl = user?.role === "Admin"
    ? getAdminStore().profileImageUrl ?? ""
    : user
      ? getUserProfileImage(user.id)
      : "";
  return NextResponse.json({ user, profileImageUrl });
}
