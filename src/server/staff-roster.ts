export const STAFF_ROSTER = [
  { name: "Nora Adams", email: "admin@cinemahub.demo", role: "Admin" },
  { name: "Yura", email: "doemyura@gmail.com", role: "Manager" },
  { name: "Sofia Khan", email: "cashier@cinemahub.demo", role: "Cashier" },
  { name: "Cashier 02", email: "cashier02@cinemahub.demo", role: "Cashier" },
  { name: "Cleaner 01", email: "cleaner01@cinemahub.demo", role: "Cleaner" },
  { name: "Cleaner 02", email: "cleaner02@cinemahub.demo", role: "Cleaner" },
  { name: "Cleaner 03", email: "cleaner03@cinemahub.demo", role: "Cleaner" },
  { name: "Operator 01", email: "operator01@cinemahub.demo", role: "Operator" },
  { name: "Operator 02", email: "operator02@cinemahub.demo", role: "Operator" },
  { name: "Operator 03", email: "operator03@cinemahub.demo", role: "Operator" },
  { name: "Ticket Checker 01", email: "checker@cinemahub.demo", role: "Ticket Checker" },
  { name: "Ticket Checker 02", email: "checker02@cinemahub.demo", role: "Ticket Checker" },
  { name: "Seller 01", email: "seller01@cinemahub.demo", role: "Seller" },
  { name: "Seller 02", email: "seller02@cinemahub.demo", role: "Seller" },
  { name: "Guide 01", email: "guide01@cinemahub.demo", role: "Guide" },
  { name: "Guide 02", email: "guide02@cinemahub.demo", role: "Guide" },
  { name: "Guide 03", email: "guide03@cinemahub.demo", role: "Guide" },
  { name: "Security 01", email: "security01@cinemahub.demo", role: "Security" },
] as const;

export type StaffRole = (typeof STAFF_ROSTER)[number]["role"];
export type EmployeeRole = Exclude<StaffRole, "Admin">;

export const ROLE_PERMISSION_OPTIONS = [
  { key: "dashboard.view", label: "View staff dashboard" },
  { key: "movies.view", label: "View movie catalogue" },
  { key: "movies.manage", label: "Manage movies and presentation types" },
  { key: "sales.view", label: "View recorded sales and revenue" },
  { key: "sales.create", label: "Create point-of-sale transactions" },
  { key: "tickets.validate", label: "Validate tickets" },
  { key: "operations.view", label: "View cinema operations" },
  { key: "operations.manage", label: "Manage cinema operations" },
] as const;

export type RolePermission = (typeof ROLE_PERMISSION_OPTIONS)[number]["key"];

export const STAFF_ROLE_PERMISSIONS: Record<StaffRole, RolePermission[]> = {
  Admin: ROLE_PERMISSION_OPTIONS.map(({ key }) => key),
  Manager: ["dashboard.view", "movies.view", "movies.manage", "sales.view", "operations.view", "operations.manage"],
  Cashier: ["dashboard.view", "movies.view", "sales.view", "sales.create"],
  "Ticket Checker": ["dashboard.view", "movies.view", "tickets.validate"],
  Cleaner: ["dashboard.view", "operations.view"],
  Operator: ["dashboard.view", "movies.view", "operations.view", "operations.manage"],
  Seller: ["dashboard.view", "movies.view", "sales.view", "sales.create"],
  Guide: ["dashboard.view", "movies.view"],
  Security: ["dashboard.view", "movies.view", "tickets.validate", "operations.view"],
};
