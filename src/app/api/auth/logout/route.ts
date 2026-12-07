import { NextRequest, NextResponse } from "next/server";
import { destroySession } from "@/server/auth-store";

export async function POST(request: NextRequest) {
  destroySession(request.cookies.get("cinemahub_session")?.value);
  const response = NextResponse.json({ ok: true });
  response.cookies.delete("cinemahub_session");
  return response;
}
