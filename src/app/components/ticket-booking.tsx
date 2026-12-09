"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  Clock3,
  CreditCard,
  MapPin,
  Printer,
  Ticket,
} from "lucide-react";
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
  cinemaId?: string;
  hall?: string;
  showDate: string;
  showTime: string;
  seats: number;
  seatNumbers?: string[];
  paymentMethod?: string;
  discountApplied: boolean;
  totalAmount: number;
  status: "Awaiting payment" | "Demo payment confirmed";
  ticketCodes: string[];
};

const showtimes = ["10:00", "13:00", "16:00", "19:00"];
const seatRows = ["A", "B", "C", "D", "E", "F"];
const seatNumbers = seatRows.flatMap((row) => Array.from({ length: 8 }, (_, index) => `${row}${index + 1}`));
const cinemaName = "CinemaHub Sen Sok";
const ticketMethods = [
  { name: "ABA Pay", detail: "Not connected", available: false },
  { name: "KHQR", detail: "Not connected", available: false },
  { name: "Credit/Debit Card", detail: "Not connected", available: false },
  { name: "Cash at Cinema", detail: "Pay at the box office", available: true },
];

function localDateString(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function getShowDates() {
  return Array.from({ length: 7 }, (_, index) => {
    const date = new Date();
    date.setDate(date.getDate() + index);
    return localDateString(date);
  });
}

function getSeatPrice(seat: string) {
  return seat.startsWith("E") || seat.startsWith("F") ? 8 : 5;
}

function sortSeats(seats: string[]) {
  return [...seats].sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
}

export default function TicketBooking({ initialMovieId }: { initialMovieId: string }) {
  const [movies, setMovies] = useState<Movie[]>([]);
  const [movieId, setMovieId] = useState(initialMovieId);
  const [showDate, setShowDate] = useState(() => getShowDates()[0]);
  const [showTime, setShowTime] = useState(showtimes[0]);
  const [cinemaId, setCinemaId] = useState("sen-sok");
  const [hall, setHall] = useState("Hall 1");
  const [selectedSeats, setSelectedSeats] = useState<string[]>([]);
  const [unavailableSeats, setUnavailableSeats] = useState<string[]>([]);
  const [seatsLoading, setSeatsLoading] = useState(false);
  const [seatError, setSeatError] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("Cash at Cinema");
  const [booking, setBooking] = useState<Booking | null>(null);
  const [adSeconds, setAdSeconds] = useState<number | null>(null);
  const [adToken, setAdToken] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const dates = useMemo(getShowDates, []);
  const selectedSeatList = useMemo(() => sortSeats(selectedSeats), [selectedSeats]);
  const subtotal = selectedSeatList.reduce((total, seat) => total + getSeatPrice(seat), 0);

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

  useEffect(() => {
    if (!movieId) return;
    const controller = new AbortController();
    const query = new URLSearchParams({ movieId, showDate, showTime, cinemaId, hall });
    setSeatsLoading(true);
    setSeatError("");
    setSelectedSeats([]);
    fetch(`/api/bookings/seats?${query}`, { signal: controller.signal })
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.error ?? "Unable to load seat availability");
        setUnavailableSeats(data.unavailableSeats);
      })
      .catch((cause: unknown) => {
        if (cause instanceof Error && cause.name !== "AbortError") {
          setSeatError(cause.message);
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setSeatsLoading(false);
      });
    return () => controller.abort();
  }, [cinemaId, hall, movieId, showDate, showTime]);

  const movie = movies.find((item) => item.id === movieId);
  const total = subtotal * (adToken && adSeconds === 0 ? 0.8 : 1);

  function toggleSeat(seat: string) {
    if (unavailableSeats.includes(seat)) return;
    setSelectedSeats((current) => {
      if (current.includes(seat)) return current.filter((item) => item !== seat);
      if (current.length >= 8) return current;
      return [...current, seat];
    });
  }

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
    if (!movieId || selectedSeatList.length === 0) {
      setError("Choose at least one available seat before continuing.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          movieId,
          showDate,
          showTime,
          cinemaId,
          hall,
          seatNumbers: selectedSeatList,
          paymentMethod,
          discountToken,
        }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Unable to create booking");
      setBooking(data);
      setUnavailableSeats((current) => [...new Set([...current, ...selectedSeatList])]);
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
      if (!response.ok) throw new Error(data.error ?? "Unable to simulate demo payment");
      setBooking(data);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to simulate demo payment");
    } finally {
      setBusy(false);
    }
  }

  function startOver() {
    setBooking(null);
    setSelectedSeats([]);
    setAdSeconds(null);
    setAdToken("");
    setError("");
  }

  if (loading) return <p className="catalog-message">Loading available movies...</p>;

  if (booking) {
    const ticketPayload = booking.ticketCodes.length
      ? `CINEMAHUB_TICKET|BOOKING=${booking.id}|CODES=${booking.ticketCodes.join(",")}`
      : `CINEMAHUB_RESERVATION|BOOKING=${booking.id}|STATUS=AWAITING_PAYMENT`;
    const seats = booking.seatNumbers?.length ? sortSeats(booking.seatNumbers) : [];
    return (
      <section className="ticket-booking-section">
        <div className="ticket-booking-confirmation">
          <div className="ticket-booking-payment-copy">
            <span className="eyebrow">BOOKING REFERENCE · {booking.id}</span>
            <h2>{booking.status === "Demo payment confirmed" ? "Demo ticket issued" : "Reservation received"}</h2>
            <p>{booking.movie} · {booking.showDate} · {booking.showTime}</p>
            <p><MapPin size={15} /> {booking.cinema}{booking.hall ? ` · ${booking.hall}` : ""}</p>
            <p><Ticket size={15} /> Seats: {seats.length ? seats.join(", ") : `${booking.seats} ticket${booking.seats === 1 ? "" : "s"}`}</p>
            <div className="ticket-booking-total">
              <span>{booking.discountApplied ? "20% discount applied" : "Total · pay at cinema"}</span>
              <strong>${booking.totalAmount.toFixed(2)}</strong>
            </div>
            <p className="booking-payment-note">
              Payment method: {booking.paymentMethod ?? "Cash at Cinema"}. This reservation is not paid.
              Online payment providers are not connected.
            </p>
          </div>
          <div className="ticket-booking-qr-panel">
            <span className="demo-payment-badge">{booking.ticketCodes.length ? "DEMO TICKET · NOT PAID" : "RESERVATION QR"}</span>
            <div className="ticket-booking-qr"><QRCodeSVG value={ticketPayload} size={210} level="M" includeMargin /></div>
            <strong>{booking.ticketCodes.length ? "Demo ticket reference" : "Show this reservation at the box office"}</strong>
            <p>{booking.ticketCodes.length
              ? "This QR and the codes below are for local demo testing only; no payment was received."
              : "This QR identifies your reservation only. It is not a paid ticket or proof of payment."}</p>
          </div>
          <div className="ticket-booking-payment-actions">
            {booking.ticketCodes.length ? (
              <div className="ticket-booking-issued">
                <strong><CheckCircle2 size={17} /> Demo ticket codes created</strong>
                <span>These codes are not valid proof of a real payment.</span>
                <div>{booking.ticketCodes.map((code) => <code key={code}>{code}</code>)}</div>
              </div>
            ) : (
              <div className="ticket-demo-payment">
                <p role="note">Developer demo only. This action does not charge money and does not mark the booking as truly paid.</p>
                <button type="button" disabled={busy} onClick={() => void confirmDemoPayment()}>
                  <CheckCircle2 size={17} /> {busy ? "Simulating..." : "Simulate demo payment"}
                </button>
              </div>
            )}
            {error && <p className="ticket-booking-error" role="alert">{error}</p>}
            <div className="ticket-booking-confirmation-actions">
              <button type="button" className="ticket-booking-secondary" onClick={() => window.print()}><Printer size={15} /> Print / save ticket</button>
              <button type="button" className="ticket-booking-secondary" onClick={startOver}>Book another movie</button>
            </div>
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
            <span className="eyebrow">STEP 1 · CHOOSE A MOVIE</span>
            <label>Movie
              <select value={movieId} onChange={(event) => setMovieId(event.target.value)}>
                {movies.map((item) => <option value={item.id} key={item.id}>{item.title}</option>)}
              </select>
            </label>
            {movie && <div className="ticket-booking-movie"><strong>{movie.title}</strong><span>{movie.genre} · {movie.duration} min · {movie.rating}</span></div>}

            <div className="ticket-booking-step">
              <span className="eyebrow">STEP 2 · CINEMA & HALL</span>
              <div className="ticket-booking-fields">
                <label>Cinema
                  <select value={cinemaId} onChange={(event) => setCinemaId(event.target.value)}>
                    <option value="sen-sok">CinemaHub Sen Sok · Phnom Penh</option>
                  </select>
                </label>
                <label>Hall
                  <select value={hall} onChange={(event) => setHall(event.target.value)}>
                    {["Hall 1", "Hall 2", "Hall 3"].map((item) => <option key={item}>{item}</option>)}
                  </select>
                </label>
              </div>
              <div className="ticket-booking-location">
                <MapPin size={17} />
                <span><strong>{cinemaName}</strong><small>Sen Sok, Phnom Penh</small></span>
                <a href="https://maps.app.goo.gl/dge7D7F4sDKKw1GXA" target="_blank" rel="noreferrer">Map</a>
              </div>
            </div>

            <div className="ticket-booking-step">
              <span className="eyebrow">STEP 3 & 4 · DATE & SHOWTIME</span>
              <div className="ticket-booking-fields">
                <label>Screening date
                  <select value={showDate} onChange={(event) => setShowDate(event.target.value)}>
                    {dates.map((date) => <option key={date} value={date}>
                      {new Intl.DateTimeFormat("en", { weekday: "short", month: "short", day: "numeric" }).format(new Date(`${date}T12:00:00`))}
                    </option>)}
                  </select>
                </label>
                <label>Showtime
                  <select value={showTime} onChange={(event) => setShowTime(event.target.value)}>
                    {showtimes.map((time) => <option key={time}>{time}</option>)}
                  </select>
                </label>
              </div>
            </div>

            <div className="ticket-booking-step">
              <div className="ticket-seat-heading">
                <div><span className="eyebrow">STEP 5 · SELECT SEATS</span><h2>Choose your seats</h2></div>
                {seatsLoading && <span className="seat-loading"><Clock3 size={14} /> Updating</span>}
              </div>
              <div className="seat-legend" aria-label="Seat availability legend">
                <span><i className="available" />Available</span>
                <span><i className="selected" />Selected</span>
                <span><i className="unavailable" />Booked</span>
                <span><i className="vip" />VIP · $8</span>
              </div>
              <div className="cinema-seat-layout" aria-label={`${hall} seat selection`}>
                <div className="cinema-screen">SCREEN</div>
                {seatRows.map((row) => (
                  <div className="cinema-seat-row" key={row} aria-label={`Row ${row}${row === "E" || row === "F" ? ", VIP" : ""}`}>
                    <span className="seat-row-label">{row}</span>
                    {seatNumbers.filter((seat) => seat.startsWith(row)).map((seat) => {
                      const booked = unavailableSeats.includes(seat);
                      const selected = selectedSeats.includes(seat);
                      const vip = row === "E" || row === "F";
                      return (
                        <button
                          key={seat}
                          type="button"
                          className={`cinema-seat${booked ? " booked" : selected ? " selected" : vip ? " vip" : ""}`}
                          aria-label={`${seat}, ${booked ? "booked" : selected ? "selected" : vip ? "available VIP seat" : "available seat"}`}
                          aria-pressed={selected}
                          disabled={booked || seatsLoading || busy}
                          onClick={() => toggleSeat(seat)}
                        >
                          {seat}
                        </button>
                      );
                    })}
                    <span className="seat-row-label">{row}</span>
                  </div>
                ))}
              </div>
              {seatError && <p className="ticket-booking-error" role="alert">{seatError}</p>}
              <p className="seat-capacity-note">Choose up to 8 seats. Rows E–F are VIP seats.</p>
            </div>

            <div className="ticket-booking-summary">
              <span className="eyebrow">STEP 6 · BOOKING SUMMARY</span>
              <h2>{movie?.title ?? "Selected movie"}</h2>
              <p>{cinemaName} · {hall}</p>
              <p>{showDate} · {showTime}</p>
              <p>Seats: {selectedSeatList.length ? selectedSeatList.join(", ") : "Select your seats"}</p>
              <div className="ticket-booking-price">
                <span>{selectedSeats.length} ticket{selectedSeats.length === 1 ? "" : "s"} · ${subtotal.toFixed(2)} before any discount</span>
                <strong>${total.toFixed(2)}</strong>
              </div>
            </div>
          </div>

          <div className="ticket-booking-options">
            <span className="eyebrow">STEP 7 · PAYMENT</span>
            <h2>Choose how to pay</h2>
            <p className="payment-integration-note">Online payment is not available yet. No money will be collected on this website.</p>
            <div className="ticket-payment-methods">
              {ticketMethods.map((method) => (
                <label className={`ticket-payment-method${paymentMethod === method.name ? " active" : ""}${method.available ? "" : " disabled"}`} key={method.name}>
                  <input
                    type="radio"
                    name="paymentMethod"
                    value={method.name}
                    checked={paymentMethod === method.name}
                    disabled={!method.available || busy}
                    onChange={() => setPaymentMethod(method.name)}
                  />
                  <CreditCard size={17} />
                  <span><strong>{method.name}</strong><small>{method.detail}</small></span>
                </label>
              ))}
            </div>
            <div className="ticket-payment-method-note">
              Cash reservations remain awaiting payment until paid at the cinema counter.
            </div>

            <div className="ticket-booking-offers">
              <span className="eyebrow">OPTIONAL OFFER</span>
              <button type="button" className="ticket-booking-option" disabled={busy || adSeconds !== null || selectedSeats.length === 0} onClick={() => void startAd()}>
                <span className="ticket-booking-option-icon">20%</span>
                <span><strong>Watch a 10-second ad</strong><small>Get 20% off the selected ticket total</small></span>
                <ArrowRight className="ticket-booking-option-arrow" size={17} />
              </button>
              {adSeconds !== null && <div className="ticket-booking-ad">
                <span>10-SECOND CINEMAHUB SAMPLE AD</span>
                <strong>Make it a movie night with our popcorn and drink combo.</strong>
                <div className="ticket-booking-progress"><span style={{ width: `${((10 - adSeconds) / 10) * 100}%` }} /></div>
                {adSeconds > 0
                  ? <small><Clock3 size={13} /> Discount unlocks in {adSeconds}s</small>
                  : <button type="button" disabled={busy || !adToken} onClick={() => void createBooking(adToken)}>Reserve with discount · ${total.toFixed(2)}</button>}
              </div>}
            </div>
            <button
              type="button"
              className="ticket-booking-submit"
              disabled={busy || seatsLoading || selectedSeats.length === 0 || Boolean(seatError) || adSeconds !== null}
              onClick={() => void createBooking()}
            >
              <Ticket size={17} /> {busy ? "Creating reservation..." : `Reserve seats · $${subtotal.toFixed(2)}`}
            </button>
            {busy && <p className="catalog-message">Saving your reservation...</p>}
          </div>
        </div>
      )}
    </section>
  );
}
