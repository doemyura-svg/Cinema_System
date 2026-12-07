import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getAdminStore, updateAdminUser } from "@/server/admin-store";
import { getSessionUser, updateOwnProfile } from "@/server/auth-store";

export async function PATCH(request: NextRequest) {
  const currentUser = getSessionUser(request.cookies.get("cinemahub_session")?.value);
  if (!currentUser) return NextResponse.json({ error: "Please sign in to update your profile" }, { status: 401 });

  const parsed = z.object({
    name: z.string().trim().min(2).max(80),
    email: z.string().trim().email().max(160),
  }).strict().safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid profile details" }, { status: 400 });
  }

  const nextEmail = parsed.data.email.toLowerCase();
  let adminUserId: string | null = null;
  if (currentUser.role !== "Customer") {
    const adminStore = getAdminStore();
    const adminUser = adminStore.users.find((user) => user.email.toLowerCase() === currentUser.email.toLowerCase());
    if (adminUser) {
      adminUserId = adminUser.id;
      const emailTaken = adminStore.users.some((user) =>
        user.id !== adminUser.id && user.email.toLowerCase() === nextEmail
      );
      if (emailTaken) return NextResponse.json({ error: "An account with this email already exists" }, { status: 409 });
    }
  }

  try {
    const user = updateOwnProfile(currentUser.id, parsed.data);
    if (adminUserId) updateAdminUser(adminUserId, { name: user.name, email: user.email });
    return NextResponse.json({ user });
  } catch (cause) {
    const message = cause instanceof Error ? cause.message : "Unable to update profile";
    return NextResponse.json({ error: message }, { status: message.includes("already exists") ? 409 : 400 });
  }
}
