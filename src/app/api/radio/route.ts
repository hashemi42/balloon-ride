import type { NextRequest } from "next/server";
import { distance } from "@/lib/geo";
import type { Station } from "@/lib/types";

/**
 * Finds stations near a point through Radio Browser, a free community
 * directory. It lists stations only; broadcast rights stay with each station.
 */
const SERVERS = ["de1", "fi1", "all"].map((s) => `https://${s}.api.radio-browser.info`);
const WANTED = 8;

interface RawStation {
  stationuuid?: string;
  name?: string;
  url_resolved?: string;
  state?: string;
  country?: string;
  hls?: number;
  geo_lat?: number | null;
  geo_long?: number | null;
}

async function search(params: Record<string, string>): Promise<RawStation[]> {
  const query = new URLSearchParams({
    hidebroken: "true",
    is_https: "true",
    order: "clickcount",
    reverse: "true",
    limit: "60",
    ...params,
  });
  for (const server of SERVERS) {
    try {
      const response = await fetch(`${server}/json/stations/search?${query}`, {
        headers: { "User-Agent": "BalloonRide/0.1" },
        signal: AbortSignal.timeout(5000),
        next: { revalidate: 3600 },
      });
      if (!response.ok) continue;
      const data: unknown = await response.json();
      if (Array.isArray(data)) return data as RawStation[];
    } catch {
      // Try the next server.
    }
  }
  return [];
}

export async function GET(request: NextRequest) {
  const q = request.nextUrl.searchParams;
  const lat = q.has("lat") ? Number(q.get("lat")) : NaN;
  const lng = q.has("lng") ? Number(q.get("lng")) : NaN;
  if (!(Math.abs(lat) <= 90 && Math.abs(lng) <= 180)) {
    return Response.json({ error: "lat and lng are required" }, { status: 400 });
  }
  const country = /^[A-Z]{2}$/.test(q.get("country") ?? "") ? q.get("country")! : null;

  const found = new Map<string, Station>();
  const add = (list: RawStation[], maxMetres?: number) => {
    for (const s of list) {
      if (found.size >= WANTED) return;
      if (!s.stationuuid || !s.name || !s.url_resolved?.startsWith("https://")) continue;
      // Only Safari plays HLS without an extra library.
      if (s.hls) continue;
      if (maxMetres !== undefined) {
        if (s.geo_lat == null || s.geo_long == null) continue;
        if (distance({ lat, lng }, { lat: s.geo_lat, lng: s.geo_long }) > maxMetres) continue;
      }
      found.set(s.stationuuid, {
        id: s.stationuuid,
        name: s.name.trim().slice(0, 80),
        url: s.url_resolved,
        place: (s.state || s.country || "").slice(0, 60),
      });
    }
  };

  // Nearest first, then wider, then the whole country when we know it.
  for (const km of [40, 250]) {
    if (found.size >= 3) break;
    add(
      await search({
        geo_lat: lat.toFixed(1),
        geo_long: lng.toFixed(1),
        geo_distance: String(km * 1000),
      }),
      (km + 10) * 1000,
    );
  }
  if (found.size < 3 && country) add(await search({ countrycode: country }));

  return Response.json({ stations: [...found.values()] });
}
