"use client";

import { useEffect, useRef } from "react";

/**
 * The looping film behind the first screen, with a soft shade under the text.
 * With `cover` it fills the whole window while the map loads for a flight.
 */
export function Hero({ cover, message }: { cover?: boolean; message?: string }) {
  const video = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const el = video.current;
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    // Set here because browsers only allow silent films to start on their own.
    el.muted = true;
    el.play().catch(() => {
      // Autoplay refused (for example in low power mode): the still stays.
    });
  }, []);

  return (
    <div className={`${cover ? "fixed z-20" : "absolute"} inset-0 overflow-hidden bg-ink`}>
      <video
        ref={video}
        aria-hidden
        tabIndex={-1}
        className="absolute inset-0 size-full object-cover object-[88%_center] sm:object-center"
        src="/hero.mp4"
        poster="/hero.jpg"
        loop
        muted
        playsInline
        preload="auto"
        disablePictureInPicture
      />
      <div className="hero-shade absolute inset-0" />
      {message && (
        <p
          role="status"
          className="absolute inset-x-4 top-1/2 mx-auto w-fit -translate-y-1/2 glass rounded-full px-6 py-3 text-center font-medium"
        >
          {message}
        </p>
      )}
    </div>
  );
}
