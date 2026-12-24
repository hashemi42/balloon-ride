"use client";

import { useEffect } from "react";
import { t } from "@/lib/strings";
import { decodeFlight } from "@/lib/share";
import { useStore } from "@/lib/store";
import { flightData, track } from "@/lib/track";
import { LookLayer, Rigging } from "./Basket";
import { BasketRim, Dock } from "./FlightDeck";
import { Hero } from "./Hero";
import { MAPS_KEY, MapStage } from "./MapStage";
import { Arrived, Invite, Welcome } from "./Panels";
import { Planner } from "./Planner";
import { ShareDialog } from "./ShareDialog";

/** Opens the flight in the link, then clears it so a reload starts fresh. */
function useSharedLink() {
  useEffect(() => {
    const open = () => {
      const shared = decodeFlight(location.hash);
      if (!shared) return;
      history.replaceState(null, "", location.pathname);
      track("link_opened", flightData(shared.route));
      useStore.getState().goHome();
      useStore.getState().openInvite(shared.route, shared.message);
    };
    open();
    window.addEventListener("hashchange", open);
    return () => window.removeEventListener("hashchange", open);
  }, []);
}

function useShortcuts() {
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      const s = useStore.getState();
      if (s.phase !== "flight" || s.shareOpen || e.ctrlKey || e.metaKey || e.altKey) return;
      const target = e.target as HTMLElement;
      if (target.closest("input, textarea")) return;
      const onButton = Boolean(target.closest("button"));
      const actions: Record<string, () => void> = {
        ArrowLeft: () => s.sim?.look(-4, 0),
        ArrowRight: () => s.sim?.look(4, 0),
        ArrowUp: () => s.sim?.look(0, 3),
        ArrowDown: () => s.sim?.look(0, -3),
        KeyB: () => s.setBurner(true),
        KeyV: () => s.setVent(true),
        KeyR: () => s.sim?.recentre(),
        KeyH: () => s.setControlsHidden(!s.controlsHidden),
      };
      if (!onButton) actions.Space = () => !e.repeat && s.setPlaying(!s.playing);
      const action = actions[e.code];
      if (!action) return;
      e.preventDefault();
      action();
    };
    const up = (e: KeyboardEvent) => {
      if (e.code === "KeyB") useStore.getState().setBurner(false);
      if (e.code === "KeyV") useStore.getState().setVent(false);
    };
    const release = () => {
      useStore.getState().setBurner(false);
      useStore.getState().setVent(false);
    };
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("blur", release);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("blur", release);
    };
  }, []);
}

export function BalloonApp() {
  const phase = useStore((s) => s.phase);
  const shareOpen = useStore((s) => s.shareOpen);
  const mapFailed = useStore((s) => s.mapFailed);
  const mapReady = useStore((s) => s.mapReady);
  const mapWanted = useStore((s) => s.mapWanted);
  const aboard = phase === "flight" || phase === "arrived";

  useSharedLink();
  useShortcuts();

  const lobby = phase === "welcome" || phase === "invite";
  const notice = mapFailed ? t.mapError : lobby && !MAPS_KEY ? t.noKey : null;
  // The film also covers the wait while the map loads for a first flight.
  const boarding = aboard && !mapReady && !mapFailed;

  return (
    <main className="flex h-dvh flex-col">
      <div className="relative min-h-0 flex-1 overflow-hidden">
        {mapWanted && <MapStage />}
        {lobby && <Hero />}
        {aboard && <Rigging />}
        {phase === "flight" && <LookLayer />}
        {aboard && <Dock />}

        {notice && (
          <p
            role="status"
            className={`glass absolute max-w-[min(26rem,65vw)] rounded-2xl px-4 py-2 text-sm leading-6 text-white/85 ${phase === "plan" ? "inset-x-3 bottom-14 mx-auto w-fit" : "end-3 top-3"}`}
          >
            {notice}
          </p>
        )}

        {phase === "welcome" && <Welcome />}
        {phase === "invite" && <Invite />}
        {phase === "plan" && <Planner />}
        {phase === "arrived" && <Arrived />}
      </div>
      {aboard && <BasketRim />}
      {boarding && <Hero cover message={t.mapLoading} />}
      {shareOpen && <ShareDialog />}
    </main>
  );
}
