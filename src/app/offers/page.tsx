import Link from "next/link";
import { ArrowRight, Gift, Ticket } from "lucide-react";
import SiteHeader from "@/app/components/site-header";

const offers = [
  { title: "Midweek movie night", detail: "Save 20% on standard tickets for Wednesday screenings.", tag: "WEDNESDAY · ONLINE", icon: Ticket },
  { title: "Bring a friend", detail: "Buy two standard tickets and get a small popcorn combo on us.", tag: "SELECT SHOWTIMES", icon: Gift },
  { title: "Student evenings", detail: "Show a valid student ID at the counter for a reduced ticket price.", tag: "MONDAY–THURSDAY", icon: Ticket },
];

export default function OffersPage() {
  return (
    <main className="public-page">
      <SiteHeader solid />
      <section className="public-page-heading">
        <span className="eyebrow">MORE MOVIE FOR LESS</span>
        <h1>Offers & special screenings</h1>
        <p>Check current CinemaHub deals before choosing your next show.</p>
      </section>
      <section className="offer-grid" aria-label="Current cinema offers">
        {offers.map(({ title, detail, tag, icon: Icon }) => (
          <article className="offer-card" key={title}>
            <div className="offer-icon"><Icon size={22} /></div>
            <span>{tag}</span>
            <h2>{title}</h2>
            <p>{detail}</p>
            <Link href="/movies">Browse movies <ArrowRight size={15} /></Link>
          </article>
        ))}
      </section>
    </main>
  );
}
