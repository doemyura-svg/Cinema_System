import "server-only";

import { randomBytes, randomUUID } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { STAFF_ROSTER } from "@/server/staff-roster";

export type AdminUser = {
  id: string;
  name: string;
  email: string;
  role: string;
  status: "Active" | "Disabled";
  lastActive: string;
};

export type AuditEntry = {
  id: string;
  action: string;
  details: string;
  actor: string;
  createdAt: string;
};

export type SystemSettings = {
  cinemaName: string;
  timezone: string;
  holdMinutes: number;
  cancellationMinutes: number;
  ticketPrice: number;
  allowCounterRefunds: boolean;
  requireTwoFactor: boolean;
};

export type MovieType = {
  id: string;
  name: string;
  description: string;
  status: "Active" | "Inactive";
};

export type AdminMovie = {
  id: string;
  title: string;
  genre: string;
  description: string;
  duration: number;
  rating: string;
  status: "Now Showing" | "Coming Soon" | "Ended";
  posterUrl: string;
  releaseDate?: string;
  director?: string;
  cast?: string[];
  trailerUrl?: string;
  score?: number;
  popularity?: number;
};

export type CinemaSale = {
  id: string;
  movie: string;
  seats: number;
  payment: "Cash" | "Card" | "Wallet";
  cashier: string;
  amount: number;
  createdAt: string;
};

export type CinemaTicket = {
  code: string;
  saleId: string;
  movie: string;
  cashier: string;
  soldAt: string;
  status: "Valid" | "Used";
  checkedInAt?: string;
  checkedInBy?: string;
};

export type CinemaBooking = {
  id: string;
  customerId: string;
  customerName: string;
  customerEmail: string;
  movieId: string;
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
  createdAt: string;
};

export type CinemaIncident = {
  id: string;
  hall: string;
  severity: "Low" | "Medium" | "High";
  description: string;
  reporter: string;
  status: "Open" | "Resolved";
  createdAt: string;
};

type Store = {
  users: AdminUser[];
  audit: AuditEntry[];
  settings: SystemSettings;
  movieTypes?: MovieType[];
  movies?: AdminMovie[];
  movieCatalogVersion?: number;
  sales?: CinemaSale[];
  tickets?: CinemaTicket[];
  bookings?: CinemaBooking[];
  bookingAdSessions?: Record<string, { customerId: string; startedAt: number }>;
  readiness?: Record<string, Record<string, boolean>>;
  incidents?: CinemaIncident[];
  profileImageUrl?: string;
  profileImages?: Record<string, string>;
  staffRosterVersion?: number;
};

const defaultReadiness: Record<string, Record<string, boolean>> = {
  "Hall 1": { "Cleaning confirmed": false, "Equipment tested": false, "Doors and aisles clear": false, "Presentation ready": false },
  "Hall 2": { "Cleaning confirmed": false, "Equipment tested": false, "Doors and aisles clear": false, "Presentation ready": false },
  "Hall 3": { "Cleaning confirmed": false, "Equipment tested": false, "Doors and aisles clear": false, "Presentation ready": false },
};

const dataDir = path.join(process.cwd(), ".data");
const dataFile = path.join(dataDir, "cinemahub-admin.json");

const movieCatalogAdditions: AdminMovie[] = [
  { id: "MOV-004", title: "Gatto", genre: "Animation / Adventure", description: "A Venetian cat caught up with a feline crime boss discovers an unexpected friendship and a new purpose.", duration: 100, rating: "PG", status: "Coming Soon", posterUrl: "https://media.themoviedb.org/t/p/w500/jNDWZ8hV7LHATIhaA3pDV5iWWcZ.jpg" },
  { id: "MOV-005", title: "Forgotten Island", genre: "Animation / Adventure", description: "Two best friends find themselves on a fantastical island where their memories are at stake.", duration: 95, rating: "PG", status: "Now Showing", posterUrl: "https://media.themoviedb.org/t/p/w500/myd1K3gefdNAWFsGNRDdMeiK9Qg.jpg" },
  { id: "MOV-006", title: "Jumanji: The Next Level", genre: "Adventure / Comedy", description: "The gang returns to Jumanji to rescue a friend and faces unfamiliar challenges in the game.", duration: 123, rating: "PG-13", status: "Now Showing", posterUrl: "https://media.themoviedb.org/t/p/w500/2RyMYPKmlUcT4BkVmPIOUV4X2iC.jpg", trailerUrl: "https://www.youtube.com/watch?v=rBxcF-r9Ibs" },
  {
    id: "MOV-007",
    title: "Jumanji: Welcome to the Jungle",
    genre: "Action / Adventure / Comedy / Fantasy",
    description: "Four high-school students discover an old video game and are pulled into a jungle adventure where they must work together to find their way home.",
    duration: 119,
    rating: "PG-13",
    status: "Now Showing",
    posterUrl: "https://image.tmdb.org/t/p/w500/pSgXKPU5h6U89ipF7HBYajvYt7j.jpg",
    releaseDate: "2017-12-20",
    director: "Jake Kasdan",
    cast: ["Dwayne Johnson", "Jack Black", "Kevin Hart", "Karen Gillan"],
    trailerUrl: "https://www.youtube.com/watch?v=2QKg5SZ_35I",
    score: 6.9,
    popularity: 91,
  },
  {
    id: "MOV-008",
    title: "Avengers: Endgame",
    genre: "Action / Adventure / Science Fiction",
    description: "After devastating losses, the remaining Avengers reunite for one last effort to restore the universe and confront Thanos.",
    duration: 181,
    rating: "PG-13",
    status: "Now Showing",
    posterUrl: "https://image.tmdb.org/t/p/w500/or06FN3Dka5tukK1e9sl16pB3iy.jpg",
    releaseDate: "2019-04-26",
    director: "Anthony Russo, Joe Russo",
    cast: ["Robert Downey Jr.", "Chris Evans", "Mark Ruffalo", "Scarlett Johansson"],
    trailerUrl: "https://www.youtube.com/watch?v=TcMBFSGVi1c",
    score: 8.3,
    popularity: 100,
  },
  {
    id: "MOV-009",
    title: "Spider-Man: No Way Home",
    genre: "Action / Adventure / Science Fiction",
    description: "When Peter Parker's identity is exposed, he seeks help from Doctor Strange, setting off a reality-bending adventure.",
    duration: 148,
    rating: "PG-13",
    status: "Now Showing",
    posterUrl: "https://image.tmdb.org/t/p/w500/1g0dhYtq4irTY1GPXvft6k4YLjm.jpg",
    releaseDate: "2021-12-17",
    director: "Jon Watts",
    cast: ["Tom Holland", "Zendaya", "Benedict Cumberbatch", "Jacob Batalon"],
    trailerUrl: "https://www.youtube.com/watch?v=JfVOs4VSpmA",
    score: 8.0,
    popularity: 98,
  },
  {
    id: "MOV-010",
    title: "Avatar: The Way of Water",
    genre: "Action / Adventure / Fantasy / Science Fiction",
    description: "Jake and Neytiri protect their family and seek refuge among the ocean clans as a renewed threat reaches Pandora.",
    duration: 192,
    rating: "PG-13",
    status: "Now Showing",
    posterUrl: "https://image.tmdb.org/t/p/w500/t6HIqrRAclMCA60NsSmeqe9RmNV.jpg",
    releaseDate: "2022-12-16",
    director: "James Cameron",
    cast: ["Sam Worthington", "Zoe Saldaña", "Sigourney Weaver", "Kate Winslet"],
    trailerUrl: "https://www.youtube.com/watch?v=d9MyW72ELq0",
    score: 7.6,
    popularity: 97,
  },
  {
    id: "MOV-011",
    title: "Fast X",
    genre: "Action / Crime / Thriller",
    description: "Dom Toretto and his family face a dangerous new enemy determined to make them pay for the past.",
    duration: 142,
    rating: "PG-13",
    status: "Now Showing",
    posterUrl: "https://image.tmdb.org/t/p/w500/fiVW06jE7z9YnO4trhaMEdclSiC.jpg",
    releaseDate: "2023-05-19",
    director: "Louis Leterrier",
    cast: ["Vin Diesel", "Michelle Rodriguez", "Jason Momoa", "Brie Larson"],
    trailerUrl: "https://www.youtube.com/watch?v=32RAq6JzY-w",
    score: 5.8,
    popularity: 88,
  },
  {
    id: "MOV-012",
    title: "The Super Mario Bros. Movie",
    genre: "Adventure / Animation / Comedy / Fantasy",
    description: "Mario and Luigi are transported to a colorful new world, where Mario joins Princess Peach on a quest to save his brother.",
    duration: 92,
    rating: "PG",
    status: "Coming Soon",
    posterUrl: "https://image.tmdb.org/t/p/w500/qNBAXBIQlnOThrVvA6mA2B5ggV6.jpg",
    releaseDate: "2023-04-05",
    director: "Aaron Horvath, Michael Jelenic",
    cast: ["Chris Pratt", "Anya Taylor-Joy", "Charlie Day", "Jack Black"],
    trailerUrl: "https://www.youtube.com/watch?v=TnGl01FkMMo",
    score: 7.0,
    popularity: 94,
  },
  {
    id: "MOV-013",
    title: "Inside Out 2",
    genre: "Animation / Adventure / Comedy",
    description: "Riley's emotions meet a new group of feelings as she navigates the changes and challenges of being a teenager.",
    duration: 96,
    rating: "PG",
    status: "Coming Soon",
    posterUrl: "https://image.tmdb.org/t/p/w500/vpnVM9B6NMmQpWeZvzLvDESb2QY.jpg",
    releaseDate: "2024-06-14",
    director: "Kelsey Mann",
    cast: ["Amy Poehler", "Maya Hawke", "Kensington Tallman", "Liza Lapira"],
    trailerUrl: "https://www.youtube.com/watch?v=VWavstJydE4",
    score: 7.6,
    popularity: 93,
  },
  {
    id: "MOV-014",
    title: "Dune: Part Two",
    genre: "Action / Adventure / Science Fiction",
    description: "Paul Atreides joins Chani and the Fremen on a journey of revenge and a fight for the future of Arrakis.",
    duration: 166,
    rating: "PG-13",
    status: "Coming Soon",
    posterUrl: "https://image.tmdb.org/t/p/w500/1pdfLvkbY9ohJlCjQH2CZjjYVvJ.jpg",
    releaseDate: "2024-03-01",
    director: "Denis Villeneuve",
    cast: ["Timothée Chalamet", "Zendaya", "Rebecca Ferguson", "Austin Butler"],
    trailerUrl: "https://www.youtube.com/watch?v=Way9Dexny3w",
    score: 8.5,
    popularity: 92,
  },
  {
    id: "MOV-015",
    title: "Deadpool & Wolverine",
    genre: "Action / Comedy / Science Fiction",
    description: "Wade Wilson is pulled into a mission that brings him together with a reluctant Wolverine and changes their worlds.",
    duration: 128,
    rating: "R",
    status: "Coming Soon",
    posterUrl: "https://image.tmdb.org/t/p/w500/8cdWjvZQUExUUTzyp4t6EDMubfO.jpg",
    releaseDate: "2024-07-26",
    director: "Shawn Levy",
    cast: ["Ryan Reynolds", "Hugh Jackman", "Emma Corrin", "Matthew Macfadyen"],
    trailerUrl: "https://www.youtube.com/watch?v=73_1biulkYk",
    score: 7.6,
    popularity: 96,
  },
  {
    id: "MOV-016",
    title: "Kung Fu Panda 4",
    genre: "Action / Adventure / Animation / Comedy / Fantasy",
    description: "Po is chosen to become the Valley of Peace's spiritual leader and must find a new Dragon Warrior to take his place.",
    duration: 94,
    rating: "PG",
    status: "Coming Soon",
    posterUrl: "https://image.tmdb.org/t/p/w500/kDp1vUBnMpe8ak4rjgl3cLELqjU.jpg",
    releaseDate: "2024-03-08",
    director: "Mike Mitchell",
    cast: ["Jack Black", "Awkwafina", "Viola Davis", "Dustin Hoffman"],
    trailerUrl: "https://www.youtube.com/watch?v=_inKs4eeHiI",
    score: 6.3,
    popularity: 86,
  },
];

const seed: Store = {
  users: [
    { id: "USR-001", name: "Nora Adams", email: "nora@cinemahub.demo", role: "Admin", status: "Active", lastActive: "Just now" },
    { id: "USR-002", name: "Marcus Lee", email: "marcus@cinemahub.demo", role: "Manager", status: "Active", lastActive: "8 min ago" },
    { id: "USR-003", name: "Sofia Khan", email: "sofia@cinemahub.demo", role: "Cashier", status: "Active", lastActive: "1 hour ago" },
    { id: "USR-004", name: "Daniel Brown", email: "daniel@cinemahub.demo", role: "Ticket Checker", status: "Active", lastActive: "Yesterday" },
    { id: "USR-005", name: "Emma Wilson", email: "emma@cinemahub.demo", role: "Cashier", status: "Disabled", lastActive: "3 days ago" },
  ],
  audit: [
    { id: "AUD-101", action: "Ticket verified", details: "Ticket CH-8521 was marked as used at Hall 3", actor: "Daniel Brown", createdAt: "2026-12-04T10:42:00" },
    { id: "AUD-102", action: "User role changed", details: "Marcus Lee changed from Cashier to Manager", actor: "Nora Adams", createdAt: "2026-12-04T10:18:00" },
    { id: "AUD-103", action: "System setting updated", details: "Seat hold duration changed to 5 minutes", actor: "Nora Adams", createdAt: "2026-12-04T09:55:00" },
    { id: "AUD-104", action: "Showtime cancelled", details: "Venom: The Last Dance at 21:30 was cancelled", actor: "Marcus Lee", createdAt: "2026-12-03T18:30:00" },
  ],
  settings: {
    cinemaName: "CinemaHub Sen Sok",
    timezone: "Asia/Bangkok",
    holdMinutes: 5,
    cancellationMinutes: 30,
    ticketPrice: 17,
    allowCounterRefunds: true,
    requireTwoFactor: false,
  },
  movieTypes: [
    { id: "TYPE-001", name: "2D", description: "Standard digital cinema presentation", status: "Active" },
    { id: "TYPE-002", name: "3D", description: "Three-dimensional stereoscopic presentation", status: "Active" },
    { id: "TYPE-003", name: "IMAX", description: "Large-format immersive presentation", status: "Active" },
    { id: "TYPE-004", name: "VIP", description: "Premium auditorium experience", status: "Inactive" },
  ],
  movies: [
    { id: "MOV-001", title: "Venom: The Last Dance", genre: "Action / Sci-Fi", description: "Eddie and Venom are on the run, facing a devastating decision as their worlds close in.", duration: 109, rating: "PG-13", status: "Now Showing", posterUrl: "https://media.themoviedb.org/t/p/w300_and_h450_face/vGXptEdgZIhPg3cGlc7e8sNPC2e.jpg", trailerUrl: "https://www.youtube.com/watch?v=__2bjWbetsA" },
    { id: "MOV-002", title: "A Minecraft Movie", genre: "Adventure / Comedy", description: "Four misfits are pulled through a mysterious portal into a cubic world.", duration: 101, rating: "PG", status: "Now Showing", posterUrl: "https://image.tmdb.org/t/p/w500/yFHHfHcUgGAxziP1C3lLt0q2T4s.jpg", trailerUrl: "https://www.youtube.com/watch?v=8B1EtVPBSMw" },
    { id: "MOV-003", title: "The Wild Robot", genre: "Animation / Adventure", description: "A robot finds herself stranded on an island and forms an unlikely family.", duration: 102, rating: "PG", status: "Coming Soon", posterUrl: "https://image.tmdb.org/t/p/w500/wTnV3PCVW5O92JMrFvvrRcV39RU.jpg", trailerUrl: "https://www.youtube.com/watch?v=67vbA5ZJdKQ" },
    ...movieCatalogAdditions,
  ],
  movieCatalogVersion: 2,
  sales: [
    { id: "POS-1048", movie: "Venom: The Last Dance", seats: 2, payment: "Card", cashier: "Sofia Khan", amount: 34, createdAt: "2026-12-04T10:20:00" },
    { id: "POS-1047", movie: "A Minecraft Movie", seats: 4, payment: "Cash", cashier: "Sofia Khan", amount: 56, createdAt: "2026-12-04T09:42:00" },
    { id: "POS-1046", movie: "The Wild Robot", seats: 3, payment: "Wallet", cashier: "Emma Wilson", amount: 48, createdAt: "2026-12-03T18:15:00" },
  ],
  tickets: [],
  bookings: [],
  readiness: defaultReadiness,
  incidents: [],
};

function readStore(): Store {
  if (!existsSync(dataDir)) mkdirSync(dataDir, { recursive: true });
  if (!existsSync(dataFile)) {
    writeFileSync(dataFile, JSON.stringify(seed, null, 2));
  }
  return JSON.parse(readFileSync(dataFile, "utf8")) as Store;
}

function writeStore(store: Store) {
  writeFileSync(dataFile, JSON.stringify(store, null, 2));
}

export function getAdminStore() {
  const store = readStore();
  migrateDemoStaffRoster(store);
  if (!store.movieTypes) store.movieTypes = seed.movieTypes;
  if (typeof store.settings.ticketPrice !== "number") {
    store.settings.ticketPrice = seed.settings.ticketPrice;
    writeStore(store);
  }
  if (store.settings.cinemaName === "CinemaHub Downtown") {
    store.settings.cinemaName = seed.settings.cinemaName;
    writeStore(store);
  }
  if (!store.movies) {
    store.movies = seed.movies;
    writeStore(store);
  }
  const movies: AdminMovie[] = store.movies ?? seed.movies ?? [];
  if ((store.movieCatalogVersion ?? 0) < 2) {
    const existingMovieIds = new Set(movies.map((movie) => movie.id));
    movies.push(...movieCatalogAdditions.filter((movie) => !existingMovieIds.has(movie.id)));
    store.movieCatalogVersion = 2;
    writeStore(store);
  }
  const venom = movies.find((movie) => movie.id === "MOV-001");
  if (venom?.posterUrl.includes("aosm8NMQ3UyoBVpSXYcBvOuxaq7")) {
    venom.posterUrl = "https://media.themoviedb.org/t/p/w300_and_h450_face/vGXptEdgZIhPg3cGlc7e8sNPC2e.jpg";
    writeStore(store);
  }
  const trailerUrls: Record<string, string> = {
    "MOV-001": "https://www.youtube.com/watch?v=__2bjWbetsA",
    "MOV-002": "https://www.youtube.com/watch?v=8B1EtVPBSMw",
    "MOV-003": "https://www.youtube.com/watch?v=67vbA5ZJdKQ",
    "MOV-006": "https://www.youtube.com/watch?v=rBxcF-r9Ibs",
    "MOV-007": "https://www.youtube.com/watch?v=2QKg5SZ_35I",
  };
  let trailersMigrated = false;
  for (const [id, trailerUrl] of Object.entries(trailerUrls)) {
    const movie = movies.find((entry) => entry.id === id);
    if (movie && movie.trailerUrl !== trailerUrl) {
      movie.trailerUrl = trailerUrl;
      trailersMigrated = true;
    }
  }
  if (trailersMigrated) writeStore(store);
  if (!store.sales) store.sales = seed.sales;
  if (!store.tickets) store.tickets = seed.tickets;
  if (!store.bookings) store.bookings = seed.bookings;
  if (!store.readiness) store.readiness = seed.readiness;
  if (!store.incidents) store.incidents = seed.incidents;
  return store;
}

function migrateDemoStaffRoster(store: Store) {
  if (store.staffRosterVersion === 1) return;
  const oldUsers = [...store.users];
  const selectedIds = new Set<string>();
  const roster: AdminUser[] = [];

  for (const person of STAFF_ROSTER) {
    const aliases: Record<string, string[]> = {
      "admin@cinemahub.demo": ["Nora Adams"],
      "doemyura@gmail.com": ["Yura"],
      "cashier@cinemahub.demo": ["Sofia Khan"],
      "checker@cinemahub.demo": ["Daniel Brown"],
    };
    const aliasNames = aliases[person.email.toLowerCase()] ?? [];
    const existing = oldUsers.find((user) =>
      !selectedIds.has(user.id) &&
      (user.email.toLowerCase() === person.email.toLowerCase() || aliasNames.includes(user.name))
    ) ?? (person.role === "Manager"
      ? oldUsers.find((user) => !selectedIds.has(user.id) && user.role === "Manager")
      : undefined);

    const user: AdminUser = existing ?? {
      id: `STAFF-${person.email.split("@")[0].toUpperCase()}`,
      name: person.name,
      email: person.email,
      role: person.role,
      status: "Active",
      lastActive: "Never",
    };
    user.name = person.name;
    user.email = person.email;
    user.role = person.role;
    user.status = "Active";
    selectedIds.add(user.id);
    roster.push(user);
  }

  const inactiveLegacyUsers = oldUsers.filter((user) => !selectedIds.has(user.id));
  for (const user of inactiveLegacyUsers) user.status = "Disabled";
  store.users = [...roster, ...inactiveLegacyUsers];
  store.staffRosterVersion = 1;
  writeStore(store);
}

export function createAdminUser(input: { name: string; email: string; role: string }) {
  const store = readStore();
  if (store.users.some((user) => user.email.toLowerCase() === input.email.toLowerCase())) {
    throw new Error("A user with this email already exists");
  }
  const user: AdminUser = {
    id: `USR-${String(store.users.length + 1).padStart(3, "0")}`,
    name: input.name,
    email: input.email,
    role: input.role,
    status: "Active",
    lastActive: "Never",
  };
  store.users.unshift(user);
  store.audit.unshift({
    id: `AUD-${randomUUID().slice(0, 6).toUpperCase()}`,
    action: "Staff account created",
    details: `${input.name} was created with the ${input.role} role`,
    actor: "Nora Adams",
    createdAt: new Date().toISOString(),
  });
  writeStore(store);
  return user;
}

export function updateAdminUser(id: string, patch: Partial<Pick<AdminUser, "name" | "email" | "role" | "status">>) {
  const store = readStore();
  const user = store.users.find((item) => item.id === id);
  if (!user) throw new Error("User not found");
  if (patch.email) {
    const nextEmail = patch.email.trim().toLowerCase();
    if (store.users.some((item) => item.id !== id && item.email.toLowerCase() === nextEmail)) {
      throw new Error("A user with this email already exists");
    }
  }
  const previousRole = user.role;
  const previousStatus = user.status;
  const previousEmail = user.email;
  if (patch.name) user.name = patch.name.trim();
  if (patch.email) user.email = patch.email.trim().toLowerCase();
  if (patch.role) user.role = patch.role;
  if (patch.status) user.status = patch.status;

  if (patch.email && patch.email.trim().toLowerCase() !== previousEmail.toLowerCase()) {
    store.audit.unshift({
      id: `AUD-${randomUUID().slice(0, 6).toUpperCase()}`,
      action: "Staff email changed",
      details: `${previousEmail} changed to ${user.email}`,
      actor: "Nora Adams",
      createdAt: new Date().toISOString(),
    });
  }

  if (patch.role && patch.role !== previousRole) {
    store.audit.unshift({
      id: `AUD-${randomUUID().slice(0, 6).toUpperCase()}`,
      action: "User role changed",
      details: `${user.name} changed from ${previousRole} to ${patch.role}`,
      actor: "Nora Adams",
      createdAt: new Date().toISOString(),
    });
  }
  if (patch.status && patch.status !== previousStatus) {
    store.audit.unshift({
      id: `AUD-${randomUUID().slice(0, 6).toUpperCase()}`,
      action: patch.status === "Disabled" ? "Account disabled" : "Account enabled",
      details: `${user.name}'s account was ${patch.status.toLowerCase()}`,
      actor: "Nora Adams",
      createdAt: new Date().toISOString(),
    });
  }
  writeStore(store);
  return user;
}

export function updateSystemSettings(patch: Partial<SystemSettings>) {
  const store = readStore();
  store.settings = { ...store.settings, ...patch };
  store.audit.unshift({
    id: `AUD-${randomUUID().slice(0, 6).toUpperCase()}`,
    action: "System setting updated",
    details: "Cinema operating settings were updated",
    actor: "Nora Adams",
    createdAt: new Date().toISOString(),
  });
  writeStore(store);
  return store.settings;
}

export function createMovieType(input: { name: string; description: string }) {
  const store = readStore();
  store.movieTypes ??= [];
  if (store.movieTypes.some((item) => item.name.toLowerCase() === input.name.trim().toLowerCase())) {
    throw new Error("This movie type already exists");
  }
  const item: MovieType = {
    id: `TYPE-${String(store.movieTypes.length + 1).padStart(3, "0")}`,
    name: input.name.trim(),
    description: input.description.trim(),
    status: "Active",
  };
  store.movieTypes.unshift(item);
  store.audit.unshift({
    id: `AUD-${randomUUID().slice(0, 6).toUpperCase()}`,
    action: "Movie type created",
    details: `${item.name} was added to the cinema catalogue`,
    actor: "Nora Adams",
    createdAt: new Date().toISOString(),
  });
  writeStore(store);
  return item;
}

export function updateMovieType(id: string, patch: Partial<Pick<MovieType, "name" | "description" | "status">>) {
  const store = readStore();
  store.movieTypes ??= [];
  const item = store.movieTypes.find((entry) => entry.id === id);
  if (!item) throw new Error("Movie type not found");
  Object.assign(item, patch);
  store.audit.unshift({
    id: `AUD-${randomUUID().slice(0, 6).toUpperCase()}`,
    action: "Movie type updated",
    details: `${item.name} presentation settings were updated`,
    actor: "Nora Adams",
    createdAt: new Date().toISOString(),
  });
  writeStore(store);
  return item;
}

export function deleteMovieType(id: string) {
  const store = readStore();
  store.movieTypes ??= [];
  const item = store.movieTypes.find((entry) => entry.id === id);
  if (!item) throw new Error("Movie type not found");
  store.movieTypes = store.movieTypes.filter((entry) => entry.id !== id);
  store.audit.unshift({
    id: `AUD-${randomUUID().slice(0, 6).toUpperCase()}`,
    action: "Movie type deleted",
    details: `${item.name} was removed from the cinema catalogue`,
    actor: "Nora Adams",
    createdAt: new Date().toISOString(),
  });
  writeStore(store);
  return item;
}

export function createMovie(input: Omit<AdminMovie, "id">) {
  const store = readStore();
  store.movies ??= [];
  if (store.movies.some((movie) => movie.title.toLowerCase() === input.title.trim().toLowerCase())) {
    throw new Error("A movie with this title already exists");
  }
  const movie: AdminMovie = { ...input, id: `MOV-${randomUUID().slice(0, 8).toUpperCase()}`, title: input.title.trim() };
  store.movies.unshift(movie);
  store.audit.unshift({
    id: `AUD-${randomUUID().slice(0, 6).toUpperCase()}`,
    action: "Movie created",
    details: `${movie.title} was added to the movie catalogue`,
    actor: "Nora Adams",
    createdAt: new Date().toISOString(),
  });
  writeStore(store);
  return movie;
}

export function updateMovie(id: string, patch: Partial<Omit<AdminMovie, "id">>) {
  const store = readStore();
  store.movies ??= [];
  const movie = store.movies.find((item) => item.id === id);
  if (!movie) throw new Error("Movie not found");
  if (patch.title && store.movies.some((item) => item.id !== id && item.title.toLowerCase() === patch.title?.trim().toLowerCase())) {
    throw new Error("A movie with this title already exists");
  }
  Object.assign(movie, patch);
  store.audit.unshift({
    id: `AUD-${randomUUID().slice(0, 6).toUpperCase()}`,
    action: "Movie updated",
    details: `${movie.title} details were updated`,
    actor: "Nora Adams",
    createdAt: new Date().toISOString(),
  });
  writeStore(store);
  return movie;
}

export function deleteMovie(id: string) {
  const store = readStore();
  store.movies ??= [];
  const movie = store.movies.find((item) => item.id === id);
  if (!movie) throw new Error("Movie not found");
  store.movies = store.movies.filter((item) => item.id !== id);
  store.audit.unshift({
    id: `AUD-${randomUUID().slice(0, 6).toUpperCase()}`,
    action: "Movie deleted",
    details: `${movie.title} was removed from the movie catalogue`,
    actor: "Nora Adams",
    createdAt: new Date().toISOString(),
  });
  writeStore(store);
  return movie;
}

export function createPosSale(input: { movie: string; seats: number; payment: CinemaSale["payment"]; cashier: string }) {
  const store = readStore();
  store.sales ??= [];
  if (typeof store.settings.ticketPrice !== "number") {
    store.settings.ticketPrice = seed.settings.ticketPrice;
  }
  if (input.seats < 1 || input.seats > 8) {
    throw new Error("Choose between 1 and 8 tickets");
  }
  const movie = store.movies?.find((item) => item.title === input.movie && item.status === "Now Showing");
  if (!movie) {
    throw new Error("Choose a movie that is currently showing");
  }
  const amount = input.seats * store.settings.ticketPrice;
  const sale: CinemaSale = {
    id: `POS-${1049 + store.sales.length}`,
    movie: movie.title,
    seats: input.seats,
    payment: input.payment,
    cashier: input.cashier,
    amount,
    createdAt: new Date().toISOString(),
  };
  store.sales.unshift(sale);
  store.tickets ??= [];
  const tickets = Array.from({ length: sale.seats }, () => ({
    code: `CH-${randomBytes(8).toString("hex").toUpperCase()}`,
    saleId: sale.id,
    movie: sale.movie,
    cashier: sale.cashier,
    soldAt: sale.createdAt,
    status: "Valid" as const,
  }));
  store.tickets.unshift(...tickets);
  store.audit.unshift({
    id: `AUD-${randomUUID().slice(0, 6).toUpperCase()}`,
    action: "POS sale completed",
    details: `${sale.seats} ticket(s) for ${sale.movie} sold for $${sale.amount.toFixed(2)}`,
    actor: input.cashier,
    createdAt: sale.createdAt,
  });
  writeStore(store);
  return { ...sale, tickets };
}

export function getCustomerBookings(customerId: string) {
  return (readStore().bookings ?? [])
    .filter((booking) => booking.customerId === customerId)
    .sort((left, right) => right.createdAt.localeCompare(left.createdAt));
}

export function startCinemaBookingAd(customerId: string) {
  const store = readStore();
  const now = Date.now();
  store.bookingAdSessions ??= {};
  for (const [token, session] of Object.entries(store.bookingAdSessions)) {
    if (now - session.startedAt > 15 * 60 * 1000) delete store.bookingAdSessions[token];
  }
  const token = randomBytes(24).toString("base64url");
  store.bookingAdSessions[token] = { customerId, startedAt: now };
  writeStore(store);
  return token;
}

export function createCinemaBooking(
  input: {
    movieId: string;
    showDate: string;
    showTime: string;
    cinemaId: string;
    hall: string;
    seatNumbers: string[];
    paymentMethod: string;
    discountToken?: string;
  },
  customer: { id: string; name: string; email: string },
) {
  const store = readStore();
  const movie = store.movies?.find((item) => item.id === input.movieId && item.status === "Now Showing");
  if (!movie) throw new Error("Choose a movie that is currently showing");
  if (!Array.isArray(input.seatNumbers) || input.seatNumbers.length < 1 || input.seatNumbers.length > 8) {
    throw new Error("Choose between 1 and 8 seats");
  }
  if (new Set(input.seatNumbers).size !== input.seatNumbers.length) {
    throw new Error("Each selected seat must be unique");
  }
  const validSeats = new Set(
    ["A", "B", "C", "D", "E", "F"].flatMap((row) =>
      Array.from({ length: 8 }, (_, index) => `${row}${index + 1}`),
    ),
  );
  if (input.seatNumbers.some((seat) => !validSeats.has(seat))) {
    throw new Error("Choose valid seats from the seating chart");
  }
  if (input.cinemaId !== "sen-sok") {
    throw new Error("Choose an available cinema");
  }
  if (!["Hall 1", "Hall 2", "Hall 3"].includes(input.hall)) {
    throw new Error("Choose an available cinema hall");
  }
  if (!["ABA Pay", "KHQR", "Credit/Debit Card", "Cash at Cinema"].includes(input.paymentMethod)) {
    throw new Error("Choose a supported payment method");
  }
  if (input.paymentMethod !== "Cash at Cinema") {
    throw new Error("This payment method is not integrated yet");
  }
  const parsedShowDate = new Date(`${input.showDate}T00:00:00Z`);
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(input.showDate) ||
    Number.isNaN(parsedShowDate.getTime()) ||
    parsedShowDate.toISOString().slice(0, 10) !== input.showDate
  ) {
    throw new Error("Choose a valid show date");
  }
  if (!["10:00", "13:00", "16:00", "19:00"].includes(input.showTime)) {
    throw new Error("Choose an available showtime");
  }
  const reservedSeats = new Set(
    (store.bookings ?? [])
      .filter((booking) =>
        booking.movieId === input.movieId
        && booking.showDate === input.showDate
        && booking.showTime === input.showTime
        && (booking.cinemaId ?? "sen-sok") === input.cinemaId
        && (booking.hall ?? "Hall 1") === input.hall,
      )
      .flatMap((booking) => booking.seatNumbers ?? []),
  );
  if (input.seatNumbers.some((seat) => reservedSeats.has(seat))) {
    throw new Error("One or more selected seats have just been booked. Choose different seats.");
  }

  const now = new Date();
  const dateParts = Object.fromEntries(new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Phnom_Penh",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now).map((part) => [part.type, part.value]));
  const today = `${dateParts.year}-${dateParts.month}-${dateParts.day}`;
  const currentTime = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Phnom_Penh",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(now);
  if (input.showDate < today || (input.showDate === today && input.showTime <= currentTime)) {
    throw new Error("Choose a future showtime");
  }

  let discountApplied = false;
  if (input.discountToken) {
    const adSession = store.bookingAdSessions?.[input.discountToken];
    if (!adSession || adSession.customerId !== customer.id) {
      throw new Error("This discount session is invalid or expired");
    }
    const elapsed = now.getTime() - adSession.startedAt;
    if (elapsed < 10_000) throw new Error("Watch the full 10-second ad to unlock the discount");
    if (elapsed > 15 * 60 * 1000) throw new Error("This discount session has expired");
    delete store.bookingAdSessions?.[input.discountToken];
    discountApplied = true;
  }

  const totalAmount = input.seatNumbers.reduce(
    (total, seat) => total + ((seat.startsWith("E") || seat.startsWith("F") ? 8 : 5) * (discountApplied ? 0.8 : 1)),
    0,
  );
  const booking: CinemaBooking = {
    id: `BK-${randomUUID().slice(0, 8).toUpperCase()}`,
    customerId: customer.id,
    customerName: customer.name,
    customerEmail: customer.email,
    movieId: movie.id,
    movie: movie.title,
    cinema: "CinemaHub Sen Sok, Sen Sok, Phnom Penh",
    cinemaId: input.cinemaId,
    hall: input.hall,
    showDate: input.showDate,
    showTime: input.showTime,
    seats: input.seatNumbers.length,
    seatNumbers: input.seatNumbers,
    paymentMethod: input.paymentMethod,
    discountApplied,
    totalAmount: Number(totalAmount.toFixed(2)),
    status: "Awaiting payment",
    ticketCodes: [],
    createdAt: now.toISOString(),
  };
  store.bookings ??= [];
  store.bookings.unshift(booking);
  store.audit.unshift({
    id: `AUD-${randomUUID().slice(0, 6).toUpperCase()}`,
    action: "Online booking created",
    details: `${booking.seats} ticket(s) for ${booking.movie} reserved by ${customer.name}`,
    actor: customer.name,
    createdAt: booking.createdAt,
  });
  writeStore(store);
  return booking;
}

export function getUnavailableCinemaSeats(input: {
  movieId: string;
  showDate: string;
  showTime: string;
  cinemaId: string;
  hall: string;
}) {
  return (readStore().bookings ?? [])
    .filter((booking) =>
      booking.movieId === input.movieId
      && booking.showDate === input.showDate
      && booking.showTime === input.showTime
      && (booking.cinemaId ?? "sen-sok") === input.cinemaId
      && (booking.hall ?? "Hall 1") === input.hall,
    )
    .flatMap((booking) => booking.seatNumbers ?? []);
}

export function completeCinemaBookingPayment(bookingId: string, customerId: string) {
  const store = readStore();
  const booking = store.bookings?.find((item) => item.id === bookingId && item.customerId === customerId);
  if (!booking) throw new Error("Booking not found");
  if (booking.status === "Demo payment confirmed") return booking;

  booking.status = "Demo payment confirmed";
  booking.ticketCodes = Array.from({ length: booking.seats }, () => `CH-${randomBytes(8).toString("hex").toUpperCase()}`);
  store.tickets ??= [];
  store.tickets.unshift(...booking.ticketCodes.map((code) => ({
    code,
    saleId: booking.id,
    movie: booking.movie,
    cashier: "Online booking",
    soldAt: new Date().toISOString(),
    status: "Valid" as const,
  })));
  store.audit.unshift({
    id: `AUD-${randomUUID().slice(0, 6).toUpperCase()}`,
    action: "Demo booking payment confirmed",
    details: `${booking.seats} ticket(s) for ${booking.movie} marked paid in demo mode`,
    actor: booking.customerName,
    createdAt: new Date().toISOString(),
  });
  writeStore(store);
  return booking;
}

export function validateCinemaTicket(code: string, checker: string) {
  const store = readStore();
  const ticket = store.tickets?.find((item) => item.code === code.trim().toUpperCase());
  if (!ticket) throw new Error("Ticket code not found");
  if (ticket.status === "Used") {
    throw new Error(`Ticket already used${ticket.checkedInAt ? ` at ${new Date(ticket.checkedInAt).toLocaleString()}` : ""}`);
  }
  ticket.status = "Used";
  ticket.checkedInAt = new Date().toISOString();
  ticket.checkedInBy = checker;
  store.audit.unshift({
    id: `AUD-${randomUUID().slice(0, 6).toUpperCase()}`,
    action: "Ticket verified",
    details: `${ticket.code} for ${ticket.movie} was checked in`,
    actor: checker,
    createdAt: ticket.checkedInAt,
  });
  writeStore(store);
  return ticket;
}

export function updateHallReadiness(hall: string, task: string, complete: boolean) {
  const store = readStore();
  const readiness = store.readiness ?? structuredClone(defaultReadiness);
  store.readiness = readiness;
  if (!readiness[hall] || !(task in readiness[hall])) {
    throw new Error("Choose a valid auditorium checklist item");
  }
  readiness[hall][task] = complete;
  writeStore(store);
  return readiness[hall];
}

export function reportCinemaIncident(input: {
  hall: string;
  severity: CinemaIncident["severity"];
  description: string;
  reporter: string;
}) {
  const store = readStore();
  store.incidents ??= [];
  const incident: CinemaIncident = {
    id: `INC-${randomUUID().slice(0, 8).toUpperCase()}`,
    hall: input.hall,
    severity: input.severity,
    description: input.description.trim(),
    reporter: input.reporter,
    status: "Open",
    createdAt: new Date().toISOString(),
  };
  store.incidents.unshift(incident);
  store.audit.unshift({
    id: `AUD-${randomUUID().slice(0, 6).toUpperCase()}`,
    action: "Operations incident reported",
    details: `${incident.severity} incident in ${incident.hall}: ${incident.description}`,
    actor: incident.reporter,
    createdAt: incident.createdAt,
  });
  writeStore(store);
  return incident;
}

export function setAdminProfileImage(imageUrl: string, actor: string) {
  const store = readStore();
  store.profileImageUrl = imageUrl;
  store.audit.unshift({
    id: `AUD-${randomUUID().slice(0, 6).toUpperCase()}`,
    action: "Admin profile updated",
    details: imageUrl ? "Administrator profile image was changed" : "Administrator profile image was removed",
    actor,
    createdAt: new Date().toISOString(),
  });
  writeStore(store);
  return store.profileImageUrl;
}

export function getUserProfileImage(userId: string) {
  return getAdminStore().profileImages?.[userId] ?? "";
}

export function setUserProfileImage(userId: string, imageUrl: string, actor: string) {
  const store = getAdminStore();
  store.profileImages ??= {};
  if (imageUrl) store.profileImages[userId] = imageUrl;
  else delete store.profileImages[userId];
  store.audit.unshift({
    id: `AUD-${randomUUID().slice(0, 6).toUpperCase()}`,
    action: "Staff profile updated",
    details: imageUrl ? "Staff profile image was changed" : "Staff profile image was removed",
    actor,
    createdAt: new Date().toISOString(),
  });
  writeStore(store);
  return imageUrl;
}
