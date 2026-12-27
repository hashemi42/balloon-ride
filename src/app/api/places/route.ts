import type { NextRequest } from "next/server";
import type { Place } from "@/lib/types";

/**
 * Place search and place names, through Photon: a free geocoder built on
 * OpenStreetMap data. It asks for fair use, so the planner waits while the
 * visitor types and answers are cached. Swap in a paid geocoder if this grows.
 */
const PHOTON = "https://photon.komoot.io";

interface Feature {
  geometry?: { coordinates?: [number, number] };
  properties?: Record<string, string | undefined>;
}

function toPlace({ geometry, properties: p = {} }: Feature): Place | null {
  const [lng, lat] = geometry?.coordinates ?? [];
  if (typeof lat !== "number" || typeof lng !== "number") return null;
  const street = [p.street, p.housenumber].filter(Boolean).join(" ");
  const label = p.name || street || p.district || p.city || p.county || p.state || p.country;
  if (!label) return null;
  const detail = [...new Set([p.city ?? p.county, p.state, p.country])]
    .filter((part) => part && part !== label)
    .join(", ");
  const country = p.countrycode?.toUpperCase();
  return {
    label: label.slice(0, 80),
    detail: detail.slice(0, 80),
    lat,
    lng,
    country: country && /^[A-Z]{2}$/.test(country) ? country : undefined,
    // A place that is itself a city has no `city` of its own.
    city: (p.city ?? (p.type === "city" ? p.name : undefined) ?? p.county)?.slice(0, 60),
  };
}

async function ask(path: string, params: Record<string, string>): Promise<Place[]> {
  try {
    const response = await fetch(`${PHOTON}${path}?${new URLSearchParams({ lang: "en", ...params })}`, {
      headers: { "User-Agent": "BalloonRide/0.1" },
      signal: AbortSignal.timeout(4000),
      next: { revalidate: 86_400 },
    });
    if (!response.ok) return [];
    const data = (await response.json()) as { features?: Feature[] };
    return (data.features ?? []).map(toPlace).filter((place) => place !== null);
  } catch {
    return [];
  }
}

const coordinate = (value: string | null, limit: number) => {
  const n = value === null || value.trim() === "" ? NaN : Number(value);
  return Math.abs(n) <= limit ? n : null;
};

export async function GET(request: NextRequest) {
  const q = request.nextUrl.searchParams;
  const lat = coordinate(q.get("lat"), 90);
  const lng = coordinate(q.get("lng"), 180);
  const text = q.get("q")?.trim() ?? "";

  if (text) {
    if (text.length < 2 || text.length > 80) return Response.json({ places: [] });
    // Places near where the visitor is already looking come first.
    const near: Record<string, string> =
      lat !== null && lng !== null ? { lat: lat.toFixed(2), lon: lng.toFixed(2) } : {};
    const found = await ask("/api/", { q: text, limit: "8", ...near });
    const seen = new Set<string>();
    const places = found.filter((place) => {
      const key = `${place.label}|${place.detail}`;
      return !seen.has(key) && seen.add(key);
    });
    return Response.json({ places: places.slice(0, 5) });
  }

  if (lat === null || lng === null) {
    return Response.json({ error: "Send q, or lat and lng." }, { status: 400 });
  }
  // About 11 m of precision: enough for a name, and it lets answers be shared.
  const [place] = await ask("/reverse", { lat: lat.toFixed(4), lon: lng.toFixed(4) });
  return Response.json({ place: place ?? null });
}
