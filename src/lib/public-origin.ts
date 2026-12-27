// Indirizzo pubblico del sito (es. https://xxx.up.railway.app), anche dietro a un proxy.
// Dietro ai proxy di alcuni hosting (Railway, Render) req.nextUrl.origin può risultare http o con un host interno:
// qui si legge l'indirizzo vero dalle intestazioni che il proxy aggiunge.
// Si può forzare con la variabile PUBLIC_BASE_URL (es. https://fire-block.org, senza / finale).
export function getPublicOrigin(req: { headers: Headers; nextUrl?: { origin: string }; url?: string }): string {
  const forced = process.env.PUBLIC_BASE_URL?.trim().replace(/\/+$/, "")
  if (forced) return forced
  const first = (v: string | null) => v?.split(",")[0].trim() || ""
  const host = first(req.headers.get("x-forwarded-host")) || first(req.headers.get("host"))
  if (host) {
    const proto = first(req.headers.get("x-forwarded-proto")) || (/^(localhost|127\.|\[::1\])/.test(host) ? "http" : "https")
    return `${proto}://${host}`
  }
  return req.nextUrl?.origin ?? new URL(req.url ?? "http://localhost").origin
}
