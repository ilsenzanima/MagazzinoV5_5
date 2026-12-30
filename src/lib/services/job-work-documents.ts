import { supabase } from '@/lib/supabase';
import type { WorkDocument, WorkLine } from '@/lib/lavorazioni/calc';

const mapDoc = (d: any): WorkDocument => ({
    id: d.id, jobId: d.job_id, name: d.name, note: d.note ?? null, createdAt: d.created_at, updatedAt: d.updated_at,
});
const num = (v: any): number | null => (v === null || v === undefined ? null : Number(v));
const mapLine = (l: any): WorkLine => ({
    id: l.id, documentId: l.document_id, kind: l.kind, sortOrder: l.sort_order ?? 0, description: l.description ?? '',
    base: num(l.base), height: num(l.height), sqm: num(l.sqm), quantity: num(l.quantity),
    unitCost: num(l.unit_cost), totalCost: num(l.total_cost), costMode: l.cost_mode ?? null,
    persons: num(l.persons), hoursEach: num(l.hours_each), hourlyRate: num(l.hourly_rate),
});

// Le tabelle nascono con la migrazione 20270101: finche' non e' stata lanciata la scheda mostra un avviso
export const isMissingTable = (e: any) =>
    e?.code === '42P01' || e?.code === 'PGRST205' || /job_work_(documents|lines)/.test(String(e?.message ?? ''));

const toDb = (f: Partial<WorkLine>) => {
    const m: Record<string, unknown> = {};
    if ('description' in f) m.description = f.description;
    if ('base' in f) m.base = f.base;
    if ('height' in f) m.height = f.height;
    if ('sqm' in f) m.sqm = f.sqm;
    if ('quantity' in f) m.quantity = f.quantity;
    if ('unitCost' in f) m.unit_cost = f.unitCost;
    if ('totalCost' in f) m.total_cost = f.totalCost;
    if ('costMode' in f) m.cost_mode = f.costMode;
    if ('persons' in f) m.persons = f.persons;
    if ('hoursEach' in f) m.hours_each = f.hoursEach;
    if ('hourlyRate' in f) m.hourly_rate = f.hourlyRate;
    if ('sortOrder' in f) m.sort_order = f.sortOrder;
    return m;
};

export const jobWorkDocumentsApi = {
    getByJobId: async (jobId: string): Promise<WorkDocument[]> => {
        const { data, error } = await supabase.from('job_work_documents').select('*').eq('job_id', jobId).order('created_at', { ascending: false });
        if (error) throw error;
        return (data || []).map(mapDoc);
    },
    create: async (jobId: string, name: string): Promise<WorkDocument> => {
        const { data, error } = await supabase.from('job_work_documents').insert({ job_id: jobId, name }).select().single();
        if (error) throw error;
        return mapDoc(data);
    },
    rename: async (id: string, name: string): Promise<WorkDocument> => {
        const { data, error } = await supabase.from('job_work_documents').update({ name, updated_at: new Date().toISOString() }).eq('id', id).select().single();
        if (error) throw error;
        return mapDoc(data);
    },
    setNote: async (id: string, note: string): Promise<WorkDocument> => {
        const { data, error } = await supabase.from('job_work_documents').update({ note: note || null }).eq('id', id).select().single();
        if (error) throw error;
        return mapDoc(data);
    },
    // «Creato il» e' modificabile: si scrive direttamente su created_at (a mezzogiorno, per evitare scarti di fuso orario)
    setDate: async (id: string, isoDay: string): Promise<WorkDocument> => {
        const { data, error } = await supabase.from('job_work_documents').update({ created_at: `${isoDay}T12:00:00` }).eq('id', id).select().single();
        if (error) throw error;
        return mapDoc(data);
    },
    delete: async (id: string): Promise<void> => {
        const { error } = await supabase.from('job_work_documents').delete().eq('id', id);
        if (error) throw error;
    },
    getLines: async (documentIds: string[]): Promise<WorkLine[]> => {
        if (documentIds.length === 0) return [];
        const { data, error } = await supabase.from('job_work_lines').select('*').in('document_id', documentIds)
            .order('sort_order', { ascending: true }).order('created_at', { ascending: true });
        if (error) throw error;
        return (data || []).map(mapLine);
    },
    addLine: async (documentId: string, kind: 'corpo' | 'economia', sortOrder: number): Promise<WorkLine> => {
        const { data, error } = await supabase.from('job_work_lines').insert({ document_id: documentId, kind, sort_order: sortOrder }).select().single();
        if (error) throw error;
        return mapLine(data);
    },
    updateLine: async (id: string, fields: Partial<WorkLine>): Promise<void> => {
        const { error } = await supabase.from('job_work_lines').update(toDb(fields)).eq('id', id);
        if (error) throw error;
    },
    deleteLine: async (id: string): Promise<void> => {
        const { error } = await supabase.from('job_work_lines').delete().eq('id', id);
        if (error) throw error;
    },
    touch: async (documentId: string): Promise<void> => {
        await supabase.from('job_work_documents').update({ updated_at: new Date().toISOString() }).eq('id', documentId);
    },
};
