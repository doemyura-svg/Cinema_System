"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ImagePlus } from "lucide-react";

export default function MoviePosterUploader({
  movieId,
  title,
  posterUrl,
  isAdmin,
  onUploaded,
}: {
  movieId: string;
  title: string;
  posterUrl: string;
  isAdmin: boolean;
  onUploaded?: (posterUrl: string) => void;
}) {
  const router = useRouter();
  const [uploading, setUploading] = useState(false);
  const [message, setMessage] = useState("");
  const [hasError, setHasError] = useState(false);

  if (!isAdmin) return null;

  async function uploadPoster(event: React.ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget;
    const file = input.files?.[0];
    if (!file) return;

    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size === 0 || file.size > 5 * 1024 * 1024) {
      setHasError(true);
      setMessage("Choose a JPG, PNG, or WebP image smaller than 5 MB.");
      input.value = "";
      return;
    }

    setUploading(true);
    setMessage("");
    setHasError(false);
    let uploadedUrl = "";

    try {
      const formData = new FormData();
      formData.set("file", file);
      const uploadResponse = await fetch("/api/admin/posters", { method: "POST", body: formData });
      const uploadData = await uploadResponse.json();
      if (!uploadResponse.ok || typeof uploadData.posterUrl !== "string") {
        throw new Error(uploadData.error ?? "Unable to upload movie image");
      }
      uploadedUrl = uploadData.posterUrl;

      const updateResponse = await fetch("/api/admin/operations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "update-movie", id: movieId, posterUrl: uploadedUrl }),
      });
      const updateData = await updateResponse.json();
      if (!updateResponse.ok) throw new Error(updateData.error ?? "Unable to save movie image");

      onUploaded?.(uploadedUrl);
      setMessage("Image updated");
      router.refresh();
    } catch (cause) {
      let errorMessage = cause instanceof Error ? cause.message : "Unable to update movie image";
      if (uploadedUrl) {
        try {
          const cleanupResponse = await fetch("/api/admin/posters", {
            method: "DELETE",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ posterUrl: uploadedUrl }),
          });
          if (!cleanupResponse.ok) {
            const cleanupData = await cleanupResponse.json();
            errorMessage += ` The uploaded image could not be removed: ${cleanupData.error ?? "cleanup failed"}.`;
          }
        } catch {
          errorMessage += " The uploaded image could not be removed.";
        }
      }
      setHasError(true);
      setMessage(errorMessage);
    } finally {
      setUploading(false);
      input.value = "";
    }
  }

  return (
    <>
      <label className="movie-poster-editor" title={`Upload image for ${title}`} aria-busy={uploading}>
        <input
          type="file"
          accept="image/jpeg,image/png,image/webp"
          aria-label={`${posterUrl ? "Replace" : "Add"} image for ${title}`}
          disabled={uploading}
          onChange={(event) => void uploadPoster(event)}
        />
        <span className="movie-poster-editor-action">
          <ImagePlus size={14} />
          {uploading ? "Uploading…" : posterUrl ? "Change image" : "Add image"}
        </span>
      </label>
      {message && <span className={`movie-poster-upload-status${hasError ? " error" : ""}`} role={hasError ? "alert" : "status"}>{message}</span>}
    </>
  );
}
