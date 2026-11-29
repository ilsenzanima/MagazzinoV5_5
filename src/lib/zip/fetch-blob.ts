// Scarica un file come Blob con un limite di tempo: senza limite, una richiesta che non
// termina (file enorme, rete lenta, server che non risponde) lascia lo zip "in preparazione"
// per sempre senza nessun messaggio.
export const ZIP_FILE_TIMEOUT_MS = 60_000;

export async function fetchBlobWithTimeout(url: string, timeoutMs: number = ZIP_FILE_TIMEOUT_MS): Promise<Blob> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
        const res = await fetch(url, { signal: controller.signal });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        // Il timeout copre anche la lettura del corpo (res.blob), non solo le intestazioni
        return await res.blob();
    } catch (err) {
        if (controller.signal.aborted) {
            throw new Error(`Timeout: nessuna risposta entro ${Math.round(timeoutMs / 1000)} secondi`);
        }
        throw err;
    } finally {
        clearTimeout(timer);
    }
}
