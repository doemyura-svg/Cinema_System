"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import DashboardProfileMenu from "@/app/components/dashboard-profile-menu";
import {
  Activity, AlertTriangle, ArrowRight, CheckCircle2, Clapperboard,
  ClipboardCheck, Clock3, DollarSign, LogOut,
  ShoppingCart, Ticket, UserRound,
} from "lucide-react";

type DashboardUser = {
  id: string;
  name: string;
  email: string;
  role: string;
};
type OverviewItem = { label: string; value: string; detail: string };
type CustomerBooking = {
  id: string;
  movie: string;
  cinema: string;
  showDate: string;
  showTime: string;
  seats: number;
  status: "Awaiting payment" | "Demo payment confirmed";
  totalAmount: number;
  ticketCodes: string[];
};

const roleDescriptions: Record<string, string> = {
  Customer: "Your bookings and cinema account, all in one place.",
  Manager: "A quick view of your cinema catalogue and recorded sales.",
  Cashier: "A quick view of recorded counter sales and tickets.",
  "Ticket Checker": "Your ticket verification activity and cinema listings.",
  Admin: "Manage CinemaHub operations and staff.",
  Cleaner: "Your CinemaHub staff account and current cinema information.",
  Operator: "A quick view of cinema listings and recorded operations.",
  Seller: "A quick view of recorded sales and ticket totals.",
  Guide: "Your CinemaHub staff account and current cinema information.",
  Security: "A quick view of ticket verification activity and cinema listings.",
};

export default function DashboardPage() {
  const router = useRouter();
  const [user, setUser] = useState<DashboardUser | null>(null);
  const [overview, setOverview] = useState<OverviewItem[]>([]);
  const [bookings, setBookings] = useState<CustomerBooking[]>([]);
  const [profileImageUrl, setProfileImageUrl] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    fetch("/api/dashboard")
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) {
          if (response.status === 401) {
            router.replace("/login");
            return;
          }
          throw new Error(data.error ?? "Unable to load your dashboard");
        }
        if (data.user.role === "Admin") {
          router.replace("/admin");
          return;
        }
        if (active) {
          setUser(data.user);
          setOverview(data.overview);
          setBookings(data.customerBookings ?? []);
          setProfileImageUrl(data.profileImageUrl ?? "");
        }
      })
      .catch((cause: unknown) => {
        if (active) setError(cause instanceof Error ? cause.message : "Unable to load your dashboard");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [router]);

  async function signOut() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.replace("/login");
  }

  if (loading) {
    return <main className="account-dashboard"><div className="dashboard-loading">Loading your dashboard...</div></main>;
  }

  if (error) {
    return <main className="account-dashboard"><div className="dashboard-error">{error}<Link href="/login">Sign in again</Link></div></main>;
  }

  if (!user) return null;

  return (
    <main className="account-dashboard">
      <header className="dashboard-topbar">
        <Link href="/" className="brand"><span className="brand-mark"><span /></span><span>Cinema<span>Hub</span></span></Link>
        <div className="dashboard-top-actions">
          <DashboardProfileMenu
            user={user}
            initialProfileImageUrl={profileImageUrl}
            onProfileUpdated={setUser}
          />
          <button onClick={signOut}><LogOut size={16} /> Sign out</button>
        </div>
      </header>

      <section className="dashboard-content">
        <div className="dashboard-welcome">
          <div className="dashboard-welcome-icon"><UserRound size={20} /></div>
          <div><span>{user.role.toUpperCase()} DASHBOARD</span><h1>Welcome back, {user.name}</h1><p>{roleDescriptions[user.role] ?? "Your assigned CinemaHub staff workspace."}</p></div>
          <Link className="dashboard-browse-link" href="/">Browse movies <ArrowRight size={16} /></Link>
        </div>

        <div className="dashboard-stat-grid">
          {overview.map((item, index) => {
            const Icon = index === 0 ? Ticket : index === 1 ? Clapperboard : Activity;
            return (
              <article className="dashboard-stat-card" key={item.label}>
                <div className="dashboard-stat-icon"><Icon size={18} /></div>
                <span>{item.label}</span>
                <strong>{item.value}</strong>
                <small>{item.detail}</small>
              </article>
            );
          })}
        </div>

        {user.role === "Customer" ? (
          <CustomerWorkspace bookings={bookings} />
        ) : user.role === "Manager" ? (
          <ManagerWorkspace />
        ) : user.role === "Ticket Checker" ? (
          <TicketCheckerWorkspace />
        ) : user.role === "Operator" ? (
          <OperatorWorkspace />
        ) : user.role === "Cashier" ? (
          <CashierWorkspace role={user.role} />
        ) : user.role === "Seller" ? (
          <CashierWorkspace role={user.role} />
        ) : (
          <section className="dashboard-role-panel">
            <span>YOUR ACCOUNT</span>
            <h2>{user.role} access</h2>
            <p>Signed in as <strong>{user.email}</strong>. This dashboard is linked to your CinemaHub account and role.</p>
          </section>
        )}
      </section>
    </main>
  );
}

function CustomerWorkspace({ bookings }: { bookings: CustomerBooking[] }) {
  const recentBookings = bookings.slice(0, 3);
  return (
    <>
      <section className="role-workspace-grid">
        <div className="role-workspace-main">
          <div className="role-panel-heading"><div><span>YOUR RESERVATIONS</span><h2>Bookings and tickets</h2></div><Link href="/tickets">Book tickets</Link></div>
          {recentBookings.length ? <div className="customer-booking-list">
            {recentBookings.map((booking) => <article className="customer-booking-card" key={booking.id}>
              <div><strong>{booking.movie}</strong><span>{booking.showDate} · {booking.showTime} · {booking.seats} ticket{booking.seats === 1 ? "" : "s"}</span><small>{booking.cinema}</small></div>
              <div><b>${booking.totalAmount.toFixed(2)}</b><span className={booking.status === "Demo payment confirmed" ? "booking-status paid" : "booking-status"}>{booking.status}</span></div>
              {booking.ticketCodes.length > 0 && <code>{booking.ticketCodes.join(" · ")}</code>}
            </article>)}
          </div> : <div className="customer-ticket-empty">
            <div className="dashboard-empty-icon"><Ticket size={22} /></div>
            <div><h3>No upcoming tickets</h3><p>Book a showtime to see your booking and ticket codes here.</p></div>
            <Link href="/tickets">Book tickets <ArrowRight size={15} /></Link>
          </div>}
        </div>
        <aside className="role-side-panel">
          <span>MY PROFILE</span>
          <h2>0 loyalty points</h2>
          <p>Earn points with every completed booking.</p>
          <Link href="/dashboard">View account <ArrowRight size={15} /></Link>
        </aside>
      </section>
    </>
  );
}

function ManagerWorkspace() {
  const [sales, setSales] = useState<Array<{ id: string; movie: string; seats: number; payment: string; cashier: string; amount: number; createdAt: string }>>([]);
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    fetch("/api/admin/operations")
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.error ?? "Unable to load sales");
        if (active) setSales(data.sales ?? []);
      })
      .catch((cause: unknown) => {
        if (active) setError(cause instanceof Error ? cause.message : "Unable to load sales");
      });
    return () => { active = false; };
  }, []);
  const revenue = sales.reduce((total, sale) => total + sale.amount, 0);
  return (
    <section className="role-workspace-main manager-sales-panel">
      <div className="role-panel-heading"><div><span>RECORDED TRANSACTIONS</span><h2>Revenue overview</h2></div><span className="manager-revenue-total"><DollarSign size={15} /> ${revenue.toFixed(2)}</span></div>
      {error ? <p className="dashboard-inline-error">{error}</p> : sales.length ? (
        <div className="screening-list">
          {sales.slice(0, 5).map((sale) => (
            <div className="screening-row" key={sale.id}>
              <span className="screening-time">${sale.amount.toFixed(2)}</span>
              <div><strong>{sale.movie}</strong><small>{sale.seats} tickets · {sale.cashier}</small></div>
              <span className="occupancy">{sale.payment}</span>
              <span className="last-active">{new Date(sale.createdAt).toLocaleDateString()}</span>
            </div>
          ))}
        </div>
      ) : <p className="dashboard-inline-empty">No recorded sales yet.</p>}
    </section>
  );
}

function TicketCheckerWorkspace() {
  const [code, setCode] = useState("");
  const [notice, setNotice] = useState<{ message: string; error: boolean } | null>(null);
  const [recent, setRecent] = useState<Array<{ movie: string; status: "Valid" | "Used"; soldAt: string; checkedInAt?: string; checkedInBy?: string }>>([]);
  const [counts, setCounts] = useState({ valid: 0, used: 0 });
  const [busy, setBusy] = useState(false);

  async function loadTickets() {
    const response = await fetch("/api/tickets");
    const data = await response.json();
    if (!response.ok) throw new Error(data.error ?? "Unable to load ticket activity");
    setRecent(data.recent ?? []);
    setCounts(data.counts ?? { valid: 0, used: 0 });
  }

  useEffect(() => {
    void Promise.resolve().then(loadTickets).catch((cause: unknown) => {
      setNotice({ message: cause instanceof Error ? cause.message : "Unable to load ticket activity", error: true });
    });
  }, []);

  async function validateTicket(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setNotice(null);
    try {
      const response = await fetch("/api/tickets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Unable to validate ticket");
      setNotice({ message: `${data.code} accepted for ${data.movie}.`, error: false });
      setCode("");
      await loadTickets();
    } catch (cause) {
      setNotice({ message: cause instanceof Error ? cause.message : "Unable to validate ticket", error: true });
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="checker-workspace">
      <div className="role-panel-heading"><div><span>ENTRY DESK</span><h2>Ticket validation</h2></div><span className="live-status"><CheckCircle2 size={14} /> {counts.valid} valid · {counts.used} used</span></div>
      {notice && <p className={notice.error ? "dashboard-inline-error" : "cashier-notice"} role="status">{notice.message}</p>}
      <div className="checker-layout">
        <div className="checker-showtimes">
          <div className="role-panel-heading"><div><span>RECENT ENTRY ACTIVITY</span><h2>Issued tickets</h2></div></div>
          {recent.length ? recent.map((ticket, index) => (
            <div className="screening-row" key={`${ticket.soldAt}-${index}`}>
              <span className="screening-time">{ticket.status}</span>
              <div><strong>{ticket.movie}</strong><small>{ticket.checkedInAt ? `Checked in by ${ticket.checkedInBy ?? "staff"}` : `Issued ${new Date(ticket.soldAt).toLocaleString()}`}</small></div>
              <span className="last-active">{ticket.checkedInAt ? new Date(ticket.checkedInAt).toLocaleTimeString() : ""}</span>
            </div>
          )) : <p className="dashboard-inline-empty">No tickets have been issued through the point of sale yet.</p>}
        </div>
        <form className="scanner-card" onSubmit={validateTicket}>
          <div className="scanner-target"><Ticket size={48} /><span>Enter the code printed on the ticket</span></div>
          <label htmlFor="ticket-code">Ticket code</label>
          <input id="ticket-code" autoComplete="off" required value={code} onChange={(event) => setCode(event.target.value)} placeholder="CH-…" />
          <button type="submit" disabled={busy || !code.trim()}><CheckCircle2 size={17} /> {busy ? "Checking..." : "Validate entry"}</button>
        </form>
      </div>
    </section>
  );
}

function OperatorWorkspace() {
  const tasks = ["Cleaning confirmed", "Equipment tested", "Doors and aisles clear", "Presentation ready"];
  const halls = ["Hall 1", "Hall 2", "Hall 3"];
  const [readiness, setReadiness] = useState<Record<string, Record<string, boolean>>>({});
  const [incidents, setIncidents] = useState<Array<{ id: string; hall: string; severity: string; description: string; status: string; createdAt: string }>>([]);
  const [formOpen, setFormOpen] = useState(false);
  const [form, setForm] = useState({ hall: "Hall 1", severity: "Low", description: "" });
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);

  async function loadOperations() {
    const response = await fetch("/api/admin/operations");
    const data = await response.json();
    if (!response.ok) throw new Error(data.error ?? "Unable to load cinema operations");
    setReadiness(data.readiness ?? {});
    setIncidents(data.incidents ?? []);
  }

  useEffect(() => {
    void Promise.resolve().then(loadOperations).catch((cause: unknown) => {
      setNotice(cause instanceof Error ? cause.message : "Unable to load cinema operations");
    });
  }, []);

  async function toggleTask(hall: string, task: string, complete: boolean) {
    setNotice("");
    try {
      const response = await fetch("/api/admin/operations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "update-readiness", hall, task, complete }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Unable to update checklist");
      setReadiness((current) => ({ ...current, [hall]: data.readiness }));
    } catch (cause) {
      setNotice(cause instanceof Error ? cause.message : "Unable to update checklist");
    }
  }

  async function reportIncident(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setNotice("");
    try {
      const response = await fetch("/api/admin/operations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "report-incident", ...form }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Unable to report incident");
      setIncidents((current) => [data, ...current]);
      setForm({ hall: "Hall 1", severity: "Low", description: "" });
      setFormOpen(false);
      setNotice(`Incident ${data.id} reported.`);
    } catch (cause) {
      setNotice(cause instanceof Error ? cause.message : "Unable to report incident");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="operator-workspace">
      <div className="role-panel-heading"><div><span>AUDITORIUM OPERATIONS</span><h2>Readiness and incidents</h2></div><button type="button" className="incident-button" onClick={() => setFormOpen((open) => !open)}><AlertTriangle size={15} /> {formOpen ? "Cancel" : "Report incident"}</button></div>
      {notice && <p className="cashier-notice" role="status">{notice}</p>}
      {formOpen && <form className="incident-form" onSubmit={reportIncident}>
        <label>Auditorium<select value={form.hall} onChange={(event) => setForm({ ...form, hall: event.target.value })}>{halls.map((hall) => <option key={hall}>{hall}</option>)}</select></label>
        <label>Severity<select value={form.severity} onChange={(event) => setForm({ ...form, severity: event.target.value })}><option>Low</option><option>Medium</option><option>High</option></select></label>
        <label>Description<input required minLength={5} maxLength={500} value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} /></label>
        <button type="submit" disabled={busy}>{busy ? "Reporting..." : "Submit incident"}</button>
      </form>}
      <div className="readiness-panel">
        {halls.map((hall) => <div className="readiness-hall" key={hall}>
          <div><ClipboardCheck size={20} /><div><strong>{hall} readiness checklist</strong><small>{tasks.filter((task) => readiness[hall]?.[task]).length} of {tasks.length} complete</small></div></div>
          {tasks.map((task) => (
            <label key={`${hall}-${task}`}><input type="checkbox" checked={Boolean(readiness[hall]?.[task])} onChange={(event) => void toggleTask(hall, task, event.target.checked)} /><span>{task}</span></label>
          ))}
        </div>)}
      </div>
      <div className="operator-incidents">
        <div className="role-panel-heading"><div><span>OPERATIONS LOG</span><h2>Reported incidents</h2></div></div>
        {incidents.length ? incidents.slice(0, 5).map((incident) => <div className="screening-row" key={incident.id}><span className="screening-time">{incident.severity}</span><div><strong>{incident.hall} · {incident.status}</strong><small>{incident.description}</small></div><span className="last-active">{new Date(incident.createdAt).toLocaleString()}</span></div>) : <p className="dashboard-inline-empty">No incidents reported.</p>}
      </div>
    </section>
  );
}

function CashierWorkspace({ role }: { role: string }) {
  const [movies, setMovies] = useState<Array<{ id: string; title: string; status: string }>>([]);
  const [sales, setSales] = useState<Array<{ id: string; movie: string; seats: number; payment: string; amount: number; createdAt: string }>>([]);
  const [ticketPrice, setTicketPrice] = useState(17);
  const [form, setForm] = useState({ movie: "", seats: 2, payment: "Card" });
  const [notice, setNotice] = useState("");
  const [issuedTickets, setIssuedTickets] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);

  async function loadSales(isActive: () => boolean = () => true) {
    const response = await fetch("/api/admin/operations");
    const data = await response.json();
    if (!response.ok) throw new Error(data.error ?? "Unable to load point-of-sale data");
    if (!isActive()) return;
    setMovies(data.movies ?? []);
    setSales(data.sales ?? []);
    setTicketPrice(data.ticketPrice ?? 17);
    setForm((current) => ({
      ...current,
      movie: (data.movies ?? []).some((movie: { title: string }) => movie.title === current.movie)
        ? current.movie
        : (data.movies ?? []).find((movie: { status: string }) => movie.status === "Now Showing")?.title ?? "",
    }));
  }

  useEffect(() => {
    let active = true;
    void Promise.resolve().then(() => loadSales(() => active)).catch((cause: unknown) => {
      if (active) setNotice(cause instanceof Error ? cause.message : "Unable to load point-of-sale data");
    });
    return () => { active = false; };
  }, []);

  async function completeSale(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setNotice("");
    try {
      const response = await fetch("/api/admin/operations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "create-sale", ...form }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Unable to complete sale");
      setNotice(`Sale ${data.id} completed for $${data.amount.toFixed(2)}.`);
      setIssuedTickets((data.tickets ?? []).map((ticket: { code: string }) => ticket.code));
      await loadSales();
    } catch (cause) {
      setNotice(cause instanceof Error ? cause.message : "Unable to complete sale");
    } finally {
      setBusy(false);
    }
  }

  const total = sales.reduce((sum, sale) => sum + sale.amount, 0);
  return (
    <section className="cashier-workspace">
      <div className="role-panel-heading"><div><span>{role === "Seller" ? "TICKET SALES" : "COUNTER SALES"}</span><h2>{role === "Seller" ? "Ticket sales" : "Point of sale"}</h2></div><span className="shift-status"><Clock3 size={14} /> Sales linked to your account</span></div>
      {notice && <p className="cashier-notice" role="status">{notice}</p>}
      <div className="pos-grid">
        <form className="cashier-sale-form" onSubmit={completeSale}>
          <label>Now-showing movie<select required value={form.movie} onChange={(event) => setForm({ ...form, movie: event.target.value })}>{movies.filter((movie) => movie.status === "Now Showing").map((movie) => <option key={movie.id} value={movie.title}>{movie.title}</option>)}</select></label>
          <div className="cashier-sale-fields"><label>Tickets<select value={form.seats} onChange={(event) => setForm({ ...form, seats: Number(event.target.value) })}>{Array.from({ length: 8 }, (_, index) => index + 1).map((count) => <option key={count} value={count}>{count}</option>)}</select></label><label>Payment<select value={form.payment} onChange={(event) => setForm({ ...form, payment: event.target.value })}><option>Cash</option><option>Card</option><option>Wallet</option></select></label></div>
          <div className="pos-total"><span>Total · {form.seats} × ${ticketPrice.toFixed(2)}</span><strong>${(form.seats * ticketPrice).toFixed(2)}</strong><small>Calculated by the server from the configured ticket price</small></div>
          <button className="pos-submit" type="submit" disabled={busy || !form.movie}><ShoppingCart size={17} /> {busy ? "Completing sale..." : "Complete sale"}</button>
        </form>
        <div className="pos-summary">
          <div><span>Transactions</span><strong>{sales.length}</strong></div>
          <div><span>Tickets sold</span><strong>{sales.reduce((sum, sale) => sum + sale.seats, 0)}</strong></div>
          <div><span>Shift total</span><strong>${total.toFixed(2)}</strong></div>
        </div>
      </div>
      <div className="role-panel-heading cashier-recent-heading"><div><span>YOUR RECENT SALES</span><h2>Transaction history</h2></div></div>
      {issuedTickets.length > 0 && <div className="issued-tickets"><strong>Entry codes for your latest sale</strong><div>{issuedTickets.map((ticketCode) => <code key={ticketCode}>{ticketCode}</code>)}</div></div>}
      {sales.length ? sales.slice(0, 5).map((sale) => <div className="pos-movie cashier-history-row" key={sale.id}><div><strong>{sale.movie}</strong><small>{sale.id} · {sale.seats} tickets · {sale.payment} · {new Date(sale.createdAt).toLocaleString()}</small></div><b>${sale.amount.toFixed(2)}</b></div>) : <p className="dashboard-inline-empty">No sales recorded for your account yet.</p>}
    </section>
  );
}
