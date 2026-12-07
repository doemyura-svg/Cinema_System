import { NextResponse } from "next/server";
import { z } from "zod";
import { authenticate } from "@/server/auth-store";

const loginSchema = z.object({
  email: z.string().trim().email("Enter a valid email address"),
  password: z.string().min(8, "Password must be at least 8 characters"),
  remember: z.boolean().default(false),
});

export async function POST(request: Request) {
  const parsed = loginSchema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid login details" }, { status: 400 });
  }

  const result = authenticate(parsed.data.email, parsed.data.password, parsed.data.remember);
  if (!result) {
    return NextResponse.json({ error: "Email or password is incorrect" }, { status: 401 });
  }

  const response = NextResponse.json({ user: result.user });
  response.cookies.set("cinemahub_session", result.token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: parsed.data.remember ? 30 * 24 * 60 * 60 : 8 * 60 * 60,
  });
  return response;
}
