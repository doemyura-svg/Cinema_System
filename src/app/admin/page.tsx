"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import {
  Activity, Bell, ChevronDown, Clock3, LayoutDashboard, LogOut, Menu,
  Search, Settings, ShieldCheck, Ticket, UserPlus, X, DollarSign,
  Clapperboard, ShoppingCart, Plus, Trash2, Pencil, Eye, EyeOff
} from "lucide-react";
import { ROLE_PERMISSION_OPTIONS, type RolePermission } from "@/server/staff-roster";
import ProfileImageCropper from "@/app/components/profile-image-cropper";
import ProfileEditor, { type EditableProfile } from "@/app/components/profile-editor";

type User = {
  id: string;
  name: string;
  email: string;
  role: string;
  status: "Active" | "Disabled";
  lastActive: string;
};
type ProfileUser = EditableProfile;
type Customer = { id: string; name: string; email: string; role: "Customer"; status: "Active" | "Disabled" };
type AuditEntry = { id: string; action: string; details: string; actor: string; createdAt: string };
type Settings = {
  cinemaName: string; timezone: string; holdMinutes: number; ticketPrice: number;
  cancellationMinutes: number; allowCounterRefunds: boolean; requireTwoFactor: boolean;
};
type Movie = {
  id: string; title: string; genre: string; description: string; duration: number;
  rating: string; status: "Now Showing" | "Coming Soon" | "Ended"; posterUrl: string; trailerUrl?: string;
};
type Sale = { id: string; movie: string; seats: number; payment: "Cash" | "Card" | "Wallet"; cashier: string; amount: number; createdAt: string };
type Role = { id: string; name: string; description: string; permissions: RolePermission[]; builtIn: boolean; enabled: boolean };

function csvCell(value: string | number) {
  return `"${String(value).replaceAll('"', '""')}"`;
}

export default function AdminPage() {
  const router = useRouter();
  const [users, setUsers] = useState<User[]>([]);
  const [roles, setRoles] = useState<Role[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [audit, setAudit] = useState<AuditEntry[]>([]);
  const [settings, setSettings] = useState<Settings | null>(null);
  const [tab, setTab] = useState("Staff");
  const [search, setSearch] = useState("");
  const [selectedStaffRole, setSelectedStaffRole] = useState<string | null>(null);
  const [modal, setModal] = useState(false);
  const [notice, setNotice] = useState("");
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [form, setForm] = useState({ name: "", email: "", role: "Cashier", password: "" });
  const [editingUserId, setEditingUserId] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [profileImageUrl, setProfileImageUrl] = useState("");
  const [profileCropFile, setProfileCropFile] = useState<File | null>(null);
  const [profileUser, setProfileUser] = useState<ProfileUser | null>(null);
  const [profileUploadBusy, setProfileUploadBusy] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [profileEditorOpen, setProfileEditorOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [roleForm, setRoleForm] = useState({ name: "", description: "", permissions: ["dashboard.view"] as RolePermission[] });
  const [editingRoleId, setEditingRoleId] = useState<string | null>(null);
  const [movies, setMovies] = useState<Movie[]>([]);
  const [sales, setSales] = useState<Sale[]>([]);
  const [movieForm, setMovieForm] = useState({ title: "", genre: "", description: "", duration: 100, rating: "PG-13", status: "Now Showing" as Movie["status"], posterUrl: "", trailerUrl: "" });
  const [posterFile, setPosterFile] = useState<File | null>(null);
  const [posterPreview, setPosterPreview] = useState("");
  const [editingMovieId, setEditingMovieId] = useState<string | null>(null);
  const [posForm, setPosForm] = useState({ movie: "", seats: 2, payment: "Card" as Sale["payment"] });
  const profileInputRef = useRef<HTMLInputElement>(null);

  function clearPosterFile() {
    if (posterPreview.startsWith("blob:")) URL.revokeObjectURL(posterPreview);
    setPosterPreview("");
    setPosterFile(null);
  }

  async function load() {
    setLoading(true);
    setLoadError("");
    try {
      const endpoints = [
        "/api/admin/users",
        "/api/admin/roles",
        "/api/admin/customers",
        "/api/admin/settings",
        "/api/admin/operations",
        "/api/admin/profile",
      ] as const;
      const responses = await Promise.all(endpoints.map((endpoint) => fetch(endpoint)));
      const payloads = await Promise.all(responses.map(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.error ?? "Unable to load administration data");
        return data;
      }));
      const [staffData, rolesData, customersData, settingsData, operationsData, profileData] = payloads;
      setUsers(staffData.users);
      setAudit(staffData.audit);
      setRoles(rolesData.roles);
      setCustomers(customersData.customers);
      setSettings(settingsData);
      setMovies(operationsData.movies ?? []);
      setSales(operationsData.sales ?? []);
      setProfileImageUrl(profileData.profileImageUrl ?? "");
      setProfileUser(profileData.user ?? null);
    } catch (cause) {
      setLoadError(cause instanceof Error ? cause.message : "Unable to load administration data");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { void Promise.resolve().then(load); }, []);
  async function signOut() {
    const response = await fetch("/api/auth/logout", { method: "POST" });
    if (!response.ok) {
      setNotice("Unable to sign out. Please try again.");
      return;
    }
    router.replace("/login");
  }

  function selectProfileImage(event: React.ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget;
    const file = input.files?.[0];
    if (!file) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size > 5 * 1024 * 1024) {
      setNotice("Choose a JPG, PNG, or WebP image smaller than 5 MB.");
      input.value = "";
      return;
    }

    setProfileCropFile(file);
    setNotice("");
    input.value = "";
  }

  async function uploadProfileImage(file: File) {
    setProfileUploadBusy(true);
    setNotice("");
    let uploadedUrl = "";
    try {
      const formData = new FormData();
      formData.set("file", file);
      const uploadResponse = await fetch("/api/admin/posters", { method: "POST", body: formData });
      const uploadData = await uploadResponse.json();
      if (!uploadResponse.ok) throw new Error(uploadData.error ?? "Unable to upload profile image");
      uploadedUrl = uploadData.posterUrl;

      const saveResponse = await fetch("/api/admin/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ imageUrl: uploadedUrl }),
      });
      const saveData = await saveResponse.json();
      if (!saveResponse.ok) {
        const cleanupResponse = await fetch("/api/admin/posters", {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ posterUrl: uploadedUrl }),
        });
        throw new Error(cleanupResponse.ok
          ? saveData.error ?? "Unable to save profile image"
          : `${saveData.error ?? "Unable to save profile image"} The uploaded image could not be removed.`);
      }
      setProfileImageUrl(saveData.profileImageUrl);
      setNotice("Profile image updated");
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : "Unable to update profile image";
      setNotice(message);
      throw new Error(message);
    } finally {
      setProfileUploadBusy(false);
    }
  }

  async function deleteProfileImage() {
    if (!profileImageUrl || !window.confirm("Delete your profile photo?")) return;

    setProfileUploadBusy(true);
    setNotice("");
    try {
      const response = await fetch("/api/admin/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ imageUrl: "" }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Unable to remove profile photo");
      setProfileImageUrl(data.profileImageUrl);

      if (/^\/api\/posters\/[0-9a-f-]{36}\.(jpg|png|webp)$/.test(profileImageUrl)) {
        const cleanupResponse = await fetch("/api/admin/posters", {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ posterUrl: profileImageUrl }),
        });
        if (!cleanupResponse.ok) {
          const cleanupData = await cleanupResponse.json();
          throw new Error(`Profile photo was removed, but its file could not be deleted: ${cleanupData.error ?? "Please try again."}`);
        }
      }

      setNotice("Profile photo removed");
    } catch (cause) {
      setNotice(cause instanceof Error ? cause.message : "Unable to remove profile photo");
    } finally {
      setProfileMenuOpen(false);
      setProfileUploadBusy(false);
    }
  }

  function openProfileEditor() {
    setProfileMenuOpen(false);
    setProfileEditorOpen(true);
  }

  async function updateUser(id: string, patch: Partial<Pick<User, "role" | "status">>) {
    const response = await fetch("/api/admin/users", {
      method: "PATCH",
      headers: { "Content-Type": "application/json", "x-cinema-role": "Admin" },
      body: JSON.stringify({ id, ...patch }),
    });
    if (!response.ok) {
      setNotice((await response.json()).error);
      return;
    }
    setNotice(patch.status ? `Account ${patch.status.toLowerCase()} successfully` : "User role updated");
    await load();
  }

  function openEditUser(user: User) {
    setEditingUserId(user.id);
    setForm({ name: user.name, email: user.email, role: user.role, password: "" });
    setShowPassword(false);
    setModal(true);
  }

  async function saveUser(event: React.FormEvent) {
    event.preventDefault();
    if (editingUserId) {
      const response = await fetch("/api/admin/users", {
        method: "PATCH",
        headers: { "Content-Type": "application/json", "x-cinema-role": "Admin" },
        body: JSON.stringify({
          id: editingUserId,
          name: form.name,
          email: form.email,
          role: form.role,
          password: form.password,
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        setNotice(data.error ?? "Unable to update staff account");
        return;
      }
      setNotice(form.password ? "Staff account and password updated" : "Staff account updated");
    } else {
      await createUser(event);
      return;
    }
    setModal(false);
    setEditingUserId(null);
    setShowPassword(false);
    setForm({ name: "", email: "", role: "Cashier", password: "" });
    await load();
  }

  async function updateCustomer(id: string, status: Customer["status"]) {
    const response = await fetch("/api/admin/customers", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, status }),
    });
    const data = await response.json();
    if (!response.ok) {
      setNotice(data.error);
      return;
    }
    setNotice(`Customer account ${status.toLowerCase()}`);
    await load();
  }

  async function createUser(event: React.FormEvent) {
    event.preventDefault();
    const response = await fetch("/api/admin/users", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-cinema-role": "Admin" },
      body: JSON.stringify(form),
    });
    if (!response.ok) {
      setNotice((await response.json()).error);
      return;
    }
    setModal(false);
    setForm({ name: "", email: "", role: "Cashier", password: "" });
    setNotice("Staff account created. They can now sign in with the password you set.");
    await load();
  }

  async function saveRole(event: React.FormEvent) {
    event.preventDefault();
    const response = await fetch("/api/admin/roles", {
      method: editingRoleId ? "PATCH" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(editingRoleId
        ? { id: editingRoleId, description: roleForm.description, permissions: roleForm.permissions }
        : roleForm),
    });
    const data = await response.json();
    if (!response.ok) {
      setNotice(data.error ?? (editingRoleId ? "Unable to update role" : "Unable to create role"));
      return;
    }
    const roleName = data.role.name;
    const wasEditing = Boolean(editingRoleId);
    setEditingRoleId(null);
    setRoleForm({ name: "", description: "", permissions: ["dashboard.view"] });
    setNotice(wasEditing
      ? `${roleName} role updated`
      : `${roleName} role created. Assign it to staff from the Staff tab.`);
    await load();
  }

  function editRole(role: Role) {
    setEditingRoleId(role.id);
    setRoleForm({ name: role.name, description: role.description, permissions: [...role.permissions] });
  }

  async function toggleRole(role: Role) {
    const enabled = !role.enabled;
    if (!enabled && !window.confirm(
      `Disable the ${role.name} role? Staff assigned to it will be signed out and cannot access their accounts until the role is enabled or they are reassigned.`,
    )) return;
    const response = await fetch("/api/admin/roles", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: role.id, enabled }),
    });
    const data = await response.json();
    if (!response.ok) {
      setNotice(data.error ?? "Unable to update role status");
      return;
    }
    setNotice(`${role.name} role ${enabled ? "enabled" : "disabled"}`);
    await load();
  }

  async function saveSettingsForm(event: React.FormEvent) {
    event.preventDefault();
    if (!settings) return;
    const response = await fetch("/api/admin/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json", "x-cinema-role": "Admin" },
      body: JSON.stringify(settings),
    });
    const data = await response.json();
    if (!response.ok) {
      setNotice(data.error ?? "Unable to save system settings");
      return;
    }
    setSettings(data);
    setNotice("System settings saved");
    await load();
  }

  async function saveMovie(event: React.FormEvent) {
    event.preventDefault();
    if (movies.some((movie) => movie.id !== editingMovieId && movie.title.toLowerCase() === movieForm.title.trim().toLowerCase())) {
      setNotice("A movie with this title already exists");
      return;
    }

    let posterUrl = movieForm.posterUrl;
    if (posterFile) {
      const uploadForm = new FormData();
      uploadForm.set("file", posterFile);
      const uploadResponse = await fetch("/api/admin/posters", { method: "POST", body: uploadForm });
      const uploadData = await uploadResponse.json();
      if (!uploadResponse.ok) {
        setNotice(uploadData.error ?? "Unable to upload poster");
        return;
      }
      posterUrl = uploadData.posterUrl;
    }

    const response = await fetch("/api/admin/operations", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: editingMovieId ? "update-movie" : "create-movie", ...(editingMovieId ? { id: editingMovieId } : {}), ...movieForm, posterUrl }),
    });
    const data = await response.json();
    if (!response.ok) {
      if (posterFile && posterUrl.startsWith("/api/posters/")) {
        const cleanupResponse = await fetch("/api/admin/posters", {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ posterUrl }),
        });
        setNotice(cleanupResponse.ok ? data.error : `${data.error} The uploaded poster could not be removed.`);
      } else {
        setNotice(data.error);
      }
      return;
    }
    setMovieForm({ title: "", genre: "", description: "", duration: 100, rating: "PG-13", status: "Now Showing", posterUrl: "", trailerUrl: "" });
    clearPosterFile();
    setNotice(editingMovieId ? "Movie updated" : `${data.title} added to movies`);
    setEditingMovieId(null);
    await load();
  }

  async function uploadMoviePoster(movie: Movie, event: React.ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget;
    const file = input.files?.[0];
    if (!file) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size > 5 * 1024 * 1024) {
      setNotice("Choose a JPG, PNG, or WebP image smaller than 5 MB.");
      input.value = "";
      return;
    }

    let uploadedUrl = "";
    try {
      const formData = new FormData();
      formData.set("file", file);
      const uploadResponse = await fetch("/api/admin/posters", { method: "POST", body: formData });
      const uploadData = await uploadResponse.json();
      if (!uploadResponse.ok) throw new Error(uploadData.error ?? "Unable to upload movie poster");
      uploadedUrl = uploadData.posterUrl;

      const updateResponse = await fetch("/api/admin/operations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "update-movie", id: movie.id, posterUrl: uploadedUrl }),
      });
      const updateData = await updateResponse.json();
      if (!updateResponse.ok) {
        const cleanupResponse = await fetch("/api/admin/posters", {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ posterUrl: uploadedUrl }),
        });
        throw new Error(cleanupResponse.ok
          ? updateData.error ?? "Unable to update movie poster"
          : `${updateData.error ?? "Unable to update movie poster"} The uploaded image could not be removed.`);
      }
      setNotice(`Poster updated for ${movie.title}`);
      await load();
    } catch (cause) {
      setNotice(cause instanceof Error ? cause.message : "Unable to update movie poster");
    } finally {
      input.value = "";
    }
  }

  async function updateMovie(id: string, patch: Partial<Pick<Movie, "status">>) {
    const response = await fetch("/api/admin/operations", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "update-movie", id, ...patch }),
    });
    const data = await response.json();
    if (!response.ok) {
      setNotice(data.error ?? "Unable to update movie");
      return;
    }
    setNotice("Movie status updated");
    await load();
  }

  async function deleteMovie(id: string) {
    const response = await fetch("/api/admin/operations", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "delete-movie", id }),
    });
    const data = await response.json();
    if (!response.ok) {
      setNotice(data.error ?? "Unable to remove movie");
      return;
    }
    setNotice("Movie removed");
    await load();
  }

  async function createPosSale(event: React.FormEvent) {
    event.preventDefault();
    const response = await fetch("/api/admin/operations", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "create-sale", ...posForm }),
    });
    const data = await response.json();
    if (!response.ok) {
      setNotice(data.error);
      return;
    }
    const ticketCodes = (data.tickets ?? []).map((ticket: { code: string }) => ticket.code);
    setNotice(`Sale ${data.id} completed — $${data.amount.toFixed(2)}. Entry codes: ${ticketCodes.join(", ")}`);
    await load();
  }

  const filteredUsers = users.filter((user) =>
    (!selectedStaffRole || user.role === selectedStaffRole)
      && `${user.name} ${user.email} ${user.role}`.toLowerCase().includes(search.toLowerCase())
  );
  const filteredMovies = movies.filter((movie) =>
    `${movie.title} ${movie.genre} ${movie.description}`.toLowerCase().includes(search.toLowerCase())
  );
  const activeStaffCount = users.filter((user) =>
    user.status === "Active" && user.role !== "Admin" && roles.some((role) => role.name === user.role && role.enabled)
  ).length;
  const notificationItems = audit
    .slice()
    .sort((left, right) => new Date(right.createdAt).getTime() - new Date(left.createdAt).getTime())
    .slice(0, 5);

  return (
    <div className="admin-app">
      <aside className={`admin-sidebar${sidebarOpen ? " open" : ""}`}>
        <Link href="/" className="brand admin-brand"><span className="brand-mark"><span /></span><span>Cinema<span>Hub</span></span></Link>
        <div className="sidebar-label">WORKSPACE</div>
        <nav className="admin-nav">
          <button type="button" onClick={() => { setTab("Revenue"); setSidebarOpen(false); }}><LayoutDashboard size={18} />Overview</button>
          <Link href="/movies"><Ticket size={18} />Movies & Shows</Link>
          <button type="button" className="selected" onClick={() => { setTab("Staff"); setSidebarOpen(false); }}><Settings size={18} />Administration</button>
          <button type="button" onClick={() => { setTab("Audit log"); setSidebarOpen(false); }}><Activity size={18} />System Activity</button>
        </nav>
        <div className="sidebar-user">
          <button type="button" className="sidebar-profile" aria-label="Profile options" title="Profile options" aria-expanded={profileMenuOpen} disabled={profileUploadBusy} onClick={() => setProfileMenuOpen((open) => !open)}>
            <div className="avatar">{profileImageUrl ? <Image src={profileImageUrl} alt="" width={38} height={38} unoptimized /> : "NA"}</div>
            <div className="sidebar-profile-copy"><strong>{profileUser?.name ?? "Account"}</strong><span>{profileUser?.role === "Admin" ? "Administrator" : profileUser?.role ?? "Staff"}</span></div>
          </button>
          {profileMenuOpen && <div className="sidebar-profile-menu" aria-label="Profile actions">
            <button type="button" disabled={profileUploadBusy || !profileUser} onClick={openProfileEditor}>Edit profile</button>
            <button type="button" disabled={!profileImageUrl || profileUploadBusy} onClick={() => void deleteProfileImage()}>Delete profile photo</button>
          </div>}
          <button type="button" className="sidebar-logout" onClick={signOut} aria-label="Sign out"><LogOut size={16} /></button>
        </div>
      </aside>

      <div className="admin-main">
        <header className="admin-topbar">
          <button className="mobile-menu" aria-label={sidebarOpen ? "Close menu" : "Open menu"} aria-expanded={sidebarOpen} onClick={() => setSidebarOpen((open) => !open)}><Menu size={20} /></button>
          <div className="admin-search"><Search size={17} /><input aria-label="Search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search system..." /></div>
          <div className="topbar-actions">
            <div className="notification-menu">
              <button type="button" aria-label="Open notifications" aria-expanded={notificationsOpen} onClick={() => setNotificationsOpen((open) => !open)}><Bell size={18} />{audit.length > 0 && <span />}</button>
              {notificationsOpen && <section className="notification-panel" aria-label="Recent notifications">
                <div className="notification-heading"><strong>Notifications</strong><button type="button" aria-label="Close notifications" onClick={() => setNotificationsOpen(false)}><X size={15} /></button></div>
                {notificationItems.length ? <div className="notification-list">
                  {notificationItems.map((item) => <button type="button" className="notification-item" key={item.id} onClick={() => { setTab("Audit log"); setNotificationsOpen(false); }}>
                    <span className="notification-icon"><Activity size={15} /></span>
                    <span className="notification-copy"><strong>{item.action}</strong><small>{item.details}</small><time>{new Date(item.createdAt).toLocaleString()}</time></span>
                  </button>)}
                </div> : <p className="notification-empty">You&apos;re all caught up.</p>}
                <button type="button" className="notification-footer" onClick={() => { setTab("Audit log"); setNotificationsOpen(false); }}>View activity log</button>
              </section>}
            </div>
            <button type="button" className="topbar-avatar" aria-label="Edit profile" title={profileUploadBusy ? "Uploading profile image..." : "Edit profile"} disabled={profileUploadBusy || !profileUser} onClick={openProfileEditor}>
              {profileImageUrl ? <Image src={profileImageUrl} alt="Admin profile" width={38} height={38} unoptimized /> : "NA"}
            </button>
            <input ref={profileInputRef} className="profile-image-input" type="file" accept="image/jpeg,image/png,image/webp" onChange={selectProfileImage} />
          </div>
        </header>

        <main className="admin-content">
          <div className="admin-heading">
            <div><span>ADMINISTRATION</span><h1>System Administration</h1></div>
            {tab === "Staff" && <button className="add-user" onClick={() => { setEditingUserId(null); setShowPassword(false); setForm({ name: "", email: "", role: "Cashier", password: "" }); setModal(true); }}><UserPlus size={17} /> Add staff member</button>}
          </div>

          <div className="admin-tabs">
            {["Staff", "Customers", "Movies", "Revenue", "POS", "Roles & permissions", "System settings", "Audit log"].map((item) => (
              <button key={item} className={tab === item ? "active" : ""} onClick={() => setTab(item)}>{item}</button>
            ))}
          </div>

          {notice && <div className="admin-notice">{notice}<button onClick={() => setNotice("")}><X size={14} /></button></div>}
          {loadError && <div className="admin-load-error" role="alert"><div><strong>Administration data unavailable</strong><span>{loadError}{loadError === "Forbidden" ? " Sign in with an active administrator account." : ""}</span></div><div className="admin-load-actions">{loadError === "Forbidden" && <Link href="/login">Sign in</Link>}<button type="button" onClick={() => void load()}>Try again</button></div></div>}

          {!loadError && tab === "Staff" && (
            <section className="admin-panel">
              <div className="staff-role-summary">
                <strong>{activeStaffCount} active staff</strong>
                <button type="button" className={selectedStaffRole === null ? "selected" : ""} aria-pressed={selectedStaffRole === null} onClick={() => setSelectedStaffRole(null)}>All staff<b>{users.length}</b></button>
                {roles.filter((role) => role.name !== "Admin").map(({ name: role, enabled }) => (
                  <button type="button" className={`${selectedStaffRole === role ? "selected" : ""}${enabled ? "" : " disabled"}`} aria-pressed={selectedStaffRole === role} onClick={() => setSelectedStaffRole((current) => current === role ? null : role)} key={role}>{role}<b>{users.filter((user) => user.status === "Active" && user.role === role && enabled).length}</b></button>
                ))}
                <button type="button" className={selectedStaffRole === "Admin" ? "selected" : ""} aria-pressed={selectedStaffRole === "Admin"} onClick={() => setSelectedStaffRole((current) => current === "Admin" ? null : "Admin")}>Admin<b>{users.filter((user) => user.status === "Active" && user.role === "Admin").length}</b></button>
              </div>
              <div className="panel-toolbar">
                <div><h2>Staff members</h2><p>Manage employee accounts and assigned roles</p></div>
                <div className="table-search"><Search size={15} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search users" /></div>
              </div>
              <div className="data-table">
                <div className="table-row table-head"><span>USER</span><span>ROLE</span><span>STATUS</span><span>LAST ACTIVE</span><span /></div>
                {loading ? <div className="empty-row">Loading users...</div> : filteredUsers.map((user) => (
                  <div className="table-row" key={user.id}>
                    <div className="user-cell"><div className="table-avatar">{user.name.split(" ").map((word) => word[0]).join("")}</div><div><strong>{user.name}</strong><span>{user.email}</span></div></div>
                    <select className="role-select" value={user.role} onChange={(event) => updateUser(user.id, { role: event.target.value as User["role"] })}>
                      {roles.filter((role) => role.enabled || role.name === user.role).map((role) => <option key={role.id} value={role.name} disabled={!role.enabled}>{role.name}{role.enabled ? "" : " (Disabled)"}</option>)}
                    </select>
                    <div><span className={`status ${user.status === "Active" && roles.some((role) => role.name === user.role && role.enabled) ? "active" : "disabled"}`}><i />{roles.some((role) => role.name === user.role && role.enabled) ? user.status : "Role disabled"}</span></div>
                    <span className="last-active">{user.lastActive}</span>
                    <div className="staff-row-actions">
                      <button className="row-action" onClick={() => openEditUser(user)}>Edit</button>
                      <button className="row-action" onClick={() => updateUser(user.id, { status: user.status === "Active" ? "Disabled" : "Active" })}>
                        {user.status === "Active" ? "Disable" : "Enable"}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
              <div className="table-footer"><span>{activeStaffCount} active staff · {users.length} total accounts</span><span>Showing 1–{filteredUsers.length}</span></div>
            </section>
          )}

          {!loadError && tab === "Customers" && (
            <section className="admin-panel">
              <div className="panel-toolbar">
                <div><h2>Customer accounts</h2><p>Registered customers can sign in to book and view tickets</p></div>
                <div className="table-search"><Search size={15} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search customers" /></div>
              </div>
              <div className="data-table">
                <div className="table-row customer-table-head"><span>CUSTOMER</span><span>ACCOUNT TYPE</span><span>STATUS</span><span /></div>
                {loading ? <div className="empty-row">Loading customers...</div> : customers.filter((customer) => `${customer.name} ${customer.email}`.toLowerCase().includes(search.toLowerCase())).map((customer) => (
                  <div className="table-row customer-table-row" key={customer.id}>
                    <div className="user-cell"><div className="table-avatar">{customer.name.split(" ").map((word) => word[0]).join("")}</div><div><strong>{customer.name}</strong><span>{customer.email}</span></div></div>
                    <span className="customer-role">Cinema customer</span>
                    <div><span className={`status ${customer.status === "Active" ? "active" : "disabled"}`}><i />{customer.status}</span></div>
                    <button className="row-action" onClick={() => updateCustomer(customer.id, customer.status === "Active" ? "Disabled" : "Active")}>
                      {customer.status === "Active" ? "Disable" : "Enable"}
                    </button>
                  </div>
                ))}
              </div>
              <div className="table-footer"><span>{customers.length} registered customers</span><span>Customer accounts are separate from staff access</span></div>
            </section>
          )}

          {!loadError && tab === "Movies" && (
            <section className="admin-grid-layout">
              <form className="admin-panel type-form" onSubmit={saveMovie}>
                <div className="panel-toolbar"><div><h2>{editingMovieId ? "Edit movie" : "Add a movie"}</h2><p>Manage titles in your cinema catalogue</p></div></div>
                <div className="type-form-body movie-form-body">
                  <label>Movie title<input required maxLength={120} value={movieForm.title} onChange={(event) => setMovieForm({ ...movieForm, title: event.target.value })} placeholder="e.g. The Grand Adventure" /></label>
                  <label>Genre<input required maxLength={80} value={movieForm.genre} onChange={(event) => setMovieForm({ ...movieForm, genre: event.target.value })} placeholder="e.g. Action / Drama" /></label>
                  <div className="movie-form-row">
                    <label>Runtime (minutes)<input required type="number" min="1" max="500" value={movieForm.duration} onChange={(event) => setMovieForm({ ...movieForm, duration: Number(event.target.value) })} /></label>
                    <label>Rating<input required maxLength={12} value={movieForm.rating} onChange={(event) => setMovieForm({ ...movieForm, rating: event.target.value })} placeholder="PG-13" /></label>
                  </div>
                  <label>Status<select value={movieForm.status} onChange={(event) => setMovieForm({ ...movieForm, status: event.target.value as Movie["status"] })}><option>Now Showing</option><option>Coming Soon</option><option>Ended</option></select></label>
                  <label>Upload poster from device<input type="file" accept="image/jpeg,image/png,image/webp" onChange={(event) => {
                    const file = event.target.files?.[0];
                    if (!file) return;
                    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size > 5 * 1024 * 1024) {
                      setNotice("Choose a JPG, PNG, or WebP image smaller than 5 MB");
                      event.currentTarget.value = "";
                      return;
                    }
                    if (posterPreview.startsWith("blob:")) URL.revokeObjectURL(posterPreview);
                    setPosterFile(file);
                    setPosterPreview(URL.createObjectURL(file));
                    setMovieForm({ ...movieForm, posterUrl: "" });
                    setNotice("");
                  }} /></label>
                  <span className="poster-upload-help">JPG, PNG, or WebP · maximum 5 MB</span>
                  <label>Or use a poster image URL<input type="url" value={movieForm.posterUrl} onChange={(event) => {
                    setMovieForm({ ...movieForm, posterUrl: event.target.value });
                    clearPosterFile();
                  }} placeholder="https://example.com/poster.jpg" /></label>
                  {(posterPreview || movieForm.posterUrl) && <div className="poster-upload-preview"><img src={posterPreview || movieForm.posterUrl} alt="Poster preview" /><span>Poster preview</span></div>}
                  <label>Trailer URL<input type="url" value={movieForm.trailerUrl} onChange={(event) => setMovieForm({ ...movieForm, trailerUrl: event.target.value })} placeholder="https://www.youtube.com/watch?v=..." /></label>
                  <label>Synopsis<textarea required maxLength={1000} value={movieForm.description} onChange={(event) => setMovieForm({ ...movieForm, description: event.target.value })} placeholder="Write a short movie description" /></label>
                  <div className="movie-form-actions"><button className="add-user" type="submit"><Plus size={16} /> {editingMovieId ? "Save changes" : "Add movie"}</button>{editingMovieId && <button className="cancel-edit" type="button" onClick={() => { setEditingMovieId(null); clearPosterFile(); setMovieForm({ title: "", genre: "", description: "", duration: 100, rating: "PG-13", status: "Now Showing", posterUrl: "", trailerUrl: "" }); }}>Cancel</button>}</div>
                </div>
              </form>
              <div className="admin-panel type-list">
                <div className="panel-toolbar"><div><h2>Movie catalogue</h2><p>{filteredMovies.length} of {movies.length} movies</p></div></div>
                {filteredMovies.map((movie) => (
                  <div className="movie-admin-row" key={movie.id}>
                  <label className={`movie-admin-poster poster-frame movie-poster-picker${movie.posterUrl ? "" : " poster-image-error"}`} title={`Upload poster for ${movie.title}`}>
                    <input type="file" accept="image/jpeg,image/png,image/webp" aria-label={`Upload poster for ${movie.title}`} onChange={(event) => void uploadMoviePoster(movie, event)} />
                      {movie.posterUrl && <img src={movie.posterUrl} alt={`${movie.title} poster`} onError={(event) => event.currentTarget.parentElement?.classList.add("poster-image-error")} />}
                      <Clapperboard size={18} />
                    <span className="movie-poster-upload-label">Upload</span>
                  </label>
                    <div className="type-info"><strong>{movie.title}</strong><span>{movie.genre} · {movie.duration} min · {movie.rating}</span></div>
                    <select value={movie.status} onChange={(event) => updateMovie(movie.id, { status: event.target.value as Movie["status"] })}>
                      <option>Now Showing</option><option>Coming Soon</option><option>Ended</option>
                    </select>
                    <button className="delete-icon edit-movie-button" aria-label={`Edit ${movie.title}`} onClick={() => { setEditingMovieId(movie.id); clearPosterFile(); setMovieForm({ title: movie.title, genre: movie.genre, description: movie.description, duration: movie.duration, rating: movie.rating, status: movie.status, posterUrl: movie.posterUrl, trailerUrl: movie.trailerUrl ?? "" }); window.scrollTo({ top: 0, behavior: "smooth" }); }}><Pencil size={15} /></button>
                    <button className="delete-icon" aria-label={`Delete ${movie.title}`} onClick={() => deleteMovie(movie.id)}><Trash2 size={15} /></button>
                  </div>
                ))}
              </div>
            </section>
          )}

          {!loadError && tab === "Revenue" && (
            <section>
              <div className="stat-grid">
                <article><div className="stat-icon red"><DollarSign size={18} /></div><span>Total revenue</span><strong>${sales.reduce((sum, sale) => sum + sale.amount, 0).toFixed(2)}</strong><small>Across {sales.length} recorded sales</small></article>
                <article><div className="stat-icon green"><Ticket size={18} /></div><span>Tickets sold</span><strong>{sales.reduce((sum, sale) => sum + sale.seats, 0)}</strong><small>At counter and online</small></article>
                <article><div className="stat-icon blue"><ShoppingCart size={18} /></div><span>Transactions</span><strong>{sales.length}</strong><small>Completed payments</small></article>
                <article><div className="stat-icon amber"><Activity size={18} /></div><span>Average sale</span><strong>${(sales.reduce((sum, sale) => sum + sale.amount, 0) / Math.max(sales.length, 1)).toFixed(2)}</strong><small>Per completed transaction</small></article>
              </div>
              <div className="admin-panel revenue-panel">
                <div className="panel-toolbar"><div><h2>Revenue transactions</h2><p>Actual recorded cinema sales</p></div><button className="export-button" onClick={() => {
                  const csv = ["ID,Movie,Seats,Payment,Cashier,Amount,Date", ...sales.map((sale) => [sale.id, sale.movie, sale.seats, sale.payment, sale.cashier, sale.amount, sale.createdAt].join(","))].join("\n");
                  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
                  const link = document.createElement("a"); link.href = url; link.download = "cinemahub-revenue.csv"; link.click(); URL.revokeObjectURL(url);
                }}>Export CSV</button></div>
                <div className="revenue-table">
                  <div className="revenue-head"><span>SALE</span><span>MOVIE</span><span>PAYMENT</span><span>CASHIER</span><span>AMOUNT</span></div>
                  {sales.map((sale) => (
                    <div className="revenue-row" key={sale.id}><strong>{sale.id}</strong><div><b>{sale.movie}</b><span>{sale.seats} tickets</span></div><span className="payment-badge">{sale.payment}</span><span>{sale.cashier}</span><strong>${sale.amount.toFixed(2)}</strong></div>
                  ))}
                </div>
              </div>
            </section>
          )}

          {!loadError && tab === "POS" && (
            <section className="pos-layout">
              <form className="admin-panel pos-form" onSubmit={createPosSale}>
                <div className="panel-toolbar"><div><h2>New counter sale</h2><p>Record a ticket purchase</p></div></div>
                <div className="pos-form-body">
                  <label>Movie<select required value={posForm.movie} onChange={(event) => setPosForm({ ...posForm, movie: event.target.value })}>{movies.filter((movie) => movie.status === "Now Showing").map((movie) => <option key={movie.id} value={movie.title}>{movie.title}</option>)}</select></label>
                  <div className="pos-two-cols"><label>Tickets<input type="number" min="1" max="8" value={posForm.seats} onChange={(event) => setPosForm({ ...posForm, seats: Number(event.target.value) })} /></label><label>Payment<select value={posForm.payment} onChange={(event) => setPosForm({ ...posForm, payment: event.target.value as Sale["payment"] })}><option>Cash</option><option>Card</option><option>Wallet</option></select></label></div>
                  <div className="pos-total"><span>Total · {posForm.seats} × ${settings?.ticketPrice.toFixed(2) ?? "17.00"}</span><strong>${((settings?.ticketPrice ?? 17) * posForm.seats).toFixed(2)}</strong><small>Calculated from the configured ticket price</small></div>
                  <button className="pos-submit" type="submit"><ShoppingCart size={17} /> Complete sale</button>
                </div>
              </form>
              <div className="admin-panel pos-history">
                <div className="panel-toolbar"><div><h2>Recent sales</h2><p>Latest counter transactions</p></div></div>
                {sales.slice(0, 6).map((sale) => (
                  <div className="pos-sale-row" key={sale.id}><div className="pos-sale-icon"><Ticket size={16} /></div><div><strong>{sale.movie}</strong><span>{sale.seats} tickets · {sale.payment}</span></div><b>${sale.amount.toFixed(2)}</b></div>
                ))}
              </div>
            </section>
          )}

          {!loadError && tab === "Roles & permissions" && (
            <>
            <form className="admin-panel custom-role-form" onSubmit={saveRole}>
              <div className="panel-toolbar"><div><h2>{editingRoleId ? "Edit staff role" : "Create a staff role"}</h2><p>{editingRoleId ? "Update this role’s description and access permissions" : "Choose a name and grant only the access this team needs"}</p></div></div>
              <div className="custom-role-form-body">
                <div className="custom-role-fields">
                  <label>Role name<input required minLength={2} maxLength={40} value={roleForm.name} readOnly={Boolean(editingRoleId)} onChange={(event) => setRoleForm({ ...roleForm, name: event.target.value })} placeholder="e.g. Shift Supervisor" /></label>
                  <label>Description<input required minLength={2} maxLength={160} value={roleForm.description} onChange={(event) => setRoleForm({ ...roleForm, description: event.target.value })} placeholder="Describe this staff role" /></label>
                </div>
                {editingRoleId && <p className="role-name-locked">Role names are fixed after creation so existing staff assignments remain linked.</p>}
                <fieldset className="role-permission-options">
                  <legend>Permissions</legend>
                  {ROLE_PERMISSION_OPTIONS.map(({ key, label }) => (
                    <label key={key}>
                      <input
                        type="checkbox"
                        checked={roleForm.permissions.includes(key)}
                        onChange={(event) => setRoleForm({
                          ...roleForm,
                          permissions: event.target.checked
                            ? [...roleForm.permissions, key]
                            : roleForm.permissions.filter((permission) => permission !== key),
                        })}
                      />
                      <span>{label}</span>
                    </label>
                  ))}
                </fieldset>
                <div className="custom-role-form-actions">
                  {editingRoleId && <button className="role-cancel-edit" type="button" onClick={() => { setEditingRoleId(null); setRoleForm({ name: "", description: "", permissions: ["dashboard.view"] }); }}>Cancel edit</button>}
                  <button className="add-user" type="submit">{editingRoleId ? "Save role" : <><Plus size={16} /> Create role</>}</button>
                </div>
              </div>
            </form>
            <section className="permission-grid">
              {roles.map((role) => (
                <article className={`permission-card${role.enabled ? "" : " disabled"}`} key={role.id}>
                  <div className="permission-icon"><ShieldCheck size={20} /></div>
                  <span className={`role-kind${role.builtIn ? "" : " custom"}`}>{role.builtIn ? "Built-in role" : "Custom role"}</span>
                  <span className={`role-status${role.enabled ? " enabled" : " disabled"}`}>{role.enabled ? "Enabled" : "Disabled"}</span>
                  <h2>{role.name}</h2>
                  <p>{role.description}</p>
                  <div className="permission-list">{role.permissions.map((permission) => <span key={permission}><i>✓</i>{ROLE_PERMISSION_OPTIONS.find((option) => option.key === permission)?.label ?? permission}</span>)}</div>
                  <button type="button" className="role-assignment-action" onClick={() => setTab("Staff")}>Manage assignments <ChevronDown size={15} /></button>
                  {role.name === "Admin"
                    ? <span className="role-protected">Protected system role</span>
                    : <div className="role-management-actions">
                      <button type="button" onClick={() => editRole(role)}>Edit</button>
                      <button type="button" className={role.enabled ? "role-disable-action" : "role-enable-action"} onClick={() => void toggleRole(role)}>{role.enabled ? "Disable" : "Enable"}</button>
                    </div>}
                </article>
              ))}
            </section>
            </>
          )}

          {!loadError && tab === "System settings" && settings && (
            <form className="settings-panel" onSubmit={saveSettingsForm}>
              <div className="settings-section">
                <div><h2>Cinema operations</h2><p>Core booking and verification behavior</p></div>
                <label>Cinema name<input value={settings.cinemaName} onChange={(event) => setSettings({ ...settings, cinemaName: event.target.value })} /></label>
                <label>Timezone<select value={settings.timezone} onChange={(event) => setSettings({ ...settings, timezone: event.target.value })}><option>Asia/Bangkok</option><option>Asia/Singapore</option><option>Europe/London</option></select></label>
                <label>Seat hold duration<div className="number-unit"><input type="number" min="1" max="30" value={settings.holdMinutes} onChange={(event) => setSettings({ ...settings, holdMinutes: Number(event.target.value) })} /><span>minutes</span></div></label>
                <label>Cancellation deadline<div className="number-unit"><input type="number" min="0" max="1440" value={settings.cancellationMinutes} onChange={(event) => setSettings({ ...settings, cancellationMinutes: Number(event.target.value) })} /><span>minutes before showtime</span></div></label>
                <label>Ticket price<div className="amount-input"><span>$</span><input type="number" min="1" max="1000" step="0.01" value={settings.ticketPrice} onChange={(event) => setSettings({ ...settings, ticketPrice: Number(event.target.value) })} /></div></label>
              </div>
              <div className="settings-section security">
                <div><h2>Security controls</h2><p>Additional protections for staff actions</p></div>
                <label className="toggle-row"><span><strong>Counter sale refunds</strong><small>Allow cashiers to issue simulated refunds</small></span><input type="checkbox" checked={settings.allowCounterRefunds} onChange={(event) => setSettings({ ...settings, allowCounterRefunds: event.target.checked })} /><i /></label>
                <label className="toggle-row"><span><strong>Require two-factor authentication</strong><small>Require staff verification at sign in</small></span><input type="checkbox" checked={settings.requireTwoFactor} onChange={(event) => setSettings({ ...settings, requireTwoFactor: event.target.checked })} /><i /></label>
              </div>
              <div className="settings-actions"><button type="submit" className="add-user">Save settings</button></div>
            </form>
          )}

          {!loadError && tab === "Audit log" && (
            <section className="admin-panel">
              <div className="panel-toolbar"><div><h2>Audit log</h2><p>Review sensitive system activity</p></div><button className="export-button" type="button" onClick={() => {
                const rows = [
                  ["ID", "Action", "Details", "Actor", "Date"],
                  ...audit.map((entry) => [entry.id, entry.action, entry.details, entry.actor, entry.createdAt]),
                ];
                const csv = rows.map((row) => row.map(csvCell).join(",")).join("\r\n");
                const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
                const link = document.createElement("a");
                link.href = url;
                link.download = "cinemahub-audit.csv";
                link.click();
                URL.revokeObjectURL(url);
              }}>Export CSV</button></div>
              <div className="audit-list">
                {audit.map((entry) => (
                  <div className="audit-row" key={entry.id}>
                    <div className="audit-icon"><Clock3 size={17} /></div>
                    <div><strong>{entry.action}</strong><p>{entry.details}</p></div>
                    <span className="audit-actor">{entry.actor}</span>
                    <time>{new Date(entry.createdAt).toLocaleString()}</time>
                  </div>
                ))}
              </div>
            </section>
          )}
        </main>
      </div>

      {modal && (
        <div className="modal-backdrop" role="presentation" onMouseDown={() => { setModal(false); setEditingUserId(null); setShowPassword(false); }}>
          <form className="admin-modal" onSubmit={saveUser} onMouseDown={(event) => event.stopPropagation()}>
            <div className="modal-heading"><div><span>{editingUserId ? "EDIT STAFF ACCOUNT" : "NEW STAFF ACCOUNT"}</span><h2>{editingUserId ? "Manage team member" : "Add team member"}</h2></div><button type="button" onClick={() => { setModal(false); setEditingUserId(null); setShowPassword(false); }}><X size={18} /></button></div>
            <label>Full name<input required value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} placeholder="e.g. Alex Morgan" /></label>
            <label>Email address<input required type="email" value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} placeholder="alex@cinemahub.demo" /></label>
            <label>Role<select value={form.role} onChange={(event) => setForm({ ...form, role: event.target.value })}>{roles.filter((role) => role.enabled || role.name === form.role).map((role) => <option key={role.id} value={role.name} disabled={!role.enabled}>{role.name}{role.enabled ? "" : " (Disabled)"}</option>)}</select></label>
            <label>{editingUserId ? "Reset password (optional)" : "Temporary password"}<div className="password-input-wrap"><input required={!editingUserId} type={showPassword ? "text" : "password"} minLength={8} value={form.password} onChange={(event) => setForm({ ...form, password: event.target.value })} placeholder={editingUserId ? "Leave blank to keep current password" : "At least 8 characters"} /><button type="button" onClick={() => setShowPassword((visible) => !visible)} aria-label={showPassword ? "Hide password" : "Show password"}>{showPassword ? <EyeOff size={17} /> : <Eye size={17} />}</button></div></label>
            {editingUserId && <p className="password-security-note">For security, the current password is never displayed. You can reset it to a new password.</p>}
            <div className="modal-actions"><button type="button" onClick={() => { setModal(false); setEditingUserId(null); }}>Cancel</button><button type="submit">{editingUserId ? "Save changes" : "Create account"}</button></div>
          </form>
        </div>
      )}
      {profileEditorOpen && profileUser && <ProfileEditor
        user={profileUser}
        onClose={() => setProfileEditorOpen(false)}
        onSaved={(user) => {
          const previousEmail = profileUser.email.toLowerCase();
          setProfileUser(user);
          setUsers((current) => current.map((account) =>
            account.email.toLowerCase() === previousEmail
              ? { ...account, name: user.name, email: user.email }
              : account
          ));
        }}
        onChangePhoto={() => profileInputRef.current?.click()}
      />}
      {profileCropFile && <ProfileImageCropper
        file={profileCropFile}
        onCancel={() => setProfileCropFile(null)}
        onSave={uploadProfileImage}
      />}
    </div>
  );
}
