# CinemaHub Architecture

CinemaHub is a modular monolith: Next.js App Router serves the public and management interfaces and exposes server route handlers. PostgreSQL is the source of truth, Redis holds short-lived seat reservations, and a separate Socket.IO process broadcasts availability changes.

## Foundation modules

- `src/app`: route interfaces and API route handlers
- `src/components`: shared UI components
- `src/features`: authentication, movies, showtimes, bookings, POS, scanner, reports, and administration
- `src/server`: authorization, services, validation, database access, Redis, and audit logic
- `database`: Drizzle schema, migrations, and seed data
- `docs`: architecture and API documentation

## Core rules

Server-side authorization and Zod validation apply to every mutation. Booking totals are calculated from showtime and seat-type prices. PostgreSQL unique constraints prevent duplicate booking seats. Redis provides five-minute holds with TTL; every successful booking or cancellation updates availability and emits a Socket.IO event.

## Initial roadmap

1. Foundation and Docker development environment
2. Authentication and RBAC
3. PostgreSQL schema and seed data
4. Public catalogue
5. Operations management
6. Seat holds and realtime availability
7. Booking and simulated payment
8. QR tickets
9. POS and scanner
10. Reports and audit administration
