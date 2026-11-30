import { supabase } from '@/lib/supabase';

// Segnalazioni degli utenti (tabella feedback_notes). Non confondere con le Note di carico (load_notes).
export type FeedbackStatus = 'nuova' | 'letta' | 'risolta';

export const FEEDBACK_STATUSES: { value: FeedbackStatus; label: string; badge: string }[] = [
    { value: 'nuova', label: 'Nuova', badge: 'border-blue-200 bg-blue-50 text-blue-700' },
    { value: 'letta', label: 'Letta', badge: 'border-amber-200 bg-amber-50 text-amber-700' },
    { value: 'risolta', label: 'Risolta', badge: 'border-emerald-200 bg-emerald-50 text-emerald-700' },
];

export const statusInfo = (s: FeedbackStatus) => FEEDBACK_STATUSES.find(x => x.value === s) ?? FEEDBACK_STATUSES[0];

export const FEEDBACK_BUCKET = 'feedback-attachments';
export const MAX_PHOTOS = 3;
export const MAX_PHOTO_BYTES = 5 * 1024 * 1024;
export const PHOTO_TYPES = ['image/png', 'image/jpeg', 'image/webp'];

export interface FeedbackPhoto {
    id: string;
    path: string;
    url: string | null; // link temporaneo (1 ora): l'archivio e' privato
}

// Controllo di una foto prima del caricamento: ritorna il motivo se non va bene
export const checkPhoto = (f: File): string | null => {
    if (!PHOTO_TYPES.includes(f.type)) return 'Sono accettate solo immagini PNG, JPG o WebP';
    if (f.size > MAX_PHOTO_BYTES) return 'Ogni foto può pesare al massimo 5 MB';
    return null;
};

export interface FeedbackNote {
    id: string;
    authorId: string;
    authorName: string | null;
    title: string | null;
    body: string;
    sourcePath: string | null;
    status: FeedbackStatus;
    createdAt: string;
    statusChangedAt: string | null;
    photos: FeedbackPhoto[];
}

export interface FeedbackInput {
    title: string | null;
    body: string;
    sourcePath: string | null;
}

interface Row {
    id: string;
    author_id: string;
    title: string | null;
    body: string;
    source_path: string | null;
    status: FeedbackStatus;
    created_at: string;
    status_changed_at: string | null;
}

const map = (r: Row, names: Map<string, string>, photos: FeedbackPhoto[]): FeedbackNote => ({
    id: r.id,
    authorId: r.author_id,
    authorName: names.get(r.author_id) ?? null,
    title: r.title,
    body: r.body,
    sourcePath: r.source_path,
    status: r.status,
    createdAt: r.created_at,
    statusChangedAt: r.status_changed_at,
    photos,
});

export const feedbackApi = {
    // L'utente riceve solo le sue note, l'admin tutte (lo decide il database)
    getAll: async (): Promise<FeedbackNote[]> => {
        const { data, error } = await supabase.from('feedback_notes').select('*').order('created_at', { ascending: false });
        if (error) throw error;
        const rows = (data ?? []) as Row[];
        // Nome dell'autore (la tabella punta a auth.users, quindi lo cerchiamo a parte nei profili)
        const names = new Map<string, string>();
        const ids = Array.from(new Set(rows.map(r => r.author_id)));
        if (ids.length > 0) {
            const { data: profiles } = await supabase.from('profiles').select('id, full_name, email').in('id', ids);
            (profiles ?? []).forEach(p => names.set(p.id as string, (p.full_name as string | null) || (p.email as string | null) || ''));
        }

        // Foto di ogni nota, con link temporanei
        const photosByNote = new Map<string, FeedbackPhoto[]>();
        if (rows.length > 0) {
            const { data: atts } = await supabase.from('feedback_note_attachments').select('id, note_id, path').in('note_id', rows.map(r => r.id));
            const list = atts ?? [];
            const signed = list.length > 0 ? await supabase.storage.from(FEEDBACK_BUCKET).createSignedUrls(list.map(a => a.path as string), 3600) : { data: [] };
            const urlByPath = new Map<string, string>();
            (signed.data ?? []).forEach(u => { if (u.path && u.signedUrl) urlByPath.set(u.path, u.signedUrl); });
            list.forEach(a => {
                const arr = photosByNote.get(a.note_id as string) ?? [];
                arr.push({ id: a.id as string, path: a.path as string, url: urlByPath.get(a.path as string) ?? null });
                photosByNote.set(a.note_id as string, arr);
            });
        }
        return rows.map(r => map(r, names, photosByNote.get(r.id) ?? []));
    },
    // Ritorna quante foto non sono state caricate (0 = tutto ok)
    create: async (input: FeedbackInput, files: File[] = []): Promise<number> => {
        const { data, error } = await supabase.from('feedback_notes').insert({
            title: input.title?.trim() || null,
            body: input.body.trim(),
            source_path: input.sourcePath?.trim() || null,
        }).select('id, author_id').single();
        if (error) throw error;
        let failed = 0;
        for (const f of files.slice(0, MAX_PHOTOS)) {
            if (checkPhoto(f)) { failed++; continue; }
            const ext = f.type === 'image/png' ? 'png' : f.type === 'image/webp' ? 'webp' : 'jpg';
            const path = `${data.author_id}/${data.id}/${crypto.randomUUID()}.${ext}`;
            const up = await supabase.storage.from(FEEDBACK_BUCKET).upload(path, f, { contentType: f.type, upsert: false });
            if (up.error) { failed++; continue; }
            const ins = await supabase.from('feedback_note_attachments').insert({ note_id: data.id, path });
            if (ins.error) { await supabase.storage.from(FEEDBACK_BUCKET).remove([path]); failed++; }
        }
        return failed;
    },
    // L'autore puo' correggere il testo finche' la nota e' "nuova"
    update: async (id: string, input: Pick<FeedbackInput, 'title' | 'body'>): Promise<void> => {
        const { error } = await supabase.from('feedback_notes').update({ title: input.title?.trim() || null, body: input.body.trim() }).eq('id', id);
        if (error) throw error;
    },
    // Solo admin: nuova -> letta -> risolta
    setStatus: async (id: string, status: FeedbackStatus): Promise<void> => {
        const { error } = await supabase.from('feedback_notes').update({ status }).eq('id', id);
        if (error) throw error;
    },
    remove: async (id: string): Promise<void> => {
        // Prima le foto dall'archivio, poi la nota (le righe delle foto spariscono insieme alla nota)
        const { data: atts } = await supabase.from('feedback_note_attachments').select('path').eq('note_id', id);
        if (atts && atts.length > 0) await supabase.storage.from(FEEDBACK_BUCKET).remove(atts.map(a => a.path as string));
        const { error } = await supabase.from('feedback_notes').delete().eq('id', id);
        if (error) throw error;
    },
};
