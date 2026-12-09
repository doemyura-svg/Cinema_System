import Link from "next/link";
import { cookies } from "next/headers";
import { connection } from "next/server";
import SiteHeader from "@/app/components/site-header";
import TicketBooking from "@/app/components/ticket-booking";
import { getSessionUser } from "@/server/auth-store";

export const instant = false;

type TicketsPageProps = {
  searchParams: Promise<{ movie?: string | string[] }>;
};

export default async function TicketsPage({ searchParams }: TicketsPageProps) {
  await connection();
  const params = await searchParams;
  const initialMovieId = Array.isArray(params.movie) ? params.movie[0] ?? "" : params.movie ?? "";
  const cookieStore = await cookies();
  const user = getSessionUser(cookieStore.get("cinemahub_session")?.value);
  const returnTo = `/tickets${initialMovieId ? `?movie=${encodeURIComponent(initialMovieId)}` : ""}`;

  return (
    <main className="public-page ticket-page">
      <SiteHeader solid />
      <section className="public-page-heading">
        <span className="eyebrow">CINEMAHUB SEN SOK</span>
        <h1>Book your cinema experience</h1>
        <p>Choose your movie, screening, seats, and payment method.</p>
      </section>
      {user?.role === "Customer" ? (
        <TicketBooking initialMovieId={initialMovieId} />
      ) : (
        <section className="booking-access">
          <div className="booking-access-icon">CH</div>
          <h2>{user ? "Customer account required" : "Sign in to book tickets"}</h2>
          <p>
            {user
              ? "Online ticket bookings are available to customer accounts. Sign out and use a customer account to continue."
              : "Create a customer account or sign in to choose a showtime and reserve tickets."}
          </p>
          {!user && <div>
            <Link href={`/login?next=${encodeURIComponent(returnTo)}`}>Sign in</Link>
            <Link href={`/register?next=${encodeURIComponent(returnTo)}`}>Create account</Link>
          </div>}
        </section>
      )}
    </main>
  );
}
