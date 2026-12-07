import { existsSync } from "node:fs";
import path from "node:path";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getAdminStore, getUserProfileImage, setAdminProfileImage } from "@/server/admin-store";
import { getSessionUser } from "@/server/auth-store";

function currentUser(request: NextRequest) {
  return getSessionUser(request.cookies.get("cinemahub_session")?.value);
}

export async function GET(request: NextRequest) {
  const user = currentUser(request);
  if (!user) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const profileImageUrl = user.role === "Admin"
    ? getAdminStore().profileImageUrl ?? ""
    : getUserProfileImage(user.id);
  return NextResponse.json({
    profileImageUrl,
    user: { id: user.id, name: user.name, email: user.email, role: user.role },
  });
}

export async function PATCH(request: NextRequest) {
  const user = currentUser(request);
  if (user?.role !== "Admin") return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const parsed = z.object({
    imageUrl: z.string().regex(/^\/api\/posters\/[0-9a-f-]{36}\.(jpg|png|webp)$/).or(z.literal("")),
  }).strict().safeParse(await request.json());
  if (!parsed.success) return NextResponse.json({ error: "Choose a valid uploaded profile image" }, { status: 400 });
  if (parsed.data.imageUrl) {
    const filename = path.basename(parsed.data.imageUrl);
    if (!existsSync(path.join(process.cwd(), ".data", "posters", filename))) {
      return NextResponse.json({ error: "The uploaded profile image was not found" }, { status: 400 });
    }
  }
  return NextResponse.json({
    profileImageUrl: setAdminProfileImage(parsed.data.imageUrl, user.name) ?? "",
  });
}
