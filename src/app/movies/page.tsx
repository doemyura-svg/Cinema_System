import { cookies } from "next/headers";
import { connection } from "next/server";
import MovieCatalog from "@/app/components/movie-catalog";
import { getSessionUser } from "@/server/auth-store";

export const instant = false;

type MoviesPageProps = {
  searchParams: Promise<{ search?: string | string[]; status?: string | string[] }>;
};

export default async function MoviesPage({ searchParams }: MoviesPageProps) {
  await connection();
  const params = await searchParams;
  const search = Array.isArray(params.search) ? params.search[0] ?? "" : params.search ?? "";
  const status = Array.isArray(params.status) ? params.status[0] ?? "" : params.status ?? "";
  const cookieStore = await cookies();
  const isAdmin = getSessionUser(cookieStore.get("cinemahub_session")?.value)?.role === "Admin";
  return <MovieCatalog initialSearch={search} initialStatus={status} isAdmin={isAdmin} />;
}
