"use client";

import { useState } from "react";

export type EditableProfile = {
  id: string;
  name: string;
  email: string;
  role: string;
};

type ProfileEditorProps = {
  user: EditableProfile;
  onClose: () => void;
  onSaved: (user: EditableProfile) => void;
  onChangePhoto: () => void;
};

export default function ProfileEditor({
  user,
  onClose,
  onSaved,
  onChangePhoto,
}: ProfileEditorProps) {
  const [name, setName] = useState(user.name);
  const [email, setEmail] = useState(user.email);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function saveProfile(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError("");
    try {
      const response = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Unable to update profile");
      onSaved(data.user);
      onClose();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to update profile");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="profile-editor-overlay">
      <form className="profile-editor-dialog" role="dialog" aria-modal="true" aria-labelledby="profile-editor-title" onSubmit={saveProfile}>
        <div className="profile-editor-heading">
          <div><span>YOUR ACCOUNT</span><h2 id="profile-editor-title">Edit profile</h2></div>
          <button type="button" aria-label="Close profile editor" disabled={saving} onClick={onClose}>×</button>
        </div>
        <button type="button" className="profile-editor-photo" disabled={saving} onClick={onChangePhoto}>Change profile photo</button>
        <label>Full name<input required minLength={2} maxLength={80} value={name} onChange={(event) => setName(event.target.value)} /></label>
        <label>Email address<input required type="email" maxLength={160} value={email} onChange={(event) => setEmail(event.target.value)} /></label>
        {error && <p className="profile-editor-error" role="alert">{error}</p>}
        <div className="profile-editor-actions">
          <button type="button" disabled={saving} onClick={onClose}>Cancel</button>
          <button type="submit" disabled={saving}>{saving ? "Saving..." : "Save changes"}</button>
        </div>
      </form>
    </div>
  );
}
