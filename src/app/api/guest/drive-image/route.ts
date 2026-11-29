import { NextRequest, NextResponse } from "next/server";
import * as Sentry from "@sentry/nextjs";
import { Readable } from "stream";
import { streamFile } from "@/lib/google-drive";
import { verifyGuestDriveLink } from "@/lib/guest-drive-link";

// Serve i byte di un'immagine Google Drive dal nostro dominio, così la CSP
// (img-src 'self') resta invariata e non serve esporre link diretti a Drive.
// Nessun login Supabase: l'ospite entra con il passcode, e solo allora il server gli consegna
// link firmati (exp + sig, vedi lib/guest-drive-link) validi per quel file e per un tempo limitato.
// Senza una firma valida il file non viene servito.
export async function GET(req: NextRequest) {
    const fileId = req.nextUrl.searchParams.get("fileId");
    // Gli id Drive sono alfanumerici (con - e _): niente altro deve arrivare alla chiamata verso Drive
    if (fileId && !/^[A-Za-z0-9_-]{10,100}$/.test(fileId)) {
        return NextResponse.json({ error: "fileId non valido" }, { status: 400 });
    }
    if (!fileId) return NextResponse.json({ error: "fileId mancante" }, { status: 400 });

    const check = verifyGuestDriveLink(fileId, req.nextUrl.searchParams.get("exp"), req.nextUrl.searchParams.get("sig"));
    if (check === "expired") return NextResponse.json({ error: "Link scaduto: riapri il portale" }, { status: 403 });
    if (check !== "ok") return NextResponse.json({ error: "Link non valido" }, { status: 403 });

    try {
        // Il link firmato lo crea solo il server per i file del portale: qui si serve qualsiasi tipo
        // (lo usa anche "scarica documentazione" per PDF, Word, Excel). Per sicurezza solo le immagini
        // si aprono nella pagina; il resto, e gli SVG (possono contenere script), si scarica.
        const { stream, mimeType, name, size } = await streamFile(fileId);
        const inlineOk = mimeType.startsWith("image/") && mimeType !== "image/svg+xml";
        const asciiName = Array.from(name).map(c => (c >= " " && c <= "~" && c !== '"' && c !== "\\") ? c : "_").join("");
        // In streaming: i file grandi non passano dalla memoria e non incontrano il limite di dimensione di Vercel
        const body = Readable.toWeb(stream as Readable) as unknown as ReadableStream;
        return new NextResponse(body, {
            headers: {
                "Content-Type": mimeType,
                ...(size ? { "Content-Length": String(size) } : {}),
                "Content-Disposition": `${inlineOk ? "inline" : "attachment"}; filename="${asciiName}"; filename*=UTF-8''${encodeURIComponent(name)}`,
                "Content-Security-Policy": "default-src 'none'; sandbox",
                "X-Content-Type-Options": "nosniff",
                "Cache-Control": "private, max-age=3600",
            },
        });
    } catch (err: any) {
        console.error("Errore proxy file ospiti:", err);
        // La risposta 500 e' gestita qui, quindi Sentry non la vedrebbe da solo
        Sentry.captureException(err, { tags: { area: "guest-drive-image" } });
        return NextResponse.json({ error: "Errore caricamento file" }, { status: 500 });
    }
}
