"use client";

import {
  ArrowDownToLine,
  ChevronsDown,
  Clock,
  Ellipsis,
  Eye,
  EyeOff,
  Flame,
  LocateFixed,
  LogOut,
  type LucideIcon,
  MapPin,
  Minus,
  MoveVertical,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Send,
  Volume2,
  VolumeX,
  Wind,
} from "lucide-react";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { BASE_KMH, SPEEDS } from "@/lib/flight";
import { useStore } from "@/lib/store";
import { formatNumber, formatTime, t } from "@/lib/strings";
import { Radio } from "./Radio";
import { IconButton, Slider } from "./ui";

/** A button that acts for as long as it is held, by pointer or keyboard. */
function Hold(props: {
  label: string;
  hint: string;
  className: string;
  on?: boolean;
  onHold(held: boolean): void;
  children: ReactNode;
}) {
  const release = () => props.onHold(false);
  return (
    <button
      type="button"
      aria-label={`${props.label}: ${props.hint}`}
      title={props.hint}
      data-on={props.on}
      className={`grid shrink-0 touch-none place-items-center rounded-full select-none ${props.className}`}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        props.onHold(true);
      }}
      onPointerUp={release}
      onPointerCancel={release}
      onContextMenu={(e) => e.preventDefault()}
      onKeyDown={(e) => {
        if (e.key === " " || e.key === "Enter") {
          e.preventDefault();
          props.onHold(true);
        }
      }}
      onKeyUp={release}
      onBlur={release}
    >
      {props.children}
    </button>
  );
}

/** An on/off row in the menu. */
function Switch(props: { icon: LucideIcon; label: string; on: boolean; onToggle(): void }) {
  const Icon = props.icon;
  return (
    <button
      type="button"
      role="switch"
      aria-checked={props.on}
      onClick={props.onToggle}
      className="flex min-h-11 w-full items-center gap-3 rounded-2xl px-3 text-start text-sm hover:bg-white/10"
    >
      <Icon aria-hidden size={18} className="text-white/70" />
      <span className="flex-1">{props.label}</span>
      <span
        aria-hidden
        className={`flex h-6 w-10 items-center rounded-full p-0.5 transition-colors ${props.on ? "bg-flame" : "bg-white/20"}`}
      >
        <span className={`size-5 rounded-full bg-white transition-transform ${props.on ? "translate-x-4" : ""}`} />
      </span>
    </button>
  );
}

/** Everything used once in a while lives here, out of the way. */
function MoreMenu() {
  const s = useStore();
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const outside = (e: PointerEvent) => {
      if (!box.current?.contains(e.target as Node)) setOpen(false);
    };
    const escape = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", escape);
    };
  }, [open]);

  const actions = [
    { icon: LocateFixed, label: t.recentre, run: () => s.sim?.recentre() },
    { icon: ArrowDownToLine, label: t.lookDown, run: () => s.sim?.lookDown() },
    { icon: EyeOff, label: t.hide, run: () => s.setControlsHidden(true) },
    { icon: Send, label: t.share, run: () => s.setShareOpen(true) },
    { icon: RotateCcw, label: t.restart, run: () => s.route && s.startFlight(s.route) },
    { icon: LogOut, label: t.exit, run: s.goHome },
  ];

  return (
    <div ref={box} className="relative shrink-0">
      <button
        type="button"
        aria-label={t.more}
        title={t.more}
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className="glass grid size-12 place-items-center rounded-full hover:brightness-125"
      >
        <Ellipsis />
      </button>
      {open && (
        <div className="glass absolute right-0 bottom-full mb-3 w-64 rounded-3xl p-2">
          {actions.map(({ icon: Icon, label, run }) => (
            <button
              key={label}
              type="button"
              onClick={() => {
                setOpen(false);
                run();
              }}
              className="flex min-h-11 w-full items-center gap-3 rounded-2xl px-3 text-start text-sm hover:bg-white/10"
            >
              <Icon aria-hidden size={18} className="text-white/70" /> {label}
            </button>
          ))}
          <div className="mt-1 border-t border-white/10 pt-1">
            <div className="flex items-center gap-1 ps-1 pe-3">
              <IconButton
                label={s.radioMuted ? t.unmuteRadio : t.muteRadio}
                aria-pressed={s.radioMuted}
                className="size-10"
                onClick={s.toggleRadioMuted}
              >
                {s.radioMuted ? <VolumeX size={18} /> : <Volume2 size={18} />}
              </IconButton>
              <Slider
                label={t.radioVolume}
                value={s.radioMuted ? 0 : s.radioVolume}
                min={0}
                max={1}
                step={0.05}
                onChange={s.setRadioVolume}
              />
            </div>
            <Switch icon={Flame} label={t.burnerSound} on={s.burnerSound} onToggle={s.toggleBurnerSound} />
            <Switch icon={Wind} label={t.windSound} on={s.windSound} onToggle={s.toggleWindSound} />
          </div>
        </div>
      )}
    </div>
  );
}

/** The controls, floating over the bottom of the view so the city stays in sight. */
export function Dock() {
  const s = useStore();
  const ended = s.phase === "arrived";
  const hidden = s.controlsHidden;
  if (!s.route) return null;

  const step = SPEEDS.indexOf(s.speed);
  const stepSpeed = (by: number) => s.setSpeed(SPEEDS[step + by]);

  return (
    // The bottom strip stays free on a phone: the map credits live there.
    <div className="pointer-events-none absolute inset-x-0 bottom-11 px-3 sm:bottom-3 sm:px-48 *:pointer-events-auto">
      {hidden && !ended && (
        <button
          type="button"
          className="glass mx-auto flex min-h-11 items-center gap-2 rounded-full px-5 text-sm"
          onClick={() => s.setControlsHidden(false)}
        >
          <Eye size={18} aria-hidden /> {t.show}
        </button>
      )}

      {/* Hidden with CSS, not unmounted, so the radio keeps playing. */}
      <div
        className={`mx-auto grid w-full max-w-3xl grid-cols-[auto_1fr] items-center gap-x-2 gap-y-3 sm:grid-cols-[1fr_auto_1fr] sm:gap-x-5 ${hidden || ended ? "hidden" : ""}`}
      >
        <div className="relative col-span-2 flex items-center justify-center gap-4 sm:order-2 sm:col-span-1">
          <Hold
            label={t.vent}
            hint={t.ventHint}
            className="glass size-12 text-[9px] font-semibold tracking-wider uppercase hover:brightness-125 active:scale-95"
            onHold={s.setVent}
          >
            <span className="grid justify-items-center">
              <ChevronsDown aria-hidden size={18} />
              {t.vent}
            </span>
          </Hold>
          <Hold
            label={t.burner}
            hint={t.burnerHint}
            className="burner size-[4.25rem] text-[10px] font-bold tracking-wider text-white uppercase"
            on={s.hud.burning}
            onHold={s.setBurner}
          >
            <span className="grid justify-items-center">
              <Flame aria-hidden size={24} />
              {t.burner}
            </span>
          </Hold>
          <IconButton
            label={s.playing ? t.pause : t.play}
            className="glass size-12 text-white hover:brightness-125"
            onClick={() => s.setPlaying(!s.playing)}
          >
            {s.playing ? <Pause size={20} /> : <Play size={20} />}
          </IconButton>
          {/* On a phone the menu sits at the end of this row, to leave room below. */}
          <div className="absolute right-0 sm:hidden">
            <MoreMenu />
          </div>
        </div>

        <div
          role="group"
          aria-label={t.speed}
          className="glass order-2 flex items-center justify-self-start rounded-full p-1 sm:order-1 sm:justify-self-end"
        >
          <IconButton label={t.slower} className="size-10" disabled={step <= 0} onClick={() => stepSpeed(-1)}>
            <Minus size={18} />
          </IconButton>
          <p aria-live="polite" className="w-16 text-center leading-tight">
            <span className="block font-semibold tabular-nums">{formatNumber(BASE_KMH * s.speed)}</span>
            <span className="block text-[10px] font-semibold tracking-[0.14em] text-white/60 uppercase">{t.kmh}</span>
          </p>
          <IconButton
            label={t.faster}
            className="size-10"
            disabled={step >= SPEEDS.length - 1}
            onClick={() => stepSpeed(1)}
          >
            <Plus size={18} />
          </IconButton>
        </div>

        <div className="order-3 flex min-w-0 items-center gap-2 sm:justify-self-start">
          <Radio route={s.route} />
          <div className="hidden sm:block">
            <MoreMenu />
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * The padded rim you look over, at the very bottom of the screen. A small
 * instrument plate on it shows height, distance to go and time left.
 */
export function BasketRim() {
  const s = useStore();
  const readings = [
    { icon: MoveVertical, label: t.height, value: `${formatNumber(s.hud.height)} ${t.metre}` },
    { icon: MapPin, label: t.left, value: `${formatNumber(s.hud.metresLeft / 1000, 1)} ${t.km}` },
    { icon: Clock, label: t.time, value: formatTime(s.hud.secondsLeft) },
  ];
  return (
    <footer className="relative z-10 shrink-0">
      <div className="rim">
        {s.phase === "flight" && (
          <dl className="plate absolute inset-y-[4px] right-11 flex items-center gap-3 px-3 text-xs sm:gap-4">
            {readings.map(({ icon: Icon, label, value }) => (
              <div key={label} className="flex items-center gap-1.5" title={label}>
                <dt>
                  <Icon aria-hidden size={12} className="text-[#d9bc7a]" />
                  <span className="sr-only">{label}</span>
                </dt>
                <dd className="font-semibold whitespace-nowrap tabular-nums">{value}</dd>
              </div>
            ))}
          </dl>
        )}
      </div>
      <div className="wicker relative h-[calc(0.5rem+env(safe-area-inset-bottom))]">
        {s.phase === "flight" && (
          <Slider
            className="trip absolute inset-x-0 -top-[5.5px]"
            label={t.progress}
            value={s.hud.progress}
            min={0}
            max={1}
            step={0.005}
            text={`${formatNumber(s.hud.progress * 100)}%`}
            // Stop just short, so dragging to the end still lands gently.
            onChange={(v) => s.seek(Math.min(v, 0.97))}
          />
        )}
      </div>
    </footer>
  );
}
