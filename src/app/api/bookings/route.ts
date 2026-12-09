import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  completeCinemaBookingPayment,
  createCinemaBooking,
  getCustomerBookings,
} from "@/server/admin-store";
import { getSessionUser } from "@/server/auth-store";

function currentCustomer(request: NextRequest) {
  const user = getSessionUser(request.cookies.get("cinemahub_session")?.value);
  return user?.role === "Customer" ? user : null;
}

export async function GET(request: NextRequest) {
  const customer = currentCustomer(request);
  if (!customer) return NextResponse.json({ error: "Sign in with a customer account to view bookings" }, { status: 401 });
  return NextResponse.json({ bookings: getCustomerBookings(customer.id) });
}

export async function POST(request: NextRequest) {
  const customer = currentCustomer(request);
  if (!customer) return NextResponse.json({ error: "Sign in with a customer account to book tickets" }, { status: 401 });
  const parsed = z.object({
    movieId: z.string().trim().min(1),
    showDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    showTime: z.enum(["10:00", "13:00", "16:00", "19:00"]),
    cinemaId: z.literal("sen-sok"),
    hall: z.enum(["Hall 1", "Hall 2", "Hall 3"]),
    seatNumbers: z.array(z.string().regex(/^[A-F][1-8]$/)).min(1).max(8),
    paymentMethod: z.enum(["ABA Pay", "KHQR", "Credit/Debit Card", "Cash at Cinema"]),
    discountToken: z.string().min(1).optional(),
  }).strict().safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid booking details" }, { status: 400 });
  }
  try {
    return NextResponse.json(createCinemaBooking(parsed.data, customer), { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to create booking";
    const inputErrors = new Set([
      "Choose a movie that is currently showing",
      "Choose between 1 and 8 seats",
      "Each selected seat must be unique",
      "Choose valid seats from the seating chart",
      "Choose an available cinema",
      "Choose an available cinema hall",
      "Choose a supported payment method",
      "This payment method is not integrated yet",
      "One or more selected seats have just been booked. Choose different seats.",
      "Choose a valid show date",
      "Choose an available showtime",
      "Choose a future showtime",
      "This discount session is invalid or expired",
      "Watch the full 10-second ad to unlock the discount",
      "This discount session has expired",
    ]);
    return NextResponse.json({ error: message }, { status: inputErrors.has(message) ? 400 : 500 });
  }
}

export async function PATCH(request: NextRequest) {
  const customer = currentCustomer(request);
  if (!customer) return NextResponse.json({ error: "Sign in with a customer account to continue" }, { status: 401 });
  const parsed = z.object({ bookingId: z.string().min(1) }).strict().safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid booking reference" }, { status: 400 });
  }
  try {
    return NextResponse.json(completeCinemaBookingPayment(parsed.data.bookingId, customer.id));
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to confirm demo payment";
    return NextResponse.json({ error: message }, { status: message === "Booking not found" ? 404 : 500 });
  }
}
