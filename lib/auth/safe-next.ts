/** Destino por defecto después de iniciar sesión. */
export const DEFAULT_NEXT = "/perfiles";

/** Ruta interna a la que volver tras iniciar sesión, por ejemplo «/mi-espacio?x=1». */
export function safeNextPath(raw: string | null, origin: string): string {
  if (!raw?.startsWith("/")) return DEFAULT_NEXT;
  try {
    const target = new URL(raw, origin);
    if (target.origin !== new URL(origin).origin || target.pathname.startsWith("//")) return DEFAULT_NEXT;
    return `${target.pathname}${target.search}${target.hash}`;
  } catch {
    return DEFAULT_NEXT;
  }
}
