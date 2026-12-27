"use client";

import { ArrowLeft, ArrowUpDown, CircleDot, Flag, MapPin, Plus, Search, Undo2, X } from "lucide-react";
import { useEffect, useId, useState } from "react";
import { flightSeconds, MAX_DISTANCE, MAX_STOPS, MIN_DISTANCE } from "@/lib/flight";
import { distance } from "@/lib/geo";
import { routeMetres } from "@/lib/path";
import { CITIES } from "@/lib/presets";
import { type End, pointKey, useStore } from "@/lib/store";
import { formatNumber, t } from "@/lib/strings";
import { flightData, track } from "@/lib/track";
import type { LatLngAlt, Place } from "@/lib/types";
import { IconButton, Primary } from "./ui";

/** Looks up a readable name for a point the visitor tapped. */
function usePlaceName(point: LatLngAlt | null) {
  const known = useStore((s) => (point ? pointKey(point) in s.draftNames : true));
  useEffect(() => {
    if (!point || known) return;
    const abort = new AbortController();
    fetch(`/api/places?lat=${point.lat.toFixed(4)}&lng=${point.lng.toFixed(4)}`, { signal: abort.signal })
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { place?: Place | null } | null) => {
        const place = data?.place;
        if (!place) return;
        const city = place.city ?? place.detail.split(", ")[0];
        const name = city && city !== place.label ? `${place.label}, ${city}` : place.label;
        useStore.getState().nameDraft(point, name, place.country, place.city);
      })
      .catch(() => {
        // No name is fine: the row shows the coordinates instead.
      });
    return () => abort.abort();
  }, [point, known]);
}

/** Search as you type. Picking a result moves the map there. */
function PlaceSearch(props: { near: LatLngAlt; onGo(place: Place): void; onOpen(open: boolean): void }) {
  const { near, onGo, onOpen } = props;
  const listId = useId();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Place[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [cursor, setCursor] = useState(0);
  /** The result just chosen: its name sits in the box and must not search again. */
  const [chosen, setChosen] = useState("");

  useEffect(() => {
    const text = query.trim();
    if (text.length < 2 || query === chosen) return;
    const abort = new AbortController();
    // Wait for a pause in typing: the search service asks for fair use.
    const timer = setTimeout(() => {
      const params = new URLSearchParams({ q: text, lat: near.lat.toFixed(2), lng: near.lng.toFixed(2) });
      fetch(`/api/places?${params}`, { signal: abort.signal })
        .then((r) => (r.ok ? r.json() : { places: [] }))
        .then((data: { places?: Place[] }) => {
          setResults(data.places ?? []);
          setCursor(0);
          setBusy(false);
        })
        .catch(() => {
          if (!abort.signal.aborted) {
            setResults([]);
            setBusy(false);
          }
        });
    }, 350);
    return () => {
      clearTimeout(timer);
      abort.abort();
    };
  }, [query, chosen, near.lat, near.lng]);

  const type = (value: string) => {
    setQuery(value);
    setChosen("");
    const searching = value.trim().length >= 2;
    setBusy(searching);
    if (!searching) setResults(null);
  };
  const go = (place: Place) => {
    setQuery(place.label);
    setChosen(place.label);
    setResults(null);
    setBusy(false);
    onGo(place);
  };
  const open = results !== null && query.trim().length >= 2;
  const listed = open || busy;
  useEffect(() => onOpen(listed), [listed, onOpen]);

  return (
    <div>
      <div className="relative">
        <Search aria-hidden size={18} className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-white/60" />
        <input
          type="search"
          role="combobox"
          aria-label={t.searchPlaces}
          aria-expanded={open}
          aria-controls={listId}
          aria-autocomplete="list"
          autoComplete="off"
          enterKeyHint="search"
          placeholder={t.searchPlaces}
          value={query}
          onChange={(e) => type(e.target.value)}
          onKeyDown={(e) => {
            if (!results?.length) return;
            if (e.key === "ArrowDown" || e.key === "ArrowUp") {
              e.preventDefault();
              const step = e.key === "ArrowDown" ? 1 : -1;
              setCursor((cursor + step + results.length) % results.length);
            } else if (e.key === "Enter") {
              e.preventDefault();
              go(results[cursor]);
            } else if (e.key === "Escape") {
              setResults(null);
            }
          }}
          className="h-12 w-full rounded-full border border-white/20 bg-white/10 ps-11 pe-4 text-base text-white placeholder:text-white/60 [&::-webkit-search-cancel-button]:hidden"
        />
      </div>
      <p role="status" className="sr-only">
        {busy ? t.searching : open && !results.length ? t.noPlaces : ""}
      </p>
      {listed && (
        <div className="mt-2">
          <ul id={listId} role="listbox" aria-label={t.searchPlaces}>
            {results?.map((place, i) => (
              <li key={`${place.lat},${place.lng}`} role="option" aria-selected={i === cursor}>
                <button
                  type="button"
                  tabIndex={-1}
                  onClick={() => go(place)}
                  onPointerMove={() => setCursor(i)}
                  className={`block min-h-12 w-full rounded-2xl px-4 py-1.5 text-start ${i === cursor ? "bg-white/10" : ""}`}
                >
                  <span className="block truncate font-medium">{place.label}</span>
                  <span className="block truncate text-sm text-white/65">{place.detail}</span>
                </button>
              </li>
            ))}
          </ul>
          {busy && !results?.length && <p className="px-4 py-3 text-sm text-white/70">{t.searching}</p>}
          {open && !busy && !results.length && <p className="px-4 py-3 text-sm text-white/70">{t.noPlaces}</p>}
          <p className="px-4 pt-1 text-[11px] text-white/50">{t.osm}</p>
        </div>
      )}
    </div>
  );
}

/** One point of the route: tap the row, then tap the map. */
function PointRow({ end }: { end: End }) {
  const point = useStore((s) => (end === "from" ? s.draftFrom : end === "to" ? s.draftTo : s.draftVia[end]) ?? null);
  const name = useStore((s) => (point ? s.draftNames[pointKey(point)] : undefined));
  const active = useStore((s) => s.draftActive === end);
  const { setDraftActive, clearPoint } = useStore();
  usePlaceName(point);
  const Icon = end === "from" ? CircleDot : end === "to" ? Flag : MapPin;
  const title = end === "from" ? t.takeOff : end === "to" ? t.landing : `${t.stop} ${end + 1}`;
  const value = point
    ? (name ?? `${point.lat.toFixed(4)}, ${point.lng.toFixed(4)}`)
    : active
      ? t.tapToSet
      : t.notSet;

  return (
    <div
      className={`flex items-center rounded-2xl border transition-colors ${active ? "border-flame bg-flame/15" : "border-transparent hover:bg-white/5"}`}
    >
      <button
        type="button"
        aria-pressed={active}
        aria-label={`${title}: ${value}`}
        onClick={() => setDraftActive(end)}
        className="flex min-h-12 min-w-0 flex-1 items-center gap-3 rounded-2xl px-3 text-start sm:min-h-14"
      >
        <Icon aria-hidden size={20} className={`shrink-0 ${point ? "text-flame" : "text-white/60"}`} />
        <span className="min-w-0">
          <span className="block text-[10px] font-semibold tracking-[0.14em] text-white/65 uppercase">{title}</span>
          <span dir="auto" className={`block truncate ${point ? "font-medium" : "text-white/70"}`}>
            {value}
          </span>
        </span>
      </button>
      {(point || typeof end === "number") && (
        <IconButton label={`${t.clearPoint}: ${title}`} className="me-1 size-10" onClick={() => clearPoint(end)}>
          <X size={18} />
        </IconButton>
      )}
    </div>
  );
}

const chip =
  "flex min-h-9 items-center gap-1.5 rounded-full border border-white/20 px-3 text-sm hover:bg-white/10";

/** Choosing a route: find the area, tap take-off, tap landing, add stops, start. */
export function Planner() {
  const s = useStore();
  const { draftFrom: from, draftTo: to, draftVia: via } = s;
  const ready = useStore((x) => x.mapReady);
  const [searching, setSearching] = useState(false);

  /** An empty stop is open and waits for a tap on the map. */
  const adding = typeof s.draftActive === "number" && s.draftActive >= via.length;
  const round = Boolean(from && to && distance(from, to) < 30);
  const metres = from && to ? routeMetres({ from, to, via }) : null;
  const problem =
    metres === null ? null : metres < MIN_DISTANCE ? t.tooShort : metres > MAX_DISTANCE ? t.tooLong : null;
  const hint = !ready
    ? t.mapLoading
    : !from
      ? t.hintFrom
      : adding
        ? t.hintStop
        : !to
          ? t.hintTo
          : s.draftActive !== "to" || problem
          ? t.hintChange
          : null;

  const summary =
    problem ??
    (from && to && metres !== null
      ? `${formatNumber(metres / 1000, 1)} ${t.km} · ${t.about} ${Math.max(1, Math.round(flightSeconds({ from, to, via }) / 60))} ${t.minutes}`
      : null);
  const canStart = Boolean(from && to && !problem);
  const start = () => {
    if (!from || !to) return;
    const route = { from, to, via, cruise: 350, country: s.draftCountry ?? s.focusCountry, city: s.draftCity };
    track("route_drawn", flightData(route));
    s.startFlight(route);
  };

  // A ground height we already know nearby lets the camera come in closer.
  const known = [from, to, s.focus].find((p) => p && p.alt > 0);
  const goTo = (place: Place) => {
    const near = known && distance(known, place) < 40_000;
    s.focusOn({ lat: place.lat, lng: place.lng, alt: near ? known.alt : 0 }, place.country, near ? 2200 : 4500);
  };

  return (
    <>
      <section
        aria-label={t.planTitle}
        className="glass absolute inset-x-3 top-3 max-h-[calc(100%-6.5rem)] overflow-y-auto rounded-3xl p-3 sm:inset-x-auto sm:top-6 sm:left-6 sm:w-[24rem] sm:p-4"
      >
        {/* On a phone the title gives way, so more of the map stays free to tap. */}
        <div className="flex flex-wrap items-start gap-x-1 gap-y-2">
          <IconButton label={t.back} className="-ms-1 mt-0.5" onClick={s.goHome}>
            <ArrowLeft />
          </IconButton>
          <h1 className="mt-1.5 font-display text-2xl font-medium max-sm:sr-only sm:flex-1">{t.planTitle}</h1>
          <div className="min-w-0 flex-1 sm:basis-full">
            <PlaceSearch near={s.focus} onGo={goTo} onOpen={setSearching} />
          </div>
        </div>

        {!from && !to && !searching && (
          <div className="mt-2 flex items-center gap-2 overflow-x-auto pb-1 [scrollbar-width:none] sm:mt-3">
            <span className="shrink-0 text-[10px] font-semibold tracking-[0.14em] text-white/60 uppercase">
              {t.popular}
            </span>
            {CITIES.map((city) => (
              <button
                key={city.id}
                type="button"
                onClick={() => s.focusOn(city, city.country)}
                className="min-h-9 shrink-0 rounded-full border border-white/20 px-3 text-sm hover:bg-white/10"
              >
                {city.name}
              </button>
            ))}
          </div>
        )}

        <div className="relative mt-2 space-y-1 sm:mt-3">
          <PointRow end="from" />
          {via.map((point, i) => (
            <PointRow key={pointKey(point)} end={i} />
          ))}
          {adding && <PointRow end={via.length} />}
          <PointRow end="to" />
          {from && to && !round && !via.length && !adding && (
            <IconButton
              label={t.swap}
              className="glass absolute top-1/2 right-12 size-9 -translate-y-1/2"
              onClick={s.swapDraft}
            >
              <ArrowUpDown size={16} />
            </IconButton>
          )}
        </div>

        {from && (
          <div className="mt-2 flex flex-wrap gap-2 px-1">
            {to && !adding && via.length < MAX_STOPS && (
              <button type="button" onClick={s.addStop} className={chip}>
                <Plus aria-hidden size={16} /> {t.addStop}
              </button>
            )}
            {!round && (
              <button type="button" onClick={s.landAtTakeOff} className={chip}>
                <Undo2 aria-hidden size={16} /> {t.roundTrip}
              </button>
            )}
          </div>
        )}

        <div className="max-sm:hidden">
          <p aria-live="polite" className={`mt-3 px-1 text-sm ${problem ? "text-[#ffb3a8]" : "text-white/75"}`}>
            {summary ?? t.planTip}
          </p>
          <Primary className="mt-3 w-full" disabled={!canStart} onClick={start}>
            {t.start}
          </Primary>
        </div>
      </section>

      {/* On a phone the summary and the start button sit by the thumb instead. */}
      {from && to && (
        <div className="glass absolute inset-x-3 bottom-12 flex items-center gap-3 rounded-3xl p-2 ps-4 sm:hidden">
          <p aria-live="polite" className={`min-w-0 flex-1 text-sm ${problem ? "text-[#ffb3a8]" : "text-white/85"}`}>
            {summary}
          </p>
          <Primary className="shrink-0" disabled={!canStart} onClick={start}>
            {t.start}
          </Primary>
        </div>
      )}

      {/* The next step, said on the map itself, right where the tapping happens. */}
      {hint && !s.mapFailed && (
        <p
          role="status"
          className={`glass pointer-events-none absolute inset-x-3 bottom-12 mx-auto flex w-fit items-center gap-2.5 rounded-full px-5 py-2.5 text-sm font-medium ${from && to ? "max-sm:hidden" : ""}`}
        >
          <span className="size-2 shrink-0 animate-pulse rounded-full bg-flame" />
          {hint}
        </p>
      )}
    </>
  );
}
