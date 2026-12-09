import { z } from "zod";
import { getUnavailableCinemaSeats } from "@/server/admin-store";

const querySchema = z.object({
  movieId: z.string().trim().min(1),
  showDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  showTime: z.enum(["10:00", "13:00", "16:00", "19:00"]),
  cinemaId: z.literal("sen-sok"),
  hall: z.enum(["Hall 1", "Hall 2", "Hall 3"]),
});

export async function GET(request: Request) {
  const parsed = querySchema.safeParse(Object.fromEntries(new URL(request.url).searchParams));
  if (!parsed.success) {
    return Response.json({ error: "Select a valid movie, cinema, date, and showtime" }, { status: 400 });
  }
  return Response.json({
    unavailableSeats: getUnavailableCinemaSeats(parsed.data),
  });
}
