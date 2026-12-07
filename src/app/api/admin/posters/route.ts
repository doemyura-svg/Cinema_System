import { randomUUID } from "node:crypto";
import { mkdir, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getAdminStore, getUserProfileImage, setAdminProfileImage, setUserProfileImage } from "@/server/admin-store";
import { getSessionUser } from "@/server/auth-store";

const posterDirectory = path.join(process.cwd(), ".data", "posters");
const maxFileSize = 5 * 1024 * 1024;

function currentUser(request: NextRequest) {
  return getSessionUser(request.cookies.get("cinemahub_session")?.value);
}

function detectImageType(buffer: Buffer) {
  if (buffer.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))) return { mime: "image/png", extension: "png" };
  if (buffer[0] === 255 && buffer[1] === 216 && buffer[2] === 255) return { mime: "image/jpeg", extension: "jpg" };
  if (buffer.toString("ascii", 0, 4) === "RIFF" && buffer.toString("ascii", 8, 12) === "WEBP") {
    return { mime: "image/webp", extension: "webp" };
  }
  return null;
}

export async function POST(request: NextRequest) {
  const user = currentUser(request);
  if (!user) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const formData = await request.formData();
  const isProfileImage = formData.get("purpose") === "profile";
  if (user.role !== "Admin" && !isProfileImage) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const file = formData.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "Choose an image file to upload" }, { status: 400 });
  }
  if (file.size === 0 || file.size > maxFileSize) {
    return NextResponse.json({ error: "Poster images must be smaller than 5 MB" }, { status: 400 });
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  const imageType = detectImageType(buffer);
  if (!imageType || file.type !== imageType.mime) {
    return NextResponse.json({ error: "Use a valid JPG, PNG, or WebP image" }, { status: 400 });
  }

  await mkdir(posterDirectory, { recursive: true });
  const filename = `${randomUUID()}.${imageType.extension}`;
  await writeFile(path.join(posterDirectory, filename), buffer, { flag: "wx" });
  const posterUrl = `/api/posters/${filename}`;

  if (isProfileImage) {
    try {
      if (user.role === "Admin") setAdminProfileImage(posterUrl, user.name);
      else setUserProfileImage(user.id, posterUrl, user.name);
    } catch (error) {
      await unlink(path.join(posterDirectory, filename));
      throw error;
    }
  }

  return NextResponse.json({ posterUrl }, { status: 201 });
}

export async function DELETE(request: NextRequest) {
  const user = currentUser(request);
  if (!user) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const parsed = z.object({
    posterUrl: z.string().regex(/^\/api\/posters\/[0-9a-f-]{36}\.(jpg|png|webp)$/),
    purpose: z.literal("profile").optional(),
  }).safeParse(await request.json());
  if (!parsed.success) return NextResponse.json({ error: "Invalid poster path" }, { status: 400 });
  const isProfileImage = parsed.data.purpose === "profile";
  if (user.role !== "Admin" && !isProfileImage) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  if (isProfileImage) {
    const currentProfileImage = user.role === "Admin"
      ? getAdminStore().profileImageUrl ?? ""
      : getUserProfileImage(user.id);
    if (currentProfileImage !== parsed.data.posterUrl) {
      return NextResponse.json({ error: "Profile image not found" }, { status: 404 });
    }
  }

  const filename = path.basename(parsed.data.posterUrl);
  try {
    await unlink(path.join(posterDirectory, filename));
  } catch (error) {
    if (!(typeof error === "object" && error !== null && "code" in error && error.code === "ENOENT")) {
      throw error;
    }
  }
  if (isProfileImage) {
    if (user.role === "Admin") setAdminProfileImage("", user.name);
    else setUserProfileImage(user.id, "", user.name);
  }
  return new NextResponse(null, { status: 204 });
}
