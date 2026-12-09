import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  createMovie,
  createMovieType,
  createPosSale,
  deleteMovie,
  deleteMovieType,
  getAdminStore,
  reportCinemaIncident,
  updateHallReadiness,
  updateMovie,
  updateMovieType,
} from "@/server/admin-store";
import { getSessionUser, hasRolePermission } from "@/server/auth-store";
import type { RolePermission } from "@/server/staff-roster";

const posterUrlSchema = z.string().trim().refine(
  (value) => value === ""
    || /^\/api\/posters\/[0-9a-f-]{36}\.(jpg|png|webp)$/.test(value)
    || z.string().url().safeParse(value).success,
  "Enter a valid poster URL or upload an image",
);

const trailerUrlSchema = z.string().trim().refine(
  (value) => value === ""
    || z.string().url().safeParse(value).success,
  "Enter a valid trailer URL",
);

function currentUser(request: NextRequest) {
  const token = request.cookies.get("cinemahub_session")?.value;
  return getSessionUser(token);
}

export async function GET(request: NextRequest) {
  const user = currentUser(request);
  if (!user) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const isAdmin = user.role === "Admin";
  const canViewMovies = isAdmin || hasRolePermission(user.role, "movies.view");
  const canViewSales = isAdmin || hasRolePermission(user.role, "sales.view");
  const canCreateSales = isAdmin || hasRolePermission(user.role, "sales.create");
  const canViewOperations = isAdmin || hasRolePermission(user.role, "operations.view");
  if (!canViewMovies && !canViewSales && !canCreateSales && !canViewOperations) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const store = getAdminStore();
  const visibleSales = canViewSales
    ? user.role === "Cashier" || user.role === "Seller"
      ? store.sales?.filter((sale) => sale.cashier === user.name) ?? []
      : store.sales
    : [];
  return NextResponse.json({
    movies: canViewMovies ? store.movies : [],
    movieTypes: canViewMovies ? store.movieTypes : [],
    sales: visibleSales,
    ticketPrice: canCreateSales ? store.settings.ticketPrice : undefined,
    audit: isAdmin ? store.audit : [],
    readiness: canViewOperations ? store.readiness : undefined,
    incidents: canViewOperations ? store.incidents : undefined,
  });
}

export async function POST(request: NextRequest) {
  const user = currentUser(request);
  if (!user) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  try {
    const body = await request.json();
    const requiredPermission: RolePermission | undefined =
      body.action === "create-sale" ? "sales.create" :
      ["create-type", "update-type", "delete-type", "create-movie", "update-movie", "delete-movie"].includes(body.action)
        ? "movies.manage"
        : ["update-readiness", "report-incident"].includes(body.action)
          ? "operations.manage"
        : undefined;
    if (user.role !== "Admin" && (!requiredPermission || !hasRolePermission(user.role, requiredPermission))) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    if (body.action === "create-type") {
      return NextResponse.json(createMovieType(body), { status: 201 });
    }
    if (body.action === "create-movie") {
      const schema = z.object({
        title: z.string().trim().min(1).max(120),
        genre: z.string().trim().min(1).max(80),
        description: z.string().trim().min(1).max(1000),
        duration: z.coerce.number().int().min(1).max(500),
        rating: z.string().trim().min(1).max(12),
        status: z.enum(["Now Showing", "Coming Soon", "Ended"]),
        posterUrl: posterUrlSchema,
        trailerUrl: trailerUrlSchema.optional(),
      });
      return NextResponse.json(createMovie(schema.parse(body)), { status: 201 });
    }
    if (body.action === "create-sale") {
      const schema = z.object({
        action: z.literal("create-sale"),
        movie: z.string().trim().min(1),
        seats: z.coerce.number().int().min(1).max(8),
        payment: z.enum(["Cash", "Card", "Wallet"]),
      }).strict();
      return NextResponse.json(createPosSale({ ...schema.parse(body), cashier: user.name }), { status: 201 });
    }
    if (body.action === "update-readiness") {
      const schema = z.object({
        action: z.literal("update-readiness"),
        hall: z.enum(["Hall 1", "Hall 2", "Hall 3"]),
        task: z.enum(["Cleaning confirmed", "Equipment tested", "Doors and aisles clear", "Presentation ready"]),
        complete: z.boolean(),
      }).strict();
      const input = schema.parse(body);
      return NextResponse.json({ readiness: updateHallReadiness(input.hall, input.task, input.complete) });
    }
    if (body.action === "report-incident") {
      const schema = z.object({
        action: z.literal("report-incident"),
        hall: z.enum(["Hall 1", "Hall 2", "Hall 3"]),
        severity: z.enum(["Low", "Medium", "High"]),
        description: z.string().trim().min(5).max(500),
      }).strict();
      const input = schema.parse(body);
      return NextResponse.json(reportCinemaIncident({ ...input, reporter: user.name }), { status: 201 });
    }
    if (body.action === "update-type") {
      return NextResponse.json(updateMovieType(body.id, body));
    }
    if (body.action === "update-movie") {
      const schema = z.object({
        title: z.string().trim().min(1).max(120).optional(),
        genre: z.string().trim().min(1).max(80).optional(),
        description: z.string().trim().min(1).max(1000).optional(),
        duration: z.coerce.number().int().min(1).max(500).optional(),
        rating: z.string().trim().min(1).max(12).optional(),
        status: z.enum(["Now Showing", "Coming Soon", "Ended"]).optional(),
        posterUrl: posterUrlSchema.optional(),
        trailerUrl: trailerUrlSchema.optional(),
      });
      return NextResponse.json(updateMovie(body.id, schema.parse(body)));
    }
    if (body.action === "delete-type") {
      return NextResponse.json(deleteMovieType(body.id));
    }
    if (body.action === "delete-movie") {
      return NextResponse.json(deleteMovie(body.id));
    }
    return NextResponse.json({ error: "Unknown operation" }, { status: 400 });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Operation failed" }, { status: 400 });
  }
}
