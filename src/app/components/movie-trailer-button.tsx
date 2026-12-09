"use client";

import { useEffect, useState } from "react";
import { Play, X } from "lucide-react";

function getYouTubeEmbedUrl(trailerUrl: string) {
  try {
    const url = new URL(trailerUrl);
    const host = url.hostname.replace(/^www\./, "");
    let videoId = "";
    if (host === "youtu.be") videoId = url.pathname.split("/").filter(Boolean)[0] ?? "";
    if (host === "youtube.com" || host === "youtube-nocookie.com") {
      videoId = url.searchParams.get("v") ?? url.pathname.match(/^\/(?:embed|shorts)\/([^/]+)/)?.[1] ?? "";
    }
    return /^[\w-]{11}$/.test(videoId)
      ? `https://www.youtube-nocookie.com/embed/${videoId}?autoplay=1&rel=0`
      : "";
  } catch {
    return "";
  }
}

export default function MovieTrailerButton({
  title,
  trailerUrl,
  className = "",
}: {
  title: string;
  trailerUrl?: string;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const embedUrl = trailerUrl ? getYouTubeEmbedUrl(trailerUrl) : "";

  useEffect(() => {
    if (!open) return;
    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [open]);

  if (!embedUrl) {
    return (
      <button type="button" className={`movie-trailer-trigger ${className}`} disabled title={`No trailer is available for ${title}`}>
        <Play size={16} fill="currentColor" />
        Watch trailer
        <span className="trailer-unavailable">Unavailable</span>
      </button>
    );
  }

  return (
    <>
      <button type="button" className={`movie-trailer-trigger ${className}`} onClick={() => setOpen(true)}>
        <Play size={16} fill="currentColor" />
        Watch trailer
      </button>
      {open && (
        <div
          className="trailer-modal-backdrop"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setOpen(false);
          }}
        >
          <section className="trailer-modal" role="dialog" aria-modal="true" aria-labelledby="trailer-modal-title">
            <header>
              <h2 id="trailer-modal-title">{title} · Official trailer</h2>
              <button type="button" aria-label="Close trailer" onClick={() => setOpen(false)}>
                <X size={20} />
              </button>
            </header>
            <div className="trailer-video">
              <iframe
                src={embedUrl}
                title={`${title} official trailer`}
                allow="autoplay; encrypted-media; picture-in-picture; web-share"
                referrerPolicy="strict-origin-when-cross-origin"
                allowFullScreen
              />
            </div>
          </section>
        </div>
      )}
    </>
  );
}
