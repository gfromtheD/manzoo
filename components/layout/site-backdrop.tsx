/**
 * Fondo fijo de toda la plataforma (Inicio, Películas, Cortos, fichas, buscador, Mi Espacio…): negro liso, igual en
 * todas las secciones y sin cambiar con cada portada. Antes era un degradado verde (24-12-2026); G lo prefirió negro
 * al verlo así en la tele de la bienvenida. Es el mismo negro de la bienvenida (`#070709`).
 *
 * Fijo y con `z-index: -1`: queda detrás de todo sin dar capa al contenido. Las páginas públicas (bienvenida y textos
 * legales) siguen con `SiteAurora`.
 */
export const SITE_BACKDROP_COLOR = "#070709";

export function SiteBackdrop() {
  return (
    <div
      aria-hidden="true"
      data-site-backdrop=""
      className="pointer-events-none fixed inset-0 -z-[1]"
      style={{ backgroundColor: SITE_BACKDROP_COLOR, contain: "strict" }}
    />
  );
}
