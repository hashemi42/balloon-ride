import type { ReactNode } from "react";

/** A star as polygon points, pointing up. */
function star(cx: number, cy: number, r: number, tips = 5): string {
  return Array.from({ length: tips * 2 }, (_, i) => {
    const reach = i % 2 ? r * 0.45 : r;
    const turn = (Math.PI * i) / tips - Math.PI / 2;
    return `${(cx + reach * Math.cos(turn)).toFixed(2)},${(cy + reach * Math.sin(turn)).toFixed(2)}`;
  }).join(" ");
}

/** The Union Jack on a 30 by 20 field; Australia reuses it at half size. */
const unionJack = (
  <>
    <rect width="30" height="20" fill="#012169" />
    <path d="M0 0 30 20M30 0 0 20" stroke="#fff" strokeWidth="4" />
    <path d="M0 0 30 20M30 0 0 20" stroke="#c8102e" strokeWidth="1.6" />
    <path d="M15 0v20M0 10h30" stroke="#fff" strokeWidth="6.6" />
    <path d="M15 0v20M0 10h30" stroke="#c8102e" strokeWidth="4" />
  </>
);

const stripe = 20 / 13;

/**
 * Drawn here, not as emoji: Windows shows flag emoji as two letters.
 * Each is simplified to read at the size of a line of text.
 */
const FLAGS: Record<string, ReactNode> = {
  FR: (
    <>
      <rect width="30" height="20" fill="#fff" />
      <rect width="10" height="20" fill="#0055a4" />
      <rect x="20" width="10" height="20" fill="#ef4135" />
    </>
  ),
  IT: (
    <>
      <rect width="30" height="20" fill="#fff" />
      <rect width="10" height="20" fill="#009246" />
      <rect x="20" width="10" height="20" fill="#ce2b37" />
    </>
  ),
  ES: (
    <>
      <rect width="30" height="20" fill="#aa151b" />
      <rect y="5" width="30" height="10" fill="#f1bf00" />
    </>
  ),
  GB: unionJack,
  US: (
    <>
      <rect width="30" height="20" fill="#b22234" />
      {[1, 3, 5, 7, 9, 11].map((n) => (
        <rect key={n} y={n * stripe} width="30" height={stripe} fill="#fff" />
      ))}
      <rect width="13" height={7 * stripe} fill="#3c3b6e" />
      {[0, 1, 2, 3].flatMap((row) =>
        [0, 1, 2, 3, 4].map((col) => (
          <circle key={`${row}-${col}`} cx={1.7 + col * 2.4} cy={1.6 + row * 2.5} r="0.55" fill="#fff" />
        )),
      )}
    </>
  ),
  AU: (
    <>
      <rect width="30" height="20" fill="#00008b" />
      <svg width="15" height="10" viewBox="0 0 30 20">
        {unionJack}
      </svg>
      <g fill="#fff">
        <polygon points={star(7.5, 15, 2.6, 7)} />
        <polygon points={star(22.5, 3.6, 1.4, 7)} />
        <polygon points={star(18.6, 9, 1.4, 7)} />
        <polygon points={star(26.2, 7.6, 1.4, 7)} />
        <polygon points={star(22.5, 16.6, 1.4, 7)} />
        <polygon points={star(24.4, 11.4, 0.8)} />
      </g>
    </>
  ),
};

/** A small flag for a two-letter country code; nothing for a country not drawn yet. */
export function Flag({ country, className = "" }: { country?: string; className?: string }) {
  const flag = country && FLAGS[country];
  if (!flag) return null;
  return (
    <svg
      aria-hidden
      viewBox="0 0 30 20"
      className={`h-5 w-[1.875rem] shrink-0 rounded-[3px] shadow-sm ring-1 ring-white/25 ${className}`}
    >
      {flag}
    </svg>
  );
}
