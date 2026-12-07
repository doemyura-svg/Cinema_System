import { connection } from "next/server";
import { NextResponse } from "next/server";
import { getAdminStore } from "@/server/admin-store";

export async function GET() {
  await connection();
  const { movies = [] } = getAdminStore();
  return NextResponse.json({ movies });
}
