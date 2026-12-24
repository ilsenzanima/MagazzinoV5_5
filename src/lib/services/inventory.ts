import { normalizeSearchText } from '@/lib/search/tolerant-search';
import { rankSimilar, SimilarCandidate, SimilarItem } from '@/lib/search/similar-items';
import { supabase } from '@/lib/supabase';
import { stockByLot } from '@/lib/utils/lot-warehouse';
import { InventoryItem, InventorySupplierCode, Brand, ItemType, Unit } from '@/lib/types';
import { fetchWithTimeout, getSoftDeletePayload, getVerifiedPayload } from './utils';

// Rounds to 2 decimals to avoid floating-point noise (e.g. 30.950000000000003)
// when accumulating quantities/pieces from many movements in JS.
const round2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;

export interface UntrackedStockItem {
    itemId: string;
    code: string;
    name: string;
    brand: string | null;
    model: string | null;
    unit: string;
    totalQuantity: number;
    trackedQuantity: number;
    untrackedQuantity: number;
}

export interface NegativeLotMovement {
    purchaseItemId: string;
    itemId: string;
    code: string;
    name: string;
    unit: string;
    purchaseRef: string;
    purchaseDate: string;
    remainingQuantity: number;
    remainingPieces: number | null;
    deliveryNoteItemId: string;
    deliveryNoteId: string;
    deliveryNoteNumber: string;
    deliveryNoteDate: string;
    deliveryNoteType: string;
    itemQuantity: number;
    itemPieces: number | null;
}

export interface OrphanedJobReference {
    sourceType: 'purchase' | 'delivery_note';
    sourceId: string;
    reference: string;
    referenceDate: string;
    jobId: string;
    jobCode: string;
}

// Mappers
export const mapDbItemToInventoryItem = (dbItem: any): InventoryItem => ({
    id: dbItem.id,
    code: dbItem.code,
    name: dbItem.name,
    brand: dbItem.brand,
    type: dbItem.category, // Map category -> type
    quantity: dbItem.quantity,
    minStock: Number(dbItem.min_stock ?? 0), // Map min_stock -> minStock (decimale)
    status: dbItem.quantity <= 0 ? 'out_of_stock' : dbItem.quantity <= dbItem.min_stock ? 'low_stock' : 'in_stock',
    image: dbItem.image_url, // Map image_url -> image
    description: dbItem.description,
    price: dbItem.price,
    location: dbItem.location,
    unit: dbItem.unit,
    coefficient: dbItem.coefficient ? Number(dbItem.coefficient) : 1,
    pieces: dbItem.pieces,
    realPieces: dbItem.pieces,  // Real physical pieces count
    supplierCode: dbItem.supplier_code,
    aliases: Array.isArray(dbItem.aliases) ? dbItem.aliases : [],
    realQuantity: dbItem.real_quantity,
    model: dbItem.model,
    packQuantity: dbItem.pack_quantity !== null && dbItem.pack_quantity !== undefined ? Number(dbItem.pack_quantity) : null,
    variantAttributes: dbItem.variant_attributes ?? null,
    nextCheckDate: dbItem.next_check_date ?? null,
    availableCount: dbItem.available_count != null ? Number(dbItem.available_count) : null,
    purchasedQuantity: dbItem.purchased_quantity != null ? Number(dbItem.purchased_quantity) : null,
    usageCount: dbItem.usage_count != null ? Number(dbItem.usage_count) : null
});

export const mapInventoryItemToDbItem = (item: Partial<InventoryItem>) => {
    const dbItem: any = {};

    // Only include fields that are explicitly passed (not undefined)
    if (item.code !== undefined) dbItem.code = item.code;
    if (item.name !== undefined) dbItem.name = item.name;
    if (item.brand !== undefined) dbItem.brand = item.brand;
    if (item.type !== undefined) dbItem.category = item.type; // Map type -> category
    if (item.quantity !== undefined) dbItem.quantity = item.quantity;
    if (item.minStock !== undefined) dbItem.min_stock = item.minStock;
    if (item.image !== undefined) dbItem.image_url = item.image;
    if (item.description !== undefined) dbItem.description = item.description;
    if (item.price !== undefined) dbItem.price = item.price;
    if (item.location !== undefined) dbItem.location = item.location;
    if (item.unit !== undefined) dbItem.unit = item.unit;
    if (item.coefficient !== undefined) dbItem.coefficient = item.coefficient;
    if (item.supplierCode !== undefined) dbItem.supplier_code = item.supplierCode;
    if (item.aliases !== undefined) dbItem.aliases = item.aliases;
    if (item.realQuantity !== undefined) dbItem.real_quantity = item.realQuantity;
    if (item.model !== undefined) dbItem.model = item.model;
    if (item.packQuantity !== undefined) dbItem.pack_quantity = item.packQuantity;
    if (item.variantAttributes !== undefined) dbItem.variant_attributes = item.variantAttributes;
    if (item.nextCheckDate !== undefined) dbItem.next_check_date = item.nextCheckDate || null;
    if (item.availableCount !== undefined) dbItem.available_count = item.availableCount;

    return dbItem;
};

const mapDbToInventorySupplierCode = (db: any): InventorySupplierCode => ({
    id: db.id,
    inventoryId: db.inventory_id,
    code: db.code,
    supplierId: db.supplier_id,
    supplierName: db.supplier_name || db.suppliers?.name,
    note: db.note,
    createdAt: db.created_at
});

// APIs
export const inventorySupplierCodesApi = {
    getByItemId: async (itemId: string) => {
        const { data, error } = await fetchWithTimeout(
            supabase
                .from('inventory_supplier_codes')
                .select('*, suppliers(name)')
                .eq('inventory_id', itemId)
                .order('created_at', { ascending: false })
        );
        if (error) throw error;
        return data.map(mapDbToInventorySupplierCode);
    },
    create: async (code: Partial<InventorySupplierCode>) => {
        const dbCode = {
            inventory_id: code.inventoryId,
            code: code.code,
            supplier_id: code.supplierId,
            supplier_name: code.supplierName,
            note: code.note
        };
        const { data, error } = await supabase.from('inventory_supplier_codes').insert(dbCode).select('*, suppliers(name)').single();
        if (error) throw error;
        return mapDbToInventorySupplierCode(data);
    },
    delete: async (id: string) => {
        const { error } = await supabase.from('inventory_supplier_codes').delete().eq('id', id);
        if (error) throw error;
    }
};

export type { SimilarItem };

export interface DuplicateCandidate {
    id: string; code: string; name: string; model: string; brand: string; quantity: number;
}

// Conferma chiesta quando l'articolo che si sta creando è identico a uno già presente (nome, marca, tipologia e variante)
export interface LinkedClone {
    id: string; code: string; name: string; model: string; brand: string;
    linkedAliases: string[]; linkedAt: string | null; linkedByName: string | null;
}
export interface LinkGroup {
    id: string; code: string; name: string; model: string; brand: string; quantity: number; unit: string;
    clones: LinkedClone[];
}

export const DUPLICATE_CONFIRM = "Esiste già un articolo identico: stesso nome, marca, tipologia e variante.\n\nDi solito conviene usare quello già creato. Vuoi crearne comunque un altro?";

export const MAX_ALIASES = 30;
export const MAX_ALIAS_LENGTH = 80;

// Alias puliti: spazi ridotti, niente vuoti o doppioni (senza distinguere maiuscole e accenti), lunghezza e numero limitati
export const cleanAliases = (list: string[]): string[] => {
    const seen = new Set<string>();
    const out: string[] = [];
    for (const raw of list) {
        const a = String(raw ?? '').replace(/\s+/g, ' ').trim().slice(0, MAX_ALIAS_LENGTH);
        const key = normalizeSearchText(a);
        if (!a || seen.has(key)) continue;
        seen.add(key);
        out.push(a);
    }
    return out.slice(0, MAX_ALIASES);
};

// Nome o variante confrontati senza maiuscole e con gli spazi ridotti
const normalizeForCompare = (value: string | null | undefined): string =>
    String(value ?? '').toLowerCase().replace(/\s+/g, ' ').trim();

export const inventoryApi = {
    // Fetch all items
    getAll: async () => {
        const { data, error } = await fetchWithTimeout(
            supabase
                .from('inventory')
                .select('*')
                .is('deleted_at', null)
                .order('created_at', { ascending: false })
        );

        if (error) throw error;
        return data.map(mapDbItemToInventoryItem);
    },

    // Modificato per usare RPC avanzata se c'è ricerca o filtri complessi
    getPaginated: async (options: { page: number; limit: number; search?: string; tab?: string; brand?: string; type?: string; warehouseId?: string; sort?: string; dir?: 'asc' | 'desc'; kind?: 'materials' | 'equipment' }) => {
        const from = (options.page - 1) * options.limit;

        // Se c'è una ricerca o tab specifici, o filtri avanzati, usiamo la RPC get_inventory_search
        // Nota: La RPC deve essere stata creata nel DB e aggiornata per supportare brand/type/warehouse
        const customSort = !!options.sort && !(options.sort === 'name' && (options.dir ?? 'asc') === 'asc');
        if (options.search || options.tab || options.brand || options.type || options.warehouseId || options.kind || customSort) {
            const { data, error } = await supabase.rpc('get_inventory_search', {
                p_search: options.search || '',
                p_status: options.tab || 'all',
                p_limit: options.limit,
                p_offset: from,
                p_brand: options.brand || null,
                p_type: options.type || null,
                p_warehouse_id: options.warehouseId || null,
                p_sort: options.sort || 'name',
                p_dir: options.dir || 'asc',
                // Attrezzature (categoria «Attrezzatura») e materiali di consumo sono due elenchi separati
                p_equipment: options.kind === 'equipment' ? true : options.kind === 'materials' ? false : null
            });

            if (error) {
                console.error("RPC Error:", error);
                throw error;
            }

            // Estraiamo il total_count dal primo elemento (se esiste)
            const total = data && data.length > 0 ? Number(data[0].total_count) : 0;

            return {
                items: (data || []).map(mapDbItemToInventoryItem),
                total: total
            };
        }

        // Fallback alla query standard per "Tutti" senza ricerca (più veloce se non serve join)
        let query = supabase.from('inventory').select('*', { count: 'estimated' }).is('deleted_at', null);
        query = query.order('name');
        query = query.range(from, from + options.limit - 1);

        const { data, error, count } = await fetchWithTimeout(query);
        if (error) throw error;

        return {
            items: data.map(mapDbItemToInventoryItem),
            total: count || 0
        };
    },

    // Giacenza per magazzino di più articoli (colonna «Magazzino» dell'elenco)
    getStockByWarehouse: async (itemIds: string[]): Promise<Map<string, { warehouseId: string; quantity: number }[]>> => {
        const map = new Map<string, { warehouseId: string; quantity: number }[]>();
        if (itemIds.length === 0) return map;
        const { data, error } = await supabase
            .from('inventory_stock_by_warehouse')
            .select('item_id, warehouse_id, quantity')
            .in('item_id', itemIds);
        if (error) throw error;
        for (const r of data ?? []) {
            const qty = Number(r.quantity) || 0;
            if (qty <= 0.001) continue;
            map.set(r.item_id, [...(map.get(r.item_id) || []), { warehouseId: r.warehouse_id, quantity: qty }]);
        }
        return map;
    },

    // Quantita' acquistate in totale per ogni articolo (somma delle righe di acquisto)
    getPurchasedQuantities: async (itemIds: string[]): Promise<Map<string, number>> => {
        const map = new Map<string, number>();
        if (itemIds.length === 0) return map;
        const { data, error } = await supabase.from('purchase_items').select('item_id, quantity').in('item_id', itemIds);
        if (error) throw error;
        for (const r of data ?? []) map.set(r.item_id, (map.get(r.item_id) || 0) + (Number(r.quantity) || 0));
        return map;
    },

    // Id degli articoli che corrispondono a un testo: stessa ricerca tollerante dell'Inventario (per cercare nei documenti)
    searchItemIds: async (term: string, limit = 300): Promise<string[]> => {
        const { data, error } = await supabase.rpc('get_inventory_search', { p_search: term, p_limit: limit, p_offset: 0 });
        if (error) throw error;
        return (data ?? []).map((r: any) => r.id as string);
    },

    // Salva i nomi alternativi dell'articolo (puliti: senza vuoti, doppioni e testi troppo lunghi)
    // Collegamento articoli: i «cloni» passano sotto il principale (funzioni del database, solo admin)
    linkItems: async (principalId: string, cloneIds: string[]) => {
        const { error } = await supabase.rpc('collega_articoli', { p_principal: principalId, p_clones: cloneIds });
        if (error) throw error;
    },
    unlinkItem: async (cloneId: string) => {
        const { error } = await supabase.rpc('scollega_articolo', { p_clone: cloneId });
        if (error) throw error;
    },
    // Cloni collegati a un principale (con gli alias nati dal collegamento, che non si possono togliere a mano)
    getLinkedClones: async (principalId: string): Promise<LinkedClone[]> => {
        const { data, error } = await supabase
            .from('inventory')
            .select('id, code, name, model, brand, linked_aliases, linked_at, linked_by_name')
            .eq('linked_to', principalId)
            .order('linked_at', { ascending: false });
        if (error) throw error;
        return (data || []).map((d: any) => ({
            id: d.id, code: d.code, name: d.name, model: d.model || '', brand: d.brand || '',
            linkedAliases: Array.isArray(d.linked_aliases) ? d.linked_aliases : [],
            linkedAt: d.linked_at, linkedByName: d.linked_by_name,
        }));
    },
    // Tutti i collegamenti, raggruppati per principale (pagina «Collegamenti articoli»)
    getAllLinks: async (): Promise<LinkGroup[]> => {
        const { data, error } = await supabase
            .from('inventory')
            .select('id, code, name, model, brand, linked_to, linked_aliases, linked_at, linked_by_name')
            .not('linked_to', 'is', null)
            .order('linked_at', { ascending: false });
        if (error) throw error;
        const rows = data || [];
        const ids = Array.from(new Set(rows.map((r: any) => r.linked_to as string)));
        if (ids.length === 0) return [];
        const { data: principals, error: e2 } = await supabase
            .from('inventory').select('id, code, name, model, brand, quantity, unit').in('id', ids);
        if (e2) throw e2;
        return (principals || []).map((p: any) => ({
            id: p.id, code: p.code, name: p.name, model: p.model || '', brand: p.brand || '',
            quantity: Number(p.quantity) || 0, unit: p.unit || '',
            clones: rows.filter((r: any) => r.linked_to === p.id).map((d: any) => ({
                id: d.id, code: d.code, name: d.name, model: d.model || '', brand: d.brand || '',
                linkedAliases: Array.isArray(d.linked_aliases) ? d.linked_aliases : [],
                linkedAt: d.linked_at, linkedByName: d.linked_by_name,
            })),
        }));
    },

    setAliases: async (id: string, aliases: string[]): Promise<string[]> => {
        const clean = cleanAliases(aliases);
        const { error } = await supabase.from('inventory').update({ aliases: clean }).eq('id', id);
        if (error) throw error;
        return clean;
    },

    // Aggiunge un nome alternativo leggendo prima quelli già salvati (gli elenchi non li contengono, così non si perdono)
    addAlias: async (id: string, alias: string): Promise<{ aliases: string[]; added: boolean }> => {
        const { data, error } = await supabase.from('inventory').select('aliases').eq('id', id).single();
        if (error) throw error;
        const current: string[] = Array.isArray(data?.aliases) ? data.aliases : [];
        const next = cleanAliases([...current, alias]);
        if (next.length === current.length) return { aliases: current, added: false };
        const saved = await inventoryApi.setAliases(id, next);
        return { aliases: saved, added: true };
    },

    // Check Duplicate
    checkDuplicate: async (item: { name: string; brand: string; type: string; model: string }) => {
        const { data, error } = await supabase.rpc('check_inventory_duplicate', {
            p_name: item.name,
            p_brand: item.brand,
            p_type: item.type,
            p_model: item.model
        });

        if (error) throw error;
        return data as boolean;
    },

    // Quantità per confezione di più articoli (per le righe di un acquisto già composte, es. da ordini)
    getPackQuantities: async (ids: string[]): Promise<Map<string, number>> => {
        const map = new Map<string, number>();
        if (ids.length === 0) return map;
        const { data, error } = await supabase.from('inventory').select('id, pack_quantity').in('id', ids);
        if (error) throw error;
        for (const r of data ?? []) {
            if (r.pack_quantity !== null && r.pack_quantity !== undefined && Number(r.pack_quantity) > 0) {
                map.set(r.id, Number(r.pack_quantity));
            }
        }
        return map;
    },

    // Articoli già presenti con lo stesso nome e la stessa variante (senza distinguere maiuscole e spazi in più)
    findDuplicates: async (name: string, model: string, excludeId?: string): Promise<DuplicateCandidate[]> => {
        const cleanName = normalizeForCompare(name);
        const cleanModel = normalizeForCompare(model);
        if (cleanName.length < 2 || !cleanModel) return [];
        const pattern = `%${name.trim().replace(/[%_\\]/g, '\\$&')}%`;
        const { data, error } = await supabase
            .from('inventory')
            .select('id, code, name, model, brand, quantity')
            .ilike('name', pattern)
            .is('deleted_at', null)
            .limit(100);
        if (error) throw error;
        return (data ?? [])
            .filter((r: any) => r.id !== excludeId
                && normalizeForCompare(r.name) === cleanName
                && normalizeForCompare(r.model) === cleanModel)
            .map((r: any) => ({
                id: r.id, code: r.code, name: r.name, model: r.model ?? '', brand: r.brand ?? '', quantity: Number(r.quantity ?? 0),
            }));
    },

    // Articoli che potrebbero essere lo stesso di quello che si sta scrivendo (avviso doppioni):
    // stesso nome o nome simile (ricerca tollerante, con alias), stesso codice fornitore, stessa marca e variante.
    findSimilar: async (q: { name: string; model?: string; brand?: string; supplierCode?: string; excludeId?: string }): Promise<SimilarItem[]> => {
        const name = (q.name ?? '').trim();
        const supplierCode = (q.supplierCode ?? '').trim();
        const model = (q.model ?? '').trim();
        const brand = (q.brand ?? '').trim();
        const hasName = normalizeSearchText(name).length >= 3;
        const hasCode = supplierCode.length >= 3;
        const hasBrandModel = !!brand && !!model;
        if (!hasName && !hasCode && !hasBrandModel) return [];

        const cols = 'id, code, name, model, brand, quantity, supplier_code';
        const exactLike = (v: string) => v.replace(/[%_\\]/g, '\\$&');
        const byId = new Map<string, SimilarCandidate>();
        const add = (r: any, flag: 'byNameSearch' | 'bySupplierCode' | 'byBrandModel') => {
            if (!r || r.id === q.excludeId) return;
            const cur: SimilarCandidate = byId.get(r.id) ?? {
                id: r.id, code: r.code, name: r.name ?? '', model: r.model ?? '', brand: r.brand ?? '',
                quantity: Number(r.quantity ?? 0), supplierCode: r.supplier_code ?? null,
            };
            cur[flag] = true;
            byId.set(r.id, cur);
        };

        const jobs: Promise<void>[] = [];
        if (hasName) {
            jobs.push((async () => {
                const { data } = await supabase.rpc('get_inventory_search', { p_search: name, p_limit: 30, p_offset: 0 });
                for (const r of data ?? []) add(r, 'byNameSearch');
            })());
        }
        if (hasCode) {
            jobs.push((async () => {
                const { data: own } = await supabase.from('inventory').select(cols).is('deleted_at', null).ilike('supplier_code', exactLike(supplierCode)).limit(10);
                for (const r of own ?? []) add(r, 'bySupplierCode');
                const { data: others } = await supabase.from('inventory_supplier_codes').select('inventory_id').ilike('code', exactLike(supplierCode)).limit(10);
                const ids = (others ?? []).map((o: any) => o.inventory_id).filter(Boolean);
                if (ids.length > 0) {
                    const { data: rows } = await supabase.from('inventory').select(cols).is('deleted_at', null).in('id', ids);
                    for (const r of rows ?? []) add(r, 'bySupplierCode');
                }
            })());
        }
        if (hasBrandModel) {
            jobs.push((async () => {
                const { data } = await supabase.from('inventory').select(cols).is('deleted_at', null)
                    .ilike('brand', exactLike(brand)).ilike('model', exactLike(model)).limit(10);
                for (const r of data ?? []) add(r, 'byBrandModel');
            })());
        }
        await Promise.all(jobs);
        if (byId.size === 0) return [];

        // Gli alias servono per spiegare perché un nome diverso è stato trovato
        const { data: al } = await supabase.from('inventory').select('id, aliases').in('id', Array.from(byId.keys()));
        for (const r of al ?? []) {
            const c = byId.get(r.id);
            if (c) c.aliases = Array.isArray(r.aliases) ? r.aliases : [];
        }
        return rankSimilar({ name, model, brand }, Array.from(byId.values()));
    },

    // Varianti già usate per articoli con lo stesso nome (suggerimenti quando la variante è a testo libero)
    getModelsByName: async (name: string): Promise<string[]> => {
        const clean = name.trim();
        if (clean.length < 2) return [];
        const { data, error } = await supabase
            .from('inventory')
            .select('model')
            .ilike('name', clean)
            .is('deleted_at', null)
            .not('model', 'is', null)
            .limit(50);
        if (error) throw error;
        return Array.from(new Set((data ?? []).map((r: any) => String(r.model).trim()).filter(Boolean))).sort();
    },

    // Valori già inseriti nelle schede degli articoli di una tipologia (suggerimenti per le liste aperte)
    getVariantAttributesByType: async (typeName: string): Promise<Record<string, string>[]> => {
        const { data, error } = await supabase
            .from('inventory')
            .select('variant_attributes')
            .eq('category', typeName)
            .is('deleted_at', null)
            .not('variant_attributes', 'is', null)
            .limit(1000);
        if (error) throw error;
        return (data ?? []).map((r: any) => r.variant_attributes as Record<string, string>);
    },

    // Get single item
    getById: async (id: string) => {
        const { data, error } = await fetchWithTimeout(
            supabase
                .from('inventory')
                .select('*')
                .eq('id', id)
                .single()
        );

        if (error) throw error;
        return mapDbItemToInventoryItem(data);
    },

    // Create item
    create: async (item: Omit<InventoryItem, 'id' | 'status'>) => {
        const dbItem = mapInventoryItemToDbItem(item);
        const { data, error } = await supabase
            .from('inventory')
            .insert(dbItem)
            .select()
            .single();

        if (error) throw error;
        return mapDbItemToInventoryItem(data);
    },

    // Update item
    update: async (id: string, item: Partial<InventoryItem>) => {
        const dbItem = mapInventoryItemToDbItem(item);
        const { data, error } = await supabase
            .from('inventory')
            .update(dbItem)
            .eq('id', id)
            .select()
            .single();

        if (error) throw error;
        return mapDbItemToInventoryItem(data);
    },

    // Soft-delete item — blocked if item still has stock or active lots
    delete: async (id: string) => {
        const { data: item } = await supabase.from('inventory').select('quantity').eq('id', id).single();
        if (item && (item.quantity ?? 0) > 0) {
            throw new Error(`Impossibile eliminare: l'articolo ha ancora ${item.quantity} unità in magazzino. Azzerare prima lo stock.`);
        }
        const { count: batchCount } = await supabase
            .from('purchase_batch_availability')
            .select('*', { count: 'exact', head: true })
            .eq('item_id', id);
        if (batchCount && batchCount > 0) {
            throw new Error("Impossibile eliminare: l'articolo ha lotti con quantità residua. Movimentare o eliminare prima gli acquisti collegati.");
        }
        const payload = await getSoftDeletePayload();
        const { error } = await supabase.from('inventory').update(payload).eq('id', id);
        if (error) throw error;
    },

    restore: async (id: string) => {
        const { error } = await supabase
            .from('inventory')
            .update({ deleted_at: null, deleted_by: null, deleted_by_name: null })
            .eq('id', id);
        if (error) throw error;
    },

    getDeleted: async () => {
        const { data, error } = await supabase
            .from('inventory')
            .select('*')
            .not('deleted_at', 'is', null)
            .is('linked_to', null) // i collegati non sono nel cestino
            .order('deleted_at', { ascending: false });
        if (error) throw error;
        return (data || []).map((d: any) => ({
            ...mapDbItemToInventoryItem(d),
            deletedAt: d.deleted_at as string,
            deletedByName: d.deleted_by_name as string | null,
        }));
    },

    // Articoli non ancora controllati da un admin, più recenti per primi
    getUnverified: async () => {
        const { data, error } = await supabase
            .from('inventory')
            .select('*')
            .is('verified_at', null)
            .is('deleted_at', null)
            .order('created_at', { ascending: false });
        if (error) throw error;
        return (data || []).map((d: any) => ({
            ...mapDbItemToInventoryItem(d),
            createdAt: d.created_at as string,
        }));
    },

    getUnverifiedCount: async () => {
        const { count, error } = await supabase
            .from('inventory')
            .select('*', { count: 'exact', head: true })
            .is('verified_at', null)
            .is('deleted_at', null);
        if (error) throw error;
        return count || 0;
    },

    // Articoli con stock non riconducibile a nessun lotto d'acquisto residuo
    // (vedi vista inventory_untracked_stock). La tolleranza filtra il rumore
    // di arrotondamento sui decimali.
    getUntrackedStock: async (tolerance: number = 0.5) => {
        const { data, error } = await supabase
            .from('inventory_untracked_stock')
            .select('*')
            .gt('untracked_quantity', tolerance)
            .order('untracked_quantity', { ascending: false });
        if (error) throw error;
        return (data || []).map((d: any) => ({
            itemId: d.item_id as string,
            code: d.code as string,
            name: d.name as string,
            brand: d.brand as string | null,
            model: d.model as string | null,
            unit: d.unit as string,
            totalQuantity: Number(d.total_quantity),
            trackedQuantity: Number(d.tracked_quantity),
            untrackedQuantity: Number(d.untracked_quantity),
        }));
    },

    // Righe di bolle collegate a un lotto d'acquisto la cui quantità residua è
    // scesa sotto zero (vedi vista negative_lot_movements): quasi sempre un
    // aggancio errato al lotto di un acquisto diretto per un'altra commessa.
    getNegativeLotMovements: async (): Promise<NegativeLotMovement[]> => {
        const { data, error } = await supabase
            .from('negative_lot_movements')
            .select('*')
            .order('delivery_note_date', { ascending: false });
        if (error) throw error;
        return (data || []).map((d: any) => ({
            purchaseItemId: d.purchase_item_id as string,
            itemId: d.item_id as string,
            code: d.code as string,
            name: d.name as string,
            unit: d.unit as string,
            purchaseRef: d.purchase_ref as string,
            purchaseDate: d.purchase_date as string,
            remainingQuantity: Number(d.remaining_quantity),
            remainingPieces: d.remaining_pieces === null ? null : Number(d.remaining_pieces),
            deliveryNoteItemId: d.delivery_note_item_id as string,
            deliveryNoteId: d.delivery_note_id as string,
            deliveryNoteNumber: d.delivery_note_number as string,
            deliveryNoteDate: d.delivery_note_date as string,
            deliveryNoteType: d.delivery_note_type as string,
            itemQuantity: Number(d.item_quantity),
            itemPieces: d.item_pieces === null ? null : Number(d.item_pieces),
        }));
    },

    // Acquisti o bolle che puntano a una commessa spostata nel cestino
    // (vedi vista orphaned_job_references).
    getOrphanedJobReferences: async (): Promise<OrphanedJobReference[]> => {
        const { data, error } = await supabase
            .from('orphaned_job_references')
            .select('*')
            .order('reference_date', { ascending: false });
        if (error) throw error;
        return (data || []).map((d: any) => ({
            sourceType: d.source_type as 'purchase' | 'delivery_note',
            sourceId: d.source_id as string,
            reference: d.reference as string,
            referenceDate: d.reference_date as string,
            jobId: d.job_id as string,
            jobCode: d.job_code as string,
        }));
    },

    verify: async (id: string) => {
        const payload = await getVerifiedPayload();
        const { error } = await supabase.from('inventory').update(payload).eq('id', id);
        if (error) throw error;
    },

    // Upload image to Storage
    uploadImage: async (file: File) => {
        const fileExt = file.name.split('.').pop();
        const fileName = `${Math.random().toString(36).substring(2, 15)}_${Date.now()}.${fileExt}`;
        const filePath = `${fileName}`;

        const { error: uploadError } = await supabase.storage
            .from('images')
            .upload(filePath, file);

        if (uploadError) {
            throw uploadError;
        }

        const { data } = supabase.storage
            .from('images')
            .getPublicUrl(filePath);

        return data.publicUrl;
    },

    // Get next article code
    getNextCode: async () => {
        const { data, error } = await supabase
            .rpc('get_next_article_code');

        if (error) throw error;
        return data as string;
    },

    getHistory: async (itemId: string) => {
        const { data, error } = await fetchWithTimeout(
            supabase
                .from('stock_movements_view')
                .select('*')
                .eq('item_id', itemId)
                .order('date', { ascending: false })
        );

        if (error) throw error;

        return data.map((m: any) => ({
            id: m.id,
            date: m.date,
            type: m.type,
            quantity: m.quantity,
            reference: m.reference,
            itemId: m.item_id,
            userId: m.user_id,
            userName: m.user_name,
            pieces: m.pieces,
            coefficient: m.coefficient,
            notes: m.notes,
            jobId: m.job_id,
            jobCode: m.job_code,
            jobDescription: m.job_description,
            isFictitious: m.is_fictitious,
            purchaseId: m.purchase_id ?? undefined,
            deliveryNoteId: m.delivery_note_id ?? undefined
        }));
    },

    // Get available purchase batches for an item (for FIFO/Traceability)
    getAvailableBatches: async (itemId: string) => {
        const { data, error } = await supabase
            .from('purchase_batch_availability')
            .select('*')
            .eq('item_id', itemId)
            .order('purchase_date', { ascending: true }); // FIFO by default

        if (error) throw error;
        const { data: stock, error: stockError } = await supabase
            .from('purchase_item_warehouse_stock')
            .select('*')
            .eq('item_id', itemId);
        if (stockError) throw stockError;
        const stockMap = stockByLot(stock ?? []);
        return data.map((b: any) => ({
            id: b.purchase_item_id,
            purchaseId: b.purchase_id,
            purchaseRef: b.purchase_ref,
            date: b.purchase_date,
            originalQty: b.original_quantity,
            remainingQty: b.remaining_quantity,
            originalPieces: b.original_pieces,
            remainingPieces: b.remaining_pieces,
            price: b.unit_price,
            stockByWarehouse: stockMap.get(b.purchase_item_id),
        }));
    },

    // Get ALL purchase batches for an item including exhausted ones.
    // Used when isFictitious is checked so the user can pick a lot for price attribution.
    // Sorted: available lots first, then most recent first (same order as getLotsForItem).
    getAllBatchesForItem: async (itemId: string) => {
        const result = await inventoryApi.getLotsForItem(itemId);
        // getLotsForItem already applies: available first, then date desc
        return result.lots;
    },

    // Get purchase item info by ID (for edit mode, when batch is exhausted and not in view)
    getPurchaseItemRef: async (purchaseItemId: string) => {
        const { data, error } = await supabase
            .from('purchase_items')
            .select(`id, quantity, pieces, price, purchases(delivery_note_number, delivery_note_date, suppliers(name))`)
            .eq('id', purchaseItemId)
            .single();
        if (error || !data) return null;
        const p = (data as any).purchases;
        return {
            purchaseRef: p?.delivery_note_number ?? null,
            purchaseDate: p?.delivery_note_date ?? null,
            supplierName: p?.suppliers?.name ?? null,
            originalQty: (data as any).quantity ?? 0,
            originalPieces: (data as any).pieces ?? 0,
            price: (data as any).price ?? 0,
        };
    },

    // Get all lots for an item (for Lots tab in item detail)
    // Includes ALL lots - even exhausted ones (remaining = 0)
    // Usa purchase_lot_status (stessa formula di purchase_batch_availability ma
    // senza il filtro "solo disponibili"), cosi' il disponibile per lotto tiene
    // conto anche di eventuali resi al fornitore, invece di un calcolo separato
    // che poteva disallinearsi (es. non sapeva nulla dei resi).
    getLotsForItem: async (itemId: string) => {
        const { data: purchaseItems, error: piError } = await supabase
            .from('purchase_lot_status')
            .select('*')
            .eq('item_id', itemId);

        if (piError) throw piError;

        const sortedLots = (purchaseItems || []).map((pi: any) => ({
            id: pi.purchase_item_id,
            purchaseId: pi.purchase_id,
            purchaseRef: pi.purchase_ref,
            date: pi.purchase_date,
            originalQty: Number(pi.original_quantity),
            remainingQty: Number(pi.remaining_quantity),
            originalPieces: pi.original_pieces != null ? Number(pi.original_pieces) : undefined,
            remainingPieces: pi.remaining_pieces != null ? Number(pi.remaining_pieces) : undefined,
            price: pi.unit_price != null ? Number(pi.unit_price) : undefined,
            returnedQuantity: pi.returned_quantity != null ? Number(pi.returned_quantity) : null,
            returnedPieces: pi.returned_pieces != null ? Number(pi.returned_pieces) : null,
            returnedAt: pi.returned_at ?? null,
        })).sort((a, b) => {
            // First: available lots before exhausted
            const aAvailable = a.remainingQty > 0.001 ? 1 : 0;
            const bAvailable = b.remainingQty > 0.001 ? 1 : 0;
            if (bAvailable !== aAvailable) return bAvailable - aAvailable;

            // Then: by date descending (most recent first)
            return new Date(b.date).getTime() - new Date(a.date).getTime();
        });

        // Get total inventory quantity
        const { data: item, error: itemError } = await supabase
            .from('inventory')
            .select('quantity, pieces')
            .eq('id', itemId)
            .single();

        if (itemError) throw itemError;

        // Calculate tracked quantity (sum of all lots with remaining > 0)
        const trackedQuantity = round2(sortedLots
            .filter(lot => lot.remainingQty > 0.001)
            .reduce((sum, lot) => sum + lot.remainingQty, 0));
        const trackedPieces = round2(sortedLots
            .filter(lot => lot.remainingPieces && lot.remainingPieces > 0)
            .reduce((sum, lot) => sum + (lot.remainingPieces || 0), 0));

        // Calculate untracked (difference between total and tracked)
        const untrackedQuantity = round2(Math.max(0, (item.quantity || 0) - trackedQuantity));
        const untrackedPieces = round2(Math.max(0, (item.pieces || 0) - trackedPieces));

        return {
            lots: sortedLots,
            untrackedQuantity,
            untrackedPieces,
            totalQuantity: item.quantity,
            totalPieces: item.pieces
        };
    },

    // Get items currently at a specific job site (for Returns)
    getJobInventory: async (jobId: string) => {
        const { data, error } = await supabase
            .from('job_inventory')
            .select('*, inventory(*)')
            .eq('job_id', jobId)
            .gt('quantity', 0); // Only show items actually there

        if (error) throw error;
        return data.map((i: any) => ({
            itemId: i.item_id,
            quantity: i.quantity,
            item: mapDbItemToInventoryItem(i.inventory)
        }));
    },

    // Get job inventory broken down by purchase batch (for Returns with traceability)
    getJobBatchAvailability: async (jobId: string) => {
        const { data, error } = await supabase
            .from('job_batch_availability')
            .select('*')
            .eq('job_id', jobId)
            .order('item_name', { ascending: true });

        if (error) throw error;
        return data.map((b: any) => ({
            itemId: b.item_id,
            purchaseItemId: b.purchase_item_id,
            purchaseRef: b.purchase_ref,
            purchaseDate: b.purchase_date,
            itemName: b.item_name,
            itemModel: b.item_model,
            itemCode: b.item_code,
            itemUnit: b.item_unit,
            itemBrand: b.item_brand,
            itemCategory: b.item_category,
            quantity: b.quantity,
            pieces: b.pieces,
            coefficient: b.coefficient,
            originalQuantity: b.original_quantity,
            originalPieces: b.original_pieces,
            isFictitious: b.has_fictitious === true,
        }));
    },

    // Get job fictitious batch availability (items at job site from fictitious exits only)
    getJobFictitiousBatchAvailability: async (jobId: string) => {
        const { data, error } = await supabase
            .from('job_fictitious_batch_availability')
            .select('*')
            .eq('job_id', jobId)
            .order('item_name', { ascending: true });

        if (error) throw error;
        return data.map((b: any) => ({
            itemId: b.item_id,
            purchaseItemId: b.purchase_item_id,
            purchaseRef: b.purchase_ref,
            purchaseDate: b.purchase_date,
            itemName: b.item_name,
            itemModel: b.item_model,
            itemCode: b.item_code,
            itemUnit: b.item_unit,
            itemBrand: b.item_brand,
            itemCategory: b.item_category,
            quantity: b.quantity,
            pieces: b.pieces,
            coefficient: b.coefficient,
            originalQuantity: b.original_quantity,
            originalPieces: b.original_pieces,
            isFictitious: true,
        }));
    },

    // Get job inventory detailed by batch with delivery notes aggregation
    getJobBatchDetailed: async (jobId: string) => {
        const { data, error } = await supabase
            .from('job_batch_detailed')
            .select('*')
            .eq('job_id', jobId)
            .order('item_name', { ascending: true });

        if (error) throw error;
        return data.map((b: any) => ({
            itemId: b.item_id,
            itemCode: b.item_code,
            itemName: b.item_name,
            itemUnit: b.item_unit,
            purchaseItemId: b.purchase_item_id,
            purchaseRef: b.purchase_ref,
            purchaseDate: b.purchase_date,
            supplierName: b.supplier_name,
            exitDeliveryNotes: b.exit_delivery_notes,
            entryDeliveryNotes: b.entry_delivery_notes,
            currentQuantity: b.current_quantity,
            currentPieces: b.current_pieces
        }));
    },

    // Seed database with mock data
    seed: async () => {
        // Check if data already exists
        const { count } = await supabase
            .from('inventory')
            .select('*', { count: 'estimated', head: true });

        if (count && count > 0) {
            console.log('Database already seeded');
            return;
        }
        return;
    }
};

export const brandsApi = {
    getAll: async () => {
        const { data, error } = await supabase.from('brands').select('*').order('name');
        if (error) throw error;
        return data as Brand[];
    },
    create: async (name: string) => {
        const { data, error } = await supabase.from('brands').insert({ name }).select().single();
        if (error) throw error;
        return data as Brand;
    },
    update: async (id: string, name: string) => {
        const { data, error } = await supabase.from('brands').update({ name }).eq('id', id).select().single();
        if (error) throw error;
        return data as Brand;
    },
    delete: async (id: string) => {
        const { error } = await supabase.from('brands').delete().eq('id', id);
        if (error) throw error;
    }
};

export const itemTypesApi = {
    getAll: async () => {
        const { data, error } = await supabase.from('item_types').select('*').order('name');
        if (error) throw error;
        return data.map((t: any) => ({
            id: t.id,
            name: t.name,
            imageUrl: t.image_url,
            variantTemplate: t.variant_template ?? null
        })) as ItemType[];
    },
    // Salva (o toglie, con null) la scheda guidata di una tipologia: solo admin
    updateTemplate: async (id: string, template: unknown | null) => {
        const { error } = await supabase.from('item_types').update({ variant_template: template }).eq('id', id);
        if (error) throw error;
    },
    create: async (name: string) => {
        const { data, error } = await supabase.from('item_types').insert({ name }).select().single();
        if (error) throw error;
        return data as ItemType;
    },
    update: async (id: string, name: string) => {
        const { data, error } = await supabase.from('item_types').update({ name }).eq('id', id).select().single();
        if (error) throw error;
        return data as ItemType;
    },
    delete: async (id: string) => {
        const { error } = await supabase.from('item_types').delete().eq('id', id);
        if (error) throw error;
    }
};

export const unitsApi = {
    getAll: async () => {
        const { data, error } = await supabase.from('units').select('*').order('name');
        if (error) throw error;
        return data as Unit[];
    },
    create: async (name: string) => {
        const { data, error } = await supabase.from('units').insert({ name }).select().single();
        if (error) throw error;
        return data as Unit;
    },
    update: async (id: string, name: string) => {
        const { data, error } = await supabase.from('units').update({ name }).eq('id', id).select().single();
        if (error) throw error;
        return data as Unit;
    },
    delete: async (id: string) => {
        const { error } = await supabase.from('units').delete().eq('id', id);
        if (error) throw error;
    }
};
