import { supabase } from '@/lib/supabase';

// Dati per il modulo "Reso al fornitore" (Movimentazione)

export interface ReturnSupplier {
    id: string;
    name: string;
    address: string;
}

export interface ReturnLot {
    id: string;                 // purchase_item_id
    itemId: string;
    name: string;
    code?: string;
    model?: string;
    unit?: string;
    quantity: number;           // arrivato con la bolla
    pieces: number | null;
    coefficient: number;
    price: number;
    returnedQuantity: number;
    returnedPieces: number | null;
    hasLegacyReturn: boolean;   // reso fatto col vecchio metodo, senza bolla
    inJob: boolean;
}

export interface ReturnPurchase {
    id: string;
    number: string;
    date: string;
    lots: ReturnLot[];
}

export interface LotWarehouseQty {
    purchaseItemId: string;
    warehouseId: string;
    quantity: number;
    pieces: number | null;
}

export const supplierReturnsApi = {
    getSuppliers: async (): Promise<ReturnSupplier[]> => {
        const { data, error } = await supabase
            .from('suppliers')
            .select('id, name, address')
            .is('deleted_at', null)
            .order('name');
        if (error) throw error;
        return (data ?? []).map((s: any) => ({ id: s.id, name: s.name, address: s.address ?? '' }));
    },

    updateSupplierAddress: async (supplierId: string, address: string) => {
        const { error } = await supabase.from('suppliers').update({ address: address.trim() }).eq('id', supplierId);
        if (error) throw error;
    },

    // Bolle d'acquisto vere (non ordini, non nel cestino, non in commessa) del fornitore, con le righe
    getPurchases: async (supplierId: string): Promise<ReturnPurchase[]> => {
        const { data, error } = await supabase
            .from('purchases')
            .select('id, delivery_note_number, delivery_note_date, purchase_items(id, item_id, quantity, pieces, coefficient, price, job_id, returned_quantity, returned_pieces, returned_at, inventory(name, code, model, unit))')
            .eq('supplier_id', supplierId)
            .eq('order_type', 'purchase')
            .is('deleted_at', null)
            .is('job_id', null)
            .order('delivery_note_date', { ascending: false });
        if (error) throw error;
        return (data ?? []).map((p: any) => ({
            id: p.id,
            number: p.delivery_note_number ?? '',
            date: p.delivery_note_date ?? '',
            lots: (p.purchase_items ?? []).map((pi: any): ReturnLot => ({
                id: pi.id,
                itemId: pi.item_id,
                name: pi.inventory?.name ?? '',
                code: pi.inventory?.code ?? undefined,
                model: pi.inventory?.model ?? undefined,
                unit: pi.inventory?.unit ?? undefined,
                quantity: Number(pi.quantity ?? 0),
                pieces: pi.pieces != null ? Number(pi.pieces) : null,
                coefficient: Number(pi.coefficient ?? 1) || 1,
                price: Number(pi.price ?? 0),
                returnedQuantity: Number(pi.returned_quantity ?? 0),
                returnedPieces: pi.returned_pieces != null ? Number(pi.returned_pieces) : null,
                hasLegacyReturn: !!pi.returned_at,
                inJob: !!pi.job_id,
            })),
        }));
    },

    // Dove si trova ogni lotto adesso (per sede), da purchase_item_warehouse_stock
    getLotStock: async (purchaseItemIds: string[]): Promise<LotWarehouseQty[]> => {
        if (purchaseItemIds.length === 0) return [];
        const { data, error } = await supabase
            .from('purchase_item_warehouse_stock')
            .select('purchase_item_id, warehouse_id, quantity, pieces')
            .in('purchase_item_id', purchaseItemIds);
        if (error) throw error;
        return (data ?? []).map((r: any) => ({
            purchaseItemId: r.purchase_item_id,
            warehouseId: r.warehouse_id,
            quantity: Number(r.quantity ?? 0),
            pieces: r.pieces != null ? Number(r.pieces) : null,
        }));
    },
};
