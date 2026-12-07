import Link from "next/link";
import { ArrowRight, MapPin } from "lucide-react";
import SiteHeader from "@/app/components/site-header";

const cinema = {
  name: "CinemaHub Sen Sok",
  address: "Sen Sok, Phnom Penh, Cambodia",
  mapsUrl: "https://maps.app.goo.gl/dge7D7F4sDKKw1GXA",
};

export default function CinemasPage() {
  return (
    <main className="public-page">
      <SiteHeader solid />
      <section className="public-page-heading">
        <span className="eyebrow">YOUR LOCAL CINEMAHUB</span>
        <h1>Find a cinema</h1>
        <p>Choose a location to see its facilities and plan your visit.</p>
      </section>
      <section className="cinema-grid" aria-label="Cinema locations">
        <article className="cinema-card">
          <div className="cinema-map-art"><MapPin size={28} /><span>{cinema.name}</span></div>
          <div className="cinema-card-copy">
            <span className="eyebrow">OUR LOCATION</span>
            <h2>{cinema.name}</h2>
            <p><MapPin size={15} />{cinema.address}</p>
            <div className="cinema-card-actions">
              <a href={cinema.mapsUrl} target="_blank" rel="noreferrer">Open in Google Maps</a>
              <Link href="/tickets">Book tickets <ArrowRight size={15} /></Link>
            </div>
          </div>
        </article>
      </section>
    </main>
  );
}
