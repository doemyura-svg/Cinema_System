import { NextRequest, NextResponse } from "next/server";
import { startCinemaBookingAd } from "@/server/admin-store";
import { getSessionUser } from "@/server/auth-store";

export async function POST(request: NextRequest) {
  const user = getSessionUser(request.cookies.get("cinemahub_session")?.value);
  if (user?.role !== "Customer") {
    return NextResponse.json({ error: "Sign in with a customer account to start this offer" }, { status: 401 });
  }
  return NextResponse.json({ token: startCinemaBookingAd(user.id) }, { status: 201 });
}
