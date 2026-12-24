"use client";

import { useEffect, useRef, useState } from "react";
import type { MapAdapter } from "@/lib/map/adapter";
import { sound } from "@/lib/sound";
import { readHud, useStore } from "@/lib/store";
import { t } from "@/lib/strings";

export const MAPS_KEY = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY ?? "";

/** Owns the single map and the render loop. Stays mounted for the whole visit. */
export function MapStage() {
  const host = useRef<HTMLDivElement>(null);
  const [map, setMap] = useState<MapAdapter | null>(null);
  const aboard = useStore((s) => s.phase === "flight" || s.phase === "arrived");
  const flying = useStore((s) => s.phase === "flight");
  const planning = useStore((s) => s.phase === "plan");
  const ready = useStore((s) => s.mapReady);
  const focus = useStore((s) => s.focus);
  const focusRange = useStore((s) => s.focusRange);
  const from = useStore((s) => s.draftFrom);
  const to = useStore((s) => s.draftTo);
  const via = useStore((s) => s.draftVia);

  useEffect(() => {
    let cancelled = false;
    let created: MapAdapter | undefined;
    const { pick, setMapFailed, setMapReady } = useStore.getState();
    const fail = () => {
      if (!cancelled) setMapFailed();
    };

    async function load() {
      const create = MAPS_KEY
        ? (await import("@/lib/map/google")).createGoogleMap(MAPS_KEY)
        : (await import("@/lib/map/demo")).createDemoMap;
      if (cancelled || !host.current) return;
      const adapter = await create(host.current, { onPick: pick, onError: fail, onReady: setMapReady });
      if (cancelled) return adapter.destroy();
      created = adapter;
      setMap(adapter);
    }
    load().catch(fail);

    return () => {
      cancelled = true;
      created?.destroy();
    };
  }, []);

  useEffect(() => {
    // Planning looks almost straight down, which makes a spot easy to tap.
    if (map && !aboard) map.overview(focus, planning ? focusRange : 3500, planning ? 15 : 55);
  }, [map, aboard, planning, focus, focusRange]);

  useEffect(() => {
    map?.drawRoute(planning ? { from, via, to } : { from: null, via: [], to: null }, {
      from: t.takeOff,
      to: t.landing,
      stop: t.stop,
      both: t.takeOffAndLanding,
    });
  }, [map, planning, from, via, to]);

  useEffect(() => {
    // Point the camera at the take-off spot, so that is what loads first.
    const sim = useStore.getState().sim;
    if (map && flying && !ready && sim) map.setPose(sim.pose());
  }, [map, flying, ready]);

  useEffect(() => {
    if (!map || !flying || !ready) return;
    let frame = 0;
    let previous = performance.now();
    let lastHud = 0;
    let wasBurning: boolean | null = null;

    const tick = (now: number) => {
      const { sim, setHud, finish } = useStore.getState();
      if (!sim) return;
      // A tab in the background pauses frames; do not jump ahead afterwards.
      sim.step(Math.min(0.1, (now - previous) / 1000));
      previous = now;
      map.setPose(sim.pose());
      document.documentElement.style.setProperty("--look", sim.yaw.toFixed(1));

      const burning = sim.burning;
      if (burning !== wasBurning || now - lastHud > 200) {
        if (burning !== wasBurning) sound.update(true, burning);
        wasBurning = burning;
        lastHud = now;
        setHud(readHud(sim));
      }
      if (sim.done) finish();
      else frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [map, flying, ready]);

  return (
    <div ref={host} className="absolute inset-0" />
  );
}
