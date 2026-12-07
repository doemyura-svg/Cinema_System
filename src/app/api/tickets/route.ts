import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getAdminStore, validateCinemaTicket } from "@/server/admin-store";
import { getSessionUser, hasRolePermission } from "@/server/auth-store";

function currentUser(request: NextRequest) {
  return getSessionUser(request.cookies.get("cinemahub_session")?.value);
}

function canValidateTickets(role: string) {
  return role === "Admin" || hasRolePermission(role, "tickets.validate");
}

export async function GET(request: NextRequest) {
  const user = currentUser(request);
  if (!user || !canValidateTickets(user.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const tickets = getAdminStore().tickets ?? [];
  return NextResponse.json({
    counts: {
      valid: tickets.filter((ticket) => ticket.status === "Valid").length,
      used: tickets.filter((ticket) => ticket.status === "Used").length,
    },
    recent: tickets.slice(0, 10).map(({ movie, status, soldAt, checkedInAt, checkedInBy }) => ({
      movie,
      status,
      soldAt,
      checkedInAt,
      checkedInBy,
    })),
  });
}

export async function POST(request: NextRequest) {
  const user = currentUser(request);
  if (!user || !canValidateTickets(user.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  try {
    const body = z.object({
      code: z.string().trim().min(5).max(32),
    }).strict().parse(await request.json());
    return NextResponse.json(validateCinemaTicket(body.code, user.name));
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to validate ticket";
    const status = message === "Ticket code not found" ? 404 : message.startsWith("Ticket already used") ? 409 : 400;
    return NextResponse.json({ error: message }, { status });
  }
}
