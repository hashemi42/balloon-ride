import { create } from "zustand";
import { FlightSim, MAX_STOPS, tourSpeed } from "./flight";
import { sound } from "./sound";
import { flightData, track } from "./track";
import type { LatLngAlt, Route } from "./types";

export type Phase = "welcome" | "invite" | "plan" | "flight" | "arrived";

export interface Hud {
  progress: number;
  height: number;
  metresLeft: number;
  secondsLeft: number;
  burning: boolean;
}

interface State {
  phase: Phase;
  route: Route | null;
  sim: FlightSim | null;
  message: string;
  draftFrom: LatLngAlt | null;
  draftTo: LatLngAlt | null;
  /** Places to pass on the way, in flying order. */
  draftVia: LatLngAlt[];
  /** Which point the next tap on the map sets. A number is a stop on the way. */
  draftActive: End;
  /** Names found for the chosen points, by position. */
  draftNames: Record<string, string>;
  draftCountry?: string;
  /** City of the chosen take-off, for the anonymous counters. */
  draftCity?: string;
  /** Where the camera rests outside a flight. */
  focus: LatLngAlt;
  focusCountry?: string;
  /** How far the planning camera sits from the focus, in metres. */
  focusRange: number;
  playing: boolean;
  speed: number;
  cruise: number;
  radioVolume: number;
  radioMuted: boolean;
  burnerSound: boolean;
  windSound: boolean;
  controlsHidden: boolean;
  shareOpen: boolean;
  mapFailed: boolean;
  mapReady: boolean;
  /** The map is only loaded once someone needs it, so a visit that never flies costs nothing. */
  mapWanted: boolean;
  hud: Hud;

  openInvite(route: Route, message: string): void;
  openPlan(): void;
  goHome(): void;
  focusOn(place: LatLngAlt, country?: string, range?: number): void;
  pick(point: LatLngAlt): void;
  setDraftActive(end: End): void;
  clearPoint(end: End): void;
  swapDraft(): void;
  /** Opens an empty stop; the next tap on the map fills it. */
  addStop(): void;
  /** Makes the flight a round trip: it lands where it took off. */
  landAtTakeOff(): void;
  nameDraft(point: LatLngAlt, name: string, country?: string, city?: string): void;
  startFlight(route: Route): void;
  finish(): void;
  setPlaying(playing: boolean): void;
  setSpeed(speed: number): void;
  seek(progress: number): void;
  setBurner(held: boolean): void;
  setVent(held: boolean): void;
  setRadioVolume(volume: number): void;
  toggleRadioMuted(): void;
  toggleBurnerSound(): void;
  toggleWindSound(): void;
  setHud(hud: Hud): void;
  setMessage(message: string): void;
  setControlsHidden(hidden: boolean): void;
  setShareOpen(open: boolean): void;
  setMapFailed(): void;
  setMapReady(): void;
}

export type End = "from" | "to" | number;

export const pointKey = (p: LatLngAlt) => `${p.lat.toFixed(5)},${p.lng.toFixed(5)}`;

/** A good distance for picking out parks and squares from above. */
const PLAN_RANGE = 3000;

const EMPTY_DRAFT = {
  draftFrom: null,
  draftTo: null,
  draftVia: [] as LatLngAlt[],
  draftActive: "from" as End,
  draftNames: {},
  draftCountry: undefined,
  draftCity: undefined,
};

const EMPTY_HUD: Hud = {
  progress: 0,
  height: 0,
  metresLeft: 0,
  secondsLeft: 0,
  burning: false,
};

export const readHud = (sim: FlightSim): Hud => ({
  progress: sim.progress,
  height: sim.agl,
  metresLeft: sim.remainingMetres,
  secondsLeft: sim.remainingSeconds,
  burning: sim.burning,
});

export const useStore = create<State>((set, get) => ({
  phase: "welcome",
  route: null,
  sim: null,
  message: "",
  draftFrom: null,
  draftTo: null,
  draftVia: [],
  draftActive: "from",
  draftNames: {},
  focus: { lat: 48.8584, lng: 2.3105, alt: 35 },
  focusCountry: "FR",
  focusRange: PLAN_RANGE,
  playing: false,
  speed: 1,
  cruise: 350,
  radioVolume: 0.5,
  radioMuted: false,
  burnerSound: true,
  windSound: true,
  controlsHidden: false,
  shareOpen: false,
  mapFailed: false,
  mapReady: false,
  mapWanted: false,
  hud: EMPTY_HUD,

  openInvite: (route, message) =>
    set({ phase: "invite", route, message, focus: route.from }),
  openPlan: () =>
    set({
      phase: "plan",
      mapWanted: true,
      message: "",
      focusRange: PLAN_RANGE,
      ...EMPTY_DRAFT,
    }),
  goHome: () => {
    const { route, focus } = get();
    sound.update(false, false);
    set({
      phase: "welcome",
      sim: null,
      playing: false,
      shareOpen: false,
      message: "",
      focus: route?.to ?? focus,
      focusCountry: route ? route.country : get().focusCountry,
    });
  },
  focusOn: (focus, focusCountry, focusRange = PLAN_RANGE) =>
    set({ focus, focusCountry, focusRange }),
  pick: (point) => {
    const { phase, draftActive, draftTo, draftVia } = get();
    if (phase !== "plan") return;
    if (draftActive === "from") {
      // Move on to the landing, unless it is already set.
      set({ draftFrom: point, draftActive: draftTo ? "from" : "to" });
    } else if (draftActive === "to") {
      set({ draftTo: point });
    } else {
      // The stop stays selected, so another tap moves it.
      const via = [...draftVia];
      via[Math.min(draftActive, via.length)] = point;
      set({ draftVia: via });
    }
  },
  setDraftActive: (draftActive) => set({ draftActive }),
  clearPoint: (end) => {
    if (end === "from") set({ draftFrom: null, draftActive: end, draftCountry: undefined, draftCity: undefined });
    else if (end === "to") set({ draftTo: null, draftActive: end });
    else set({ draftVia: get().draftVia.filter((_, i) => i !== end), draftActive: "to" });
  },
  swapDraft: () => {
    const { draftFrom, draftTo, draftVia } = get();
    set({
      draftFrom: draftTo,
      draftTo: draftFrom,
      draftVia: [...draftVia].reverse(),
      draftCountry: undefined,
      draftCity: undefined,
    });
  },
  addStop: () => {
    const { draftVia } = get();
    if (draftVia.length < MAX_STOPS) set({ draftActive: draftVia.length });
  },
  landAtTakeOff: () => {
    const { draftFrom, draftVia } = get();
    if (!draftFrom) return;
    // A round trip needs somewhere to go, so ask for a stop straight away.
    set({ draftTo: { ...draftFrom }, draftActive: draftVia.length ? "to" : 0 });
  },
  nameDraft: (point, name, country, city) => {
    const s = get();
    const key = pointKey(point);
    set({
      draftNames: { ...s.draftNames, [key]: name },
      ...(s.draftFrom && pointKey(s.draftFrom) === key && { draftCountry: country, draftCity: city }),
    });
  },

  startFlight: (route) => {
    const sim = new FlightSim(route);
    // A ready-made tour starts brisk enough to reach its landing; the visitor can slow it.
    sim.speed = tourSpeed(route);
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) sim.sway = 0;
    sound.start();
    sound.update(true, false);
    track("flight_start", flightData(route));
    set({
      phase: "flight",
      mapWanted: true,
      route,
      sim,
      playing: true,
      speed: sim.speed,
      cruise: sim.cruise,
      controlsHidden: false,
      shareOpen: false,
      hud: readHud(sim),
    });
  },
  finish: () => {
    sound.update(false, false);
    const { route } = get();
    track("flight_complete", route ? flightData(route) : undefined);
    set({ phase: "arrived", playing: false, controlsHidden: false });
  },

  setPlaying: (playing) => {
    const { sim } = get();
    if (!sim) return;
    sim.playing = playing;
    set({ playing });
  },
  setSpeed: (speed) => {
    const { sim } = get();
    if (sim) sim.speed = speed;
    set({ speed });
  },
  seek: (progress) => {
    const { sim } = get();
    if (!sim) return;
    sim.seek(progress);
    set({ hud: readHud(sim) });
  },
  setBurner: (held) => {
    const { sim } = get();
    if (sim) sim.burnerHeld = held;
  },
  setVent: (held) => {
    const { sim } = get();
    if (sim) sim.ventHeld = held;
  },
  // Moving the slider is a clear wish to hear the radio again.
  setRadioVolume: (radioVolume) => set({ radioVolume, radioMuted: false }),
  toggleRadioMuted: () => set({ radioMuted: !get().radioMuted }),
  toggleBurnerSound: () => {
    const burnerSound = !get().burnerSound;
    sound.enable(get().windSound, burnerSound);
    set({ burnerSound });
  },
  toggleWindSound: () => {
    const windSound = !get().windSound;
    sound.enable(windSound, get().burnerSound);
    set({ windSound });
  },
  setHud: (hud) => {
    const { sim } = get();
    // Burner and vent change the cruise height; share links carry it.
    set(sim ? { hud, cruise: sim.cruise } : { hud });
  },
  setMessage: (message) => set({ message }),
  setControlsHidden: (controlsHidden) => set({ controlsHidden }),
  setShareOpen: (shareOpen) => {
    const { phase } = get();
    if (shareOpen && phase === "flight") get().setPlaying(false);
    set({ shareOpen });
  },
  setMapFailed: () => set({ mapFailed: true }),
  setMapReady: () => set({ mapReady: true }),
}));
