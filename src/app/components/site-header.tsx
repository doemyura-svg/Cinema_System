"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { FormEvent, useEffect, useRef, useState } from "react";
import { ChevronDown, LayoutDashboard, LogOut, Menu, Pencil, Search, Trash2, X } from "lucide-react";
import ProfileEditor from "@/app/components/profile-editor";
import ProfileImageCropper from "@/app/components/profile-image-cropper";

type SiteAccount = { id: string; name: string; email: string; role: string };

const links = [
  { label: "Home", href: "/" },
  { label: "Movies", href: "/movies" },
  { label: "Ticket Booking", href: "/tickets" },
  { label: "Cinemas", href: "/cinemas" },
  { label: "Offers", href: "/offers" },
];

export default function SiteHeader({ solid = false }: { solid?: boolean }) {
  const pathname = usePathname();
  const router = useRouter();
  const [searchOpen, setSearchOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [account, setAccount] = useState<SiteAccount | null>(null);
  const [profileImageUrl, setProfileImageUrl] = useState("");
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const [accountLoading, setAccountLoading] = useState(true);
  const [accountError, setAccountError] = useState("");
  const [signingOut, setSigningOut] = useState(false);
  const [signOutError, setSignOutError] = useState("");
  const [accountRetry, setAccountRetry] = useState(0);
  const [profileEditorOpen, setProfileEditorOpen] = useState(false);
  const [profileCropFile, setProfileCropFile] = useState<File | null>(null);
  const [profileBusy, setProfileBusy] = useState(false);
  const [profileNotice, setProfileNotice] = useState("");
  const profileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let active = true;
    const refreshAccount = () => {
      void fetch("/api/auth/me", { cache: "no-store" })
        .then(async (response) => {
          if (!response.ok) throw new Error("Unable to check your account");
          return response.json();
        })
        .then((data) => {
          if (!active) return;
          setAccount(data.user ?? null);
          setProfileImageUrl(data.profileImageUrl ?? "");
          setAccountError("");
        })
        .catch((cause: unknown) => {
          if (active) setAccountError(cause instanceof Error ? cause.message : "Unable to check your account");
        })
        .finally(() => {
          if (active) setAccountLoading(false);
        });
    };
    refreshAccount();
    window.addEventListener("focus", refreshAccount);
    return () => {
      active = false;
      window.removeEventListener("focus", refreshAccount);
    };
  }, [pathname, accountRetry]);

  function submitSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const query = search.trim();
    router.push(query ? `/movies?search=${encodeURIComponent(query)}` : "/movies");
    setSearchOpen(false);
    setMobileOpen(false);
    setAccountMenuOpen(false);
  }

  async function signOut() {
    setSigningOut(true);
    setSignOutError("");
    try {
      const response = await fetch("/api/auth/logout", { method: "POST" });
      if (!response.ok) throw new Error("Unable to sign out. Please try again.");
      setAccount(null);
      setProfileImageUrl("");
      setAccountMenuOpen(false);
      setAccountError("");
    } catch (cause) {
      setSignOutError(cause instanceof Error ? cause.message : "Unable to sign out. Please try again.");
    } finally {
      setSigningOut(false);
    }
  }

  function selectProfileImage(event: React.ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget;
    const file = input.files?.[0];
    if (!file) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size > 5 * 1024 * 1024) {
      setProfileNotice("Choose a JPG, PNG, or WebP image smaller than 5 MB.");
      input.value = "";
      return;
    }
    setProfileCropFile(file);
    setProfileNotice("");
    input.value = "";
  }

  async function uploadProfileImage(file: File) {
    setProfileBusy(true);
    setProfileNotice("");
    try {
      const formData = new FormData();
      formData.set("file", file);
      formData.set("purpose", "profile");
      const response = await fetch("/api/admin/posters", { method: "POST", body: formData });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Unable to update profile photo");
      setProfileImageUrl(data.posterUrl);
      setProfileNotice("Profile photo updated");
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : "Unable to update profile photo";
      setProfileNotice(message);
      throw new Error(message);
    } finally {
      setProfileBusy(false);
    }
  }

  async function deleteProfileImage() {
    if (!account || !profileImageUrl || !window.confirm("Delete your profile photo?")) return;
    setProfileBusy(true);
    setProfileNotice("");
    try {
      const response = await fetch("/api/admin/posters", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ posterUrl: profileImageUrl, purpose: "profile" }),
      });
      const data = response.status === 204 ? null : await response.json();
      if (!response.ok) throw new Error(data?.error ?? "Unable to remove profile photo");
      setProfileImageUrl("");
      setProfileNotice("Profile photo removed");
    } catch (cause) {
      setProfileNotice(cause instanceof Error ? cause.message : "Unable to remove profile photo");
    } finally {
      setProfileBusy(false);
    }
  }

  const accountInitials = account?.name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();
  const accountHref = account?.role === "Admin" ? "/admin" : "/dashboard";

  return (
    <nav className={`nav-shell${solid ? " page-nav" : ""}`}>
      <Link href="/" className="brand" aria-label="CinemaHub home">
        <span className="brand-mark"><span /></span>
        <span>Cinema<span>Hub</span></span>
      </Link>
      <div className={`nav-links${mobileOpen ? " open" : ""}`}>
        {links.map(({ label, href }) => {
          const active = href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);
          return (
            <Link
              href={href}
              key={href}
              className={active ? "active" : ""}
              aria-current={active ? "page" : undefined}
              onClick={() => { setMobileOpen(false); setAccountMenuOpen(false); }}
            >
              {label}
            </Link>
          );
        })}
      </div>
      <div className="nav-actions">
        <button
          className="icon-button"
          aria-label={searchOpen ? "Close search" : "Search movies"}
          aria-expanded={searchOpen}
          onClick={() => setSearchOpen((open) => !open)}
        >
          {searchOpen ? <X size={19} /> : <Search size={19} />}
        </button>
        {accountLoading ? (
          <span className="site-account-loading" aria-label="Checking account" />
        ) : accountError ? (
          <button type="button" className="login-button site-account-retry" title={accountError} onClick={() => setAccountRetry((retry) => retry + 1)}>Retry</button>
        ) : account ? (
          <div className="site-account">
            <button
              type="button"
              className="site-account-trigger"
              aria-label={`Account options for ${account.name}`}
              aria-haspopup="menu"
              aria-expanded={accountMenuOpen}
              disabled={signingOut || profileBusy}
              onClick={() => setAccountMenuOpen((open) => !open)}
            >
              <span className="site-account-avatar">
                {profileImageUrl
                  ? <Image src={profileImageUrl} alt="" width={34} height={34} unoptimized />
                  : accountInitials}
              </span>
              <span className="site-account-name">{account.name}</span>
              <ChevronDown className="site-account-chevron" size={14} />
            </button>
            {accountMenuOpen && (
              <div className="site-account-menu" role="menu" aria-label="Account">
                <div className="site-account-menu-user">
                  <strong>{account.name}</strong>
                  <small>{account.role}</small>
                </div>
                <Link href={accountHref} role="menuitem" onClick={() => setAccountMenuOpen(false)}>
                  <LayoutDashboard size={15} /> My dashboard
                </Link>
                <button type="button" role="menuitem" disabled={profileBusy || signingOut} onClick={() => { setAccountMenuOpen(false); setProfileEditorOpen(true); }}>
                  <Pencil size={15} /> Edit profile
                </button>
                <button type="button" role="menuitem" disabled={!profileImageUrl || profileBusy} onClick={() => void deleteProfileImage()}>
                  <Trash2 size={15} /> Delete profile photo
                </button>
                {profileNotice && <p className="site-account-message" role="status">{profileNotice}</p>}
                {signOutError && <p className="site-account-error" role="alert">{signOutError}</p>}
                <button type="button" role="menuitem" disabled={signingOut || profileBusy} onClick={() => void signOut()}>
                  <LogOut size={15} /> {signingOut ? "Signing out..." : "Sign out"}
                </button>
              </div>
            )}
          </div>
        ) : (
          <Link href="/login" className="login-button">Log in</Link>
        )}
        <button
          className="mobile-nav-toggle"
          aria-label={mobileOpen ? "Close navigation" : "Open navigation"}
          aria-expanded={mobileOpen}
          onClick={() => setMobileOpen((open) => !open)}
        >
          {mobileOpen ? <X size={20} /> : <Menu size={20} />}
        </button>
      </div>
      {searchOpen && (
        <form className="nav-search-panel" role="search" onSubmit={submitSearch}>
          <label htmlFor="site-movie-search">Search movies</label>
          <div>
            <input
              id="site-movie-search"
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Movie title or genre"
              autoFocus
            />
            <button type="submit">Search</button>
          </div>
        </form>
      )}
      <input
        ref={profileInputRef}
        className="profile-image-input"
        type="file"
        accept="image/jpeg,image/png,image/webp"
        aria-label="Choose profile photo"
        onChange={selectProfileImage}
      />
      {profileEditorOpen && account && <ProfileEditor
        user={account}
        onClose={() => setProfileEditorOpen(false)}
        onSaved={setAccount}
        onChangePhoto={() => profileInputRef.current?.click()}
      />}
      {profileCropFile && <ProfileImageCropper
        file={profileCropFile}
        onCancel={() => setProfileCropFile(null)}
        onSave={uploadProfileImage}
      />}
    </nav>
  );
}
