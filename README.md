# CinemaHub

CinemaHub is a Next.js cinema application with customer and staff sign-in, role-specific dashboards, and an admin workspace.

## Run locally

Open a terminal in the project folder (the folder containing `package.json`) and run:

```powershell
pnpm install
pnpm dev
```

If the terminal is in another folder, use:

```powershell
pnpm --dir "C:\Users\YOURA.DOME\.copilot\chats\bb53bc2d-b69c-4f14-ae70-5fdff9a8f923" dev
```

Open the local address printed by Next.js. If it reports that a development server is already running, use the existing server address instead of starting another one.

## Demo accounts

All seeded demo accounts use `CinemaHub123!`. The demo roster contains 17 staff plus one Admin:

| Role | Email |
| --- | --- |
| Admin | `admin@cinemahub.demo` |
| Manager | `doemyura@gmail.com` |
| Cashier | `cashier@cinemahub.demo` |
| Ticket Checker | `checker@cinemahub.demo` |
| Customer | `customer@cinemahub.demo` |
| Other staff | `cleaner01@cinemahub.demo`, `operator01@cinemahub.demo`, `seller01@cinemahub.demo`, `guide01@cinemahub.demo`, `security01@cinemahub.demo` |

New customers can register at `/register`. Admin-created staff accounts can sign in using the password assigned when the account is created. Admins land in `/admin`; other roles land in `/dashboard`.

Admins can add custom staff roles under **Roles & permissions**, choose the permissions each role receives, and assign those roles in the Staff tab. In Movies, select a poster thumbnail to upload or replace a JPG, PNG, or WebP image up to 5 MB, or use the edit form to enter an image URL. Signed-in admins can also add or replace a movie image directly from its poster on the homepage and movie catalogue.

Admins can select the profile avatar or sidebar profile card to upload a JPG, PNG, or WebP profile image up to 5 MB. The notification bell shows recent audit activity and links to the full activity log.

Cashiers can record counter sales at the configured ticket price; each sale creates unique entry codes. Ticket Checkers can enter a code to validate it once. Operators can save auditorium readiness checklists and report incidents. Customers can browse movie details and trailers, reserve available seats for scheduled screenings, and print a reservation QR. ABA Pay, KHQR, and card processing are not integrated; online reservations remain unpaid until settled at the cinema. The demo payment action is clearly marked and does not process money.

## Local data and booking limitations

Development authentication, sessions, custom roles, movie records, seat reservations, sales, and settings are persisted in local JSON files under `.data/`; uploaded posters are stored under `.data/posters/`. This lightweight store is for local development and is not a production PostgreSQL integration. Seat availability is checked when a reservation is created, but the JSON store does not provide cross-process transactional locking. Replace it with a transactional database and durable object storage before deploying to production.
