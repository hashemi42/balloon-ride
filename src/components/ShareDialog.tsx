"use client";

import { X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { formatNumber, t } from "@/lib/strings";
import { encodeFlight, MAX_MESSAGE } from "@/lib/share";
import { useStore } from "@/lib/store";
import { track } from "@/lib/track";
import { IconButton, Primary } from "./ui";

export function ShareDialog() {
  const { route, cruise, message, setMessage, setShareOpen } = useStore();
  const dialog = useRef<HTMLDialogElement>(null);
  const [status, setStatus] = useState<"idle" | "copied" | "failed">("idle");

  useEffect(() => dialog.current?.showModal(), []);
  if (!route) return null;

  const url = `${location.origin}${location.pathname}${encodeFlight({
    route: { ...route, cruise },
    message,
  })}`;

  return (
    <dialog
      ref={dialog}
      aria-labelledby="share-title"
      onClose={() => setShareOpen(false)}
      className="m-auto w-[min(26rem,calc(100vw-1.5rem))] glass rounded-3xl p-5 text-white backdrop:bg-black/50"
    >
      <div className="flex items-center justify-between">
        <h2 id="share-title" className="font-display text-2xl font-medium">
          {t.shareTitle}
        </h2>
        <IconButton label={t.close} onClick={() => dialog.current?.close()}>
          <X />
        </IconButton>
      </div>
      <label className="mt-3 block text-sm text-mist">
        {t.message}
        <textarea
          dir="auto"
          rows={3}
          maxLength={MAX_MESSAGE}
          value={message}
          placeholder={t.messageHint}
          onChange={(e) => {
            setMessage(e.target.value);
            setStatus("idle");
          }}
          className="mt-1 block w-full resize-none rounded-2xl border border-white/20 bg-white/10 p-3 text-base text-white placeholder:text-white/55"
        />
      </label>
      <p className="mt-1 text-end text-xs text-mist">
        {formatNumber(message.length)} / {formatNumber(MAX_MESSAGE)}
      </p>
      <input
        readOnly
        aria-label={t.shareTitle}
        value={url}
        onFocus={(e) => e.target.select()}
        className="mt-2 w-full truncate rounded-full border border-white/20 bg-transparent px-4 py-2 text-sm text-mist"
      />
      <Primary
        className="mt-3 w-full"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(url);
            track("link_copied");
            setStatus("copied");
          } catch {
            setStatus("failed");
          }
        }}
      >
        {status === "copied" ? t.copied : t.copy}
      </Primary>
      <p role="status" className="mt-2 text-sm text-[#ffb3a8]">
        {status === "failed" && t.copyFailed}
      </p>
    </dialog>
  );
}
