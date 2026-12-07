import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getAdminStore, updateSystemSettings } from "@/server/admin-store";
import { getSessionUser } from "@/server/auth-store";

const settingsSchema = z.object({
  cinemaName: z.string().trim().min(2).max(80),
  timezone: z.enum(["Asia/Bangkok", "Asia/Singapore", "Europe/London"]),
  holdMinutes: z.number().int().min(1).max(30),
  cancellationMinutes: z.number().int().min(0).max(1440),
  ticketPrice: z.number().min(1).max(1000),
  allowCounterRefunds: z.boolean(),
  requireTwoFactor: z.boolean(),
}).strict();

function authorized(request: NextRequest) {
  const token = request.cookies.get("cinemahub_session")?.value;
  return getSessionUser(token)?.role === "Admin";
}

export async function GET(request: NextRequest) {
  if (!authorized(request)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  return NextResponse.json(getAdminStore().settings);
}

export async function PATCH(request: NextRequest) {
  if (!authorized(request)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const parsed = settingsSchema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid system settings" }, { status: 400 });
  }
  return NextResponse.json(updateSystemSettings(parsed.data));
}
