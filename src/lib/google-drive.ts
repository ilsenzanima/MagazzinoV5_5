import { google } from 'googleapis';

/**
 * Modulo server-only per l'integrazione con Google Drive.
 * Soluzione temporanea (account personale) in attesa dello storage nativo
 * che IT fornirà sui propri server. Non importare questo file da componenti client.
 */

if (typeof window !== 'undefined') {
    throw new Error('google-drive.ts è server-only, non può essere importato da codice client');
}

function getOAuthClient() {
    const clientId = process.env.GOOGLE_DRIVE_CLIENT_ID;
    const clientSecret = process.env.GOOGLE_DRIVE_CLIENT_SECRET;
    const refreshToken = process.env.GOOGLE_DRIVE_REFRESH_TOKEN;

    if (!clientId || !clientSecret || !refreshToken) {
        throw new Error('Variabili GOOGLE_DRIVE_* non configurate');
    }

    const oauth2Client = new google.auth.OAuth2(clientId, clientSecret);
    oauth2Client.setCredentials({ refresh_token: refreshToken });
    return oauth2Client;
}

function getDriveClient() {
    return google.drive({ version: 'v3', auth: getOAuthClient() });
}

function getRootFolderId(): string {
    const folderId = process.env.GOOGLE_DRIVE_FOLDER_ID;
    if (!folderId) throw new Error('GOOGLE_DRIVE_FOLDER_ID non configurato');
    return folderId;
}

/**
 * Trova una sottocartella per nome dentro il parent indicato, oppure la crea.
 */
async function findOrCreateFolder(name: string, parentId: string): Promise<string> {
    const drive = getDriveClient();
    const safeName = name.replace(/'/g, "\\'");

    const existing = await drive.files.list({
        q: `'${parentId}' in parents and name = '${safeName}' and mimeType = 'application/vnd.google-apps.folder' and trashed = false`,
        fields: 'files(id, name)',
        spaces: 'drive',
    });

    if (existing.data.files && existing.data.files.length > 0) {
        return existing.data.files[0].id!;
    }

    const created = await drive.files.create({
        requestBody: {
            name,
            mimeType: 'application/vnd.google-apps.folder',
            parents: [parentId],
        },
        fields: 'id',
    });

    return created.data.id!;
}

/**
 * Risolve/crea il percorso di cartelle indicato (es. ["Cantieri", "COM-001 Nome", "Foto"])
 * partendo dalla cartella radice configurata. Ritorna l'id della cartella finale.
 */
export async function ensureFolderPath(segments: string[]): Promise<string> {
    let parentId = getRootFolderId();
    for (const segment of segments) {
        parentId = await findOrCreateFolder(segment, parentId);
    }
    return parentId;
}

export interface UploadResult {
    fileId: string;
    name: string;
    webViewLink: string;
}

/**
 * Carica un file nella cartella indicata. Il file diventa accessibile solo
 * tramite link condiviso generato da getShareableLink, non è pubblico di default.
 */
export async function uploadFile(
    folderId: string,
    fileName: string,
    mimeType: string,
    body: Buffer
): Promise<UploadResult> {
    const drive = getDriveClient();
    const { Readable } = await import('stream');

    const res = await drive.files.create({
        requestBody: {
            name: fileName,
            parents: [folderId],
        },
        media: {
            mimeType,
            body: Readable.from(body),
        },
        fields: 'id, name, webViewLink',
    });

    return {
        fileId: res.data.id!,
        name: res.data.name!,
        webViewLink: res.data.webViewLink!,
    };
}

/**
 * Avvia una sessione di upload "resumable" su Google Drive e ne ritorna l'URL.
 * Il browser carica poi i byte direttamente su questo URL (tramite un proxy a chunk,
 * vedi /api/drive/upload-chunk), aggirando il limite di ~4.5MB per richiesta imposto
 * dalle funzioni serverless di Vercel sulle route che passano dal nostro server.
 */
export async function createResumableUploadSession(
    folderId: string,
    fileName: string,
    mimeType: string
): Promise<string> {
    const oauth2Client = getOAuthClient();
    const { token } = await oauth2Client.getAccessToken();
    if (!token) throw new Error('Impossibile ottenere il token di accesso Google Drive');

    const res = await fetch(
        'https://www.googleapis.com/upload/drive/v3/files?uploadType=resumable&fields=id,name,webViewLink',
        {
            method: 'POST',
            headers: {
                Authorization: `Bearer ${token}`,
                'Content-Type': 'application/json; charset=UTF-8',
            },
            body: JSON.stringify({ name: fileName, parents: [folderId], mimeType }),
        }
    );

    if (!res.ok) {
        const text = await res.text().catch(() => '');
        throw new Error(`Impossibile avviare l'upload su Google Drive (${res.status}): ${text}`);
    }

    const location = res.headers.get('location');
    if (!location) throw new Error('Google Drive non ha fornito un URL di upload');
    return location;
}

/**
 * Genera un link di download diretto per un file (richiede che il chiamante
 * sia autenticato sul sito; il file su Drive resta privato salvo questo link).
 */
export async function getFileDownloadUrl(fileId: string): Promise<string> {
    return `https://drive.google.com/uc?export=download&id=${fileId}`;
}

/**
 * Rende il file accessibile a chiunque abbia il link (usare solo per
 * documenti non sensibili, oppure generare link con scadenza quando
 * servirà davvero la condivisione temporanea).
 */
export async function makeFileLinkShareable(fileId: string): Promise<void> {
    const drive = getDriveClient();
    await drive.permissions.create({
        fileId,
        requestBody: {
            role: 'reader',
            type: 'anyone',
        },
    });
}

/**
 * Come makeFileLinkShareable, ma non crea un permesso duplicato se il file
 * è già condiviso "anyone: reader" (idempotente).
 */
export async function ensureFileLinkShareable(fileId: string): Promise<void> {
    const drive = getDriveClient();
    const { data } = await drive.permissions.list({ fileId, fields: 'permissions(type, role)' });
    const alreadyShared = data.permissions?.some(p => p.type === 'anyone' && p.role === 'reader');
    if (alreadyShared) return;
    await drive.permissions.create({
        fileId,
        requestBody: { role: 'reader', type: 'anyone' },
    });
}

const OFFICE_MIME_TYPES = new Set([
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.ms-excel',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'application/vnd.ms-powerpoint',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation',
]);

export function isOfficeMimeType(mimeType: string): boolean {
    return OFFICE_MIME_TYPES.has(mimeType);
}

const OFFICE_APP_BY_MIME_TYPE: Record<string, string> = {
    'application/msword': 'document',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'document',
    'application/vnd.ms-excel': 'spreadsheet',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': 'spreadsheet',
    'application/vnd.ms-powerpoint': 'presentation',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation': 'presentation',
};

// Anteprima nativa di Google Docs/Sheets/Slides per un file Office su Drive: più affidabile
// del viewer generico di Drive (file/d/{id}/view), che a volte mostra "Impossibile
// visualizzare l'anteprima del file" per documenti Office, specialmente se caricati di
// recente e non ancora completamente elaborati dalla pipeline di anteprima di Drive.
export function officeNativePreviewUrl(fileId: string, mimeType: string): string | null {
    const app = OFFICE_APP_BY_MIME_TYPE[mimeType];
    if (!app) return null;
    return `https://docs.google.com/${app}/d/${encodeURIComponent(fileId)}/preview`;
}

const OFFICE_APP_BY_EXTENSION: Record<string, string> = {
    doc: 'document', docx: 'document',
    xls: 'spreadsheet', xlsx: 'spreadsheet',
    ppt: 'presentation', pptx: 'presentation',
};

// Come officeNativePreviewUrl, ma a partire dall'estensione del file invece del mimeType
// (utile dove il mimeType non è già disponibile senza una chiamata aggiuntiva a Drive).
export function officeNativePreviewUrlByExtension(fileId: string, extension?: string | null): string | null {
    const app = extension ? OFFICE_APP_BY_EXTENSION[extension.toLowerCase().replace('.', '')] : undefined;
    if (!app) return null;
    return `https://docs.google.com/${app}/d/${encodeURIComponent(fileId)}/preview`;
}

// Tipo del file dall'estensione: serve quando il browser non lo indica (file caricati con tipo vuoto finiscono
// su Drive come «octet-stream» e poi non si aprono, non si vedono in anteprima e non si convertono)
const MIME_BY_EXTENSION: Record<string, string> = {
    doc: 'application/msword',
    docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    xls: 'application/vnd.ms-excel',
    xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    ppt: 'application/vnd.ms-powerpoint',
    pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    pdf: 'application/pdf',
};

export function mimeTypeFromFileName(name: string): string | null {
    const ext = name.split('.').pop()?.toLowerCase() ?? '';
    return MIME_BY_EXTENSION[ext] ?? null;
}

const GOOGLE_MIME_BY_APP: Record<string, string> = {
    document: 'application/vnd.google-apps.document',
    spreadsheet: 'application/vnd.google-apps.spreadsheet',
    presentation: 'application/vnd.google-apps.presentation',
};

/**
 * PDF di un documento Word/Excel/PowerPoint caricato su Drive, per stamparlo senza aprirlo:
 * Drive ne fa una copia temporanea convertita, la esporta in PDF e la copia viene subito eliminata.
 */
export async function convertOfficeToPdf(fileId: string): Promise<Buffer> {
    const drive = getDriveClient();
    const { data: meta } = await drive.files.get({ fileId, fields: 'mimeType, name' });
    const mimeType = isOfficeMimeType(meta.mimeType || '') ? meta.mimeType! : (mimeTypeFromFileName(meta.name || '') ?? '');
    const app = OFFICE_APP_BY_MIME_TYPE[mimeType];
    if (!app) throw new Error('Il file non è un documento Office');

    const copy = await drive.files.copy({
        fileId,
        requestBody: { mimeType: GOOGLE_MIME_BY_APP[app], name: `stampa-temporanea-${Date.now()}` },
        fields: 'id',
    });
    const copyId = copy.data.id!;
    try {
        const res = await drive.files.export({ fileId: copyId, mimeType: 'application/pdf' }, { responseType: 'arraybuffer' });
        return Buffer.from(res.data as ArrayBuffer);
    } finally {
        await drive.files.delete({ fileId: copyId }).catch(() => { /* copia temporanea: se resta, non pesa sull'utente */ });
    }
}

export async function getFileMetadata(fileId: string): Promise<{ mimeType: string; name: string }> {
    const drive = getDriveClient();
    const { data } = await drive.files.get({ fileId, fields: 'mimeType, name' });
    return { mimeType: data.mimeType || 'application/octet-stream', name: data.name || 'documento' };
}

export async function deleteFile(fileId: string): Promise<void> {
    const drive = getDriveClient();
    await drive.files.delete({ fileId });
}

/**
 * Sposta un file da una cartella all'altra su Drive (rimuove il vecchio
 * parent e aggiunge il nuovo), per la funzione "sposta in cartella".
 */
export async function moveFile(fileId: string, newParentId: string): Promise<void> {
    const drive = getDriveClient();
    const current = await drive.files.get({ fileId, fields: 'parents' });
    const previousParents = (current.data.parents || []).join(',');
    await drive.files.update({
        fileId,
        addParents: newParentId,
        removeParents: previousParents,
        fields: 'id, parents',
    });
}

/**
 * Trova una sottocartella per nome dentro il parent indicato, senza crearla.
 */
async function findFolder(name: string, parentId: string): Promise<string | null> {
    const drive = getDriveClient();
    const safeName = name.replace(/'/g, "\\'");

    const existing = await drive.files.list({
        q: `'${parentId}' in parents and name = '${safeName}' and mimeType = 'application/vnd.google-apps.folder' and trashed = false`,
        fields: 'files(id, name)',
        spaces: 'drive',
    });

    return existing.data.files?.[0]?.id ?? null;
}

/**
 * Rinomina la cartella al percorso indicato aggiungendo il prefisso "ELIMINATO - ",
 * per segnalare visivamente su Drive che l'entità collegata è stata eliminata
 * definitivamente (la cartella non viene rimossa, va pulita manualmente).
 * Non fa nulla se la cartella non esiste o è già marcata.
 */
export async function markFolderDeleted(segments: string[]): Promise<void> {
    let parentId = getRootFolderId();
    for (const segment of segments) {
        const id = await findFolder(segment, parentId);
        if (!id) return;
        parentId = id;
    }

    const drive = getDriveClient();
    const current = await drive.files.get({ fileId: parentId, fields: 'name' });
    const name = current.data.name || '';
    if (name.startsWith('ELIMINATO - ')) return;
    await drive.files.update({ fileId: parentId, requestBody: { name: `ELIMINATO - ${name}` } });
}

/**
 * Miniatura generata da Drive stesso (serve per formati che il server non sa decodificare, come HEIC).
 * Restituisce null se Drive non ne ha una per il file.
 */
export async function getDriveThumbnail(fileId: string, size = 360): Promise<Buffer | null> {
    const drive = getDriveClient();
    const { data } = await drive.files.get({ fileId, fields: 'thumbnailLink' });
    const link = data.thumbnailLink;
    if (!link) return null;
    const url = link.replace(/=s\d+$/, `=s${size}`);
    let res = await fetch(url);
    if (!res.ok) {
        // Alcuni link richiedono l'autorizzazione dell'account
        const { token } = await getOAuthClient().getAccessToken();
        if (!token) return null;
        res = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
        if (!res.ok) return null;
    }
    return Buffer.from(await res.arrayBuffer());
}

export async function downloadFile(
    fileId: string,
    options?: { onlyMimePrefix?: string }
): Promise<{ buffer: Buffer; mimeType: string; name: string }> {
    const drive = getDriveClient();
    // Con un filtro sul tipo si controllano prima i metadati, cosi' un file diverso non viene nemmeno scaricato
    if (options?.onlyMimePrefix) {
        const meta = await drive.files.get({ fileId, fields: 'mimeType' });
        if (!(meta.data.mimeType || '').startsWith(options.onlyMimePrefix)) {
            throw Object.assign(new Error('Tipo di file non consentito'), { code: 'NOT_AN_IMAGE' });
        }
    }
    const [metadata, res] = await Promise.all([
        drive.files.get({ fileId, fields: 'mimeType, name' }),
        drive.files.get({ fileId, alt: 'media' }, { responseType: 'arraybuffer' }),
    ]);
    return {
        buffer: Buffer.from(res.data as ArrayBuffer),
        mimeType: metadata.data.mimeType || 'application/octet-stream',
        name: metadata.data.name || 'documento',
    };
}

// Come downloadFile, ma restituisce il flusso di byte invece di caricare tutto in memoria:
// serve per servire file grandi agli ospiti senza il limite di ~4,5 MB delle risposte "intere" di Vercel.
export async function streamFile(
    fileId: string
): Promise<{ stream: NodeJS.ReadableStream; mimeType: string; name: string; size: number | null }> {
    const drive = getDriveClient();
    const [metadata, res] = await Promise.all([
        drive.files.get({ fileId, fields: 'mimeType, name, size' }),
        drive.files.get({ fileId, alt: 'media' }, { responseType: 'stream' }),
    ]);
    const size = Number(metadata.data.size);
    return {
        stream: res.data as unknown as NodeJS.ReadableStream,
        mimeType: metadata.data.mimeType || 'application/octet-stream',
        name: metadata.data.name || 'documento',
        size: Number.isFinite(size) && size > 0 ? size : null,
    };
}

/**
 * --- Funzioni generiche per la migrazione one-off verso una nuova credenziale OAuth ---
 * Permettono di operare su un client Drive arbitrario (vecchio o nuovo refresh token)
 * invece di quello di default letto dalle env var.
 */

export function createDriveClient(refreshToken: string) {
    const clientId = process.env.GOOGLE_DRIVE_CLIENT_ID;
    const clientSecret = process.env.GOOGLE_DRIVE_CLIENT_SECRET;
    if (!clientId || !clientSecret) throw new Error('Variabili GOOGLE_DRIVE_* non configurate');
    const oauth2Client = new google.auth.OAuth2(clientId, clientSecret);
    oauth2Client.setCredentials({ refresh_token: refreshToken });
    return google.drive({ version: 'v3', auth: oauth2Client });
}

/**
 * Risale la catena di cartelle genitrici del file partendo dal vecchio client,
 * fino alla cartella radice indicata (esclusa), per ricostruire il percorso reale
 * (es. ["Cantieri", "COM-001 Nome", "Commessa"]) senza doverlo indovinare dal codice.
 */
export async function resolveFilePath(
    drive: ReturnType<typeof createDriveClient>,
    fileId: string,
    rootFolderId: string
): Promise<{ name: string; mimeType: string; segments: string[] }> {
    const file = await drive.files.get({ fileId, fields: 'name, mimeType, parents' });
    const name = file.data.name || fileId;
    const mimeType = file.data.mimeType || 'application/octet-stream';

    const segments: string[] = [];
    let currentParents = file.data.parents;
    let guard = 0;
    while (currentParents && currentParents.length > 0 && currentParents[0] !== rootFolderId && guard < 20) {
        const parentId = currentParents[0];
        const parent = await drive.files.get({ fileId: parentId, fields: 'name, parents' });
        segments.unshift(parent.data.name || parentId);
        currentParents = parent.data.parents;
        guard++;
    }

    return { name, mimeType, segments };
}

async function findOrCreateFolderWith(
    drive: ReturnType<typeof createDriveClient>,
    name: string,
    parentId: string
): Promise<string> {
    const safeName = name.replace(/'/g, "\\'");
    const existing = await drive.files.list({
        q: `'${parentId}' in parents and name = '${safeName}' and mimeType = 'application/vnd.google-apps.folder' and trashed = false`,
        fields: 'files(id, name)',
        spaces: 'drive',
    });
    if (existing.data.files && existing.data.files.length > 0) return existing.data.files[0].id!;

    const created = await drive.files.create({
        requestBody: { name, mimeType: 'application/vnd.google-apps.folder', parents: [parentId] },
        fields: 'id',
    });
    return created.data.id!;
}

export async function ensureFolderPathWith(
    drive: ReturnType<typeof createDriveClient>,
    rootFolderId: string,
    segments: string[]
): Promise<string> {
    let parentId = rootFolderId;
    for (const segment of segments) {
        parentId = await findOrCreateFolderWith(drive, segment, parentId);
    }
    return parentId;
}

export async function createRootFolder(
    drive: ReturnType<typeof createDriveClient>,
    name: string
): Promise<string> {
    const created = await drive.files.create({
        requestBody: { name, mimeType: 'application/vnd.google-apps.folder' },
        fields: 'id',
    });
    return created.data.id!;
}

export async function downloadFileWith(
    drive: ReturnType<typeof createDriveClient>,
    fileId: string
): Promise<Buffer> {
    const res = await drive.files.get({ fileId, alt: 'media' }, { responseType: 'arraybuffer' });
    return Buffer.from(res.data as ArrayBuffer);
}

export async function uploadFileWith(
    drive: ReturnType<typeof createDriveClient>,
    folderId: string,
    fileName: string,
    mimeType: string,
    body: Buffer
): Promise<string> {
    const { Readable } = await import('stream');
    const res = await drive.files.create({
        requestBody: { name: fileName, parents: [folderId] },
        media: { mimeType, body: Readable.from(body) },
        fields: 'id',
    });
    return res.data.id!;
}

// Toglie la condivisione "chiunque abbia il link" dai file dentro la cartella radice dell'app
// (vedi lib/drive-unshare). Con dryRun=true elenca soltanto, senza cambiare nulla.
export async function unshareAppFiles(dryRun: boolean) {
    const { unsharePublicFiles } = await import('./drive-unshare');
    return unsharePublicFiles(getDriveClient(), getRootFolderId(), dryRun);
}
