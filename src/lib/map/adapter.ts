import { distance } from "../geo";
import { buildPath } from "../path";
import type { LatLngAlt, Pose } from "../types";

export interface MapEvents {
  onPick(point: LatLngAlt): void;
  onError(): void;
  /** The first view has finished drawing. */
  onReady(): void;
}

/** A route while it is being chosen: either end may still be missing. */
export interface Draft {
  from: LatLngAlt | null;
  via: LatLngAlt[];
  to: LatLngAlt | null;
}

export interface Labels {
  from: string;
  to: string;
  stop: string;
  /** For a round trip, where one marker stands for both ends. */
  both: string;
}

export interface Mark {
  point: LatLngAlt;
  label: string;
}

/** Everything the app needs from a map, so the provider can be swapped. */
export interface MapAdapter {
  setPose(pose: Pose): void;
  /** Look at a place from outside, with the visitor free to move the map. */
  overview(center: LatLngAlt, range: number, tilt: number): void;
  /** Marks the chosen points and the line the balloon will follow between them. */
  drawRoute(draft: Draft, labels: Labels): void;
  destroy(): void;
}

export type CreateMap = (host: HTMLElement, events: MapEvents) => Promise<MapAdapter>;

/** What to draw for a draft: one marker per point and the flight line. */
export function sketch({ from, via, to }: Draft, labels: Labels) {
  const round = Boolean(from && to && distance(from, to) < 30);
  const marks: Mark[] = [];
  if (from) marks.push({ point: from, label: round ? labels.both : labels.from });
  via.forEach((point, i) => marks.push({ point, label: `${labels.stop} ${i + 1}` }));
  if (to && !round) marks.push({ point: to, label: labels.to });
  const stops = [from, ...via, to].filter((p): p is LatLngAlt => p !== null);
  const path = stops.length > 1 ? buildPath(stops) : null;
  return { marks, line: path && path.metres > 1 ? path.line : [] };
}
