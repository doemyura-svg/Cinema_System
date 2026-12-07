import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createAdminUser, getAdminStore, updateAdminUser } from "@/server/admin-store";
import { createStaffLogin, getRoleDefinitions, getSessionUser, hasAuthEmail, updateStaffLogin } from "@/server/auth-store";

function authorized(request: NextRequest) {
  const token = request.cookies.get("cinemahub_session")?.value;
  return getSessionUser(token)?.role === "Admin";
}

export async function GET(request: NextRequest) {
  if (!authorized(request)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  return NextResponse.json(getAdminStore());
}

export async function POST(request: NextRequest) {
  if (!authorized(request)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  try {
    const schema = z.object({
      name: z.string().trim().min(2).max(80),
      email: z.string().trim().email().max(160),
      role: z.string().trim().min(2).max(40),
      password: z.string().min(8).regex(/[A-Za-z]/).regex(/[0-9]/),
    });
    const parsed = schema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid staff details" }, { status: 400 });
    }
    if (!getRoleDefinitions().some((role) => role.name === parsed.data.role && role.enabled)) {
      return NextResponse.json({ error: "Choose an active staff role" }, { status: 400 });
    }
    if (hasAuthEmail(parsed.data.email) || getAdminStore().users.some((user) => user.email.toLowerCase() === parsed.data.email.toLowerCase())) {
      return NextResponse.json({ error: "An account with this email already exists" }, { status: 409 });
    }
    createStaffLogin(parsed.data);
    const user = createAdminUser(parsed.data);
    return NextResponse.json({ user }, { status: 201 });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Unable to create user" }, { status: 400 });
  }
}

export async function PATCH(request: NextRequest) {
  if (!authorized(request)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  try {
    const schema = z.object({
      id: z.string().min(1),
      name: z.string().trim().min(2).max(80).optional(),
      email: z.string().trim().email().max(160).optional(),
      role: z.string().trim().min(2).max(40).optional(),
      status: z.enum(["Active", "Disabled"]).optional(),
      password: z.string().min(8).regex(/[A-Za-z]/).regex(/[0-9]/).optional().or(z.literal("")),
    }).refine((value) =>
      value.name !== undefined || value.email !== undefined || value.role !== undefined ||
      value.status !== undefined || Boolean(value.password),
      "Choose staff details to update",
    );
    const parsed = schema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid staff update" }, { status: 400 });
    }
    if (parsed.data.role && !getRoleDefinitions().some((role) => role.name === parsed.data.role && role.enabled)) {
      return NextResponse.json({ error: "Choose an active staff role" }, { status: 400 });
    }
    const existing = getAdminStore().users.find((item) => item.id === parsed.data.id);
    if (!existing) return NextResponse.json({ error: "Staff account not found" }, { status: 404 });
    if (parsed.data.email && getAdminStore().users.some((item) =>
      item.id !== parsed.data.id && item.email.toLowerCase() === parsed.data.email?.toLowerCase()
    )) {
      return NextResponse.json({ error: "An account with this email already exists" }, { status: 409 });
    }
    const user = updateAdminUser(parsed.data.id, {
      name: parsed.data.name,
      email: parsed.data.email,
      role: parsed.data.role,
      status: parsed.data.status,
    });
    updateStaffLogin(existing.email, {
      name: parsed.data.name,
      email: parsed.data.email,
      role: user.role,
      status: user.status,
      password: parsed.data.password || undefined,
    });
    return NextResponse.json(user);
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Unable to update user" }, { status: 400 });
  }
}
