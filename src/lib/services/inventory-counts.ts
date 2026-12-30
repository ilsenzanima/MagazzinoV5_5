import { supabase } from '@/lib/supabase';

// Inventario collaborativo (conta). Tabelle: inventory_counts, inventory_count_lines, inventory_count_entries.
// La giacenza teorica (inventory_count_theory) la legge solo l'admin: qui non serve, la conta e' alla cieca.

export type CountStatus = 'in_corso' | 'in_revisione' | 'chiusa' | 'annullata';
export type LineStatus = 'da_contare' | 'contato' | 'riconteggio' | 'confermato';

export const COUNT_BUCKET = 'inventory-count-photos';
export const MAX_COUNT_PHOTO_BYTES = 5 * 1024 * 1024;
export const COUNT_PHOTO_TYPES = ['image/png', 'image/jpeg', 'image/webp'];

export const checkCountPhoto = (f: File): string | null => {
    if (!COUNT_PHOTO_TYPES.includes(f.type)) return 'Sono accettate solo immagini PNG, JPG o WebP';
    if (f.size > MAX_COUNT_PHOTO_BYTES) return 'La foto può pesare al massimo 5 MB';
    return null;
};

export interface ItemDiscrepancy {
    kind: 'count' | 'adjustment';   // conta attiva oppure rettifica fatta con una riga di bolla
    refId: string;
    label: string;
    eventAt: string;
    referenceDate: string | null;
    status: CountStatus | null;
    systemPieces: number | null;
    countedPieces: number | null;
    diffPieces: number;             // conte: contati - sistema; rettifiche: uscita +pezzi, entrata -pezzi
    docType: string | null;
    docNumber: string | null;
}

export interface ItemCountPhoto {
    id: string;
    url: string;
    countName: string | null;
    createdAt: string;
}

export interface InventoryCount {
    id: string;
    name: string;
    referenceDate: string; // yyyy-mm-dd
    status: CountStatus;
    notes: string | null;
    createdAt: string;
    closedAt: string | null;
}

export interface CountEntry {
    id: string;
    lineId: string;
    countedPieces: number;
    packs: number | null;
    packSize: number | null;
    loosePieces: number | null;
    isEstimate: boolean;
    note: string | null;
    photoPath: string | null;
    createdBy: string;
    createdByName: string | null;
    createdAt: string;
}

export interface CountLine {
    id: string;
    itemId: string;
    sortRank: number;
    usageCount: number;
    hasStockElsewhere: boolean;
    isPriority: boolean; // da contare per primi (giacenza o usato di recente); falso per gli articoli mai movimentati
    status: LineStatus;
    code: string;
    name: string;
    model: string;
    brand: string;
    category: string;
    unit: string;
    coefficient: number;
    packQuantity: number | null;
    imageUrl: string | null;
    finalPieces: number | null; // valore deciso dall'admin in revisione
    note: string | null;
    updatedAt?: string; // ultima modifica della riga: e' il momento di conta se non ci sono inserimenti
}

// Giacenza salvata all'avvio (solo admin)
export interface CountTheory {
    lineId: string;
    systemPieces: number;
    systemQuantity: number;
    systemValue: number;
    otherWarehousesPieces: number;
}

// Pezzi mossi dopo la fotografia: movedCounted e' gia sommato al teorico (registrati prima della conta dell'articolo),
// movedNotCounted e' registrato dopo la conta e resta solo un avviso
export interface CountMovements { itemId: string; movedCounted: number; movedNotCounted: number }

export interface EntryInput {
    countedPieces: number;
    packs?: number | null;
    packSize?: number | null;
    loosePieces?: number | null;
    isEstimate?: boolean;
    note?: string | null;
    photo?: File | null;
}

type CountRow = { id: string; name: string; reference_date: string; status: CountStatus; notes: string | null; created_at: string; closed_at: string | null };
const mapCount = (r: CountRow): InventoryCount => ({
    id: r.id, name: r.name, referenceDate: r.reference_date, status: r.status, notes: r.notes, createdAt: r.created_at, closedAt: r.closed_at,
});

interface LineRow {
    updated_at?: string;
    id: string; item_id: string; sort_rank: number; usage_count: number; has_stock_elsewhere: boolean; is_priority: boolean; status: LineStatus;
    final_pieces: number | string | null; note: string | null;
    inventory: { code: string | null; name: string | null; model: string | null; brand: string | null; category: string | null; unit: string | null; coefficient: number | null; pack_quantity: number | null; image_url: string | null } | null;
}
interface EntryRow {
    id: string; line_id: string; counted_pieces: number | string; packs: number | string | null; pack_size: number | string | null;
    loose_pieces: number | string | null; is_estimate: boolean; note: string | null; photo_path: string | null; created_by: string; created_at: string;
}

const PAGE = 1000; // limite di righe per richiesta del database

export const inventoryCountsApi = {
    // La conta aperta (in corso o in revisione), se c'e': ne esiste al massimo una
    getOpen: async (): Promise<InventoryCount | null> => {
        const { data, error } = await supabase
            .from('inventory_counts').select('*').in('status', ['in_corso', 'in_revisione'])
            .order('created_at', { ascending: false }).limit(1);
        if (error) throw error;
        return data && data.length > 0 ? mapCount(data[0]) : null;
    },

    // Ultime conte chiuse o annullate (storico)
    getPast: async (limit = 10): Promise<InventoryCount[]> => {
        const { data, error } = await supabase
            .from('inventory_counts').select('*').in('status', ['chiusa', 'annullata'])
            .order('created_at', { ascending: false }).limit(limit);
        if (error) throw error;
        return (data ?? []).map(mapCount);
    },

    // Solo admin: fotografa le giacenze alla data e prepara l'elenco
    start: async (name: string, referenceDate: string, notes?: string): Promise<string> => {
        const { data, error } = await supabase.rpc('start_inventory_count', {
            p_name: name.trim(), p_reference_date: referenceDate, p_notes: notes?.trim() || null,
        });
        if (error) throw error;
        return data as string;
    },

    // Una conta qualsiasi (anche chiusa), per rivederla
    getById: async (id: string): Promise<InventoryCount | null> => {
        const { data, error } = await supabase.from('inventory_counts').select('*').eq('id', id).maybeSingle();
        if (error) throw error;
        return data ? mapCount(data as CountRow) : null;
    },

    // Solo admin: in_corso <-> in_revisione, poi chiusa (il database controlla i passaggi)
    setStatus: async (id: string, status: CountStatus): Promise<void> => {
        const { error } = await supabase.from('inventory_counts').update({ status }).eq('id', id);
        if (error) throw error;
    },

    // Solo admin: la giacenza salvata all'avvio, per confrontarla con la conta
    getTheory: async (countId: string): Promise<CountTheory[]> => {
        const out: CountTheory[] = [];
        for (let from = 0; ; from += PAGE) {
            const { data, error } = await supabase
                .from('inventory_count_theory')
                .select('line_id, system_pieces, system_quantity, system_value, other_warehouses_pieces, inventory_count_lines!inner(count_id)')
                .eq('inventory_count_lines.count_id', countId).range(from, from + PAGE - 1);
            if (error) throw error;
            for (const r of (data ?? []) as unknown as Record<string, number | string>[]) {
                out.push({
                    lineId: String(r.line_id), systemPieces: Number(r.system_pieces), systemQuantity: Number(r.system_quantity),
                    systemValue: Number(r.system_value), otherWarehousesPieces: Number(r.other_warehouses_pieces),
                });
            }
            if (!data || data.length < PAGE) break;
        }
        return out;
    },

    // Solo admin: movimenti fatti dopo la fotografia (uscite meno, entrate e rientri piu), divisi tra prima e dopo la conta
    getMovementsAfter: async (countId: string): Promise<CountMovements[]> => {
        // A pagine, come getTheory: l'API taglia i risultati lunghi senza dare errore
        const out: CountMovements[] = [];
        for (let from = 0; ; from += PAGE) {
            const { data, error } = await supabase.rpc('inventory_count_movements', { p_count_id: countId }).range(from, from + PAGE - 1);
            if (error) throw error;
            const rows = (data ?? []) as { item_id: string; moved_counted: number | string; moved_not_counted: number | string }[];
            for (const r of rows) out.push({ itemId: r.item_id, movedCounted: Number(r.moved_counted), movedNotCounted: Number(r.moved_not_counted) });
            if (rows.length < PAGE) break;
        }
        return out;
    },

    // Solo admin: decisione su una riga (confermata con un valore, oppure da riconteggiare)
    updateLine: async (lineId: string, patch: { status?: LineStatus; finalPieces?: number | null; note?: string | null }): Promise<void> => {
        const row: Record<string, unknown> = {};
        if (patch.status !== undefined) row.status = patch.status;
        if (patch.finalPieces !== undefined) row.final_pieces = patch.finalPieces;
        if (patch.note !== undefined) row.note = patch.note;
        const { error } = await supabase.from('inventory_count_lines').update(row).eq('id', lineId);
        if (error) throw error;
    },

    // Solo admin
    // Elimina davvero una conta (righe e conte comprese). Solo admin; non si torna indietro.
    // Le foto scattate NON si cancellano: sono gia collegate all'articolo (tabella inventory_item_photos) e restano nell'archivio.
    remove: async (id: string): Promise<void> => {
        const { data, error } = await supabase.from('inventory_counts').delete().eq('id', id).select('id');
        if (error) throw error;
        if (!data || data.length === 0) throw new Error('Eliminazione non riuscita (solo admin)');
    },

    // Annullare un inventario in corso = eliminarlo. Un inventario chiuso si elimina solo con remove (scelta esplicita).
    cancel: async (id: string): Promise<void> => {
        const { data: c, error: e0 } = await supabase.from('inventory_counts').select('status').eq('id', id).single();
        if (e0) throw e0;
        if (c.status === 'chiusa') throw new Error('Un inventario chiuso resta nello storico');
        await inventoryCountsApi.remove(id);
    },

    // Elenco articoli della conta, dai piu usati (a pagine da 1000, il limite del database)
    getLines: async (countId: string): Promise<CountLine[]> => {
        const out: CountLine[] = [];
        for (let from = 0; ; from += PAGE) {
            const { data, error } = await supabase
                .from('inventory_count_lines')
                .select('id, item_id, sort_rank, usage_count, has_stock_elsewhere, is_priority, status, final_pieces, note, updated_at, inventory:item_id(code, name, model, brand, category, unit, coefficient, pack_quantity, image_url)')
                .eq('count_id', countId).order('sort_rank').range(from, from + PAGE - 1);
            if (error) throw error;
            for (const r of (data ?? []) as unknown as LineRow[]) {
                const i = r.inventory ?? ({} as Partial<NonNullable<LineRow['inventory']>>);
                out.push({
                    id: r.id, itemId: r.item_id, sortRank: r.sort_rank, usageCount: r.usage_count,
                    hasStockElsewhere: r.has_stock_elsewhere, isPriority: r.is_priority, status: r.status,
                    code: i.code ?? '', name: i.name ?? '', model: i.model ?? '', brand: i.brand ?? '',
                    category: i.category ?? '', unit: i.unit ?? '', coefficient: i.coefficient ?? 1,
                    packQuantity: i.pack_quantity ?? null, imageUrl: i.image_url ?? null,
                    finalPieces: r.final_pieces === null ? null : Number(r.final_pieces), note: r.note, updatedAt: r.updated_at,
                });
            }
            if (!data || data.length < PAGE) break;
        }
        return out;
    },

    // Tutte le conte inserite, con il nome di chi le ha fatte
    getEntries: async (countId: string): Promise<CountEntry[]> => {
        const rows: EntryRow[] = [];
        for (let from = 0; ; from += PAGE) {
            const { data, error } = await supabase
                .from('inventory_count_entries').select('*').eq('count_id', countId)
                .order('created_at', { ascending: false }).range(from, from + PAGE - 1);
            if (error) throw error;
            rows.push(...((data ?? []) as EntryRow[]));
            if (!data || data.length < PAGE) break;
        }
        const names = new Map<string, string>();
        const ids = Array.from(new Set(rows.map(r => r.created_by)));
        if (ids.length > 0) {
            const { data: profiles } = await supabase.from('profiles').select('id, full_name, email').in('id', ids);
            (profiles ?? []).forEach(p => names.set(p.id as string, (p.full_name as string | null) || (p.email as string | null) || ''));
        }
        return rows.map(r => ({
            id: r.id, lineId: r.line_id, countedPieces: Number(r.counted_pieces),
            packs: r.packs === null ? null : Number(r.packs), packSize: r.pack_size === null ? null : Number(r.pack_size),
            loosePieces: r.loose_pieces === null ? null : Number(r.loose_pieces),
            isEstimate: r.is_estimate, note: r.note, photoPath: r.photo_path,
            createdBy: r.created_by, createdByName: names.get(r.created_by) ?? null, createdAt: r.created_at,
        }));
    },

    // La riga di un articolo nella conta in corso; se manca (conta avviata prima, articolo mai mosso) la crea
    // Conte attive (in revisione o chiuse) e rettifiche di un articolo; la discrepanza e' la somma di diffPieces (admin e operativi)
    getDiscrepancies: async (itemId: string): Promise<ItemDiscrepancy[]> => {
        const { data, error } = await supabase.rpc('inventory_item_discrepancy_state', { p_item_id: itemId });
        if (error) throw error;
        type R = { kind: 'count' | 'adjustment'; ref_id: string; label: string; event_at: string; ref_date: string | null; status: CountStatus | null; system_pieces: number | string | null; counted_pieces: number | string | null; diff_pieces: number | string | null; doc_type: string | null; doc_number: string | null };
        return ((data ?? []) as R[]).map(r => ({
            kind: r.kind, refId: r.ref_id, label: r.label, eventAt: r.event_at, referenceDate: r.ref_date, status: r.status,
            systemPieces: r.system_pieces === null ? null : Number(r.system_pieces),
            countedPieces: r.counted_pieces === null ? null : Number(r.counted_pieces),
            diffPieces: Number(r.diff_pieces ?? 0), docType: r.doc_type, docNumber: r.doc_number,
        }));
    },

    // Discrepanza residua (in pezzi, contati - sistema meno rettifiche) per piu articoli; solo quelli con residuo diverso da 0
    getResiduals: async (itemIds: string[]): Promise<Record<string, number>> => {
        if (itemIds.length === 0) return {};
        const { data, error } = await supabase.rpc('inventory_items_discrepancy_residual', { p_item_ids: itemIds });
        if (error) throw error;
        // Gli articoli senza discrepanza non tornano dalla funzione: li segno a 0 cosi' i valori vecchi in memoria vengono azzerati
        const out: Record<string, number> = {};
        for (const id of itemIds) out[id] = 0;
        for (const r of (data ?? []) as { item_id: string; residual_diff: number | string }[]) out[r.item_id] = Number(r.residual_diff);
        return out;
    },

    // Foto dell'articolo scattate durante le conte (restano anche se la conta viene eliminata)
    getItemPhotos: async (itemId: string, limit = 12): Promise<ItemCountPhoto[]> => {
        const { data, error } = await supabase.from('inventory_item_photos')
            .select('id, photo_path, source_count_name, created_at').eq('item_id', itemId)
            .order('created_at', { ascending: false }).limit(limit);
        if (error) throw error;
        const rows = (data ?? []) as { id: string; photo_path: string; source_count_name: string | null; created_at: string }[];
        const out: ItemCountPhoto[] = [];
        for (const r of rows) {
            const { data: u } = await supabase.storage.from(COUNT_BUCKET).createSignedUrl(r.photo_path, 3600);
            if (u?.signedUrl) out.push({ id: r.id, url: u.signedUrl, countName: r.source_count_name, createdAt: r.created_at });
        }
        return out;
    },

    ensureLine: async (countId: string, itemId: string): Promise<string> => {
        const { data, error } = await supabase.rpc('ensure_inventory_count_line', { p_count_id: countId, p_item_id: itemId });
        if (error) throw error;
        return data as string;
    },

    // Aggiunge una conta. Ritorna true se la foto (se c'era) e' stata caricata
    addEntry: async (countId: string, lineId: string, input: EntryInput): Promise<boolean> => {
        const { data: userData } = await supabase.auth.getUser();
        const uid = userData.user?.id;
        if (!uid) throw new Error('Non sei collegato');
        let photoPath: string | null = null;
        let photoOk = true;
        if (input.photo) {
            const problem = checkCountPhoto(input.photo);
            if (problem) photoOk = false;
            else {
                const ext = input.photo.type === 'image/png' ? 'png' : input.photo.type === 'image/webp' ? 'webp' : 'jpg';
                const path = `${uid}/${countId}/${crypto.randomUUID()}.${ext}`;
                const up = await supabase.storage.from(COUNT_BUCKET).upload(path, input.photo, { contentType: input.photo.type, upsert: false });
                if (up.error) photoOk = false; else photoPath = path;
            }
        }
        const { error } = await supabase.from('inventory_count_entries').insert({
            line_id: lineId,
            counted_pieces: input.countedPieces,
            packs: input.packs ?? null,
            pack_size: input.packSize ?? null,
            loose_pieces: input.loosePieces ?? null,
            is_estimate: !!input.isEstimate,
            note: input.note?.trim() || null,
            photo_path: photoPath,
        });
        if (error) {
            if (photoPath) await supabase.storage.from(COUNT_BUCKET).remove([photoPath]);
            throw error;
        }
        return photoOk;
    },

    // Salva sull'articolo i pezzi per scatola (solo admin/operativo, lo impone il database).
    // Sull'articolo la confezione e' in unita' dell'articolo (pezzi x coefficiente), come nelle altre schermate.
    savePackSize: async (itemId: string, piecesPerPack: number, coefficient: number): Promise<void> => {
        const { error } = await supabase.from('inventory')
            .update({ pack_quantity: Math.round(piecesPerPack * coefficient * 1e5) / 1e5 }).eq('id', itemId);
        if (error) throw error;
    },

    // Toglie una propria conta (finche la conta e in corso) o, per l'admin, qualsiasi conta
    removeEntry: async (entry: CountEntry): Promise<void> => {
        const { error } = await supabase.from('inventory_count_entries').delete().eq('id', entry.id);
        if (error) throw error;
        if (entry.photoPath) await supabase.storage.from(COUNT_BUCKET).remove([entry.photoPath]);
    },

    // Link temporaneo (1 ora) di una foto: l'archivio e privato
    photoUrl: async (path: string): Promise<string | null> => {
        const { data } = await supabase.storage.from(COUNT_BUCKET).createSignedUrl(path, 3600);
        return data?.signedUrl ?? null;
    },
};

// Ultima conta di ogni articolo e se le conte sono discordanti (persone diverse, quantita diverse)
export interface LineSummary {
    last: CountEntry;
    entries: CountEntry[];
    discordant: boolean;
}

// Messaggio del database leggibile (es. l'eliminazione bloccata dalle rettifiche)
export const countErrorMessage = (e: unknown, fallback: string): string => {
    const m = (e as { message?: string })?.message ?? '';
    return m.includes('rettific') ? m : fallback;
};

export const summarizeEntries = (entries: CountEntry[]): Map<string, LineSummary> => {
    const byLine = new Map<string, CountEntry[]>();
    for (const e of entries) {
        const arr = byLine.get(e.lineId) ?? [];
        arr.push(e); // entries arrivano dalla piu recente
        byLine.set(e.lineId, arr);
    }
    const out = new Map<string, LineSummary>();
    byLine.forEach((arr, lineId) => {
        // l'ultima conta di ogni persona
        const lastPerUser = new Map<string, CountEntry>();
        for (const e of arr) if (!lastPerUser.has(e.createdBy)) lastPerUser.set(e.createdBy, e);
        const values = Array.from(lastPerUser.values()).map(e => e.countedPieces);
        out.set(lineId, { last: arr[0], entries: arr, discordant: new Set(values).size > 1 });
    });
    return out;
};
