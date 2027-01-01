"use client";

/**
 * Piezas de cristal del reproductor: botón redondo, grupo en píldora, panel (tarjeta en escritorio, hoja inferior en
 * móvil), filas de menú, deslizador y selector segmentado. Fondo translúcido con desenfoque para leerse sobre
 * cualquier imagen; el verde de Manzoo marca lo activo.
 */
import type { ReactNode } from "react";
import { IconCheck, IconChevronLeft, IconChevronRight, IconClose } from "./player-icons";

export const GLASS = "border border-white/10 bg-[color-mix(in_srgb,var(--gma-panel)_72%,transparent)] backdrop-blur-xl backdrop-saturate-150";
const PRESS = "transition-[background-color,color,transform] duration-150 active:scale-[0.94] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#22B16B]";

export function GlassButton({ label, onClick, active = false, size = 44, children, className = "", disabled = false }: {
  label: string; onClick: () => void; active?: boolean; size?: number; children: ReactNode; className?: string; disabled?: boolean;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      aria-pressed={active || undefined}
      disabled={disabled}
      onClick={(e) => { e.stopPropagation(); onClick(); }}
      style={{ width: size, height: size }}
      className={`${GLASS} ${PRESS} flex shrink-0 items-center justify-center rounded-full ${
        active ? "text-[#2fd884]" : "text-white/90 hover:bg-[color-mix(in_srgb,var(--gma-surface)_85%,transparent)]"
      } disabled:opacity-35 ${className}`}
    >
      {children}
    </button>
  );
}

/** Botón dentro de una píldora: sin borde propio. */
export function GroupButton({ label, onClick, active = false, children, disabled = false }: {
  label: string; onClick: () => void; active?: boolean; children: ReactNode; disabled?: boolean;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      aria-pressed={active || undefined}
      disabled={disabled}
      onClick={(e) => { e.stopPropagation(); onClick(); }}
      className={`${PRESS} flex h-11 w-11 items-center justify-center rounded-full ${
        active ? "text-[#2fd884]" : "text-white/90 hover:bg-white/10"
      } disabled:opacity-35`}
    >
      {children}
    </button>
  );
}

export function GlassGroup({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`${GLASS} flex items-center gap-0.5 rounded-full p-0.5 ${className}`}>{children}</div>;
}

/**
 * Panel de opciones. En pantallas anchas flota sobre la barra inferior, a la derecha; en móvil sube desde abajo.
 * `onBack` muestra la flecha de volver al menú principal.
 */
export function Sheet({ title, onClose, onBack, children, labelledBy }: {
  title: string; onClose: () => void; onBack?: () => void; children: ReactNode; labelledBy: string;
}) {
  return (
    <div
      role="dialog"
      aria-modal="false"
      aria-labelledby={labelledBy}
      onClick={(e) => e.stopPropagation()}
      onPointerDown={(e) => e.stopPropagation()}
      className={`${GLASS} pointer-events-auto absolute z-30 flex flex-col overflow-hidden bg-[color-mix(in_srgb,var(--gma-panel)_92%,transparent)] shadow-[0_24px_64px_rgba(0,0,0,0.6)]
        inset-x-2 bottom-[max(0.5rem,env(safe-area-inset-bottom))] max-h-[min(72dvh,560px)] rounded-[22px]
        sm:inset-x-auto sm:right-[max(1rem,env(safe-area-inset-right))] sm:bottom-[calc(7.5rem+env(safe-area-inset-bottom))] sm:w-[360px] sm:max-h-[min(70dvh,580px)]`}
      style={{ animation: "playerSheetIn 0.22s cubic-bezier(0.16,1,0.3,1) both" }}
    >
      <div className="flex items-center gap-1 border-b border-white/8 px-2 py-2">
        {onBack ? (
          <button type="button" onClick={onBack} aria-label="Volver" className={`${PRESS} flex h-10 w-10 items-center justify-center rounded-full text-white/80 hover:bg-white/10`}>
            <IconChevronLeft size={20} />
          </button>
        ) : <span className="w-2" />}
        <h2 id={labelledBy} className="min-w-0 flex-1 truncate text-[0.9375rem] font-semibold text-white">{title}</h2>
        <button type="button" onClick={onClose} aria-label="Cerrar" className={`${PRESS} flex h-10 w-10 items-center justify-center rounded-full text-white/70 hover:bg-white/10`}>
          <IconClose size={18} />
        </button>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-2 py-2">{children}</div>
    </div>
  );
}

export function MenuRow({ icon, label, value, onClick, active = false, chevron = true }: {
  icon: ReactNode; label: string; value?: string; onClick: () => void; active?: boolean; chevron?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`${PRESS} flex min-h-12 w-full items-center gap-3 rounded-2xl px-3 text-left hover:bg-white/8`}
    >
      <span className={`flex h-8 w-8 shrink-0 items-center justify-center ${active ? "text-[#2fd884]" : "text-white/85"}`}>{icon}</span>
      <span className="min-w-0 flex-1 text-[0.9063rem] text-white">{label}</span>
      {value && <span className={`shrink-0 text-[0.8125rem] tabular-nums ${active ? "text-[#2fd884]" : "text-white/45"}`}>{value}</span>}
      {chevron && <IconChevronRight size={16} className="shrink-0 text-white/30" />}
    </button>
  );
}

export function ChoiceRow({ label, detail, selected, onClick }: { label: string; detail?: string; selected: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      role="menuitemradio"
      aria-checked={selected}
      onClick={onClick}
      className={`${PRESS} flex min-h-11 w-full items-center gap-3 rounded-2xl px-3 text-left hover:bg-white/8`}
    >
      <span className="flex w-5 shrink-0 justify-center text-[#2fd884]">{selected && <IconCheck size={18} />}</span>
      <span className={`min-w-0 flex-1 text-[0.9063rem] ${selected ? "text-white" : "text-white/75"}`}>{label}</span>
      {detail && <span className="shrink-0 text-[0.8125rem] tabular-nums text-white/40">{detail}</span>}
    </button>
  );
}

export function ToggleRow({ icon, label, checked, onChange }: { icon: ReactNode; label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className={`${PRESS} flex min-h-12 w-full items-center gap-3 rounded-2xl px-3 text-left hover:bg-white/8`}
    >
      <span className="flex h-8 w-8 shrink-0 items-center justify-center text-white/85">{icon}</span>
      <span className="min-w-0 flex-1 text-[0.9063rem] text-white">{label}</span>
      <span className={`relative h-[26px] w-[44px] shrink-0 rounded-full transition-colors duration-200 ${checked ? "bg-[#22B16B]" : "bg-white/20"}`}>
        <span className={`absolute top-[3px] h-5 w-5 rounded-full bg-white shadow transition-transform duration-200 ${checked ? "translate-x-[21px]" : "translate-x-[3px]"}`} />
      </span>
    </button>
  );
}

export function RangeRow({ label, value, display, min, max, step, onChange, onReset }: {
  label: string; value: number; display: string; min: number; max: number; step: number;
  onChange: (v: number) => void; onReset?: () => void;
}) {
  const pct = ((value - min) / (max - min)) * 100;
  return (
    <div className="px-3 py-2.5">
      <div className="mb-2 flex items-center justify-between gap-3">
        <span className="text-[0.875rem] text-white/80">{label}</span>
        <span className="flex items-center gap-2">
          <span className="text-[0.8125rem] font-semibold tabular-nums text-white">{display}</span>
          {onReset && (
            <button type="button" onClick={onReset} className="rounded-full px-2 py-0.5 text-[0.75rem] text-white/50 hover:bg-white/10 hover:text-white">
              Restablecer
            </button>
          )}
        </span>
      </div>
      <input
        type="range"
        aria-label={label}
        min={min} max={max} step={step} value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="player-range h-7 w-full cursor-pointer"
        style={{ ["--fill" as string]: `${pct}%` }}
      />
    </div>
  );
}

export function Segmented<T extends string | number>({ options, value, onChange, format, label }: {
  options: readonly T[]; value: T; onChange: (v: T) => void; format: (v: T) => string; label: string;
}) {
  return (
    <div role="radiogroup" aria-label={label} className="grid gap-1 px-2 py-1.5" style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}>
      {options.map((o) => (
        <button
          key={String(o)}
          type="button"
          role="radio"
          aria-checked={o === value}
          onClick={() => onChange(o)}
          className={`${PRESS} h-10 rounded-xl text-[0.8125rem] font-semibold tabular-nums ${
            o === value ? "bg-[#22B16B] text-[#03130b]" : "bg-white/8 text-white/75 hover:bg-white/14"
          }`}
        >
          {format(o)}
        </button>
      ))}
    </div>
  );
}

export function SectionLabel({ children }: { children: ReactNode }) {
  return <p className="px-3 pb-1 pt-3 text-[0.75rem] font-semibold text-white/40">{children}</p>;
}

export function Note({ children }: { children: ReactNode }) {
  return <p className="px-3 py-2 text-[0.8125rem] leading-relaxed text-white/50">{children}</p>;
}
