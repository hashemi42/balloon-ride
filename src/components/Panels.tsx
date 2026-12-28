"use client";

import { ChevronRight, Route as RouteIcon } from "lucide-react";
import { useState } from "react";
import { flightSeconds, tourSpeed } from "@/lib/flight";
import { routeMetres } from "@/lib/path";
import { formatNumber, t } from "@/lib/strings";
import { PRESETS } from "@/lib/presets";
import { useStore } from "@/lib/store";
import { track } from "@/lib/track";
import type { Route } from "@/lib/types";
import { Flag } from "./Flag";
import { Panel, Primary, Secondary } from "./ui";

const km = (route: Pick<Route, "from" | "to" | "via">) => routeMetres(route) / 1000;

export function Welcome() {
  const { startFlight, openPlan } = useStore();
  return (
    <section
      aria-label={t.title}
      className="absolute inset-0 flex flex-col overflow-y-auto p-4 pb-6 sm:p-12 lg:p-20"
    >
      {/* Auto margins, not justify-*: a list taller than the screen must still scroll from its top. */}
      <div className="reveal mt-auto w-full max-w-md sm:my-auto">
        <p className="text-xs font-semibold uppercase tracking-[0.22em] text-flame">{t.title}</p>
        <h1 className="mt-3 font-display text-[2.6rem] leading-[1.02] font-medium tracking-tight sm:text-6xl">
          {t.headline}
        </h1>
        <p className="mt-3 max-w-xs text-lg text-white/85">{t.intro}</p>
        <div className="glass mt-6 rounded-3xl p-2">
          {/* About four and a half rows show, so the cut row says there is more to scroll. */}
          <ul className="tours max-h-[min(19.5rem,46dvh)] overflow-y-auto overscroll-contain pb-3">
            {PRESETS.map((preset) => (
              <li key={preset.presetId}>
                <button
                  type="button"
                  onClick={() => startFlight(preset)}
                  className="group flex min-h-16 w-full items-center gap-3 rounded-2xl px-4 py-2.5 text-start transition-colors hover:bg-white/10"
                >
                  <Flag country={preset.country} />
                  <span className="min-w-0 flex-1">
                    <span className="block font-display text-xl">{preset.city}</span>
                    <span className="block text-sm text-white/70">{preset.path}</span>
                  </span>
                  <span className="text-end text-sm whitespace-nowrap text-white/70 tabular-nums">
                    {formatNumber(km(preset), 1)} {t.km}
                    <span className="block">
                      {Math.round(flightSeconds(preset) / tourSpeed(preset) / 60)} {t.minutes}
                    </span>
                  </span>
                  <ChevronRight
                    aria-hidden
                    size={20}
                    className="shrink-0 text-white/50 transition group-hover:translate-x-0.5 group-hover:text-flame"
                  />
                </button>
              </li>
            ))}
          </ul>
          <button
            type="button"
            onClick={openPlan}
            className="mt-1 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl border-t border-white/10 font-medium transition-colors hover:bg-white/10"
          >
            <RouteIcon aria-hidden size={18} /> {t.drawOwn}
          </button>
        </div>
      </div>
    </section>
  );
}

export function Invite() {
  const { route, message, startFlight } = useStore();
  if (!route) return null;
  return (
    <Panel label={t.invite}>
      <h1 className="font-display text-3xl font-medium">{t.invite}</h1>
      <p dir="auto" className="my-4 whitespace-pre-line break-words text-lg leading-8">
        {message || t.inviteEmpty}
      </p>
      <Primary className="w-full" onClick={() => startFlight(route)}>
        {t.start}
      </Primary>
    </Panel>
  );
}

export function Arrived() {
  const { route, startFlight, goHome, setShareOpen } = useStore();
  const [asked, setAsked] = useState(false);
  if (!route) return null;
  return (
    <Panel label={t.arrived}>
      <h1 className="font-display text-3xl font-medium">{t.arrived}</h1>
      <p className="mt-1 text-mist">{t.arrivedText}</p>
      <div className="mt-4 grid gap-2">
        <Primary onClick={() => setShareOpen(true)}>{t.share}</Primary>
        {asked ? (
          <p role="status" className="py-3 text-center text-sm text-mist">
            {t.giftSoon}
          </p>
        ) : (
          <Secondary
            onClick={() => {
              track("gift_click");
              setAsked(true);
            }}
          >
            {t.gift}
          </Secondary>
        )}
        <div className="flex gap-2">
          <Secondary className="flex-1 px-2" onClick={() => startFlight(route)}>
            {t.again}
          </Secondary>
          <Secondary className="flex-1 px-2" onClick={goHome}>
            {t.newFlight}
          </Secondary>
        </div>
      </div>
    </Panel>
  );
}
