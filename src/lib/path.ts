import { bearing, distance, type Point } from "./geo";
import type { LatLngAlt, Route } from "./types";

const M_PER_DEG = 111_320;
/** Spacing of the points the curve is stored as, in metres. */
const STEP = 40;
/** How far ahead the basket faces. Longer makes turns gentler. */
const LOOK_AHEAD = 140;

type XY = [number, number];

export interface FlightPath {
  /** Length of the whole flight over the ground, in metres. */
  metres: number;
  /** Where the balloon is after this many metres. */
  at(metres: number): Point;
  /** Which way the basket faces after this many metres, 0–360. */
  heading(metres: number): number;
  /** The curve as a line, for drawing on the map. */
  line: Point[];
}

/** A point on the centripetal Catmull-Rom curve between p1 and p2. */
function curve(p0: XY, p1: XY, p2: XY, p3: XY, u: number): XY {
  const knot = (a: XY, b: XY) => Math.max(1e-6, Math.sqrt(Math.hypot(b[0] - a[0], b[1] - a[1])));
  const t1 = knot(p0, p1);
  const t2 = t1 + knot(p1, p2);
  const t3 = t2 + knot(p2, p3);
  const t = t1 + (t2 - t1) * u;
  const mix = (a: XY, b: XY, ta: number, tb: number): XY => {
    const k = (t - ta) / (tb - ta);
    return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
  };
  const a1 = mix(p0, p1, 0, t1);
  const a2 = mix(p1, p2, t1, t2);
  const a3 = mix(p2, p3, t2, t3);
  return mix(mix(a1, a2, 0, t2), mix(a2, a3, t1, t3), t1, t2);
}

/**
 * A smooth line through every stop, so the balloon sweeps round a landmark
 * instead of turning on the spot. Two stops give a straight line.
 */
export function buildPath(stops: Point[]): FlightPath {
  const origin = stops[0];
  const east = M_PER_DEG * Math.cos((origin.lat * Math.PI) / 180);
  const flat = (p: Point): XY => [(p.lng - origin.lng) * east, (p.lat - origin.lat) * M_PER_DEG];
  const round = ([x, y]: XY): Point => ({ lat: origin.lat + y / M_PER_DEG, lng: origin.lng + x / east });

  // Two stops on the same spot would leave the curve without a direction.
  const xy = stops.filter((p, i) => i === 0 || distance(p, stops[i - 1]) > 1).map(flat);
  const samples: XY[] = [xy[0]];
  if (xy.length > 1) {
    const mirror = (a: XY, b: XY): XY => [2 * a[0] - b[0], 2 * a[1] - b[1]];
    const all = [mirror(xy[0], xy[1]), ...xy, mirror(xy[xy.length - 1], xy[xy.length - 2])];
    for (let i = 0; i + 3 < all.length; i++) {
      const [p0, p1, p2, p3] = [all[i], all[i + 1], all[i + 2], all[i + 3]];
      const pieces = Math.max(1, Math.ceil(Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) / STEP));
      for (let j = 1; j <= pieces; j++) samples.push(curve(p0, p1, p2, p3, j / pieces));
    }
  }

  const along = [0];
  for (let i = 1; i < samples.length; i++) {
    along.push(along[i - 1] + Math.hypot(samples[i][0] - samples[i - 1][0], samples[i][1] - samples[i - 1][1]));
  }
  const metres = along[along.length - 1];

  const at = (m: number): Point => {
    if (m <= 0 || samples.length < 2) return round(samples[0]);
    if (m >= metres) return round(samples[samples.length - 1]);
    let [low, high] = [0, along.length - 1];
    while (high - low > 1) {
      const mid = (low + high) >> 1;
      if (along[mid] <= m) low = mid;
      else high = mid;
    }
    const k = (m - along[low]) / (along[high] - along[low] || 1);
    const [a, b] = [samples[low], samples[high]];
    return round([a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]);
  };

  const look = Math.min(LOOK_AHEAD, metres / 2);
  return {
    metres,
    at,
    heading(m) {
      // Near the landing there is nothing ahead to face, so keep the last direction.
      const here = Math.min(Math.max(0, m), metres - look);
      return look > 0 ? bearing(at(here), at(here + look)) : 0;
    },
    line: samples.map(round),
  };
}

/** Take-off, the places to pass on the way, and the landing, in flying order. */
export const routeStops = (route: Pick<Route, "from" | "to" | "via">): LatLngAlt[] => [
  route.from,
  ...(route.via ?? []),
  route.to,
];

export const routePath = (route: Pick<Route, "from" | "to" | "via">) => buildPath(routeStops(route));

export const routeMetres = (route: Pick<Route, "from" | "to" | "via">) => routePath(route).metres;
