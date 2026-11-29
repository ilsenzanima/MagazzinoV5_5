import { randomBytes, timingSafeEqual } from "crypto"

// Protezione "state" del collegamento OAuth con Google: all'avvio si crea un codice casuale, lo si
// manda a Google e lo si conserva in un cookie del browser; quando Google rimanda indietro la
// persona, il codice deve coincidere. Cosi' nessuno puo' far completare a un amministratore un
// collegamento iniziato da altri (attacco "CSRF" sul login).
export const OAUTH_STATE_COOKIE = "drive_oauth_state"
export const OAUTH_STATE_MAX_AGE_SECONDS = 10 * 60

export function createOAuthState(): string {
    return randomBytes(32).toString("hex")
}

// true solo se il codice tornato da Google coincide con quello salvato nel cookie
export function isValidOAuthState(fromCookie: string | undefined | null, fromQuery: string | undefined | null): boolean {
    if (!fromCookie || !fromQuery) return false
    const a = Buffer.from(fromCookie)
    const b = Buffer.from(fromQuery)
    return a.length === b.length && timingSafeEqual(a, b)
}
