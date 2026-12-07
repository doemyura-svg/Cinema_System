import { readFile } from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";

const posterDirectory = path.join(process.cwd(), ".data", "posters");

const posterTypes: Record<string, string> = {
  jpg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
};

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ filename: string }> },
) {
  const { filename } = await params;
  const match = /^([0-9a-f-]{36})\.(jpg|png|webp)$/.exec(filename);
  if (!match) return NextResponse.json({ error: "Poster not found" }, { status: 404 });

  try {
    const image = await readFile(path.join(posterDirectory, filename));
    return new Response(new Uint8Array(image), {
      headers: {
        "Content-Type": posterTypes[match[2]],
        "Cache-Control": "public, max-age=31536000, immutable",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    if (typeof error === "object" && error !== null && "code" in error && error.code === "ENOENT") {
      return NextResponse.json({ error: "Poster not found" }, { status: 404 });
    }
    throw error;
  }
}
