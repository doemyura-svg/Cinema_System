"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Clapperboard, Search, X } from "lucide-react";
import SiteHeader from "@/app/components/site-header";
import MoviePosterUploader from "@/app/components/movie-poster-uploader";

type Movie = {
  id: string;
  title: string;
  genre: string;
  description: string;
  duration: number;
  rating: string;
  status: "Now Showing" | "Coming Soon" | "Ended";
  posterUrl: string;
};

export default function MovieCatalog({
  initialSearch = "",
  initialStatus = "",
  isAdmin,
}: {
  initialSearch?: string;
  initialStatus?: string;
  isAdmin: boolean;
}) {
  const [movies, setMovies] = useState<Movie[]>([]);
  const [search, setSearch] = useState(initialSearch);
  const [genre, setGenre] = useState("All genres");
  const [status, setStatus] = useState(initialStatus);
  const [selectedMovie, setSelectedMovie] = useState<Movie | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    fetch("/api/movies")
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.error ?? "Unable to load movies");
        if (active) setMovies(data.movies);
      })
      .catch((cause: unknown) => {
        if (active) setError(cause instanceof Error ? cause.message : "Unable to load movies");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, []);

  const genres = useMemo(() => [
    "All genres",
    ...new Set(movies.flatMap((movie) => movie.genre.split("/").map((item) => item.trim()))),
  ], [movies]);
  const filteredMovies = movies.filter((movie) => {
    const query = search.trim().toLowerCase();
    const matchesSearch = !query || `${movie.title} ${movie.genre} ${movie.description}`.toLowerCase().includes(query);
    const matchesGenre = genre === "All genres" || movie.genre.toLowerCase().includes(genre.toLowerCase());
    const matchesStatus = !status || status === "All movies" || movie.status === status;
    return matchesSearch && matchesGenre && matchesStatus;
  });
  function updateMoviePoster(movieId: string, posterUrl: string) {
    setMovies((current) => current.map((movie) => movie.id === movieId ? { ...movie, posterUrl } : movie));
    setSelectedMovie((current) => current?.id === movieId ? { ...current, posterUrl } : current);
  }

  return (
    <main className="public-page">
      <SiteHeader solid />
      <section className="public-page-heading">
        <span className="eyebrow">THE CINEMAHUB COLLECTION</span>
        <h1>Find your next movie</h1>
        <p>Browse what is showing and what is coming soon.</p>
      </section>
      <section className="catalog-section" aria-label="Movie catalogue">
        <div className="catalog-toolbar">
          <label className="catalog-search">
            <Search size={17} />
            <span className="sr-only">Search movies</span>
            <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search title or genre" />
          </label>
          <label className="catalog-filter">
            <span className="sr-only">Filter by genre</span>
            <select value={genre} onChange={(event) => setGenre(event.target.value)}>
              {genres.map((item) => <option key={item}>{item}</option>)}
            </select>
          </label>
          <label className="catalog-filter">
            <span className="sr-only">Filter by availability</span>
            <select value={status} onChange={(event) => setStatus(event.target.value)}>
              <option value="">All movies</option>
              <option>Now Showing</option>
              <option>Coming Soon</option>
            </select>
          </label>
        </div>
        {loading ? <p className="catalog-message">Loading movies…</p> : error ? (
          <p className="catalog-message error">{error}</p>
        ) : filteredMovies.length ? (
          <div className="catalog-grid">
            {filteredMovies.map((movie) => (
              <article className="catalog-card" key={movie.id}>
                <div className="catalog-poster-frame">
                  <button className="catalog-poster" type="button" onClick={() => setSelectedMovie(movie)} aria-label={`View ${movie.title} details`}>
                    {movie.posterUrl
                      ? <img src={movie.posterUrl} alt="" onError={(event) => event.currentTarget.parentElement?.classList.add("image-fallback")} />
                      : null}
                    <Clapperboard className="catalog-poster-fallback" size={28} />
                  </button>
                  <MoviePosterUploader
                    movieId={movie.id}
                    title={movie.title}
                    posterUrl={movie.posterUrl}
                    isAdmin={isAdmin}
                    onUploaded={(posterUrl) => updateMoviePoster(movie.id, posterUrl)}
                  />
                </div>
                <div className="catalog-card-copy">
                  <span className={`movie-status ${movie.status === "Now Showing" ? "showing" : ""}`}>{movie.status}</span>
                  <h2>{movie.title}</h2>
                  <p>{movie.genre} · {movie.duration} min · {movie.rating}</p>
                  <button className="catalog-details-button" onClick={() => setSelectedMovie(movie)}>View details</button>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <div className="catalog-empty"><h2>No movies match those filters</h2><p>Try a different title, genre, or availability.</p><button onClick={() => { setSearch(""); setGenre("All genres"); setStatus(""); }}>Clear filters</button></div>
        )}
      </section>

      {selectedMovie && (
        <div className="movie-detail-backdrop" role="presentation" onMouseDown={(event) => {
          if (event.target === event.currentTarget) setSelectedMovie(null);
        }}>
          <section className="movie-detail-modal" role="dialog" aria-modal="true" aria-labelledby="selected-movie-title">
            <button className="movie-detail-close" aria-label="Close movie details" onClick={() => setSelectedMovie(null)}><X size={20} /></button>
            <div className="movie-detail-poster-frame">
              {selectedMovie.posterUrl
                ? <img className="movie-detail-poster" src={selectedMovie.posterUrl} alt="" />
                : <Clapperboard className="catalog-poster-fallback" size={36} />}
              <MoviePosterUploader
                movieId={selectedMovie.id}
                title={selectedMovie.title}
                posterUrl={selectedMovie.posterUrl}
                isAdmin={isAdmin}
                onUploaded={(posterUrl) => updateMoviePoster(selectedMovie.id, posterUrl)}
              />
            </div>
            <div className="movie-detail-copy">
              <span className="movie-status showing">{selectedMovie.status}</span>
              <h2 id="selected-movie-title">{selectedMovie.title}</h2>
              <p className="movie-detail-meta">{selectedMovie.genre} · {selectedMovie.duration} min · {selectedMovie.rating}</p>
              <p>{selectedMovie.description}</p>
              <div className="movie-detail-actions">
                {selectedMovie.status === "Now Showing" && (
                  <Link href={`/tickets?movie=${encodeURIComponent(selectedMovie.id)}`}>Book tickets</Link>
                )}
                <Link href="/cinemas">Find a cinema</Link>
              </div>
            </div>
          </section>
        </div>
      )}
    </main>
  );
}
