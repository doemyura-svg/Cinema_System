"use client";

import Image from "next/image";
import { useRef, useState } from "react";
import ProfileImageCropper from "@/app/components/profile-image-cropper";
import ProfileEditor, { type EditableProfile } from "@/app/components/profile-editor";

type DashboardProfileMenuProps = {
  user: EditableProfile;
  initialProfileImageUrl: string;
  onProfileUpdated: (user: EditableProfile) => void;
};

export default function DashboardProfileMenu({
  user,
  initialProfileImageUrl,
  onProfileUpdated,
}: DashboardProfileMenuProps) {
  const [profileImageUrl, setProfileImageUrl] = useState(initialProfileImageUrl);
  const [menuOpen, setMenuOpen] = useState(false);
  const [editorOpen, setEditorOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [cropFile, setCropFile] = useState<File | null>(null);
  const [notice, setNotice] = useState<{ message: string; error: boolean } | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const initials = user.name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();

  function selectProfileImage(event: React.ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget;
    const file = input.files?.[0];
    if (!file) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size > 5 * 1024 * 1024) {
      setNotice({ message: "Choose a JPG, PNG, or WebP image smaller than 5 MB.", error: true });
      input.value = "";
      return;
    }

    setCropFile(file);
    setNotice(null);
    setMenuOpen(false);
    input.value = "";
  }

  async function uploadProfileImage(file: File) {
    setBusy(true);
    setNotice(null);
    try {
      const formData = new FormData();
      formData.set("file", file);
      formData.set("purpose", "profile");
      const response = await fetch("/api/admin/posters", { method: "POST", body: formData });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Unable to update profile photo");
      setProfileImageUrl(data.posterUrl);
      setNotice({ message: "Profile photo updated", error: false });
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : "Unable to update profile photo";
      setNotice({ message, error: true });
      throw new Error(message);
    } finally {
      setBusy(false);
    }
  }

  async function deleteProfileImage() {
    if (!profileImageUrl || !window.confirm("Delete your profile photo?")) return;
    setBusy(true);
    setNotice(null);
    try {
      const response = await fetch("/api/admin/posters", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ posterUrl: profileImageUrl, purpose: "profile" }),
      });
      const data = response.status === 204 ? null : await response.json();
      if (!response.ok) throw new Error(data?.error ?? "Unable to remove profile photo");
      setProfileImageUrl("");
      setNotice({ message: "Profile photo removed", error: false });
    } catch (cause) {
      setNotice({
        message: cause instanceof Error ? cause.message : "Unable to remove profile photo",
        error: true,
      });
    } finally {
      setMenuOpen(false);
      setBusy(false);
    }
  }

  return (
    <div className="dashboard-profile-control">
      <button
        type="button"
        className="dashboard-profile-trigger"
        aria-label={`Profile options for ${user.name}`}
        aria-expanded={menuOpen}
        disabled={busy}
        onClick={() => setMenuOpen((open) => !open)}
      >
        <span className="dashboard-profile-avatar">
          {profileImageUrl
            ? <Image src={profileImageUrl} alt="" width={38} height={38} unoptimized />
            : initials}
        </span>
        <span className="dashboard-profile-copy"><strong>{user.name}</strong><small>{user.role}</small></span>
      </button>
      {menuOpen && <div className="dashboard-profile-menu" aria-label="Profile actions">
        <button type="button" disabled={busy} onClick={() => { setMenuOpen(false); setEditorOpen(true); }}>Edit profile</button>
        <button type="button" disabled={!profileImageUrl || busy} onClick={() => void deleteProfileImage()}>Delete profile photo</button>
      </div>}
      <input
        ref={inputRef}
        className="profile-image-input"
        type="file"
        accept="image/jpeg,image/png,image/webp"
        aria-label="Choose profile photo"
        onChange={selectProfileImage}
      />
      {cropFile && <ProfileImageCropper
        file={cropFile}
        onCancel={() => setCropFile(null)}
        onSave={uploadProfileImage}
      />}
      {editorOpen && <ProfileEditor
        user={user}
        onClose={() => setEditorOpen(false)}
        onSaved={onProfileUpdated}
        onChangePhoto={() => inputRef.current?.click()}
      />}
      {notice && <span className={`dashboard-profile-notice${notice.error ? " error" : ""}`} role="status">{notice.message}</span>}
    </div>
  );
}
