import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser, getRoleDefinitions, createCustomRole, updateRoleDefinition } from "@/server/auth-store";
import { ROLE_PERMISSION_OPTIONS } from "@/server/staff-roster";

function isAdmin(request: NextRequest) {
  return getSessionUser(request.cookies.get("cinemahub_session")?.value)?.role === "Admin";
}

export async function GET(request: NextRequest) {
  if (!isAdmin(request)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  return NextResponse.json({ roles: getRoleDefinitions() });
}

export async function POST(request: NextRequest) {
  if (!isAdmin(request)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const parsed = z.object({
    name: z.string().trim().min(2).max(40).regex(/^[A-Za-z][A-Za-z0-9 &/-]*$/),
    description: z.string().trim().min(2).max(160),
    permissions: z.array(z.enum([
      "dashboard.view",
      "movies.view",
      "movies.manage",
      "sales.view",
      "sales.create",
      "tickets.validate",
      "operations.view",
      "operations.manage",
    ])).min(1).max(ROLE_PERMISSION_OPTIONS.length),
  }).safeParse(await request.json());

  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid role details" }, { status: 400 });
  }

  try {
    return NextResponse.json({ role: createCustomRole(parsed.data) }, { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to create role";
    return NextResponse.json({ error: message }, { status: message.includes("already exists") ? 409 : 400 });
  }
}

export async function PATCH(request: NextRequest) {
  if (!isAdmin(request)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const parsed = z.object({
    id: z.string().min(1),
    description: z.string().trim().min(2).max(160).optional(),
    permissions: z.array(z.enum([
      "dashboard.view",
      "movies.view",
      "movies.manage",
      "sales.view",
      "sales.create",
      "tickets.validate",
      "operations.view",
      "operations.manage",
    ])).min(1).max(ROLE_PERMISSION_OPTIONS.length).optional(),
    enabled: z.boolean().optional(),
  }).strict().refine((value) =>
    value.description !== undefined || value.permissions !== undefined || value.enabled !== undefined,
    "Choose role details to update",
  ).safeParse(await request.json());

  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid role update" }, { status: 400 });
  }

  try {
    return NextResponse.json({ role: updateRoleDefinition(parsed.data.id, parsed.data) });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to update role";
    return NextResponse.json({ error: message }, { status: message === "Role not found" ? 404 : 400 });
  }
}
