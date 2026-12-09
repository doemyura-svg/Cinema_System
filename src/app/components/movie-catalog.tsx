"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Clapperboard, Search } from "lucide-react";
import SiteHeader from "@/app/components/site-header";
import MoviePosterUploader from "@/app/components/movie-poster-uploader";
import MovieTrailerButton from "@/app/components/movie-trailer-button";

type Movie = {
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

const categories = [
  "All Movies",
  "Now Showing",
  "Coming Soon",
  "Action",
  "Adventure",
  "Animation",
  "Comedy",
  "Science Fiction",
  "Fantasy",
];

function matchesCategory(movie: Movie, category: string) {
  if (category === "All Movies") return true;
  if (category === "Now Showing" || category === "Coming Soon") return movie.status === category;
  const genres = movie.genre.toLowerCase();
  return category === "Science Fiction"
    ? genres.includes("sci-fi") || genres.includes("science fiction")
    : genres.includes(category.toLowerCase());
}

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
  const [category, setCategory] = useState(initialStatus || "All Movies");
  const [year, setYear] = useState("");
  const [minimumScore, setMinimumScore] = useState("");
  const [sort, setSort] = useState("popularity");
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
  const years = useMemo(() => [...new Set(movies
    .map((movie) => movie.releaseDate?.slice(0, 4))
    .filter((value): value is string => Boolean(value)))].sort((a, b) => Number(b) - Number(a)), [movies]);
  const filteredMovies = useMemo(() => {
    const query = search.trim().toLowerCase();
    return movies
      .filter((movie) => {
        const matchesSearch = !query || movie.title.toLowerCase().includes(query);
        const matchesGenre = genre === "All genres" || movie.genre.toLowerCase().includes(genre.toLowerCase());
        const matchesStatus = !status || status === "All movies" || movie.status === status;
        const matchesYear = !year || movie.releaseDate?.startsWith(year);
        const matchesScore = !minimumScore || (movie.score ?? 0) >= Number(minimumScore);
        return matchesSearch && matchesGenre && matchesStatus && matchesYear && matchesScore && matchesCategory(movie, category);
      })
      .sort((a, b) => sort === "newest"
        ? (b.releaseDate ?? "").localeCompare(a.releaseDate ?? "")
        : (b.popularity ?? b.score ?? 0) - (a.popularity ?? a.score ?? 0));
  }, [category, genre, minimumScore, movies, search, sort, status, year]);

  function updateMoviePoster(movieId: string, posterUrl: string) {
    setMovies((current) => current.map((movie) => movie.id === movieId ? { ...movie, posterUrl } : movie));
  }

  function clearFilters() {
    setSearch("");
    setGenre("All genres");
    setStatus("");
    setCategory("All Movies");
    setYear("");
    setMinimumScore("");
    setSort("popularity");
  }

  return (
    <main className="public-page movie-catalog-page">
      <SiteHeader solid />
      <section className="public-page-heading">
        <span className="eyebrow">THE CINEMAHUB COLLECTION</span>
        <h1>Find your next movie</h1>
        <p>Explore the latest releases, browse by genre, and watch a trailer before you book.</p>
      </section>
      <section className="catalog-section" aria-label="Movie catalogue">
        <div className="movie-category-tabs" role="group" aria-label="Movie categories">
          {categories.map((item) => (
            <button
              type="button"
              key={item}
              className={category === item ? "active" : ""}
              aria-pressed={category === item}
              onClick={() => {
                setCategory(item);
                setStatus(item === "Now Showing" || item === "Coming Soon" ? item : "");
              }}
            >
              {item}
            </button>
          ))}
        </div>
        <div className="catalog-toolbar">
          <label className="catalog-search">
            <Search size={17} />
            <span className="sr-only">Search movie titles</span>
            <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search movie title" />
          </label>
          <label className="catalog-filter">
            <span className="sr-only">Filter by genre</span>
            <select value={genre} onChange={(event) => setGenre(event.target.value)}>
              {genres.map((item) => <option key={item}>{item}</option>)}
            </select>
          </label>
          <label className="catalog-filter">
            <span className="sr-only">Filter by release year</span>
            <select value={year} onChange={(event) => setYear(event.target.value)}>
              <option value="">All years</option>
              {years.map((item) => <option key={item}>{item}</option>)}
            </select>
          </label>
          <label className="catalog-filter">
            <span className="sr-only">Filter by movie score</span>
            <select value={minimumScore} onChange={(event) => setMinimumScore(event.target.value)}>
              <option value="">Any score</option>
              <option value="9">9+ score</option>
              <option value="8">8+ score</option>
              <option value="7">7+ score</option>
              <option value="6">6+ score</option>
            </select>
          </label>
          <label className="catalog-filter">
            <span className="sr-only">Sort movies</span>
            <select value={sort} onChange={(event) => setSort(event.target.value)}>
              <option value="popularity">Most popular</option>
              <option value="newest">Newest releases</option>
            </select>
          </label>
        </div>
        <div className="catalog-results-heading">
          <span>{filteredMovies.length} {filteredMovies.length === 1 ? "movie" : "movies"}</span>
          <label className="catalog-filter">
            <span className="sr-only">Filter by screening status</span>
            <select
              value={status}
              onChange={(event) => {
                const nextStatus = event.target.value;
                setStatus(nextStatus);
                if (nextStatus) setCategory(nextStatus);
                else if (category === "Now Showing" || category === "Coming Soon") setCategory("All Movies");
              }}
            >
              <option value="">All statuses</option>
              <option>Now Showing</option>
              <option>Coming Soon</option>
            </select>
          </label>
        </div>
        {loading ? <p className="catalog-message">Loading movies…</p> : error ? (
          <p className="catalog-message error" role="alert">{error}</p>
        ) : filteredMovies.length ? (
          <div className="catalog-grid">
            {filteredMovies.map((movie) => (
              <article className="catalog-card" key={movie.id}>
                <div className="catalog-poster-frame">
                  <Link className="catalog-poster" href={`/movies/${encodeURIComponent(movie.id)}`} aria-label={`View ${movie.title} details`}>
                    {movie.posterUrl
                      ? <img src={movie.posterUrl} alt={`${movie.title} poster`} onError={(event) => {
                        event.currentTarget.hidden = true;
                        event.currentTarget.parentElement?.classList.add("image-fallback");
                      }} />
                      : null}
                    <Clapperboard className="catalog-poster-fallback" size={28} />
                  </Link>
                  <MoviePosterUploader
                    movieId={movie.id}
                    title={movie.title}
                    posterUrl={movie.posterUrl}
                    isAdmin={isAdmin}
                    onUploaded={(posterUrl) => updateMoviePoster(movie.id, posterUrl)}
                  />
                </div>
                <div className="catalog-card-copy">
                  <div className="catalog-card-status">
                    <span className={`movie-status${movie.status === "Now Showing" ? " showing" : ""}`}>{movie.status}</span>
                    <span className="movie-score">★ {movie.score?.toFixed(1) ?? "—"}</span>
                  </div>
                  <h2><Link href={`/movies/${encodeURIComponent(movie.id)}`}>{movie.title}</Link></h2>
                  <p>{movie.genre} · {movie.duration} min · {movie.rating}</p>
                  <div className="catalog-card-actions">
                    <Link className="catalog-details-button" href={`/movies/${encodeURIComponent(movie.id)}`}>View details</Link>
                    <MovieTrailerButton title={movie.title} trailerUrl={movie.trailerUrl} />
                  </div>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <div className="catalog-empty">
            <h2>No movies match those filters</h2>
            <p>Try a different title, year, score, or category.</p>
            <button type="button" onClick={clearFilters}>Clear filters</button>
          </div>
        )}
      </section>
    </main>
  );
}
