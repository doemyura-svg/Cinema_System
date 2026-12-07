import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getCustomers, getSessionUser, updateCustomerStatus } from "@/server/auth-store";

function isAdmin(request: NextRequest) {
  return getSessionUser(request.cookies.get("cinemahub_session")?.value)?.role === "Admin";
}

export async function GET(request: NextRequest) {
  if (!isAdmin(request)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  return NextResponse.json({ customers: getCustomers() });
}

export async function PATCH(request: NextRequest) {
  if (!isAdmin(request)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const parsed = z.object({
    id: z.string().min(1),
    status: z.enum(["Active", "Disabled"]),
  }).safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid customer update" }, { status: 400 });
  }
  try {
    return NextResponse.json(updateCustomerStatus(parsed.data.id, parsed.data.status));
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Unable to update customer" }, { status: 404 });
  }
}
