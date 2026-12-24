export const EVENTS = [
  "flight_start",
  "flight_complete",
  "route_drawn",
  "link_copied",
  "link_opened",
  "gift_click",
] as const;

export type TrackEvent = (typeof EVENTS)[number];

/** Anonymous counters only: never pass a location, message or identifier. */
export function track(event: TrackEvent) {
  const body = JSON.stringify({ event });
  if (!navigator.sendBeacon?.("/api/track", body)) {
    void fetch("/api/track", { method: "POST", body, keepalive: true }).catch(() => {});
  }
}
