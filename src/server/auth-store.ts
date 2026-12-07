import "server-only";

import { pbkdf2Sync, randomBytes, timingSafeEqual } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import {
  STAFF_ROLE_PERMISSIONS,
  STAFF_ROSTER,
  type RolePermission,
  type StaffRole,
} from "@/server/staff-roster";

export type AuthRole = "Customer" | StaffRole | (string & {});
export type RoleDefinition = {
  id: string;
  name: string;
  description: string;
  permissions: RolePermission[];
  builtIn: boolean;
  enabled: boolean;
};

export type AuthUser = {
  id: string;
  name: string;
  email: string;
  role: AuthRole;
  status: "Active" | "Disabled";
  passwordHash: string;
  passwordSalt: string;
};

type AuthStore = {
  users: AuthUser[];
  sessions: Record<string, { userId: string; expiresAt: number }>;
  staffRosterVersion?: number;
  customRoles?: Omit<RoleDefinition, "builtIn">[];
  roleOverrides?: Record<string, Partial<Pick<RoleDefinition, "description" | "permissions" | "enabled">>>;
};

const BUILT_IN_ROLE_DESCRIPTIONS: Record<StaffRole, string> = {
  Admin: "Full system access and staff administration.",
  Manager: "Manage cinema operations, movies, and revenue reports.",
  Cashier: "Process counter sales and review recorded transactions.",
  "Ticket Checker": "Validate tickets and view current movie listings.",
  Cleaner: "View assigned cinema operations.",
  Operator: "Monitor and manage cinema operations.",
  Seller: "Process ticket sales and review transactions.",
  Guide: "View cinema information for guest assistance.",
  Security: "Support ticket validation and venue operations.",
};

const dataDir = path.join(process.cwd(), ".data");
const dataFile = path.join(dataDir, "cinemahub-auth.json");

function hashPassword(password: string, salt: string) {
  return pbkdf2Sync(password, salt, 120000, 64, "sha512").toString("hex");
}

function createUser(id: string, name: string, email: string, role: AuthRole) {
  const passwordSalt = randomBytes(16).toString("hex");
  return {
    id,
    name,
    email,
    role,
    status: "Active" as const,
    passwordHash: hashPassword("CinemaHub123!", passwordSalt),
    passwordSalt,
  };
}

function readStore(): AuthStore {
  if (!existsSync(dataDir)) mkdirSync(dataDir, { recursive: true });
  if (!existsSync(dataFile)) {
    const users = [
      createUser("USR-001", "Nora Adams", "admin@cinemahub.demo", "Admin"),
      createUser("USR-002", "Marcus Lee", "manager@cinemahub.demo", "Manager"),
      createUser("USR-003", "Sofia Khan", "cashier@cinemahub.demo", "Cashier"),
      createUser("USR-004", "Daniel Brown", "checker@cinemahub.demo", "Ticket Checker"),
      createUser("USR-005", "Jamie Carter", "customer@cinemahub.demo", "Customer"),
    ];
    writeFileSync(dataFile, JSON.stringify({ users, sessions: {} }, null, 2));
  }
  const store = JSON.parse(readFileSync(dataFile, "utf8")) as AuthStore;
  return migrateDemoStaffRoster(store);
}

function writeStore(store: AuthStore) {
  writeFileSync(dataFile, JSON.stringify(store, null, 2));
}

function migrateDemoStaffRoster(store: AuthStore) {
  if (store.staffRosterVersion === 1) return store;
  const staffEmails = new Set(STAFF_ROSTER.map((person) => person.email.toLowerCase()));
  for (const user of store.users) {
    if (user.role !== "Customer" && !staffEmails.has(user.email.toLowerCase())) {
      user.status = "Disabled";
    }
  }
  for (const person of STAFF_ROSTER) {
    const user = store.users.find((item) => item.email.toLowerCase() === person.email.toLowerCase());
    if (user) {
      user.name = person.name;
      user.role = person.role;
      user.status = "Active";
      continue;
    }
    const passwordSalt = randomBytes(16).toString("hex");
    store.users.push({
      id: `STAFF-${person.email.split("@")[0].toUpperCase()}`,
      name: person.name,
      email: person.email,
      role: person.role,
      status: "Active",
      passwordHash: hashPassword("CinemaHub123!", passwordSalt),
      passwordSalt,
    });
  }
  store.staffRosterVersion = 1;
  writeStore(store);
  return store;
}

function getBuiltInRoles(overrides: AuthStore["roleOverrides"] = {}): RoleDefinition[] {
  const names = [...new Set(STAFF_ROSTER.map((person) => person.role))];
  return names.map((name) => {
    const id = `builtin-${name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;
    const override = overrides?.[id];
    return {
      id,
      name,
      description: override?.description ?? BUILT_IN_ROLE_DESCRIPTIONS[name],
      permissions: override?.permissions ?? STAFF_ROLE_PERMISSIONS[name],
      builtIn: true,
      enabled: override?.enabled ?? true,
    };
  });
}

export function getRoleDefinitions(): RoleDefinition[] {
  const store = readStore();
  return [
    ...getBuiltInRoles(store.roleOverrides),
    ...(store.customRoles ?? []).map((role) => ({ ...role, enabled: role.enabled ?? true, builtIn: false })),
  ];
}

export function createCustomRole(input: {
  name: string;
  description: string;
  permissions: RolePermission[];
}) {
  const store = readStore();
  const name = input.name.trim();
  const existingRoles = [...getBuiltInRoles(), ...(store.customRoles ?? [])];
  if (name.toLowerCase() === "customer") {
    throw new Error("Customer is a reserved role name");
  }
  if (existingRoles.some((role) => role.name.toLowerCase() === name.toLowerCase())) {
    throw new Error("A role with this name already exists");
  }
  if (input.permissions.length === 0) {
    throw new Error("Choose at least one permission for this role");
  }

  const role = {
    id: `ROLE-${randomBytes(6).toString("hex").toUpperCase()}`,
    name,
    description: input.description.trim(),
    permissions: [...new Set(input.permissions)],
    enabled: true,
  };
  store.customRoles ??= [];
  store.customRoles.unshift(role);
  writeStore(store);
  return { ...role, builtIn: false };
}

export function updateRoleDefinition(
  id: string,
  patch: Partial<Pick<RoleDefinition, "description" | "permissions" | "enabled">>,
) {
  const store = readStore();
  const builtInRole = getBuiltInRoles().find((role) => role.id === id);
  const customRole = store.customRoles?.find((role) => role.id === id);
  const roleName = builtInRole?.name ?? customRole?.name;
  if (!roleName) throw new Error("Role not found");
  if (roleName === "Admin") throw new Error("The Admin role is protected");
  if (patch.permissions && patch.permissions.length === 0) {
    throw new Error("Choose at least one permission for this role");
  }

  if (builtInRole) {
    store.roleOverrides ??= {};
    store.roleOverrides[id] = {
      ...store.roleOverrides[id],
      ...patch,
      ...(patch.description !== undefined ? { description: patch.description.trim() } : {}),
      ...(patch.permissions !== undefined ? { permissions: [...new Set(patch.permissions)] } : {}),
    };
  } else if (customRole) {
    if (patch.description !== undefined) customRole.description = patch.description.trim();
    if (patch.permissions !== undefined) customRole.permissions = [...new Set(patch.permissions)];
    if (patch.enabled !== undefined) customRole.enabled = patch.enabled;
  }

  if (patch.enabled === false) {
    const affectedUserIds = new Set(store.users.filter((user) => user.role === roleName).map((user) => user.id));
    for (const [token, session] of Object.entries(store.sessions)) {
      if (affectedUserIds.has(session.userId)) delete store.sessions[token];
    }
  }

  writeStore(store);
  const updatedRole = getRoleDefinitions().find((role) => role.id === id);
  if (!updatedRole) throw new Error("Unable to load updated role");
  return updatedRole;
}

export function hasRolePermission(role: string, permission: RolePermission) {
  if (role === "Admin") return true;
  const definition = getRoleDefinitions().find((item) => item.name === role);
  return definition?.enabled === true && definition.permissions.includes(permission);
}

export function authenticate(email: string, password: string, remember = false) {
  const store = readStore();
  const user = store.users.find((item) => item.email.toLowerCase() === email.trim().toLowerCase());
  if (!user || user.status !== "Active") return null;
  if (user.role !== "Customer" && !getRoleDefinitions().some((role) => role.name === user.role && role.enabled)) return null;

  const supplied = hashPassword(password, user.passwordSalt);
  const actual = Buffer.from(user.passwordHash, "hex");
  const candidate = Buffer.from(supplied, "hex");
  if (actual.length !== candidate.length || !timingSafeEqual(actual, candidate)) return null;

  const token = randomBytes(32).toString("base64url");
  store.sessions[token] = {
    userId: user.id,
    expiresAt: Date.now() + (remember ? 30 * 24 * 60 * 60 * 1000 : 8 * 60 * 60 * 1000),
  };
  writeStore(store);

  return { token, user: toPublicUser(user) };
}

export function registerCustomer(input: { name: string; email: string; password: string }) {
  const store = readStore();
  const email = input.email.trim().toLowerCase();
  if (store.users.some((user) => user.email.toLowerCase() === email)) {
    throw new Error("An account with this email already exists");
  }

  const passwordSalt = randomBytes(16).toString("hex");
  const user: AuthUser = {
    id: `CUS-${String(store.users.filter((item) => item.role === "Customer").length + 1).padStart(3, "0")}`,
    name: input.name.trim(),
    email,
    role: "Customer",
    status: "Active",
    passwordHash: hashPassword(input.password, passwordSalt),
    passwordSalt,
  };
  store.users.push(user);

  const token = randomBytes(32).toString("base64url");
  store.sessions[token] = { userId: user.id, expiresAt: Date.now() + 8 * 60 * 60 * 1000 };
  writeStore(store);
  return { token, user: toPublicUser(user) };
}

export function hasAuthEmail(email: string) {
  return readStore().users.some((user) => user.email.toLowerCase() === email.trim().toLowerCase());
}

export function updateOwnProfile(id: string, input: { name: string; email: string }) {
  const store = readStore();
  const user = store.users.find((item) => item.id === id);
  if (!user) throw new Error("Account not found");
  const email = input.email.trim().toLowerCase();
  if (store.users.some((item) => item.id !== id && item.email.toLowerCase() === email)) {
    throw new Error("An account with this email already exists");
  }
  user.name = input.name.trim();
  user.email = email;
  writeStore(store);
  return toPublicUser(user);
}

export function createStaffLogin(input: {
  name: string;
  email: string;
  password: string;
  role: Exclude<AuthRole, "Customer">;
}) {
  const store = readStore();
  const email = input.email.trim().toLowerCase();
  if (!getRoleDefinitions().some((role) => role.name === input.role && role.enabled)) {
    throw new Error("Choose a valid staff role");
  }
  if (store.users.some((user) => user.email.toLowerCase() === email)) {
    throw new Error("An account with this email already exists");
  }
  const passwordSalt = randomBytes(16).toString("hex");
  const user: AuthUser = {
    id: `STAFF-${randomBytes(6).toString("hex").toUpperCase()}`,
    name: input.name.trim(),
    email,
    role: input.role,
    status: "Active",
    passwordHash: hashPassword(input.password, passwordSalt),
    passwordSalt,
  };
  store.users.push(user);
  writeStore(store);
  return toPublicUser(user);
}

export function getSessionUser(token?: string) {
  if (!token) return null;
  const store = readStore();
  const session = store.sessions[token];
  if (!session || session.expiresAt <= Date.now()) {
    if (session) {
      delete store.sessions[token];
      writeStore(store);
    }
    return null;
  }
  const user = store.users.find((item) => item.id === session.userId);
  if (user?.status !== "Active") return null;
  if (user.role !== "Customer" && !getRoleDefinitions().some((role) => role.name === user.role && role.enabled)) return null;
  return toPublicUser(user);
}

export function destroySession(token?: string) {
  if (!token) return;
  const store = readStore();
  if (store.sessions[token]) {
    delete store.sessions[token];
    writeStore(store);
  }
}

export function getCustomers() {
  return readStore().users
    .filter((user) => user.role === "Customer")
    .map((user) => ({
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      status: user.status,
    }));
}

export function updateCustomerStatus(id: string, status: "Active" | "Disabled") {
  const store = readStore();
  const customer = store.users.find((user) => user.id === id && user.role === "Customer");
  if (!customer) throw new Error("Customer account not found");
  customer.status = status;
  writeStore(store);
  return { id: customer.id, name: customer.name, email: customer.email, role: customer.role, status: customer.status };
}

export function updateStaffLogin(
  email: string,
  patch: { name?: string; email?: string; role?: Exclude<AuthRole, "Customer">; status?: "Active" | "Disabled"; password?: string },
) {
  const store = readStore();
  const user = store.users.find((item) => item.email.toLowerCase() === email.toLowerCase() && item.role !== "Customer");
  if (!user) return;
  if (patch.role && !getRoleDefinitions().some((role) => role.name === patch.role && role.enabled)) {
    throw new Error("Choose an active staff role");
  }
  if (patch.email) {
    const nextEmail = patch.email.trim().toLowerCase();
    if (store.users.some((item) => item.id !== user.id && item.email.toLowerCase() === nextEmail)) {
      throw new Error("An account with this email already exists");
    }
  }
  if (patch.name) user.name = patch.name.trim();
  if (patch.email) user.email = patch.email.trim().toLowerCase();
  if (patch.role) user.role = patch.role;
  if (patch.status) user.status = patch.status;
  if (patch.password) {
    user.passwordSalt = randomBytes(16).toString("hex");
    user.passwordHash = hashPassword(patch.password, user.passwordSalt);
  }
  writeStore(store);
}

export function toPublicUser(user: AuthUser) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
  };
}
