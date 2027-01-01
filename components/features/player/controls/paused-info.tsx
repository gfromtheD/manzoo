"use client";

/**
 * Ficha en pausa: al parar un momento, la imagen se oscurece y aparece qué se está viendo. Poca información y con
 * aire: título, una línea de datos en texto llano, la sinopsis corta y quién la firma. Sin etiquetas, puntos ni
 * chips. Aparece en cuanto se pausa y se va al reanudar.
 */
import type { MediaItem } from "@/types/catalog";
import type { Credit } from "./options-sheet";

function metaLine(item: MediaItem): string {
  const parts = [String(item.year)];
  if (item.kind === "movie" && item.runtime) parts.push(item.runtime);
  if (item.kind === "series") parts.push(`${item.seasons} ${item.seasons === 1 ? "temporada" : "temporadas"}`);
  const genre = item.categories[0];
  if (genre) parts.push(genre);
  return parts.filter(Boolean).join("   ");
}

/** «De Nombre», o «De Nombre y Nombre» si hay dos; con más, los dos primeros. */
function byline(credits: Credit[]): string | null {
  const names = credits.slice(0, 2).map((c) => c.name);
  if (names.length === 0) return null;
  return `De ${names.join(" y ")}`;
}

export function PausedInfo({ visible, item, credits }: {
  visible: boolean;
  item: MediaItem;
  credits: Credit[];
}) {
  const by = byline(credits);
  return (
    <>
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 transition-opacity ease-out"
        style={{
          zIndex: 6,
          opacity: visible ? 1 : 0,
          transitionDuration: visible ? "250ms" : "150ms",
          background: "linear-gradient(90deg, rgba(4,4,6,0.8) 0%, rgba(4,4,6,0.5) 50%, rgba(4,4,6,0.28) 100%)",
        }}
      />

      <section
        aria-label={`En pausa: ${item.title}`}
        aria-hidden={!visible}
        className="pointer-events-none absolute left-[max(2rem,env(safe-area-inset-left))] right-[max(2rem,env(safe-area-inset-right))]
          bottom-[calc(9.5rem+env(safe-area-inset-bottom))] max-w-[30rem] transition-[opacity,transform] ease-out
          max-sm:left-6 max-sm:right-6 max-sm:bottom-[calc(8.5rem+env(safe-area-inset-bottom))] [@media(max-height:560px)]:hidden"
        style={{
          zIndex: 8,
          opacity: visible ? 1 : 0,
          transform: visible ? "translateY(0)" : "translateY(8px)",
          transitionDuration: visible ? "250ms" : "150ms",
        }}
      >
        <h2
          className="text-[clamp(2rem,1.3rem+3vw,3.5rem)] leading-[1.05] font-semibold break-words text-white line-clamp-2"
          style={{ fontFamily: "var(--font-heading)", textShadow: "0 2px 30px rgba(0,0,0,0.5)" }}
        >
          {item.title}
        </h2>

        <p className="mt-4 text-[0.875rem] whitespace-pre text-white/55">{metaLine(item)}</p>

        {item.synopsis && (
          <p className="mt-5 line-clamp-2 text-[1rem] leading-[1.7] text-white/80 max-sm:text-[0.9375rem]">
            {item.synopsis}
          </p>
        )}

        {by && <p className="mt-5 text-[0.875rem] text-white/50 max-sm:hidden">{by}</p>}
      </section>
    </>
  );
}
