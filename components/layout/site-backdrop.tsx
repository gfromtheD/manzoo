/**
 * Fondo fijo de toda la plataforma (Inicio, Películas, Cortos, fichas, buscador, Mi Espacio…): un degradado verde
 * horizontal, igual en todas las secciones y sin cambiar con cada portada.
 *
 * Colores tomados de la referencia (24-12-2026), de izquierda a derecha: verde oscuro en el borde, sube hasta el verde
 * más vivo hacia el 40 %, baja al punto más oscuro hacia el 70 % y se aclara un poco al llegar a la derecha. Igual en
 * toda la altura. Es solo CSS: nada que descargar ni que desenfocar.
 *
 * Fijo y con `z-index: -1`: queda detrás de todo sin dar capa al contenido. Las páginas públicas (bienvenida y textos
 * legales) siguen con `SiteAurora`.
 */
export const SITE_BACKDROP_GRADIENT =
  "linear-gradient(90deg, #091e19 0%, #09261c 5%, #0a2c21 10%, #0b3426 15%, #0b3b2b 20%, #0d4230 25%, #0e4a36 30%, " +
  "#0f503a 35%, #0f553e 40%, #0f4e3a 45%, #0f4634 50%, #0e3e31 55%, #0d372b 60%, #0d3026 65%, #0b2820 70%, " +
  "#0c2921 75%, #0c2b23 80%, #0d2e25 85%, #0e2f26 90%, #0d3127 95%, #0e342a 100%)";

export function SiteBackdrop() {
  return (
    <div
      aria-hidden="true"
      data-site-backdrop=""
      className="pointer-events-none fixed inset-0 -z-[1] bg-gma-bg"
      style={{ backgroundImage: SITE_BACKDROP_GRADIENT, contain: "strict" }}
    />
  );
}
