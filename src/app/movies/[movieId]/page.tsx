import Link from "next/link";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { ArrowLeft, CalendarDays, Clapperboard, Clock3, Star, Ticket } from "lucide-react";
import SiteHeader from "@/app/components/site-header";
import MovieTrailerButton from "@/app/components/movie-trailer-button";
import { getAdminStore } from "@/server/admin-store";

export const instant = false;

export default async function MovieDetailsPage({
  params,
}: {
  params: Promise<{ movieId: string }>;
}) {
  await connection();
  const { movieId } = await params;
  const movies = getAdminStore().movies ?? [];
  const movie = movies.find((item) => item.id === movieId);
  if (!movie) notFound();

  const relatedMovies = movies
    .filter((item) => item.id !== movie.id && item.genre.split("/").some((genre) => movie.genre.includes(genre.trim())))
    .slice(0, 4);
  const releaseDate = movie.releaseDate
    ? new Intl.DateTimeFormat("en", { dateStyle: "long", timeZone: "UTC" }).format(new Date(`${movie.releaseDate}T00:00:00Z`))
    : "Release date not listed";

  return (
    <main className="public-page movie-details-page">
      <SiteHeader solid />
      <section className="movie-detail-hero">
        {movie.posterUrl && <img className="movie-detail-backdrop-image" src={movie.posterUrl} alt="" />}
        <div className="movie-detail-hero-shade" />
        <div className="movie-detail-hero-content">
          <Link className="movie-back-link" href="/movies"><ArrowLeft size={16} /> All movies</Link>
          <div className="movie-detail-feature">
            <div className="movie-detail-poster-wrap">
              {movie.posterUrl
                ? <img src={movie.posterUrl} alt={`${movie.title} poster`} />
                : <Clapperboard size={38} />}
            </div>
            <div className="movie-detail-main-copy">
              <span className={`movie-status${movie.status === "Now Showing" ? " showing" : ""}`}>{movie.status}</span>
              <h1>{movie.title}</h1>
              <div className="movie-detail-score"><Star size={16} fill="currentColor" /> {movie.score?.toFixed(1) ?? "Not rated"} <span>·</span> {movie.rating}</div>
              <div className="movie-detail-facts">
                <span><Clapperboard size={15} /> {movie.genre}</span>
                <span><Clock3 size={15} /> {movie.duration} min</span>
                <span><CalendarDays size={15} /> {releaseDate}</span>
              </div>
              <p>{movie.description}</p>
              <div className="movie-detail-actions">
                <MovieTrailerButton title={movie.title} trailerUrl={movie.trailerUrl} />
                {movie.status === "Now Showing" ? (
                  <Link className="movie-book-button" href={`/tickets?movie=${encodeURIComponent(movie.id)}`}>
                    <Ticket size={17} /> Book tickets
                  </Link>
                ) : (
                  <span className="movie-coming-soon-note">Tickets available when this movie starts showing</span>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>
      <section className="movie-detail-information">
        <div>
          <span className="eyebrow">ABOUT THE MOVIE</span>
          <h2>Behind the story</h2>
          <p>{movie.description}</p>
        </div>
        <dl className="movie-credits">
          <div><dt>Director</dt><dd>{movie.director || "Not listed"}</dd></div>
          <div><dt>Cast</dt><dd>{movie.cast?.join(", ") || "Not listed"}</dd></div>
          <div><dt>Genre</dt><dd>{movie.genre}</dd></div>
          <div><dt>Age rating</dt><dd>{movie.rating}</dd></div>
          <div><dt>Release date</dt><dd>{releaseDate}</dd></div>
        </dl>
      </section>
      {relatedMovies.length > 0 && (
        <section className="movie-related-section">
          <div className="section-heading">
            <div><span className="eyebrow">MORE TO EXPLORE</span><h2>Related movies</h2></div>
          </div>
          <div className="movie-related-grid">
            {relatedMovies.map((related) => (
              <Link className="movie-related-card" href={`/movies/${encodeURIComponent(related.id)}`} key={related.id}>
                {related.posterUrl
                  ? <img src={related.posterUrl} alt="" />
                  : <Clapperboard size={24} />}
                <span><strong>{related.title}</strong><small>{related.genre} · {related.duration} min</small></span>
              </Link>
            ))}
          </div>
        </section>
      )}
    </main>
  );
}
