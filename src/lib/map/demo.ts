import type { Point } from "../geo";
import type { Pose } from "../types";
import { type CreateMap, type Mark, sketch } from "./adapter";

/**
 * A made-up town drawn on a canvas. It lets you run and test the whole app
 * before you have a Google key; it is not a real place.
 */
type Vec = [number, number, number];
const M_PER_DEG = 111_320;
const rad = (d: number) => (d * Math.PI) / 180;

function random(x: number, y: number) {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return n - Math.floor(n);
}

export const createDemoMap: CreateMap = async (host, { onPick, onReady }) => {
  const canvas = document.createElement("canvas");
  canvas.style.cssText = "width:100%;height:100%;display:block";
  host.append(canvas);
  const ctx = canvas.getContext("2d")!;

  let ground = 35;
  let pose: Pose = { lat: 48.85, lng: 2.31, altitude: 2500, heading: 0, tilt: 55, roll: 0, fov: 35 };
  let marked: Mark[] = [];
  let line: Point[] = [];

  const basis = () => {
    const [h, t] = [rad(pose.heading), rad(pose.tilt)];
    const forward: Vec = [Math.sin(t) * Math.sin(h), Math.sin(t) * Math.cos(h), -Math.cos(t)];
    const right: Vec = [Math.cos(h), -Math.sin(h), 0];
    const up: Vec = [Math.cos(t) * Math.sin(h), Math.cos(t) * Math.cos(h), Math.sin(t)];
    return { forward, right, up, f: canvas.height / 2 / Math.tan(rad(pose.fov) / 2) };
  };

  // World metres: x east, y north, z above the ground.
  const eye = (): Vec => [
    pose.lng * M_PER_DEG * Math.cos(rad(pose.lat)),
    pose.lat * M_PER_DEG,
    Math.max(2, pose.altitude - ground),
  ];

  function draw() {
    const { width: w, height: hgt } = canvas;
    if (!w || !hgt) return;
    const { forward, right, up, f } = basis();
    const e = eye();
    const project = (p: Vec) => {
      const d: Vec = [p[0] - e[0], p[1] - e[1], p[2] - e[2]];
      const depth = d[0] * forward[0] + d[1] * forward[1] + d[2] * forward[2];
      if (depth < 1) return null;
      const x = d[0] * right[0] + d[1] * right[1];
      const y = d[0] * up[0] + d[1] * up[1] + d[2] * up[2];
      return [w / 2 + (x / depth) * f, hgt / 2 - (y / depth) * f] as const;
    };
    const fill = (corners: Vec[], colour: string) => {
      const pts = corners.map(project);
      if (pts.some((p) => !p)) return;
      ctx.fillStyle = colour;
      ctx.beginPath();
      pts.forEach((p, i) => (i ? ctx.lineTo(p![0], p![1]) : ctx.moveTo(p![0], p![1])));
      ctx.closePath();
      ctx.fill();
    };

    ctx.save();
    ctx.translate(w / 2, hgt / 2);
    ctx.rotate(rad(-pose.roll));
    ctx.translate(-w / 2, -hgt / 2);

    const horizon = hgt / 2 - Math.tan(rad(90 - pose.tilt)) * f;
    const sky = ctx.createLinearGradient(0, horizon - hgt, 0, horizon);
    sky.addColorStop(0, "#5fa9d6");
    sky.addColorStop(1, "#e4f1ee");
    ctx.fillStyle = sky;
    ctx.fillRect(-w, -hgt, w * 3, hgt * 3);
    const land = ctx.createLinearGradient(0, horizon, 0, horizon + hgt);
    land.addColorStop(0, "#c9dcd0");
    land.addColorStop(0.35, "#86a878");
    land.addColorStop(1, "#6d9162");
    ctx.fillStyle = land;
    ctx.fillRect(-w, horizon, w * 3, hgt * 4);

    const cell = Math.max(110, e[2] / 9);
    const reach = 20;
    const aim = Math.min(e[2] * Math.tan(rad(Math.min(pose.tilt, 80))), cell * 14);
    const cx = Math.round((e[0] + Math.sin(rad(pose.heading)) * aim) / cell);
    const cy = Math.round((e[1] + Math.cos(rad(pose.heading)) * aim) / cell);
    const cells: { x: number; y: number; d: number }[] = [];
    for (let x = cx - reach; x <= cx + reach; x++)
      for (let y = cy - reach; y <= cy + reach; y++)
        cells.push({ x, y, d: Math.hypot(x * cell - e[0], y * cell - e[1]) });
    cells.sort((a, b) => b.d - a.d);

    for (const { x, y, d } of cells) {
      const kind = random(x, y);
      const half = cell * 0.36;
      const [px, py] = [x * cell, y * cell];
      const z = kind < 0.22 ? 0 : (12 + random(y, x) ** 3 * 90) * (cell / 110);
      const box = (h: number): Vec[] => [
        [px - half, py - half, h],
        [px + half, py - half, h],
        [px + half, py + half, h],
        [px - half, py + half, h],
      ];
      const haze = Math.min(0.75, d / (cell * 32));
      ctx.globalAlpha = 1 - haze;
      if (!z) {
        fill(box(0), kind < 0.05 ? "#5d9fc0" : "#5b8a4d");
        continue;
      }
      const [base, top] = [box(0), box(z)];
      const visible = [e[1] < py - half, e[0] > px + half, e[1] > py + half, e[0] < px - half];
      const walls = ["#b9a68c", "#a08c74", "#c9b79d", "#ad987f"];
      visible.forEach((show, i) => {
        if (show) fill([base[i], base[(i + 1) % 4], top[(i + 1) % 4], top[i]], walls[i]);
      });
      if (e[2] > z) fill(top, ["#b5583c", "#c4694a", "#d8cdb8"][Math.floor(random(x + 9, y) * 3)]);
    }
    ctx.globalAlpha = 1;

    const place = (p: Point) => project([p.lng * M_PER_DEG * Math.cos(rad(pose.lat)), p.lat * M_PER_DEG, 40]);
    ctx.strokeStyle = "#f2b132";
    ctx.lineWidth = 6;
    ctx.lineJoin = "round";
    ctx.beginPath();
    let pen = false;
    for (const p of line) {
      const m = place(p);
      if (!m) pen = false;
      else if (pen) ctx.lineTo(m[0], m[1]);
      else ctx.moveTo(m[0], m[1]);
      if (m) pen = true;
    }
    ctx.stroke();
    marked.forEach(({ point, label }) => {
      const m = place(point);
      if (!m) return;
      ctx.fillStyle = "#c8322b";
      ctx.beginPath();
      ctx.arc(m[0], m[1], 14, 0, 7);
      ctx.fill();
      ctx.fillStyle = "#fff";
      ctx.font = "bold 15px sans-serif";
      ctx.textAlign = "center";
      // A stop shows its number, an end its first letter.
      ctx.fillText(/\d+$/.exec(label)?.[0] ?? label[0], m[0], m[1] + 5);
    });
    ctx.restore();
  }

  const observer = new ResizeObserver(() => {
    canvas.width = canvas.clientWidth;
    canvas.height = canvas.clientHeight;
    draw();
  });
  observer.observe(canvas);
  onReady();

  let drag: { x: number; y: number; moved: boolean } | null = null;
  canvas.addEventListener("pointerdown", (ev) => {
    drag = { x: ev.clientX, y: ev.clientY, moved: false };
    canvas.setPointerCapture(ev.pointerId);
  });
  canvas.addEventListener("pointermove", (ev) => {
    if (!drag) return;
    const [dx, dy] = [ev.clientX - drag.x, ev.clientY - drag.y];
    if (!drag.moved && Math.hypot(dx, dy) < 6) return;
    const scale = (pose.altitude * 1.6) / canvas.height / M_PER_DEG;
    pose = {
      ...pose,
      lat: pose.lat + dy * scale,
      lng: pose.lng - (dx * scale) / Math.cos(rad(pose.lat)),
    };
    drag = { x: ev.clientX, y: ev.clientY, moved: true };
    draw();
  });
  canvas.addEventListener("pointerup", (ev) => {
    const wasClick = drag && !drag.moved;
    drag = null;
    if (!wasClick) return;
    const box = canvas.getBoundingClientRect();
    const { forward, right, up, f } = basis();
    const sx = (ev.clientX - box.left - canvas.width / 2) / f;
    const sy = -(ev.clientY - box.top - canvas.height / 2) / f;
    const ray = forward.map((v, i) => v + right[i] * sx + up[i] * sy);
    if (ray[2] >= -0.01) return;
    const e = eye();
    const k = -e[2] / ray[2];
    onPick({
      lat: (e[1] + ray[1] * k) / M_PER_DEG,
      lng: (e[0] + ray[0] * k) / M_PER_DEG / Math.cos(rad(pose.lat)),
      alt: ground,
    });
  });

  return {
    setPose(next) {
      pose = next;
      draw();
    },
    overview(center, range, tilt) {
      ground = center.alt;
      const back = range * Math.sin(rad(tilt));
      pose = {
        lat: center.lat - back / M_PER_DEG,
        lng: center.lng,
        altitude: center.alt + range * Math.cos(rad(tilt)),
        heading: 0,
        tilt,
        roll: 0,
        fov: 35,
      };
      draw();
    },
    drawRoute(draft, labels) {
      ({ marks: marked, line } = sketch(draft, labels));
      draw();
    },
    destroy() {
      observer.disconnect();
      canvas.remove();
    },
  };
};
