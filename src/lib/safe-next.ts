// Controlla l'indirizzo "dove tornare dopo il login" (parametro ?next=).
// Accettiamo solo percorsi interni del sito (iniziano con una sola "/"),
// così nessuno può usare il login per mandare l'utente su un sito esterno.
export function safeNextPath(next: string | null | undefined, fallback = "/dashboard"): string {
  if (!next) return fallback
  if (!next.startsWith("/")) return fallback
  if (next.startsWith("//") || next.startsWith("/\\")) return fallback
  if (/[\u0000-\u001f]/.test(next)) return fallback
  return next
}
