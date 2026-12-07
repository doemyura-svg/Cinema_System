import { NextRequest, NextResponse } from "next/server";
import { getAdminStore } from "@/server/admin-store";
import { getRoleDefinitions, getSessionUser } from "@/server/auth-store";

export async function GET(request: NextRequest) {
  const user = getSessionUser(request.cookies.get("cinemahub_session")?.value);
  if (!user) return NextResponse.json({ error: "Please sign in to continue" }, { status: 401 });

  const store = getAdminStore();
  const movies = store.movies ?? [];
  const customerBookings = user.role === "Customer"
    ? (store.bookings ?? []).filter((booking) => booking.customerId === user.id)
    : [];
  const allSales = store.sales ?? [];
  const sales = user.role === "Cashier" || user.role === "Seller"
    ? allSales.filter((sale) => sale.cashier === user.name)
    : allSales;
  const totalRevenue = sales.reduce((sum, sale) => sum + sale.amount, 0);
  const ticketsSold = sales.reduce((sum, sale) => sum + sale.seats, 0);

  const overviewByRole: Record<string, { label: string; value: string; detail: string }[]> = {
    Customer: [
      { label: "My bookings", value: String(customerBookings.length), detail: customerBookings.length ? "Your reservations" : "No bookings yet" },
      { label: "Tickets", value: String(customerBookings.reduce((total, booking) => total + booking.ticketCodes.length, 0)), detail: "Paid tickets in your account" },
      { label: "Now showing", value: String(movies.filter((movie) => movie.status === "Now Showing").length), detail: "Movies in cinemas" },
    ],
    Manager: [
      { label: "Movies", value: String(movies.length), detail: "In the cinema catalogue" },
      { label: "Now showing", value: String(movies.filter((movie) => movie.status === "Now Showing").length), detail: "Currently playing" },
      { label: "Recorded revenue", value: `$${totalRevenue.toFixed(2)}`, detail: `${sales.length} recorded sales` },
    ],
    Cashier: [
      { label: "Sales", value: String(sales.length), detail: "Recorded transactions" },
      { label: "Tickets sold", value: String(ticketsSold), detail: "Across recorded sales" },
      { label: "Sales total", value: `$${totalRevenue.toFixed(2)}`, detail: "Recorded ticket revenue" },
    ],
    Seller: [
      { label: "Sales", value: String(sales.length), detail: "Recorded transactions" },
      { label: "Tickets sold", value: String(ticketsSold), detail: "Across recorded sales" },
      { label: "Sales total", value: `$${totalRevenue.toFixed(2)}`, detail: "Recorded ticket revenue" },
    ],
    "Ticket Checker": [
      { label: "Tickets verified", value: String(store.audit.filter((entry) => entry.action === "Ticket verified").length), detail: "Recorded verification events" },
      { label: "Now showing", value: String(movies.filter((movie) => movie.status === "Now Showing").length), detail: "Current cinema listings" },
      { label: "Account role", value: "Checker", detail: "Ticket verification access" },
    ],
    Security: [
      { label: "Tickets verified", value: String(store.audit.filter((entry) => entry.action === "Ticket verified").length), detail: "Recorded verification events" },
      { label: "Now showing", value: String(movies.filter((movie) => movie.status === "Now Showing").length), detail: "Current cinema listings" },
      { label: "Account role", value: "Security", detail: "Venue safety access" },
    ],
    Guide: [
      { label: "Tickets verified", value: String(store.audit.filter((entry) => entry.action === "Ticket verified").length), detail: "Recorded verification events" },
      { label: "Now showing", value: String(movies.filter((movie) => movie.status === "Now Showing").length), detail: "Current cinema listings" },
      { label: "Account role", value: "Guide", detail: "Guest assistance access" },
    ],
    Cleaner: [
      { label: "Movie catalogue", value: String(movies.length), detail: "Cinema information" },
      { label: "Now showing", value: String(movies.filter((movie) => movie.status === "Now Showing").length), detail: "Current cinema listings" },
      { label: "Account role", value: "Cleaner", detail: "Staff account access" },
    ],
    Operator: [
      { label: "Movies", value: String(movies.length), detail: "In the cinema catalogue" },
      { label: "Now showing", value: String(movies.filter((movie) => movie.status === "Now Showing").length), detail: "Currently playing" },
      { label: "Recorded revenue", value: `$${totalRevenue.toFixed(2)}`, detail: `${sales.length} recorded sales` },
    ],
    Admin: [],
  };
  const roleDefinition = getRoleDefinitions().find((role) => role.name === user.role);
  const customOverview = [
    ...(roleDefinition?.permissions.includes("movies.view") ? [
      { label: "Movies", value: String(movies.length), detail: "In the cinema catalogue" },
    ] : []),
    ...(roleDefinition?.permissions.includes("sales.view") ? [
      { label: "Recorded revenue", value: `$${totalRevenue.toFixed(2)}`, detail: `${sales.length} recorded sales` },
    ] : []),
    ...(roleDefinition?.permissions.includes("sales.create") ? [
      { label: "POS access", value: "Enabled", detail: "Point-of-sale transactions" },
    ] : []),
    ...(roleDefinition?.permissions.includes("tickets.validate") ? [
      { label: "Ticket validation", value: "Enabled", detail: "Ticket entry tools" },
    ] : []),
    ...(roleDefinition?.permissions.includes("operations.view") ? [
      { label: "Operations", value: "Enabled", detail: "Cinema operations workspace" },
    ] : []),
  ].slice(0, 3);
  const overview = overviewByRole[user.role] ?? (customOverview.length > 0 ? customOverview : [
    { label: "Staff role", value: user.role, detail: "Contact an administrator for access" },
  ]);

  return NextResponse.json({
    user,
    overview,
    permissions: roleDefinition?.permissions ?? [],
    customerBookings,
    profileImageUrl: user.role === "Admin"
      ? store.profileImageUrl ?? ""
      : store.profileImages?.[user.id] ?? "",
  });
}
