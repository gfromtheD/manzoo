/**
 * Fondo de las páginas públicas (la bienvenida y los textos legales): sobre el negro de la página, tres manchas de color
 * muy suaves (dos verdes y un teal) que derivan despacio detrás del contenido.
 *
 * Barato de pintar: cada mancha es un degradado radial (no un filtro de desenfoque) y solo se anima `transform`. Va
 * fijo y con `z-index: -1`, así queda detrás de todo sin necesidad de dar capa al resto del contenido. Con movimiento
 * reducido se queda quieto.
 *
 * Dentro de la plataforma el fondo es otro, fijo en todas las secciones: SiteBackdrop.
 */
const BLOBS = [
  { name: "a", rgb: "34,177,107", alpha: 0.4, className: "-left-[14%] -top-[22%] h-[90vh] w-[75vw]" },
  { name: "c", rgb: "19,140,150", alpha: 0.3, className: "-bottom-[32%] left-[14%] h-[85vh] w-[80vw]" },
  { name: "d", rgb: "34,177,107", alpha: 0.26, className: "-bottom-[18%] -right-[10%] h-[70vh] w-[55vw]" },
] as const;

export function SiteAurora() {
  return (
    <div
      aria-hidden="true"
      data-site-aurora=""
      className="pointer-events-none fixed inset-0 -z-[1] overflow-hidden"
      style={{ contain: "strict" }}
    >
      {BLOBS.map((blob) => (
        <div
          key={blob.name}
          data-aurora-blob={blob.name}
          className={`aurora-${blob.name} absolute rounded-full will-change-transform ${blob.className}`}
          style={{
            backgroundImage: `radial-gradient(closest-side, rgba(${blob.rgb},${blob.alpha}) 0%, rgba(${blob.rgb},${(blob.alpha * 0.55).toFixed(3)}) 45%, rgba(${blob.rgb},0) 100%)`,
          }}
        />
      ))}
    </div>
  );
}
