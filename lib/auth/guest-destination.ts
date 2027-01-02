/** Adonde se entra si el enlace no traía otra página. */
export const DEFAULT_GUEST_DESTINATION = "/inicio";

/**
 * Página que se pidió antes de pasar por la bienvenida (`/?next=/cortos/…`, lo pone el middleware). Solo se aceptan
 * rutas de la propia web; con cualquier otra cosa se entra en Inicio.
 */
export function guestDestination(search: string, origin: string): string {
  const next = new URLSearchParams(search).get("next");
  if (!next?.startsWith("/")) return DEFAULT_GUEST_DESTINATION;
  try {
    const target = new URL(next, origin);
    const isInternal = target.origin === origin && target.pathname !== "/" && !target.pathname.startsWith("//");
    return isInternal ? `${target.pathname}${target.search}` : DEFAULT_GUEST_DESTINATION;
  } catch {
    return DEFAULT_GUEST_DESTINATION;
  }
}
