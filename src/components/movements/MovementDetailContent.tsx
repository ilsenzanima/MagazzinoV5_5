"use client"

import { notify } from "@/lib/notify";;

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { ArrowLeft, Plus, Trash2, Loader2, Save, ArrowDownRight, ArrowUpRight, ShoppingBag, FileText, Calendar, Search, MoveRight, Repeat, Printer, Download, Pencil, Undo2 } from "lucide-react";
import Link from "next/link";
import { NotchTabs, NotchActions, NotchButton } from "@/components/ui/notch-tabs";
import { ActionsMenu } from "@/components/ui/actions-menu";
import { useState, useEffect, useMemo } from "react";
import { useRouter } from "next/navigation";
import { format } from "date-fns";
import { it } from "date-fns/locale";
import {
    inventoryApi,
    deliveryNotesApi,
    InventoryItem,
    DeliveryNote,
    DeliveryNoteItem
} from "@/lib/api";
import { ItemSelectorDialog } from "@/components/inventory/ItemSelectorDialog";
import MoveItemsDialog from "@/components/movements/MoveItemsDialog";
import { ConfirmDeleteDialog } from "@/components/ui/confirm-delete-dialog";
// jsPDF and autoTable are loaded dynamically on demand to reduce bundle size
import { useAuth } from "@/components/auth-provider";
import { formatCurrency, formatUnitPrice } from "@/lib/utils/format";
import { Switch } from "@/components/ui/switch";
import { loadJobPriceMap } from "@/lib/services/job-price-lookup";
import { purchaseAuditApi } from "@/lib/services/purchase-audit";
import { resolveDisplayPrice } from "@/lib/utils/job-prices";
import { RETURN_STATUSES, returnReasonLabel } from "@/lib/utils/supplier-return";
interface MovementDetailContentProps {
    initialMovement: DeliveryNote;
}

export default function MovementDetailContent({ initialMovement }: MovementDetailContentProps) {
    const { userRole } = useAuth();
    const router = useRouter();
    const isStaff = userRole === 'admin' || userRole === 'operativo';

    const [loading, setLoading] = useState(false);
    const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
    const [movement, setMovement] = useState<DeliveryNote>(initialMovement);

    // Inventory Selection State
    const [inventoryItems, setInventoryItems] = useState<InventoryItem[]>([]);
    const [isSearchingInventory, setIsSearchingInventory] = useState(false);

    // Edit State
    const [isEditing, setIsEditing] = useState(false);
    const [editForm, setEditForm] = useState<Partial<DeliveryNote>>({
        number: initialMovement.number,
        date: initialMovement.date,
        notes: initialMovement.notes,
        pickupLocation: initialMovement.pickupLocation,
        deliveryLocation: initialMovement.deliveryLocation,
        transportMean: initialMovement.transportMean,
        transportTime: initialMovement.transportTime,
        appearance: initialMovement.appearance,
        packagesCount: initialMovement.packagesCount,
        causal: initialMovement.causal
    });
    const [isItemSelectorOpen, setIsItemSelectorOpen] = useState(false);

    // Items State (for local manipulation before save)
    const [items, setItems] = useState<DeliveryNoteItem[]>(initialMovement.items || []);

    // Move Mode State
    const [isMoveMode, setIsMoveMode] = useState(false);
    const [selectedItemIds, setSelectedItemIds] = useState<Set<string>>(new Set());
    const [isMoveDialogOpen, setIsMoveDialogOpen] = useState(false);

    // Helper for role-based visibility
    const canSeePrices = userRole === 'admin' || userRole === 'operativo';

    // Prezzi di commessa (Analisi Costi): interruttore tra prezzo di acquisto (default) e prezzo di commessa.
    // Serve solo per la visualizzazione: i prezzi salvati sulle righe del documento non vengono toccati.
    const [showJobPrices, setShowJobPrices] = useState(false);
    const [jobPrices, setJobPrices] = useState<Map<string, number>>(new Map());
    const [jobPricesLoaded, setJobPricesLoaded] = useState(false);

    // Chiave stabile degli articoli del documento: i prezzi si ricalcolano se cambiano (es. in modifica)
    const itemIdsKey = Array.from(new Set(items.map(item => item.inventoryId).filter(Boolean))).sort().join(",");

    useEffect(() => {
        if (!canSeePrices || !movement.jobId) return;
        let cancelled = false;
        loadJobPriceMap(movement.jobId, itemIdsKey ? itemIdsKey.split(",") : [])
            .then(prices => {
                if (cancelled) return;
                setJobPrices(prices);
                setJobPricesLoaded(true);
            })
            .catch(err => console.error("Failed to load job prices", err));
        return () => { cancelled = true; };
    }, [canSeePrices, movement.jobId, itemIdsKey]);

    // Lotti segnati «non calcolare»: restano al prezzo del lotto anche con i prezzi di commessa
    const [excludedLots, setExcludedLots] = useState<Set<string>>(new Set());
    const lotIdsKey = Array.from(new Set(items.map(item => item.purchaseItemId).filter((id): id is string => !!id))).sort().join(",");
    useEffect(() => {
        if (!canSeePrices || !lotIdsKey) return;
        let cancelled = false;
        purchaseAuditApi.getExcludedLotIds(lotIdsKey.split(","))
            .then(ids => { if (!cancelled) setExcludedLots(ids); })
            .catch(err => console.error("Failed to load excluded lots", err));
        return () => { cancelled = true; };
    }, [canSeePrices, lotIdsKey]);

    const priceOf = (item: DeliveryNoteItem): number => resolveDisplayPrice(item, jobPrices, showJobPrices, excludedLots);
    const isJobPriced = (item: DeliveryNoteItem): boolean =>
        showJobPrices && jobPrices.has(item.inventoryId) && !(item.purchaseItemId && excludedLots.has(item.purchaseItemId));
    // L'interruttore compare per ogni documento con una commessa; si può attivare solo se almeno
    // un articolo del documento ha un prezzo di commessa (altrimenti non cambierebbe nulla)
    const showJobPriceSwitch = canSeePrices && jobPricesLoaded;
    const hasJobPrices = canSeePrices && items.some(item => jobPrices.has(item.inventoryId));
    const itemsWithoutJobPrice = items.filter(item => !jobPrices.has(item.inventoryId)).length;

    // Calculate Grand Total
    const grandTotal = useMemo(() => {
        return items.reduce((sum, item) => sum + (item.quantity * resolveDisplayPrice(item, jobPrices, showJobPrices)), 0);
    }, [items, jobPrices, showJobPrices]);

    // Fetch inventory items on demand
    const handleSearchInventory = async (term: string) => {
        setIsSearchingInventory(true);
        try {
            const { items } = await inventoryApi.getPaginated({
                page: 1,
                limit: 50,
                search: term
            });
            setInventoryItems(items);
        } catch (err) {
            console.error("Failed to search inventory", err);
            notify.error("Errore durante la ricerca articoli");
        } finally {
            setIsSearchingInventory(false);
        }
    };

    // Initial load of items when dialog opens
    useEffect(() => {
        if (isItemSelectorOpen) {
            handleSearchInventory("");
        }
    }, [isItemSelectorOpen]);

    // Group items by inventory ID for display
    const groupedItems = useMemo(() => {
        const grouped = new Map<string, DeliveryNoteItem>();

        items.forEach(item => {
            // Use inventoryId as key to group identical products
            const key = item.inventoryId;

            if (grouped.has(key)) {
                const existing = grouped.get(key)!;
                grouped.set(key, {
                    ...existing,
                    quantity: existing.quantity + item.quantity,
                    kgEccedenza: existing.kgEccedenza != null || item.kgEccedenza != null
                        ? (existing.kgEccedenza ?? 0) + (item.kgEccedenza ?? 0)
                        : undefined,
                });
            } else {
                grouped.set(key, { ...item });
            }
        });

        return Array.from(grouped.values());
    }, [items]);

    const handlePrint = async () => {
        if (!movement) return;

        // Use the extracted PDF generation utility
        const { generateDeliveryNotePDF } = await import('@/lib/pdf/delivery-note-pdf');
        await generateDeliveryNotePDF(movement, groupedItems);
    };

    // Stampa: apre la finestra di stampa senza scaricare il file
    const handlePrintNow = async () => {
        if (!movement) return;
        try {
            const { printDeliveryNotePDF } = await import('@/lib/pdf/delivery-note-pdf');
            await printDeliveryNotePDF(movement, groupedItems);
        } catch (error) {
            console.error("Failed to print", error);
            notify.error("Errore durante la stampa");
        }
    };

    const handleDelete = async () => {
        try {
            setLoading(true);
            await deliveryNotesApi.delete(initialMovement.id);
            router.push('/movements');
        } catch (error) {
            console.error("Failed to delete movement", error);
            notify.error("Errore durante l'eliminazione del movimento");
            setLoading(false);
        }
    };

    const handleSaveChanges = async () => {
        if (!movement) return;

        try {
            setLoading(true);
            // Update header fields and items
            await deliveryNotesApi.update(initialMovement.id, editForm, items.map(item => ({
                inventoryId: item.inventoryId,
                quantity: item.quantity,
                pieces: item.pieces,
                coefficient: item.coefficient,
                purchaseItemId: item.purchaseItemId || undefined,
                isFictitious: item.isFictitious,
                price: item.price
            })) as any);

            notify.success("Modifiche salvate con successo!");
            setIsEditing(false);
            // In a real app we might want to revalidate data here
            // But for now we just update local state if needed or reload page
            router.refresh();
        } catch (error) {
            console.error("Failed to save changes", error);
            notify.error("Errore nel salvataggio");
            setLoading(false);
        }
    };

    const handleAddItem = (inventoryItem: InventoryItem) => {
        const newItem: DeliveryNoteItem = {
            id: `temp-${Date.now()}`,
            deliveryNoteId: initialMovement.id,
            inventoryId: inventoryItem.id,
            quantity: 1,
            pieces: 0,
            coefficient: 0,
            isFictitious: false,
            inventoryCode: inventoryItem.code,
            inventoryName: inventoryItem.name,
            inventoryModel: inventoryItem.model,
            inventoryUnit: inventoryItem.unit,
            inventoryDescription: inventoryItem.description,
            price: inventoryItem.price || 0
        };

        setItems([...items, newItem]);
        setIsItemSelectorOpen(false);
    };

    const handleRemoveItem = (index: number) => {
        const newItems = [...items];
        newItems.splice(index, 1);
        setItems(newItems);
    };

    const handleToggleMoveMode = () => {
        if (isMoveMode) {
            if (selectedItemIds.size > 0) {
                setIsMoveDialogOpen(true);
            } else {
                setIsMoveMode(false);
            }
        } else {
            setSelectedItemIds(new Set());
            setIsMoveMode(true);
        }
    };

    const handleCancelMoveMode = () => {
        setIsMoveMode(false);
        setSelectedItemIds(new Set());
    };

    const handleToggleItemSelection = (itemId: string) => {
        setSelectedItemIds(prev => {
            const next = new Set(prev);
            if (next.has(itemId)) next.delete(itemId);
            else next.add(itemId);
            return next;
        });
    };

    const handleMoveSuccess = () => {
        setItems(prev => prev.filter(item => !selectedItemIds.has(item.id || '')));
        setIsMoveMode(false);
        setSelectedItemIds(new Set());
    };

    const handleUpdateItem = (index: number, field: keyof DeliveryNoteItem, value: any) => {
        const newItems = [...items];
        newItems[index] = { ...newItems[index], [field]: value };
        setItems(newItems);
    };

    if (loading) {
        return (
            <div className="flex h-screen items-center justify-center">
                <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
            </div>
        );
    }

    return (
        <div className="space-y-6 pb-20 w-full">
            {/* Header */}
            <div className="space-y-2">
                <Link href="/movements" className="inline-flex items-center text-sm text-slate-500 hover:text-slate-900 dark:hover:text-slate-300">
                    <ArrowLeft className="mr-1 h-4 w-4" /> Movimentazione
                </Link>
                <NotchTabs
                    title={
                        <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
                            <span className="flex items-center gap-2">
                                {movement.type === 'entry' && <ArrowDownRight className="h-5 w-5 text-green-400" />}
                                {movement.type === 'exit' && <ArrowUpRight className="h-5 w-5 text-amber-400" />}
                                {movement.type === 'sale' && <ShoppingBag className="h-5 w-5 text-blue-400" />}
                                {movement.type === 'transfer' && <Repeat className="h-5 w-5 text-teal-400" />}
                                {movement.type === 'return' && <Undo2 className="h-5 w-5 text-rose-400" />}
                                <span className="break-all">DDT {movement.number}</span>
                            </span>
                            <span className="text-xs font-normal normal-case tracking-normal text-slate-300">
                                Data: {format(new Date(movement.date), 'dd MMMM yyyy', { locale: it })}
                            </span>
                        </span>
                    }
                >
                    <NotchActions>
                        {!isEditing ? (
                            <>
                                {isMoveMode ? (
                                    <>
                                        <NotchButton type="button" onClick={handleCancelMoveMode}>Annulla selezione</NotchButton>
                                        <NotchButton type="button" onClick={handleToggleMoveMode} disabled={selectedItemIds.size === 0} className="border-amber-600 bg-amber-600 text-white hover:bg-amber-700 hover:text-white [&_svg]:text-white">
                                            <MoveRight /> Conferma selezione{selectedItemIds.size > 0 ? ` (${selectedItemIds.size})` : ""}
                                        </NotchButton>
                                    </>
                                ) : (
                                    <ActionsMenu items={[
                                        { label: "Stampa", icon: <Printer />, onClick: handlePrintNow },
                                        { label: "Scarica PDF", icon: <Download />, onClick: handlePrint },
                                        { label: "Sposta articoli", icon: <MoveRight />, onClick: handleToggleMoveMode, hidden: !(isStaff && items.length > 0 && !!movement.jobId) },
                                        { label: "Modifica", icon: <Pencil />, href: `/movements/${initialMovement.id}/edit`, hidden: !isStaff || movement.type === 'return' },
                                        { label: "Elimina", icon: <Trash2 />, onClick: () => setDeleteDialogOpen(true), danger: true, hidden: !isStaff },
                                    ]} />
                                )}
                            </>
                        ) : (
                            <>
                                <NotchButton type="button" onClick={() => setIsEditing(false)}>Annulla</NotchButton>
                                <NotchButton type="button" onClick={handleSaveChanges} className="border-blue-700 bg-blue-600 text-white hover:bg-blue-700 hover:text-white [&_svg]:text-white"><Save /> Salva</NotchButton>
                            </>
                        )}
                    </NotchActions>
                </NotchTabs>
            </div>

            {/* Details Cards */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <Card>
                    <CardHeader>
                        <CardTitle className="text-sm font-medium text-slate-500 dark:text-slate-400">Dettagli Documento</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-4">
                        {isEditing ? (
                            <>
                                <div className="grid grid-cols-2 gap-4">
                                    <div>
                                        <Label>Numero</Label>
                                        <Input
                                            value={editForm.number}
                                            onChange={e => setEditForm({ ...editForm, number: e.target.value })}
                                        />
                                    </div>
                                    <div>
                                        <Label>Data</Label>
                                        <Input
                                            type="date"
                                            value={editForm.date ? editForm.date.split('T')[0] : ''}
                                            onChange={e => setEditForm({ ...editForm, date: e.target.value })}
                                        />
                                    </div>
                                </div>
                                <div>
                                    <Label>Causale</Label>
                                    <Input
                                        value={editForm.causal}
                                        onChange={e => setEditForm({ ...editForm, causal: e.target.value })}
                                    />
                                </div>
                            </>
                        ) : (
                            <div className="space-y-3">
                                <div className="flex justify-between border-b dark:border-slate-700 pb-2">
                                    <span className="text-slate-500 dark:text-slate-400">Causale</span>
                                    <span className="font-medium">{movement.causal}</span>
                                </div>
                                <div className="flex justify-between gap-3 border-b dark:border-slate-700 pb-2">
                                    <span className="text-slate-500 dark:text-slate-400 shrink-0">Luogo Ritiro</span>
                                    <span className="font-medium text-right break-words">{movement.pickupLocation}</span>
                                </div>
                                <div className="flex justify-between gap-3 border-b dark:border-slate-700 pb-2">
                                    <span className="text-slate-500 dark:text-slate-400 shrink-0">Destinazione</span>
                                    <span className="font-medium text-right break-words">{movement.deliveryLocation}</span>
                                </div>
                            </div>
                        )}
                    </CardContent>
                </Card>

                <Card>
                    <CardHeader>
                        <CardTitle className="text-sm font-medium text-slate-500 dark:text-slate-400">Trasporto e Note</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-4">
                        {isEditing ? (
                            <>
                                <div>
                                    <Label>Aspetto Beni</Label>
                                    <Input
                                        value={editForm.appearance}
                                        onChange={e => setEditForm({ ...editForm, appearance: e.target.value })}
                                    />
                                </div>
                                <div>
                                    <Label>Note</Label>
                                    <Input
                                        value={editForm.notes}
                                        onChange={e => setEditForm({ ...editForm, notes: e.target.value })}
                                    />
                                </div>
                            </>
                        ) : (
                            <div className="space-y-3">
                                <div className="flex justify-between border-b dark:border-slate-700 pb-2">
                                    <span className="text-slate-500 dark:text-slate-400">Aspetto Beni</span>
                                    <span className="font-medium">{movement.appearance}</span>
                                </div>
                                <div className="flex justify-between border-b dark:border-slate-700 pb-2">
                                    <span className="text-slate-500 dark:text-slate-400">N. Colli</span>
                                    <span className="font-medium">{movement.packagesCount}</span>
                                </div>
                                <div>
                                    <span className="text-slate-500 dark:text-slate-400 block mb-1">Note</span>
                                    <p className="text-sm bg-slate-50 dark:bg-muted p-2 rounded">{movement.notes || "-"}</p>
                                </div>
                            </div>
                        )}
                    </CardContent>
                </Card>
            </div>

            {movement.type === 'return' && (
                <Card>
                    <CardHeader>
                        <CardTitle className="text-sm font-medium text-slate-500 dark:text-slate-400">Reso al fornitore</CardTitle>
                    </CardHeader>
                    <CardContent className="grid grid-cols-1 gap-4 md:grid-cols-2">
                        <div className="space-y-3">
                            <div className="flex justify-between gap-3 border-b pb-2 dark:border-slate-700">
                                <span className="text-slate-500 dark:text-slate-400">Fornitore</span>
                                <span className="text-right font-medium">{movement.supplierName || "-"}</span>
                            </div>
                            <div className="flex justify-between gap-3 border-b pb-2 dark:border-slate-700">
                                <span className="text-slate-500 dark:text-slate-400">Bolla d&apos;acquisto</span>
                                {movement.purchaseId ? (
                                    <Link href={`/purchases/${movement.purchaseId}`} className="text-right font-medium text-blue-600 underline dark:text-blue-400">
                                        n. {items.find(i => i.purchaseNumber)?.purchaseNumber ?? "apri"}
                                    </Link>
                                ) : <span>-</span>}
                            </div>
                            <div className="flex justify-between gap-3 border-b pb-2 dark:border-slate-700">
                                <span className="text-slate-500 dark:text-slate-400">Motivo</span>
                                <span className="text-right font-medium">{returnReasonLabel(movement.returnReason) || "-"}</span>
                            </div>
                        </div>
                        <div className="space-y-2">
                            <Label>Stato del reso</Label>
                            <Select
                                value={movement.returnStatus ?? "to_ship"}
                                disabled={!isStaff}
                                onValueChange={async (value) => {
                                    try {
                                        await deliveryNotesApi.setReturnStatus(movement.id, value);
                                        setMovement({ ...movement, returnStatus: value as DeliveryNote['returnStatus'] });
                                        notify.success("Stato del reso aggiornato");
                                    } catch (e: any) {
                                        notify.error(e?.message || "Impossibile aggiornare lo stato");
                                    }
                                }}
                            >
                                <SelectTrigger className="max-w-xs"><SelectValue /></SelectTrigger>
                                <SelectContent>
                                    {RETURN_STATUSES.map(st => <SelectItem key={st.value} value={st.value}>{st.label}</SelectItem>)}
                                </SelectContent>
                            </Select>
                            <p className="text-xs text-slate-500">Per annullare il reso elimina questa bolla: il materiale torna in magazzino.</p>
                        </div>
                    </CardContent>
                </Card>
            )}

            {/* Items Table */}
            <Card>
                <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
                    <CardTitle>Articoli ({items.length})</CardTitle>
                    <div className="flex flex-wrap items-center gap-4">
                        {showJobPriceSwitch && (
                            <label
                                htmlFor="job-prices-switch"
                                className={`flex items-center gap-2 text-sm select-none ${hasJobPrices ? "cursor-pointer" : "cursor-not-allowed opacity-70"}`}
                            >
                                <Switch
                                    id="job-prices-switch"
                                    checked={showJobPrices && hasJobPrices}
                                    onCheckedChange={setShowJobPrices}
                                    disabled={!hasJobPrices}
                                />
                                <span>
                                    Prezzi di commessa
                                    {!hasJobPrices && (
                                        <span className="block text-xs text-slate-500 dark:text-slate-400">
                                            Nessun prezzo di commessa disponibile per gli articoli di questo documento
                                        </span>
                                    )}
                                </span>
                            </label>
                        )}
                        {isEditing && (
                            <Button size="sm" onClick={() => setIsItemSelectorOpen(true)}>
                                <Plus className="h-4 w-4 mr-2" />
                                Aggiungi Articolo
                            </Button>
                        )}
                    </div>
                </CardHeader>
                <CardContent>
                    {/* Desktop View: Table */}
                    <div className="hidden md:block">
                        <Table>
                            <TableHeader>
                                <TableRow>
                                    {isMoveMode && <TableHead className="w-[40px]"></TableHead>}
                                    <TableHead>Codice</TableHead>
                                    <TableHead>Descrizione</TableHead>
                                    <TableHead>Rif. Acquisto</TableHead>
                                    <TableHead className="w-[100px] text-right">
                                        {movement.type === 'waste' ? 'Peso (kg)' : 'Quantità'}
                                    </TableHead>
                                    {canSeePrices && (
                                        <>
                                            <TableHead className="w-[120px] text-right">Prezzo Unit.</TableHead>
                                            <TableHead className="w-[120px] text-right">Totale</TableHead>
                                        </>
                                    )}
                                    {isEditing && <TableHead className="w-[50px]"></TableHead>}
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {items.length === 0 ? (
                                    <TableRow>
                                        <TableCell colSpan={canSeePrices ? 6 : 4} className="text-center py-8 text-slate-400 dark:text-slate-500">
                                            Nessun articolo inserito
                                        </TableCell>
                                    </TableRow>
                                ) : (
                                    items.map((item, index) => (
                                        <TableRow
                                            key={item.id}
                                            className={`${isMoveMode ? "cursor-pointer select-none" : ""} ${isMoveMode && item.id && selectedItemIds.has(item.id) ? "bg-amber-50 dark:bg-amber-900/20" : ""}`}
                                            onClick={isMoveMode && item.id ? () => handleToggleItemSelection(item.id!) : undefined}
                                        >
                                            {isMoveMode && (
                                                <TableCell onClick={e => e.stopPropagation()}>
                                                    <input
                                                        type="checkbox"
                                                        className="h-4 w-4 cursor-pointer accent-amber-600"
                                                        checked={item.id ? selectedItemIds.has(item.id) : false}
                                                        onChange={() => item.id && handleToggleItemSelection(item.id)}
                                                    />
                                                </TableCell>
                                            )}
                                            <TableCell className="font-medium">{item.inventoryCode}</TableCell>
                                            <TableCell>
                                                <div>
                                                    <span className="block font-medium">
                                                        {item.inventoryName}
                                                        {item.inventoryModel && <span className="text-slate-400 dark:text-slate-500 font-normal"> ({item.inventoryModel})</span>}
                                                    </span>
                                                    <span className="text-xs text-slate-500 dark:text-slate-400">{item.inventoryDescription}</span>
                                                </div>
                                            </TableCell>
                                            <TableCell>
                                                {item.purchaseNumber ? (
                                                    <div className="text-xs">
                                                        {item.purchaseId ? (
                                                            <Link href={`/purchases/${item.purchaseId}`} onClick={(e) => e.stopPropagation()}>
                                                                <span className="block font-medium text-blue-600 dark:text-blue-400 hover:underline cursor-pointer">
                                                                    Bolla {item.purchaseNumber}
                                                                </span>
                                                            </Link>
                                                        ) : (
                                                            <span className="block font-medium text-blue-600 dark:text-blue-400">
                                                                Bolla {item.purchaseNumber}
                                                            </span>
                                                        )}
                                                        <span className="text-slate-500 dark:text-slate-400">
                                                            {item.purchaseDate ? format(new Date(item.purchaseDate), 'dd/MM/yyyy') : '-'}
                                                        </span>
                                                    </div>
                                                ) : (
                                                    <span className="text-xs text-slate-400">-</span>
                                                )}
                                            </TableCell>
                                            <TableCell className="text-right">
                                                {movement.type === 'waste' ? (
                                                    <Badge variant="secondary" className="bg-violet-100 text-violet-700 border-violet-200 dark:bg-violet-900/30 dark:text-violet-300">
                                                        {item.kgEccedenza != null ? `${item.kgEccedenza} kg` : '—'}
                                                    </Badge>
                                                ) : isEditing ? (
                                                    <Input
                                                        type="number"
                                                        min="1"
                                                        value={item.quantity}
                                                        onChange={(e) => handleUpdateItem(index, 'quantity', parseInt(e.target.value) || 0)}
                                                        className="w-20 ml-auto"
                                                    />
                                                ) : (
                                                    <Badge variant="secondary">{item.quantity} {item.inventoryUnit}</Badge>
                                                )}
                                            </TableCell>
                                            {canSeePrices && (
                                                <>
                                                    <TableCell className="text-right font-medium text-slate-600 dark:text-slate-400">
                                                        {formatUnitPrice(priceOf(item))}
                                                        {isJobPriced(item) && (
                                                            <span className="block text-[10px] font-normal text-blue-600 dark:text-blue-400">prezzo commessa</span>
                                                        )}
                                                    </TableCell>
                                                    <TableCell className="text-right font-bold text-slate-900 dark:text-slate-100">
                                                        {formatCurrency(priceOf(item) * item.quantity)}
                                                    </TableCell>
                                                </>
                                            )}
                                            {isEditing && (
                                                <TableCell>
                                                    <Button variant="ghost" size="icon" onClick={() => handleRemoveItem(index)}>
                                                        <Trash2 className="h-4 w-4 text-red-500" />
                                                    </Button>
                                                </TableCell>
                                            )}
                                        </TableRow>
                                    ))
                                )}
                            </TableBody>
                        </Table>
                    </div>

                    {/* Mobile View: Cards List */}
                    <div className="md:hidden space-y-2">
                        {items.length === 0 ? (
                            <div className="text-center py-8 text-slate-400 dark:text-slate-500 bg-slate-50 dark:bg-slate-800 rounded-lg">
                                Nessun articolo inserito
                            </div>
                        ) : (
                            items.map((item, index) => (
                                <div
                                    key={item.id}
                                    className={`bg-slate-50 dark:bg-slate-800 p-2.5 rounded-md space-y-2 text-sm border shadow-sm ${isMoveMode && item.id && selectedItemIds.has(item.id) ? "border-amber-500 bg-amber-50 dark:bg-amber-900/20" : "border-slate-200 dark:border-slate-700"} ${isMoveMode ? "cursor-pointer select-none" : ""}`}
                                    onClick={isMoveMode && item.id ? () => handleToggleItemSelection(item.id!) : undefined}
                                >
                                    <div className="flex justify-between items-start gap-2">
                                        {isMoveMode && (
                                            <div className="shrink-0 pt-0.5" onClick={e => e.stopPropagation()}>
                                                <input
                                                    type="checkbox"
                                                    className="h-4 w-4 cursor-pointer accent-amber-600"
                                                    checked={item.id ? selectedItemIds.has(item.id) : false}
                                                    onChange={() => item.id && handleToggleItemSelection(item.id)}
                                                />
                                            </div>
                                        )}
                                        <div className="min-w-0 flex-1">
                                            <div className="flex items-center gap-2 flex-wrap">
                                                <h4 className="font-semibold text-sm truncate text-slate-900 dark:text-slate-100">
                                                    {item.inventoryName}
                                                </h4>
                                                {item.inventoryModel && <span className="text-slate-500 text-xs">({item.inventoryModel})</span>}
                                            </div>
                                            <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                                                <span className="text-xs font-mono text-slate-500">{item.inventoryCode}</span>
                                                {item.purchaseNumber && (
                                                    item.purchaseId ? (
                                                        <Link href={`/purchases/${item.purchaseId}`} onClick={(e) => e.stopPropagation()}>
                                                            <span className="text-[10px] px-1.5 py-0.5 rounded-sm bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-300 font-medium hover:underline cursor-pointer">
                                                                Bolla {item.purchaseNumber}
                                                            </span>
                                                        </Link>
                                                    ) : (
                                                        <span className="text-[10px] px-1.5 py-0.5 rounded-sm bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-300 font-medium">
                                                            Bolla {item.purchaseNumber}
                                                        </span>
                                                    )
                                                )}
                                            </div>
                                            {item.inventoryDescription && (
                                                <p className="text-[10px] text-slate-400 mt-1 line-clamp-1">{item.inventoryDescription}</p>
                                            )}
                                        </div>

                                        <div className="shrink-0 flex flex-col items-end gap-1">
                                            {movement.type === 'waste' ? (
                                                <Badge variant="secondary" className="text-sm bg-violet-100 text-violet-700 border-violet-200 dark:bg-violet-900/30 dark:text-violet-300">
                                                    {item.kgEccedenza != null ? `${item.kgEccedenza} kg` : '—'}
                                                </Badge>
                                            ) : isEditing ? (
                                                <div className="flex items-center gap-1">
                                                    <Input
                                                        type="number"
                                                        min="1"
                                                        value={item.quantity}
                                                        onChange={(e) => handleUpdateItem(index, 'quantity', parseInt(e.target.value) || 0)}
                                                        className="w-16 h-7 text-right text-sm"
                                                    />
                                                    <Button variant="ghost" size="icon" className="h-7 w-7 text-red-500" onClick={() => handleRemoveItem(index)}>
                                                        <Trash2 className="h-3.5 w-3.5" />
                                                    </Button>
                                                </div>
                                            ) : (
                                                <Badge variant="secondary" className="text-sm border-slate-200 bg-white dark:bg-slate-900 dark:border-slate-700">
                                                    {item.quantity} {item.inventoryUnit}
                                                </Badge>
                                            )}
                                        </div>
                                    </div>
                                    {canSeePrices && (
                                        <div className="flex justify-between items-center border-t border-slate-200 dark:border-slate-700 pt-2 mt-2">
                                            <div className="text-xs text-slate-500 dark:text-slate-400">
                                                {formatUnitPrice(priceOf(item))} / unità
                                                {isJobPriced(item) && <span className="ml-1 text-blue-600 dark:text-blue-400">· prezzo commessa</span>}
                                            </div>
                                            <div className="font-bold text-slate-900 dark:text-slate-100">
                                                {formatCurrency(priceOf(item) * item.quantity)}
                                            </div>
                                        </div>
                                    )}
                                </div>
                            ))
                        )}
                    </div>
                    {/* Footer Total */}
                    {canSeePrices && items.length > 0 && (
                        <div className="mt-6 flex justify-end border-t border-slate-200 dark:border-slate-700 pt-4">
                            <div className="text-right">
                                <span className="text-sm text-slate-500 dark:text-slate-400 uppercase tracking-wider font-semibold mr-4">
                                    Totale Documento{showJobPrices ? " (prezzi di commessa)" : ""}
                                </span>
                                <span className="text-2xl font-bold text-slate-900 dark:text-white">
                                    {formatCurrency(grandTotal)}
                                </span>
                                {showJobPrices && itemsWithoutJobPrice > 0 && (
                                    <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                                        {itemsWithoutJobPrice === 1 ? "1 articolo senza prezzo di commessa mantiene" : `${itemsWithoutJobPrice} articoli senza prezzo di commessa mantengono`} il prezzo di acquisto.
                                    </p>
                                )}
                            </div>
                        </div>
                    )}
                </CardContent>
            </Card>

            <ItemSelectorDialog
                open={isItemSelectorOpen}
                onOpenChange={setIsItemSelectorOpen}
                onSelect={handleAddItem}
                items={inventoryItems}
                onSearch={handleSearchInventory}
                loading={isSearchingInventory}
            />

            <MoveItemsDialog
                open={isMoveDialogOpen}
                onOpenChange={setIsMoveDialogOpen}
                sourceNoteId={initialMovement.id}
                sourceJobId={movement.jobId}
                sourceType={movement.type}
                selectedItemIds={Array.from(selectedItemIds)}
                onSuccess={handleMoveSuccess}
            />

            <ConfirmDeleteDialog
                open={deleteDialogOpen}
                onOpenChange={setDeleteDialogOpen}
                title="Elimina movimento"
                description="Questa azione è irreversibile. Il movimento verrà eliminato definitivamente e le quantità in magazzino verranno ripristinate automaticamente."
                loading={loading}
                onConfirm={handleDelete}
            />
        </div>
    );
}
