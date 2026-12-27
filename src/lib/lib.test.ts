import { describe, expect, it } from "vitest";
import { FlightSim, flightSeconds, SPEEDS, tourSpeed, travelled } from "./flight";
import { bearing, distance, interpolate } from "./geo";
import { buildPath, routeMetres } from "./path";
import { PRESETS } from "./presets";
import { decodeFlight, encodeFlight } from "./share";
import { flightData } from "./track";

const [paris] = PRESETS;

describe("geo", () => {
  it("measures a known distance (Paris to London, about 344 km)", () => {
    const d = distance({ lat: 48.8566, lng: 2.3522 }, { lat: 51.5074, lng: -0.1278 });
    expect(d / 1000).toBeGreaterThan(341);
    expect(d / 1000).toBeLessThan(346);
  });
  it("crosses the date line the short way", () => {
    const mid = interpolate({ lat: 0, lng: 179.9 }, { lat: 0, lng: -179.9 }, 0.5);
    expect(Math.abs(mid.lng)).toBeCloseTo(180, 3);
    expect(bearing({ lat: 0, lng: 179.9 }, { lat: 0, lng: -179.9 })).toBeCloseTo(90, 3);
  });
});

describe("flight", () => {
  it("covers the whole distance without going backwards", () => {
    expect(travelled(0)).toBe(0);
    expect(travelled(1)).toBe(1);
    for (let p = 0.01; p <= 1; p += 0.01) {
      expect(travelled(p)).toBeGreaterThanOrEqual(travelled(p - 0.01));
      expect(travelled(p) - travelled(p - 0.01)).toBeLessThan(0.02);
    }
  });

  for (const preset of PRESETS) {
    it(`flies ${preset.presetId} smoothly from start to landing`, () => {
      const sim = new FlightSim(preset);
      const dt = 1 / 30;
      let top = 0;
      let seconds = 0;
      let last = sim.pose();
      while (!sim.done && seconds < 3000) {
        sim.step(dt);
        seconds += dt;
        const pose = sim.pose();
        const turn = Math.abs(((pose.heading - last.heading + 540) % 360) - 180);
        expect(turn).toBeLessThan(0.5);
        expect(Math.abs(pose.altitude - last.altitude)).toBeLessThan(4);
        expect(pose.altitude).toBeGreaterThan(Math.min(preset.from.alt, preset.to.alt) + 5);
        top = Math.max(top, sim.agl);
        last = pose;
      }
      expect(seconds).toBeCloseTo(sim.seconds, 0);
      expect(top).toBeGreaterThan(preset.cruise * 0.95);
      expect(sim.agl).toBeLessThan(20);
      expect(distance(last, preset.to)).toBeLessThan(5);
    });
  }

  it("drifts at a calm 30 km/h by default", () => {
    const sim = new FlightSim(paris);
    expect(sim.metres / sim.seconds).toBeCloseTo(30 / 3.6, 1);
  });

  it("comes down while the vent is held", () => {
    const sim = new FlightSim(paris);
    sim.seek(0.5);
    const before = sim.agl;
    sim.ventHeld = true;
    for (let i = 0; i < 60; i++) sim.step(1 / 30);
    expect(sim.agl).toBeLessThan(before - 20);
  });

  it("climbs while the burner is held and stops when paused", () => {
    const sim = new FlightSim(paris);
    sim.seek(0.5);
    const before = sim.agl;
    sim.burnerHeld = true;
    for (let i = 0; i < 60; i++) sim.step(1 / 30);
    expect(sim.agl).toBeGreaterThan(before + 20);
    sim.playing = false;
    const { progress, agl } = sim;
    sim.step(1);
    expect(sim.progress).toBe(progress);
    expect(sim.agl).toBe(agl);
    expect(sim.burning).toBe(false);
  });
});

describe("route with stops", () => {
  const stops = [paris.from, ...(paris.via ?? []), paris.to];
  const path = buildPath(stops);

  it("passes over every stop, in order", () => {
    let from = 0;
    for (const stop of stops) {
      const at = path.line.findIndex((p, i) => i >= from && distance(p, stop) < 1);
      expect(at).toBeGreaterThanOrEqual(from);
      from = at;
    }
  });
  it("is a tour, clearly longer than the straight line", () => {
    expect(path.metres).toBeGreaterThan(distance(paris.from, paris.to) * 1.5);
    expect(path.metres).toBeLessThan(10_000);
  });
  it("keeps a route without stops straight", () => {
    const straight = { from: paris.from, to: paris.to };
    expect(routeMetres(straight)).toBeCloseTo(distance(paris.from, paris.to), -1);
  });
  it("keeps clear of the Eiffel Tower, which is taller than the cruise height", () => {
    const tower = { lat: 48.8584, lng: 2.2945 };
    for (const p of path.line) expect(distance(p, tower)).toBeGreaterThan(250);
  });
  it("flies a round trip back to where it took off", () => {
    const sim = new FlightSim({ from: paris.from, via: [paris.via![0]], to: { ...paris.from }, cruise: 300 });
    expect(sim.metres).toBeGreaterThan(2 * distance(paris.from, paris.via![0]) - 50);
    let last = sim.pose();
    while (!sim.done) {
      sim.step(1 / 30);
      const pose = sim.pose();
      // Out and back along one line: the basket must still turn round slowly.
      expect(Math.abs(((pose.heading - last.heading + 540) % 360) - 180)).toBeLessThan(0.5);
      last = pose;
    }
    expect(distance(last, paris.from)).toBeLessThan(5);
  });
});

describe("ready-made tours", () => {
  it("start fast enough to land within a few minutes", () => {
    for (const preset of PRESETS) {
      const speed = tourSpeed(preset);
      expect(SPEEDS).toContain(speed);
      expect(flightSeconds(preset) / speed).toBeLessThanOrEqual(270);
      // Not rushed either: nobody is flung across a city in a minute.
      expect(flightSeconds(preset) / speed).toBeGreaterThan(120);
    }
  });
  it("leave a route the visitor drew at the calm drift", () => {
    expect(tourSpeed({ from: paris.from, to: paris.to, via: paris.via })).toBe(1);
  });
  it("keep clear of towers that reach the cruise height", () => {
    const tall = {
      london: { lat: 51.5045, lng: -0.0865 }, // the Shard
      sydney: { lat: -33.8704, lng: 151.2089 }, // Sydney Tower
    };
    for (const [id, tower] of Object.entries(tall)) {
      const preset = PRESETS.find((p) => p.presetId === id)!;
      for (const p of buildPath([preset.from, ...(preset.via ?? []), preset.to]).line) {
        expect(distance(p, tower)).toBeGreaterThan(250);
      }
    }
  });
});

describe("what is counted", () => {
  it("says only the tour for a ready-made flight", () => {
    expect(flightData(paris)).toEqual({ route: "paris", country: "FR" });
  });
  it("describes a drawn route by city, length and stops, never by position", () => {
    const drawn = { from: paris.from, to: paris.to, via: [paris.via![0]], cruise: 350, country: "FR", city: "Paris" };
    const data = flightData(drawn);
    expect(data).toEqual({ route: "custom", country: "FR", city: "Paris", km: 5, stops: 1 });
    expect(JSON.stringify(data)).not.toMatch(/48\.|2\.3/);
  });
});

describe("landing", () => {
  it("stays well above buildings on a route the visitor drew", () => {
    const sim = new FlightSim({ from: paris.from, to: paris.to, cruise: 350 });
    while (!sim.done) sim.step(1 / 30);
    expect(sim.agl).toBeGreaterThan(105);
  });
  it("respects a cruise height below the safe landing height", () => {
    const sim = new FlightSim({ from: paris.from, to: paris.to, cruise: 60 });
    while (!sim.done) sim.step(1 / 30);
    expect(sim.agl).toBeLessThan(65);
  });
});

describe("share link", () => {
  it("round-trips a route and a message with symbols", () => {
    const message = "From Café Zoë & back to #12 🎈";
    const shared = decodeFlight(encodeFlight({ route: paris, message }));
    expect(shared?.message).toBe(message);
    expect(shared?.route.from).toEqual(paris.from);
    expect(shared?.route.country).toBe("FR");
    expect(shared?.route.cruise).toBe(320);
    expect(shared?.route.via).toEqual(paris.via);
  });
  it("accepts a round trip only when it has somewhere to go", () => {
    const loop = { from: paris.from, to: paris.from, cruise: 300 };
    expect(decodeFlight(encodeFlight({ route: loop, message: "" }))).toBeNull();
    const shared = decodeFlight(encodeFlight({ route: { ...loop, via: [paris.via![0]] }, message: "" }));
    expect(shared?.route.via).toHaveLength(1);
  });
  it("rejects a link with a broken stop", () => {
    const hash = encodeFlight({ route: paris, message: "" }).replace("v=", "v=1%2C2%3B");
    expect(decodeFlight(hash)).toBeNull();
  });
  it.each(["", "#x", "#from=1,2,3", "#from=a,b,c&to=1,2,3", "#from=1,2,3&to=1,2,3", "#from=0,0,0&to=50,50,0", "#from=,,&to=1,1,1"])(
    "rejects %s",
    (hash) => expect(decodeFlight(hash)).toBeNull(),
  );
});
