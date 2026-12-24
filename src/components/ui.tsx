import type { ButtonHTMLAttributes, CSSProperties, ReactNode } from "react";

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement>;

export function Primary({ className = "", ...props }: ButtonProps) {
  return (
    <button
      type="button"
      className={`min-h-12 rounded-full bg-flame px-6 font-bold text-ink hover:bg-[#ffc653] disabled:cursor-not-allowed disabled:opacity-40 ${className}`}
      {...props}
    />
  );
}

export function Secondary({ className = "", ...props }: ButtonProps) {
  return (
    <button
      type="button"
      className={`min-h-12 rounded-full border border-white/25 px-6 font-medium text-white hover:bg-white/10 ${className}`}
      {...props}
    />
  );
}

export function IconButton({
  label,
  className = "",
  ...props
}: ButtonProps & { label: string }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={`grid size-11 shrink-0 place-items-center rounded-full text-white/80 hover:bg-white/10 hover:text-white disabled:opacity-40 ${className}`}
      {...props}
    />
  );
}

export function Slider({
  label,
  value,
  min,
  max,
  step,
  text,
  className,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  text?: string;
  className?: string;
  onChange(value: number): void;
}) {
  const fill = ((value - min) / (max - min)) * 100;
  return (
    <input
      type="range"
      className={className}
      aria-label={label}
      aria-valuetext={text}
      title={label}
      min={min}
      max={max}
      step={step}
      value={value}
      onChange={(e) => onChange(Number(e.target.value))}
      style={{ "--fill": `${fill}%` } as CSSProperties}
    />
  );
}

/** Sits clear of the map's bottom edge, where Google's credits must show. */
export function Panel({ label, children }: { label: string; children: ReactNode }) {
  return (
    <section
      aria-label={label}
      className="absolute inset-x-3 bottom-10 max-h-[calc(100%-7rem)] overflow-y-auto glass rounded-3xl p-5 sm:inset-x-auto sm:start-8 sm:w-[25rem] sm:p-6"
    >
      {children}
    </section>
  );
}
