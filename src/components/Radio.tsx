"use client";

import { Pause, Play, SkipForward } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { useStore } from "@/lib/store";
import { t } from "@/lib/strings";
import type { Route, Station } from "@/lib/types";
import { IconButton } from "./ui";

/** Seconds for the first station to rise as the flight begins, and for later ones. */
const FIRST_FADE = 12;
const NEXT_FADE = 2;

export function Radio({ route }: { route: Route }) {
  const audio = useRef<HTMLAudioElement>(null);
  const failures = useRef(0);
  const [stations, setStations] = useState<Station[] | null>(null);
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const volume = useStore((s) => (s.radioMuted ? 0 : s.radioVolume));
  const aloft = useStore((s) => s.mapReady);
  /** 0 to 1: how far the current station has faded in. */
  const fade = useRef(0);
  const fadeSeconds = useRef(FIRST_FADE);
  const level = useRef(volume);
  /** Counts station changes, so each one starts its own fade. */
  const [turn, setTurn] = useState(0);

  const tune = useCallback((list: Station[], i: number, seconds = NEXT_FADE) => {
    const el = audio.current;
    if (!el || !list[i]) return;
    setIndex(i);
    // Every station starts silent and rises, so nothing ever blares in.
    fade.current = 0;
    fadeSeconds.current = seconds;
    setTurn((n) => n + 1);
    el.volume = 0;
    el.src = list[i].url;
    // Rejects when the browser wants another click, or when the stream is
    // dead; the button then shows "play", and onError handles dead streams.
    el.play().catch(() => setPlaying(false));
  }, []);

  useEffect(() => {
    const abort = new AbortController();
    const el = audio.current;
    const query = new URLSearchParams({
      lat: route.from.lat.toFixed(1),
      lng: route.from.lng.toFixed(1),
      ...(route.country && { country: route.country }),
    });
    fetch(`/api/radio?${query}`, { signal: abort.signal })
      .then((r) => (r.ok ? r.json() : { stations: [] }))
      .then(({ stations: list }: { stations: Station[] }) => {
        setStations(list);
        tune(list, 0, FIRST_FADE);
      })
      .catch(() => {
        if (!abort.signal.aborted) setStations([]);
      });
    return () => {
      abort.abort();
      el?.pause();
      el?.removeAttribute("src");
    };
  }, [route, tune]);

  useEffect(() => {
    level.current = volume;
    if (audio.current) audio.current.volume = volume * fade.current ** 2;
  }, [volume]);

  // The music rises gently once the balloon is in the air.
  useEffect(() => {
    if (!playing || !aloft) return;
    let frame = 0;
    let last = performance.now();
    const rise = (now: number) => {
      fade.current = Math.min(1, fade.current + (now - last) / 1000 / fadeSeconds.current);
      last = now;
      // Squared, because loudness is heard on a curve, not a straight line.
      if (audio.current) audio.current.volume = level.current * fade.current ** 2;
      if (fade.current < 1) frame = requestAnimationFrame(rise);
    };
    frame = requestAnimationFrame(rise);
    return () => cancelAnimationFrame(frame);
  }, [playing, aloft, turn]);

  const station = stations?.[index];
  const next = () => stations?.length && tune(stations, (index + 1) % stations.length);

  return (
    <div className="glass flex min-w-0 flex-1 items-center rounded-full p-1 sm:flex-none">
      <audio
        ref={audio}
        preload="none"
        onPlaying={() => {
          failures.current = 0;
          setPlaying(true);
        }}
        onPause={() => setPlaying(false)}
        onError={() => {
          setPlaying(false);
          // Skip dead streams, but stop after one full round.
          if (!stations?.length || ++failures.current >= stations.length) return;
          next();
        }}
      />
      <IconButton
        label={playing ? t.radioPause : t.radioPlay}
        disabled={!station}
        className="size-10"
        onClick={() => {
          if (playing) audio.current?.pause();
          else if (stations) {
            failures.current = 0;
            tune(stations, index);
          }
        }}
      >
        {playing ? <Pause size={18} /> : <Play size={18} />}
      </IconButton>
      <div className="min-w-0 flex-1 px-1 sm:w-36 sm:flex-none">
        <p className="text-[10px] font-semibold tracking-[0.14em] text-white/60 uppercase">{t.radio}</p>
        <p className="flex items-center gap-2 text-sm font-medium" title={station?.name}>
          {/* Shows where the sound comes from; it moves only while music plays. */}
          <span aria-hidden className={`eq ${playing && volume > 0 ? "eq-on" : ""}`}>
            <i />
            <i />
            <i />
            <i />
          </span>
          <span dir="auto" className="truncate">
            {station?.name ?? (stations ? t.radioNone : t.radioLoading)}
          </span>
        </p>
      </div>
      <IconButton
        label={t.radioNext}
        disabled={!stations || stations.length < 2}
        className="size-10"
        onClick={() => {
          failures.current = 0;
          next();
        }}
      >
        <SkipForward size={18} />
      </IconButton>
    </div>
  );
}
