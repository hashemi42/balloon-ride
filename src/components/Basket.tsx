"use client";

import { useEffect, useRef, useState } from "react";
import { clamp } from "@/lib/geo";
import { useStore } from "@/lib/store";

/**
 * What you see around you in a real basket: the envelope mouth overhead, the
 * steel burner frame with a double burner, flying wires up to the envelope,
 * fuel hoses, and the two padded uprights at the front corners.
 * Everything is drawn to the real size of the view, so it fits any screen.
 */
export function Rigging() {
  const burning = useStore((s) => s.phase === "flight" && s.hud.burning);
  const host = useRef<HTMLDivElement>(null);
  const [{ w, h }, setSize] = useState({ w: 0, h: 0 });

  useEffect(() => {
    if (!host.current) return;
    const observer = new ResizeObserver(([entry]) =>
      setSize({ w: entry.contentRect.width, h: entry.contentRect.height }),
    );
    observer.observe(host.current);
    return () => observer.disconnect();
  }, []);

  return (
    <div ref={host} aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
      {w > 0 && h > 0 && <Rig w={w} h={h} burning={burning} />}
    </div>
  );
}

const STEEL = "#aab4bb";
const LEATHER = "#3a2314";

function Rig({ w, h, burning }: { w: number; h: number; burning: boolean }) {
  const s = clamp(w / 1200, 0.62, 1.1);
  const cx = w / 2;
  /** Lowest point of the envelope mouth. */
  const hem = 36 * s;
  const frameY = hem + 34 * s;
  const bar = 8 * s;
  const barHalf = clamp(w * 0.41, 140, 640);
  const half = barHalf * 1.3;
  const hemAt = (x: number) => hem * (1 - ((x - cx) / half) ** 2);
  const canW = clamp(barHalf * 0.085, 22, 48);
  const canH = canW * 0.82;
  const pole = clamp(12 * s, 9, 13);
  const mouth = `M${cx - half} -6Q${cx} ${2 * hem + 6} ${cx + half} -6Z`;

  const gores = Array.from({ length: 15 }, (_, i) => {
    const top = (k: number) => cx + (k / 15 - 0.5) * 2.3 * half;
    const bottom = (k: number) => cx + (k / 15 - 0.5) * 1.55 * half;
    const y = 2 * hem + 8;
    return `M${top(i)} -8L${top(i + 1)} -8L${bottom(i + 1)} ${y}L${bottom(i)} ${y}Z`;
  });

  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} className="absolute inset-0">
      <defs>
        <clipPath id="rig-mouth">
          <path d={mouth} />
        </clipPath>
        <linearGradient id="rig-depth" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#1b0d08" stopOpacity=".6" />
          <stop offset=".7" stopColor="#1b0d08" stopOpacity=".08" />
          <stop offset="1" stopColor="#fff" stopOpacity=".12" />
        </linearGradient>
        <radialGradient id="rig-glow">
          <stop offset="0" stopColor="#ffe3a1" stopOpacity=".95" />
          <stop offset=".5" stopColor="#ffb02e" stopOpacity=".45" />
          <stop offset="1" stopColor="#ffb02e" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="rig-tube" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#39434c" />
          <stop offset=".3" stopColor="#d3dbe0" />
          <stop offset=".62" stopColor="#7d8892" />
          <stop offset="1" stopColor="#262e35" />
        </linearGradient>
        <linearGradient id="rig-can" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#434e57" />
          <stop offset=".28" stopColor="#e3e9ec" />
          <stop offset=".58" stopColor="#97a2aa" />
          <stop offset="1" stopColor="#343e46" />
        </linearGradient>
        <linearGradient id="rig-pad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#6d4427" />
          <stop offset=".35" stopColor="#8f5c36" />
          <stop offset="1" stopColor="#2e1a0e" />
        </linearGradient>
      </defs>

      {/* Envelope mouth: coloured gores, seams, and the dark scoop hem. */}
      <g clipPath="url(#rig-mouth)">
        {gores.map((d, i) => (
          <path key={i} d={d} fill={i % 2 ? "#f2b132" : "#c8322b"} stroke="#000" strokeOpacity=".28" />
        ))}
        <rect x={cx - half} y={-8} width={half * 2} height={2 * hem + 16} fill="url(#rig-depth)" />
        {burning && (
          <ellipse cx={cx} cy={hem * 0.35} rx={half * 0.62} ry={hem * 1.5} fill="url(#rig-glow)" />
        )}
      </g>
      <path d={mouth} fill="none" stroke="#1d2126" strokeWidth={7 * s} />
      <path d={mouth} fill="none" stroke="#e9dcc0" strokeOpacity=".5" strokeDasharray="5 4" />

      {/* Flying wires from the frame corners up to the envelope. */}
      <g stroke="#dfe5e8" strokeWidth={Math.max(1, 1.4 * s)} strokeOpacity=".9">
        {[-1, 1].flatMap((dir) =>
          [0.5, 0.86].map((k) => {
            const x = cx + dir * half * k;
            return <line key={`${dir}${k}`} x1={cx + dir * barHalf} y1={frameY} x2={x} y2={hemAt(x)} />;
          }),
        )}
      </g>

      {[-1, 1].map((dir) => (
        <Upright
          key={dir}
          dir={dir}
          foot={{ x: dir < 0 ? 1 : w - 1, y: h + 10 }}
          top={{ x: cx + dir * barHalf, y: frameY }}
          burner={{ x: cx + dir * canW * 0.62, y: frameY + bar / 2 + 7 * s }}
          pole={pole}
          s={s}
          h={h}
        />
      ))}

      {/* Burner frame: side rails come toward you, the front bar runs across. */}
      {[-1, 1].map((dir) => (
        <g key={dir} strokeLinecap="round">
          <line
            x1={cx + dir * barHalf}
            y1={frameY}
            x2={cx + dir * (barHalf + 150 * s)}
            y2={-20}
            stroke="#20272d"
            strokeWidth={bar * 1.5}
          />
          <line
            x1={cx + dir * barHalf}
            y1={frameY - bar * 0.2}
            x2={cx + dir * (barHalf + 150 * s)}
            y2={-20 - bar * 0.2}
            stroke={STEEL}
            strokeWidth={bar * 0.5}
          />
        </g>
      ))}
      <rect x={cx - barHalf} y={frameY - bar / 2} width={barHalf * 2} height={bar} rx={bar / 2} fill="url(#rig-tube)" />
      {[-1, 1].map((dir) => {
        const x0 = cx + dir * canW * 1.5;
        const x1 = cx + dir * (barHalf - 22 * s);
        return (
          <rect
            key={dir}
            x={Math.min(x0, x1)}
            y={frameY - bar * 0.75}
            width={Math.abs(x1 - x0)}
            height={bar * 1.5}
            rx={bar * 0.75}
            fill="url(#rig-pad)"
            stroke="#1e110a"
          />
        );
      })}
      {[-1, 1].map((dir) => (
        <g key={dir}>
          <circle cx={cx + dir * barHalf} cy={frameY} r={bar * 1.05} fill="url(#rig-tube)" stroke="#1b2126" />
          <circle cx={cx + dir * barHalf} cy={frameY} r={bar * 0.3} fill="#1b2126" />
          <rect
            x={cx + dir * barHalf - 3 * s}
            y={frameY - bar * 2.3}
            width={6 * s}
            height={bar * 1.5}
            rx={3 * s}
            fill="none"
            stroke={STEEL}
            strokeWidth={1.6 * s}
          />
        </g>
      ))}

      {[-1, 1].map((dir) => (
        <Burner
          key={dir}
          x={cx + dir * canW * 0.62}
          barTop={frameY - bar / 2}
          barBottom={frameY + bar / 2}
          canW={canW}
          canH={canH}
          dir={dir}
          s={s}
          burning={burning}
        />
      ))}
    </svg>
  );
}

interface Point {
  x: number;
  y: number;
}

/** A padded upright, bowed like the real nylon poles, with its fuel hose. */
function Upright(props: {
  dir: number;
  foot: Point;
  top: Point;
  burner: Point;
  pole: number;
  s: number;
  h: number;
}) {
  const { dir, foot, top, burner, pole, s, h } = props;
  // Nearly vertical at the foot, so it stays clear of the map credits in the corner.
  const mid = { x: foot.x + (top.x - foot.x) * 0.15, y: h * 0.5 };
  const d = `M${foot.x} ${foot.y}Q${mid.x} ${mid.y} ${top.x} ${top.y}`;
  const at = (t: number) => {
    const u = 1 - t;
    return {
      x: u * u * foot.x + 2 * u * t * mid.x + t * t * top.x,
      y: u * u * foot.y + 2 * u * t * mid.y + t * t * top.y,
      angle:
        (Math.atan2(u * (mid.y - foot.y) + t * (top.y - mid.y), u * (mid.x - foot.x) + t * (top.x - mid.x)) * 180) /
          Math.PI +
        90,
    };
  };
  const end = at(1);
  const hose =
    `M${foot.x} ${foot.y}Q${foot.x - dir * 30 * s} ${h * 0.55} ${top.x - dir * 12 * s} ${top.y + 8 * s}` +
    `Q${(top.x + burner.x) / 2} ${top.y + 46 * s} ${burner.x} ${burner.y}`;

  return (
    <g fill="none">
      <path d={hose} stroke="#0d1013" strokeWidth={5 * s} strokeLinecap="round" />
      <path d={hose} stroke="#5b6670" strokeWidth={1.2 * s} transform={`translate(${-1.2 * s} ${-1 * s})`} />

      <path d={d} stroke="#24140b" strokeWidth={pole} />
      <path d={d} stroke="#8a5a36" strokeWidth={pole - 3} />
      <path d={d} stroke="#000" strokeOpacity=".28" strokeWidth={pole * 0.3} transform={`translate(${pole * 0.24} 0)`} />
      <path d={d} stroke="#ffdcae" strokeOpacity=".4" strokeWidth={pole * 0.22} transform={`translate(${-pole * 0.2} 0)`} />
      <path d={d} stroke="#2a1a10" strokeWidth="1.2" strokeDasharray="5 4" />
      {[0.24, 0.5, 0.76].map((t) => {
        const p = at(t);
        return (
          <rect
            key={t}
            x={-pole / 2 - 1}
            y={-3.5 * s}
            width={pole + 2}
            height={7 * s}
            rx={1.5}
            fill={LEATHER}
            stroke="#1c0f08"
            transform={`translate(${p.x} ${p.y}) rotate(${p.angle})`}
          />
        );
      })}
      <rect
        x={-pole / 2 - 2}
        y={2 * s}
        width={pole + 4}
        height={20 * s}
        rx={2}
        fill="url(#rig-can)"
        stroke="#1b2126"
        transform={`translate(${end.x} ${end.y}) rotate(${end.angle})`}
      />
    </g>
  );
}

/** One burner: steel coil, pilot light, valve block, gauge and blast lever. */
function Burner(props: {
  x: number;
  barTop: number;
  barBottom: number;
  canW: number;
  canH: number;
  dir: number;
  s: number;
  burning: boolean;
}) {
  const { x, barTop, barBottom, canW, canH, dir, s, burning } = props;
  const top = barTop - 5 * s - canH;
  const a = canW * 0.36;
  const reach = top + 40;
  const flame = (k: number, f: number) =>
    `M${x - a * k} ${top}Q${x - a * k * 1.5} ${top - reach * f * 0.5} ${x} ${top - reach * f}` +
    `Q${x + a * k * 1.5} ${top - reach * f * 0.5} ${x + a * k} ${top}Z`;

  return (
    <g>
      {burning && (
        <g className="flame">
          <path d={flame(1, 1)} fill="#ff9d1e" />
          <path d={flame(0.6, 0.8)} fill="#fff1b8" />
          <path d={flame(0.9, 0.22)} fill="#4d8dff" fillOpacity=".75" />
        </g>
      )}
      <rect x={x - canW * 0.3} y={barTop - 6 * s} width={canW * 0.6} height={7 * s} fill="#232b32" />
      <rect x={x - canW / 2} y={top} width={canW} height={canH} rx={4 * s} fill="url(#rig-can)" stroke="#1b2126" />
      {[0.2, 0.4, 0.6, 0.8].map((k) => (
        <g key={k}>
          <line x1={x - canW / 2} x2={x + canW / 2} y1={top + canH * k} y2={top + canH * k} stroke="#000" strokeOpacity=".4" strokeWidth={1.4 * s} />
          <line x1={x - canW / 2} x2={x + canW / 2} y1={top + canH * k + 1.4 * s} y2={top + canH * k + 1.4 * s} stroke="#fff" strokeOpacity=".3" strokeWidth={0.8 * s} />
        </g>
      ))}
      <ellipse cx={x} cy={top} rx={canW / 2} ry={canW * 0.13} fill="#12181d" stroke={STEEL} strokeWidth={1.4 * s} />
      {!burning && <path d={`M${x - 2.5 * s} ${top}Q${x} ${top - 12 * s} ${x + 2.5 * s} ${top}Z`} fill="#6fb1ff" />}

      <rect x={x - canW * 0.24} y={barBottom} width={canW * 0.48} height={12 * s} rx={2 * s} fill="#2b343d" stroke="#151a1f" />
      <circle cx={x - dir * canW * 0.42} cy={barBottom + 7 * s} r={5.5 * s} fill="#f3f1ea" stroke="#2b343d" strokeWidth={1.6 * s} />
      <line x1={x - dir * canW * 0.42} y1={barBottom + 7 * s} x2={x - dir * canW * 0.42 + 2.5 * s} y2={barBottom + 4 * s} stroke="#c8322b" strokeWidth={1.2 * s} />
      <path
        d={`M${x} ${barBottom + 10 * s}L${x + dir * canW * 0.5} ${barBottom + 24 * s}`}
        stroke="#1b2126"
        strokeWidth={4.5 * s}
        strokeLinecap="round"
      />
      <path
        d={`M${x + dir * canW * 0.24} ${barBottom + 17 * s}L${x + dir * canW * 0.5} ${barBottom + 24 * s}`}
        stroke="#d5352d"
        strokeWidth={6.5 * s}
        strokeLinecap="round"
      />
    </g>
  );
}

/** Drag anywhere on the view to look around. */
export function LookLayer() {
  const last = useRef<{ x: number; y: number } | null>(null);
  return (
    <div
      className="absolute inset-x-0 top-0 bottom-8 cursor-grab touch-none active:cursor-grabbing"
      onPointerDown={(e) => {
        last.current = { x: e.clientX, y: e.clientY };
        e.currentTarget.setPointerCapture(e.pointerId);
      }}
      onPointerMove={(e) => {
        if (!last.current) return;
        const sim = useStore.getState().sim;
        sim?.look((last.current.x - e.clientX) * 0.16, (e.clientY - last.current.y) * 0.13);
        last.current = { x: e.clientX, y: e.clientY };
      }}
      onPointerUp={() => (last.current = null)}
      onPointerCancel={() => (last.current = null)}
      onDoubleClick={() => useStore.getState().sim?.recentre()}
    />
  );
}
