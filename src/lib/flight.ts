import { clamp, lerp, smoothstep } from "./geo";
import { type FlightPath, routeMetres, routePath } from "./path";
import type { Pose, Route } from "./types";

export const MIN_CRUISE = 60;
export const MAX_CRUISE = 1500;
export const MIN_DISTANCE = 500;
export const MAX_DISTANCE = 50_000;
/** Most places a visitor can add between take-off and landing. */
export const MAX_STOPS = 5;

/** Eye height at take-off: standing in the basket, just off the grass. */
const START_HEIGHT = 8;
/** Our own landing spots are open ground, so the balloon can come down low. */
const OPEN_LANDING = 12;
/** A spot the visitor picked may be among buildings: stop well above them. */
const SAFE_LANDING = 110;
/** Ground speed at 1×: the calm drift of a real balloon. */
export const BASE_KMH = 30;
/** Speed steps the rider can choose, as multiples of BASE_KMH. */
export const SPEEDS = [1, 2, 3, 4, 6, 8];
/** A ready-made tour should reach its landing within about this long. */
const TOUR_SECONDS = 270;
/** Seconds of flight spent climbing out, coming down, and gathering speed. */
const CLIMB_SECONDS = 40;
const DESCENT_SECONDS = 50;
const RAMP_SECONDS = 30;
const BASE_TILT = 74;
const HEIGHT_RATE = 45; // m/s while the burner or the vent is held
/** Fastest the basket swings round, in degrees per second at 1×. */
const TURN_RATE = 12;

/** Flight length in seconds at 1× speed. */
export function flightSeconds(route: Pick<Route, "from" | "to" | "via">): number {
  return Math.max(60, routeMetres(route) / (BASE_KMH / 3.6));
}

/**
 * The speed a flight starts at. Most visitors watch for a minute or two, so a
 * ready-made tour starts at the slowest speed that still lands in a few
 * minutes. A route the visitor drew keeps the calm drift.
 */
export function tourSpeed(route: Pick<Route, "from" | "to" | "via" | "presetId">): number {
  if (!route.presetId) return 1;
  const seconds = flightSeconds(route);
  return SPEEDS.find((speed) => seconds / speed <= TOUR_SECONDS) ?? SPEEDS[SPEEDS.length - 1];
}

/** Maps time progress to distance progress: ease in, constant, ease out. */
export function travelled(p: number, ramp = 0.2): number {
  const x = clamp(p, 0, 1);
  const k = 1 - ramp;
  if (x < ramp) return (x * x) / (2 * ramp) / k;
  if (x > 1 - ramp) return 1 - (1 - x) ** 2 / (2 * ramp) / k;
  return (x - ramp / 2) / k;
}

/**
 * The balloon itself. Runs outside React: the render loop calls step() and
 * pose() each frame, and the interface reads a slow copy from the store.
 */
export class FlightSim {
  progress = 0;
  cruise: number;
  speed = 1;
  playing = true;
  burnerHeld = false;
  ventHeld = false;
  /** 0 disables sway (used for prefers-reduced-motion). */
  sway = 1;
  yaw = 0;
  pitch = 0;

  readonly metres: number;
  readonly seconds: number;
  private readonly path: FlightPath;
  private height = 0;
  private readonly startHeight: number;
  private readonly endHeight: number;
  private readonly ramp: number;
  private readonly climbShare: number;
  private readonly descentShare: number;
  private climbing = false;
  /** Which way the basket faces; it follows the route with a slow swing. */
  private facing: number;
  private clock = 0;

  constructor(readonly route: Route) {
    this.cruise = clamp(route.cruise, MIN_CRUISE, MAX_CRUISE);
    this.path = routePath(route);
    this.metres = this.path.metres;
    this.facing = this.path.heading(0);
    this.seconds = flightSeconds(route);
    this.startHeight = route.presetId ? START_HEIGHT : SAFE_LANDING;
    this.endHeight = route.presetId ? OPEN_LANDING : SAFE_LANDING;
    this.height = this.startHeight;
    const share = (seconds: number) => clamp(seconds / this.seconds, 0.02, 0.25);
    this.ramp = share(RAMP_SECONDS);
    this.climbShare = share(CLIMB_SECONDS);
    this.descentShare = share(DESCENT_SECONDS);
  }

  get done() {
    return this.progress >= 1;
  }

  /** Metres above the ground line between take-off and landing. */
  get agl() {
    return this.height;
  }

  get remainingMetres() {
    return this.metres * (1 - travelled(this.progress, this.ramp));
  }

  get remainingSeconds() {
    return (this.seconds * (1 - this.progress)) / this.speed;
  }

  /** True while the flame should show: held, or in bursts during a climb. */
  get burning() {
    if (!this.playing) return false;
    return this.burnerHeld || (this.climbing && this.clock % 4.2 < 1.7);
  }

  private targetHeight() {
    const envelope =
      smoothstep(this.progress / this.climbShare) *
      smoothstep((1 - this.progress) / this.descentShare);
    const rest = this.progress < 0.5 ? this.startHeight : this.endHeight;
    // A visitor may choose to fly lower than the safe landing height.
    return lerp(Math.min(rest, this.cruise), this.cruise, envelope);
  }

  step(dt: number) {
    if (!this.playing) return;
    this.clock += dt;
    const lift = (this.burnerHeld ? 1 : 0) - (this.ventHeld ? 1 : 0);
    if (lift) this.cruise = clamp(this.cruise + lift * HEIGHT_RATE * dt, MIN_CRUISE, MAX_CRUISE);
    this.progress = clamp(this.progress + (dt * this.speed) / this.seconds, 0, 1);
    // Even where the route doubles back, the basket turns round slowly.
    const ahead = this.path.heading(travelled(this.progress, this.ramp) * this.metres);
    const swing = ((ahead - this.facing + 540) % 360) - 180;
    const most = TURN_RATE * dt * this.speed;
    this.facing = (this.facing + clamp(swing, -most, most) + 360) % 360;
    const target = this.targetHeight();
    this.climbing = target > this.height + 1.5;
    // A balloon answers slowly, so height trails its target.
    this.height += (target - this.height) * (1 - Math.exp((-dt * this.speed) / 1.6));
  }

  seek(progress: number) {
    this.progress = clamp(progress, 0, 1);
    this.height = this.targetHeight();
    this.facing = this.path.heading(travelled(this.progress, this.ramp) * this.metres);
    this.climbing = false;
  }

  look(dYaw: number, dPitch: number) {
    this.yaw = (((this.yaw + dYaw + 180) % 360) + 360) % 360 - 180;
    this.pitch = clamp(this.pitch + dPitch, -BASE_TILT + 8, 24);
  }

  recentre() {
    this.yaw = 0;
    this.pitch = 0;
  }

  lookDown() {
    this.yaw = 0;
    this.pitch = -BASE_TILT + 8;
  }

  pose(): Pose {
    const { from, to } = this.route;
    const f = travelled(this.progress, this.ramp);
    const here = this.path.at(f * this.metres);
    const t = this.clock;
    const s = this.sway * Math.min(1, this.height / 80);
    return {
      lat: here.lat,
      lng: here.lng,
      altitude: lerp(from.alt, to.alt, f) + this.height + s * Math.sin(t * 0.6) * 1.2,
      heading: (this.facing + this.yaw + s * Math.sin(t * 0.17) * 2.5 + 360) % 360,
      tilt: clamp(BASE_TILT + this.pitch + s * Math.sin(t * 0.43 + 1) * 0.5, 5, 98),
      roll: s * (Math.sin(t * 0.51) * 0.7 + Math.sin(t * 0.23 + 2) * 0.5),
      fov: 55,
    };
  }
}
