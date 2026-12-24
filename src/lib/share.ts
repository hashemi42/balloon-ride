import { MAX_CRUISE, MAX_DISTANCE, MIN_CRUISE, MIN_DISTANCE } from "./flight";
import { routeMetres } from "./path";
import type { LatLngAlt, Route } from "./types";

export const MAX_MESSAGE = 200;
const MAX_LINK_STOPS = 12;

export interface SharedFlight {
  route: Route;
  message: string;
}

const pack = (p: LatLngAlt) => `${p.lat.toFixed(5)},${p.lng.toFixed(5)},${Math.round(p.alt)}`;

function unpack(value: string | null): LatLngAlt | null {
  const parts = value?.split(",") ?? [];
  if (parts.length !== 3 || parts.some((x) => x.trim() === "")) return null;
  const [lat, lng, alt] = parts.map(Number);
  if (![lat, lng, alt].every(Number.isFinite)) return null;
  if (Math.abs(lat) > 85 || Math.abs(lng) > 180 || alt < -500 || alt > 9000) return null;
  return { lat, lng, alt };
}

/**
 * The flight lives in the URL hash, so there is no database, and the personal
 * message never reaches the server or its logs.
 */
export function encodeFlight({ route, message }: SharedFlight): string {
  const q = new URLSearchParams({
    from: pack(route.from),
    to: pack(route.to),
    h: String(Math.round(route.cruise)),
  });
  if (route.via?.length) q.set("v", route.via.map(pack).join(";"));
  if (route.presetId) q.set("p", route.presetId);
  if (route.country) q.set("cc", route.country);
  const text = message.trim().slice(0, MAX_MESSAGE);
  if (text) q.set("m", text);
  return `#${q}`;
}

export function decodeFlight(hash: string): SharedFlight | null {
  const q = new URLSearchParams(hash.replace(/^#/, ""));
  const from = unpack(q.get("from"));
  const to = unpack(q.get("to"));
  if (!from || !to) return null;
  const stops = (q.get("v") ?? "").split(";").filter(Boolean).map(unpack);
  // One bad stop spoils the route; a link is not allowed to carry dozens either.
  if (stops.length > MAX_LINK_STOPS || stops.some((p) => !p)) return null;
  const via = stops as LatLngAlt[];
  const metres = routeMetres({ from, to, via });
  if (metres < MIN_DISTANCE || metres > MAX_DISTANCE) return null;
  const h = Number(q.get("h") ?? NaN);
  const country = q.get("cc") ?? "";
  return {
    route: {
      from,
      to,
      ...(via.length > 0 && { via }),
      cruise: Number.isFinite(h) ? Math.min(MAX_CRUISE, Math.max(MIN_CRUISE, h)) : 350,
      presetId: q.get("p") ?? undefined,
      country: /^[A-Z]{2}$/.test(country) ? country : undefined,
    },
    message: (q.get("m") ?? "").slice(0, MAX_MESSAGE),
  };
}
