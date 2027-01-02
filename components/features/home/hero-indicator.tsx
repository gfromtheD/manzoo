"use client";

import { useState } from "react";
import { GmaIcon } from "@/components/ui/gma-icon";

interface HeroIndicatorProps {
  readonly count: number;
  readonly activeIndex: number;
  readonly onSelect: (index: number) => void;
  /** Pausa el avance (p. ej. mientras suena un tráiler): detiene el llenado del punto activo. */
  readonly isPaused: boolean;
  /** El llenado del punto activo terminó: toca pasar a la siguiente diapositiva. */
  readonly onComplete: () => void;
}

/**
 * Indicador de diapositivas del hero: discreto (puntos de 6 px semitransparentes, sin sombra) para no competir con la
 * portada; vuelve a verse entero al pasar el ratón o al llegar con el teclado. El punto activo se alarga a 24 px y se
 * llena de izquierda a derecha en 8 s (animación CSS `dot-fill-anim`); al terminar avisa con `onComplete`, así el
 * temporizador y lo que se ve son siempre la misma cosa. Con movimiento reducido el CSS desactiva
 * la animación: el punto queda lleno y no hay avance automático (sin depender de JS, sin desajuste
 * de hidratación).
 * Cada punto se pulsa en un área de 24 px y el botón de pausa detiene el avance automático hasta que se reanude.
 */
export function HeroIndicator({ count, activeIndex, onSelect, isPaused, onComplete }: HeroIndicatorProps) {
  const [isStopped, setIsStopped] = useState(false);
  if (count < 2) return null;
  return (
    <div className="absolute bottom-8 left-1/2 z-30 hidden -translate-x-1/2 items-center opacity-60 transition-opacity duration-300 hover:opacity-100 focus-within:opacity-100 motion-reduce:transition-none lg:flex">
      <div className="flex items-center" role="group" aria-label="Diapositivas destacadas">
        {Array.from({ length: count }, (_, i) => {
          const isActive = i === activeIndex;
          return (
            <button
              key={i}
              type="button"
              aria-label={`Ir a la diapositiva ${i + 1} de ${count}`}
              aria-current={isActive ? "true" : undefined}
              onClick={() => onSelect(i)}
              className="group flex h-6 min-w-6 cursor-pointer items-center justify-center rounded-full px-1 focus-visible:outline-2 focus-visible:outline-white"
            >
              <span
                className={`block h-1.5 overflow-hidden rounded-full transition-[width,background-color] duration-300 motion-reduce:transition-none ${
                  isActive ? "w-6 bg-white/20" : "w-1.5 bg-white/55 group-hover:bg-white/90"
                }`}
              >
                {isActive && (
                  <span
                    // Se reinicia al cambiar de diapositiva (key) y se detiene con `isPaused` o con el botón de pausa.
                    key={activeIndex}
                    className="dot-filling block h-full w-full bg-white/80"
                    style={{ animationPlayState: isPaused || isStopped ? "paused" : "running" }}
                    onAnimationEnd={onComplete}
                  />
                )}
              </span>
            </button>
          );
        })}
      </div>
      {/* Con movimiento reducido no hay avance automático que pausar. */}
      <button
        type="button"
        onClick={() => setIsStopped((v) => !v)}
        aria-label={isStopped ? "Reanudar el avance automático" : "Pausar el avance automático"}
        className="ml-1 flex h-6 w-6 cursor-pointer items-center justify-center rounded-full text-white focus-visible:outline-2 focus-visible:outline-white motion-reduce:hidden"
      >
        <GmaIcon name={isStopped ? "play" : "pause"} size={12} />
      </button>
    </div>
  );
}
