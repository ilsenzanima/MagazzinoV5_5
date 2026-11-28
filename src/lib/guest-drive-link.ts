import { createHmac, timingSafeEqual } from "crypto"

// Link firmati e a scadenza per le immagini/file Drive del portale ospiti.
// Il portale non ha un login: prima il proxy /api/guest/drive-image serviva qualunque file
// Drive a chi ne conosceva l'id. Ora il link lo crea solo il server, dopo che l'ospite ha
// inserito il passcode giusto, ed e' valido per un'ora e per quel solo file.
// Firma HMAC con GUEST_LINK_SECRET; se non e' impostata si usa la chiave di servizio
// Supabase (gia' presente sul server e mai esposta al browser).

export const GUEST_LINK_TTL_SECONDS = 2 * 60 * 60

function secret(): string {
    const s = process.env.GUEST_LINK_SECRET || process.env.SUPABASE_SERVICE_ROLE_KEY
    if (!s) throw new Error("Nessun segreto configurato per i link ospiti")
    return s
}

function sign(fileId: string, exp: number): string {
    return createHmac("sha256", secret()).update(`${fileId}.${exp}`).digest("base64url")
}

// Indirizzo (relativo) con cui l'ospite scarica un file Drive
export function guestDriveLink(fileId: string, nowMs: number = Date.now()): string {
    const exp = Math.floor(nowMs / 1000) + GUEST_LINK_TTL_SECONDS
    return `/api/guest/drive-image?fileId=${encodeURIComponent(fileId)}&exp=${exp}&sig=${sign(fileId, exp)}`
}

export type GuestLinkCheck = "ok" | "missing" | "expired" | "invalid"

export function verifyGuestDriveLink(
    fileId: string,
    expParam: string | null,
    sigParam: string | null,
    nowMs: number = Date.now()
): GuestLinkCheck {
    if (!expParam || !sigParam) return "missing"
    const exp = Number(expParam)
    if (!Number.isInteger(exp)) return "invalid"

    const expected = Buffer.from(sign(fileId, exp))
    const given = Buffer.from(sigParam)
    if (expected.length !== given.length || !timingSafeEqual(expected, given)) return "invalid"

    return exp * 1000 < nowMs ? "expired" : "ok"
}
