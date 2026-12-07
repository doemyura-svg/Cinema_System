"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, CheckCircle2, Clock3, MapPin } from "lucide-react";
import { QRCodeSVG } from "qrcode.react";

type Movie = {
  id: string;
  title: string;
  genre: string;
  duration: number;
  rating: string;
  status: "Now Showing" | "Coming Soon" | "Ended";
  posterUrl: string;
};

type Booking = {
  id: string;
  movie: string;
  cinema: string;
  showDate: string;
  showTime: string;
  seats: number;
  discountApplied: boolean;
  totalAmount: number;
  status: "Awaiting payment" | "Demo payment confirmed";
  ticketCodes: string[];
};

const showtimes = ["10:00", "13:00", "16:00", "19:00"];

function localDateString() {
  const date = new Date();
  date.setMinutes(date.getMinutes() - date.getTimezoneOffset());
  return date.toISOString().slice(0, 10);
}

export default function TicketBooking({ initialMovieId }: { initialMovieId: string }) {
  const [movies, setMovies] = useState<Movie[]>([]);
  const [movieId, setMovieId] = useState(initialMovieId);
  const [showDate, setShowDate] = useState(localDateString);
  const [showTime, setShowTime] = useState(showtimes[0]);
  const [seats, setSeats] = useState(1);
  const [booking, setBooking] = useState<Booking | null>(null);
  const [adSeconds, setAdSeconds] = useState<number | null>(null);
  const [adToken, setAdToken] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    fetch("/api/movies")
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.error ?? "Unable to load movies");
        if (active) {
          const showingMovies = (data.movies as Movie[]).filter((movie) => movie.status === "Now Showing");
          setMovies(showingMovies);
          if (!showingMovies.some((movie) => movie.id === initialMovieId)) {
            setMovieId(showingMovies[0]?.id ?? "");
          }
        }
      })
      .catch((cause: unknown) => {
        if (active) setError(cause instanceof Error ? cause.message : "Unable to load movies");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [initialMovieId]);

  useEffect(() => {
    if (adSeconds === null || adSeconds <= 0) return;
    const timer = window.setTimeout(() => {
      setAdSeconds((current) => current === null ? null : current - 1);
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [adSeconds]);

  const movie = movies.find((item) => item.id === movieId);
  const total = seats * 5;

  async function startAd() {
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/bookings/ad", { method: "POST" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Unable to start the discount offer");
      setAdToken(data.token);
      setAdSeconds(10);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to start the discount offer");
    } finally {
      setBusy(false);
    }
  }

  async function createBooking(discountToken?: string) {
    if (!movieId) return;
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ movieId, showDate, showTime, seats, discountToken }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Unable to create booking");
      setBooking(data);
      setAdSeconds(null);
      setAdToken("");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to create booking");
      setAdSeconds(null);
      setAdToken("");
    } finally {
      setBusy(false);
    }
  }

  async function confirmDemoPayment() {
    if (!booking) return;
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/bookings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ bookingId: booking.id }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Unable to confirm demo payment");
      setBooking(data);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to confirm demo payment");
    } finally {
      setBusy(false);
    }
  }

  function startOver() {
    setBooking(null);
    setAdSeconds(null);
    setAdToken("");
    setError("");
  }

  if (loading) return <p className="catalog-message">Loading available movies...</p>;

  if (booking) {
    const qrPayload = `CINEMAHUB_DEMO|BOOKING=${booking.id}|AMOUNT=${booking.totalAmount.toFixed(2)}|CURRENCY=USD`;
    return (
      <section className="ticket-booking-section">
        <div className="ticket-booking-payment">
          <div className="ticket-booking-payment-copy">
            <span className="eyebrow">BOOKING {booking.id}</span>
            <h2>{booking.status === "Demo payment confirmed" ? "Your demo tickets are ready" : "Complete your demo payment"}</h2>
            <p>{booking.movie} · {booking.showDate} · {booking.showTime} · {booking.seats} ticket{booking.seats === 1 ? "" : "s"}</p>
            <p><MapPin size={15} /> {booking.cinema}</p>
            <div className="ticket-booking-total"><span>{booking.discountApplied ? "20% ad discount applied" : "Original ticket price"}</span><strong>${booking.totalAmount.toFixed(2)}</strong></div>
          </div>
          <div className="ticket-booking-qr-panel">
            <span className="demo-payment-badge">ABA-STYLE · DEMO QR</span>
            <div className="ticket-booking-qr"><QRCodeSVG value={qrPayload} size={220} level="M" includeMargin /></div>
            <strong>Scan example payment QR</strong>
            <p>This sample is not connected to ABA or any bank and cannot transfer money.</p>
          </div>
          <div className="ticket-booking-payment-actions">
            {booking.status === "Awaiting payment" ? (
              <>
                <p role="note">Demo only: no real payment will be charged.</p>
                <button type="button" disabled={busy} onClick={() => void confirmDemoPayment()}>
                  <CheckCircle2 size={17} /> {busy ? "Confirming..." : "Simulate payment confirmation"}
                </button>
              </>
            ) : (
              <div className="ticket-booking-issued">
                <strong><CheckCircle2 size={17} /> Demo payment confirmed</strong>
                <span>Show these ticket codes at the cinema:</span>
                <div>{booking.ticketCodes.map((code) => <code key={code}>{code}</code>)}</div>
              </div>
            )}
            {error && <p className="ticket-booking-error" role="alert">{error}</p>}
            <button type="button" className="ticket-booking-secondary" onClick={startOver}>Book another movie</button>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="ticket-booking-section">
      {error && <p className="ticket-booking-error" role="alert">{error}</p>}
      {!movies.length ? (
        <div className="catalog-empty"><h2>No movies are available to book</h2><p>Check back when a movie is showing.</p><Link href="/movies">Browse movies</Link></div>
      ) : (
        <div className="ticket-booking-layout">
          <div className="ticket-booking-form">
            <label>Movie
              <select value={movieId} onChange={(event) => setMovieId(event.target.value)}>
                {movies.map((item) => <option value={item.id} key={item.id}>{item.title}</option>)}
              </select>
            </label>
            {movie && <div className="ticket-booking-movie"><strong>{movie.title}</strong><span>{movie.genre} · {movie.duration} min · {movie.rating}</span></div>}
            <div className="ticket-booking-fields">
              <label>Show date<input type="date" min={localDateString()} value={showDate} onChange={(event) => setShowDate(event.target.value)} /></label>
              <label>Showtime<select value={showTime} onChange={(event) => setShowTime(event.target.value)}>{showtimes.map((time) => <option key={time}>{time}</option>)}</select></label>
              <label>Tickets<select value={seats} onChange={(event) => setSeats(Number(event.target.value))}>{Array.from({ length: 8 }, (_, index) => index + 1).map((count) => <option key={count} value={count}>{count}</option>)}</select></label>
            </div>
            <div className="ticket-booking-location"><MapPin size={17} /><span><strong>CinemaHub Sen Sok</strong><small>Sen Sok, Phnom Penh</small></span><a href="https://maps.app.goo.gl/dge7D7F4sDKKw1GXA" target="_blank" rel="noreferrer">Map</a></div>
            <div className="ticket-booking-price"><span>{seats} × $5.00 per ticket</span><strong>${total.toFixed(2)}</strong></div>
          </div>

          <div className="ticket-booking-options">
            <span className="eyebrow">CHOOSE YOUR PRICE</span>
            <h2>How would you like to book?</h2>
            <button type="button" className="ticket-booking-option" disabled={busy || adSeconds !== null} onClick={() => void startAd()}>
              <span className="ticket-booking-option-icon">20%</span>
              <span><strong>Watch a 10-second ad</strong><small>Get 20% off your ticket total</small></span>
              <ArrowRight className="ticket-booking-option-arrow" size={17} />
            </button>
            {adSeconds !== null && <div className="ticket-booking-ad">
              <span>10-SECOND CINEMAHUB SAMPLE AD</span>
              <strong>Make it a movie night with our popcorn and drink combo.</strong>
              <div className="ticket-booking-progress"><span style={{ width: `${((10 - adSeconds) / 10) * 100}%` }} /></div>
              {adSeconds > 0
                ? <small><Clock3 size={13} /> Discount unlocks in {adSeconds}s</small>
                : <button type="button" disabled={busy || !adToken} onClick={() => void createBooking(adToken)}>Claim 20% discount · Pay ${(total * 0.8).toFixed(2)}</button>}
            </div>}
            <button type="button" className="ticket-booking-option original" disabled={busy || adSeconds !== null} onClick={() => void createBooking()}>
              <span className="ticket-booking-option-icon">$5</span>
              <span><strong>Book at original price</strong><small>$5.00 per ticket · Total ${total.toFixed(2)}</small></span>
              <ArrowRight className="ticket-booking-option-arrow" size={17} />
            </button>
            {busy && <p className="catalog-message">Preparing your booking...</p>}
          </div>
        </div>
      )}
    </section>
  );
}
