import { fetchBlobWithTimeout } from "./fetch-blob";
import { buildConformitaGroups, buildDdtGroups } from "@/lib/guest-portal-grouping";
import {
    buildFileName,
    dedupeFileName,
    extensionFromMimeType,
    isPlausibleExtension,
    sanitizePathSegment,
    type CoverPdfEntry,
    type CoverPdfGroup,
    type CoverPdfSection,
    type PlannedZipEntry,
    type ZipPlan,
} from "./documentation-zip-types";

// Scarica i byte reali di un documento del portale ospiti: per i file Google Drive usa
// sempre il proxy /api/guest/drive-image (funziona per qualsiasi tipo di file, non solo
// immagini, nonostante il nome), per i file Supabase Storage il fileUrl è già una signed
// URL con i byte diretti.
function guestDocDownloadUrl(doc: any): string {
    // Link firmato creato dal server insieme ai documenti (senza firma il proxy rifiuta la richiesta)
    if (doc.rawFileUrl) return doc.rawFileUrl;
    return doc.fileUrl;
}

// Aggiunge un documento standard al gruppo di zip/PDF corrente, gestendo dedup dei nomi
// file e restituendo la entry per l'indice del PDF. `fetchDocBlob` astrae come recuperare
// i byte del documento (diverso tra portale ospiti e scheda commessa interna).
//
// Molti documenti (certificati fornitore, DDT fisici) non hanno una colonna file_type reale:
// l'"estensione" arriva spezzando l'URL sul punto, e per un file Google Drive (bare fileId,
// nessun punto) questo produce l'intero fileId come estensione. Se il valore salvato non è
// un'estensione plausibile, scarichiamo subito il file per leggere il Content-Type reale (e
// riusiamo lo stesso blob per lo zip, senza scaricarlo due volte).
async function addDocEntry(
    doc: any,
    pathSegments: string[],
    usedNames: Set<string>,
    entries: PlannedZipEntry[],
    fetchDocBlob: (doc: any) => Promise<Blob>
): Promise<CoverPdfEntry> {
    let ext = doc.fileType;
    let cachedBlob: Blob | null = null;
    if (!isPlausibleExtension(ext)) {
        cachedBlob = await fetchDocBlob(doc);
        ext = extensionFromMimeType(cachedBlob.type);
    }
    const fileName = dedupeFileName(buildFileName(doc.name, ext), usedNames);
    entries.push({
        pathSegments,
        fileName,
        getBlob: () => (cachedBlob ? Promise.resolve(cachedBlob) : fetchDocBlob(doc)),
    });
    return {
        name: doc.name,
        relativePath: [...pathSegments, fileName].join("/"),
        notes: doc.notes || null,
    };
}

// Costruisce il piano di zip (documenti + sezioni per il PDF di copertina) a partire dalla
// stessa struttura dati usata per renderizzare la commessa (job.documents.custom/associated/
// ddt/internalNotes). `fetchDocBlob` recupera i byte reali di un documento: diverso tra
// portale ospiti (proxy pubblico) e scheda commessa interna (sessione Supabase autenticata).
export async function buildJobZipPlan(job: any, fetchDocBlob: (doc: any) => Promise<Blob>): Promise<ZipPlan> {
    const entries: PlannedZipEntry[] = [];
    const sections: CoverPdfSection[] = [];

    // --- Documenti Cantiere ---
    const customGroups: any[] = job.documents.custom || [];
    const customCoverGroups: CoverPdfGroup[] = [];
    for (const typeGroup of customGroups) {
        for (const folder of typeGroup.folders) {
            const pathSegments = folder.folderName
                ? ["Documenti Cantiere", sanitizePathSegment(typeGroup.typeName), sanitizePathSegment(folder.folderName)]
                : ["Documenti Cantiere", sanitizePathSegment(typeGroup.typeName)];
            const usedNames = new Set<string>();
            const coverEntries = await Promise.all(
                folder.documents.map((doc: any) => addDocEntry(doc, pathSegments, usedNames, entries, fetchDocBlob))
            );
            if (coverEntries.length > 0) {
                customCoverGroups.push({
                    label: folder.folderName ? `${typeGroup.typeName} / ${folder.folderName}` : typeGroup.typeName,
                    folderRelativePath: pathSegments.join("/"),
                    entries: coverEntries,
                });
            }
        }
    }
    sections.push({ title: "Documenti Cantiere", groups: customCoverGroups });

    // --- Certificati Conformità ---
    const conformitaGroups = buildConformitaGroups(job);
    const conformitaCoverGroups: CoverPdfGroup[] = [];
    for (const typeGroup of conformitaGroups) {
        for (const [supplierName, docs] of Array.from(typeGroup.bySupplier.entries())) {
            const pathSegments = ["Certificati Conformità", sanitizePathSegment(typeGroup.typeName), sanitizePathSegment(supplierName)];
            const usedNames = new Set<string>();
            const coverEntries = await Promise.all(
                docs.map((doc: any) => addDocEntry(doc, pathSegments, usedNames, entries, fetchDocBlob))
            );
            if (coverEntries.length > 0) {
                conformitaCoverGroups.push({
                    label: `${typeGroup.typeName} / ${supplierName}`,
                    folderRelativePath: pathSegments.join("/"),
                    entries: coverEntries,
                });
            }
        }
    }
    sections.push({ title: "Certificati Conformità", groups: conformitaCoverGroups });

    // --- DDT e Bolle Consegna ---
    const ddtGroups = buildDdtGroups(job);
    const ddtCoverGroups: CoverPdfGroup[] = [];
    for (const group of ddtGroups) {
        const pathSegments = ["DDT e Bolle Consegna", sanitizePathSegment(group.supplierName)];
        const usedNames = new Set<string>();
        const coverEntries: CoverPdfEntry[] = [];
        for (const { kind, item } of group.items) {
            if (kind === "doc") {
                coverEntries.push(await addDocEntry(item, pathSegments, usedNames, entries, fetchDocBlob));
            } else {
                // Bolla interna OPI: nessun file caricato, il PDF viene generato al volo
                // con lo stesso layout istituzionale usato per il download singolo.
                const dateLabel = new Date(item.date).toLocaleDateString("it-IT").replace(/\//g, "-");
                const fileName = dedupeFileName(buildFileName(`DDT ${item.number} DEL ${dateLabel}`, "pdf"), usedNames);
                entries.push({
                    pathSegments,
                    fileName,
                    getBlob: async () => {
                        const { generateDeliveryNotePdfBlob } = await import("@/lib/pdf/delivery-note-pdf");
                        const noteData = {
                            id: item.id,
                            number: item.number,
                            date: item.date,
                            type: item.type,
                            causal: item.causal,
                            pickupLocation: item.pickupLocation,
                            deliveryLocation: item.deliveryLocation,
                            notes: item.notes,
                        };
                        const itemsData = item.items.map((it: any) => ({
                            id: it.id,
                            quantity: it.quantity,
                            pieces: it.pieces,
                            coefficient: it.coefficient,
                            inventoryName: it.name,
                            inventoryModel: it.model,
                            inventoryCode: it.code,
                            inventoryUnit: it.unit,
                        }));
                        return generateDeliveryNotePdfBlob(noteData as any, itemsData);
                    },
                });
                coverEntries.push({
                    name: `DDT ${item.number} DEL ${dateLabel}`,
                    relativePath: [...pathSegments, fileName].join("/"),
                });
            }
        }
        if (coverEntries.length > 0) {
            ddtCoverGroups.push({
                label: group.supplierName,
                folderRelativePath: pathSegments.join("/"),
                entries: coverEntries,
            });
        }
    }
    sections.push({ title: "DDT e Bolle Consegna", groups: ddtCoverGroups });

    return { entries, sections };
}

// Wrapper specifico per il portale ospiti: recupera i byte via il proxy pubblico
// /api/guest/drive-image (Drive) o la signed URL già presente in fileUrl (Storage).
// `onPlanProgress` riceve il numero di file scaricati durante l'analisi (serve per mostrare
// che qualcosa sta avanzando prima che parta il download vero e proprio).
export function buildGuestJobZipPlan(job: any, onPlanProgress?: (fetched: number) => void): Promise<ZipPlan> {
    let fetched = 0;
    return buildJobZipPlan(job, async (doc) => {
        const blob = await fetchBlobWithTimeout(guestDocDownloadUrl(doc));
        fetched += 1;
        onPlanProgress?.(fetched);
        return blob;
    });
}
