import { connection } from "next/server";
import { cookies } from "next/headers";
import Link from "next/link";
import { ArrowRight, Clapperboard, Ticket } from "lucide-react";
import SiteHeader from "@/app/components/site-header";
import { getAdminStore } from "@/server/admin-store";
import { getSessionUser } from "@/server/auth-store";
import MoviePosterUploader from "@/app/components/movie-poster-uploader";
import MovieTrailerButton from "@/app/components/movie-trailer-button";

export const instant = false;

export default async function Home() {
  await connection();
  const cookieStore = await cookies();
  const isAdmin = getSessionUser(cookieStore.get("cinemahub_session")?.value)?.role === "Admin";
  const movies = (getAdminStore().movies ?? []).filter((movie) => movie.status === "Now Showing");
  const featuredMovie = movies[0];
  return (
    <main>
      <SiteHeader />

      <section className="hero">
        <div className="hero-bg" />
        {featuredMovie ? (
          <div className="hero-content">
            <div className="now-pill"><span /> NOW SHOWING</div>
            <h1>{featuredMovie.title}</h1>
            <div className="meta-row">
              <span>{featuredMovie.duration} min</span><span className="dot" /><span>{featuredMovie.genre}</span><span className="dot" /><span className="age">{featuredMovie.rating}</span>
            </div>
            <p>{featuredMovie.description}</p>
            <div className="hero-actions">
              <Link href={`/movies/${encodeURIComponent(featuredMovie.id)}`} className="primary-button"><Ticket size={18} /> View movie</Link>
              <MovieTrailerButton title={featuredMovie.title} trailerUrl={featuredMovie.trailerUrl} className="hero-trailer-trigger" />
            </div>
          </div>
        ) : (
          <div className="hero-content"><div className="now-pill">CINEMAHUB</div><h1>Stories<br /><em>on the big screen</em></h1><p>Our next screenings are being prepared. Check back soon or browse the full catalogue.</p><Link href="/movies" className="primary-button">Browse movies <ArrowRight size={17} /></Link></div>
        )}
      </section>

      <section className="movie-section" id="movies">
        <div className="section-heading">
          <div>
            <span className="eyebrow">EXPLORE</span>
            <h2>Now Showing</h2>
          </div>
        </div>
        {movies.length ? <div className="movie-grid">
          {movies.slice(0, 4).map((movie) => (
            <article className="movie-card" key={movie.id}>
              <div className="poster">
                <Link href={`/movies/${encodeURIComponent(movie.id)}`} className="poster-link" aria-label={`View ${movie.title} details`}>
                  {movie.posterUrl ? <img src={movie.posterUrl} alt={`${movie.title} poster`} /> : <Clapperboard className="catalog-poster-fallback" size={28} />}
                  <div className="poster-overlay"><span>View details</span></div>
                </Link>
                <MoviePosterUploader movieId={movie.id} title={movie.title} posterUrl={movie.posterUrl} isAdmin={isAdmin} />
              </div>
              <Link href={`/movies/${encodeURIComponent(movie.id)}`} className="movie-card-title"><h3>{movie.title}</h3></Link>
              <div className="movie-meta"><span>{movie.genre}</span><span>{movie.duration} min</span></div>
              <MovieTrailerButton title={movie.title} trailerUrl={movie.trailerUrl} />
            </article>
          ))}
        </div> : <p className="catalog-message">There are no movies showing right now.</p>}
      </section>
    </main>
  );
}
