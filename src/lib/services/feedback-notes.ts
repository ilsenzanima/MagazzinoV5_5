import { supabase } from '@/lib/supabase';

// Segnalazioni degli utenti (tabella feedback_notes). Non confondere con le Note di carico (load_notes).
export type FeedbackStatus = 'nuova' | 'letta' | 'risolta';

export const FEEDBACK_STATUSES: { value: FeedbackStatus; label: string; badge: string }[] = [
    { value: 'nuova', label: 'Nuova', badge: 'border-blue-200 bg-blue-50 text-blue-700' },
    { value: 'letta', label: 'Letta', badge: 'border-amber-200 bg-amber-50 text-amber-700' },
    { value: 'risolta', label: 'Risolta', badge: 'border-emerald-200 bg-emerald-50 text-emerald-700' },
];

export const statusInfo = (s: FeedbackStatus) => FEEDBACK_STATUSES.find(x => x.value === s) ?? FEEDBACK_STATUSES[0];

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

const map = (r: Row, names: Map<string, string>): FeedbackNote => ({
    id: r.id,
    authorId: r.author_id,
    authorName: names.get(r.author_id) ?? null,
    title: r.title,
    body: r.body,
    sourcePath: r.source_path,
    status: r.status,
    createdAt: r.created_at,
    statusChangedAt: r.status_changed_at,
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
        return rows.map(r => map(r, names));
    },
    create: async (input: FeedbackInput): Promise<void> => {
        const { error } = await supabase.from('feedback_notes').insert({
            title: input.title?.trim() || null,
            body: input.body.trim(),
            source_path: input.sourcePath?.trim() || null,
        });
        if (error) throw error;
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
        const { error } = await supabase.from('feedback_notes').delete().eq('id', id);
        if (error) throw error;
    },
};
