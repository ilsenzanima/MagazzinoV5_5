"use client";

import { MostUsedBadge } from "@/components/inventory/MostUsedBadge";
import { ctxItem } from "@/lib/context-menu/targets"
import { useState, useEffect, useMemo } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Tabs, TabsContent } from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import {
    Search,
    Loader2,
    Package,
    FileText,
    ArrowUpRight,
    ArrowDownRight,
    PlusCircle,
    ChevronDown,
    ChevronRight,
    ShoppingCart,
    CheckCircle2,
    Circle,
    AlertTriangle,
    ArrowLeft,
} from "lucide-react";
import { InventoryItem, Job, LoadNote, LoadNoteItem, Purchase } from "@/lib/types";
import { loadNotesService } from "@/lib/services/load-notes";
import { inventoryApi } from "@/lib/services/inventory";
import { inventoryCountsApi } from "@/lib/services/inventory-counts";
import { warehousesApi } from "@/lib/services/warehouses";
import { purchasesApi } from "@/lib/services/purchases";
import { PurchaseItemToImport, NoteLineToImport } from "@/hooks/useMovementForm";
import { NoteImportReview, NotePlanEntry, NO_BATCH } from "./NoteImportReview";
import { format } from "date-fns";
import { it } from "date-fns/locale";
import { HelpTip } from "@/components/ui/help-tip";
import { NotchTabs, NotchHelp } from "@/components/ui/notch-tabs";
import { notify } from "@/lib/notify";
import { isElsewhere, locateLot, shortWarehouseName, WarehouseQty } from "@/lib/utils/lot-warehouse";
import { matchesSearch } from "@/lib/search/tolerant-search";

interface MovementMaterialDialogProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    rowId: string;
    activeTab: "entry" | "exit" | "sale" | "waste" | "transfer";
    selectedJob?: Job | null;
    jobBatchAvailability: any[];
    fromWarehouseId: string;
    inventory: InventoryItem[];
    itemsLoading: boolean;
    onItemSearch: (term: string) => Promise<void>;
    onItemSelect: (
        rowId: string,
        item: InventoryItem,
        prefill?: { pieces?: string; quantity?: string }
    ) => void;
    onReturnBatchSelect: (
        rowId: string,
        batch: any,
        prefill?: { pieces?: string; quantity?: string }
    ) => void;
    onPurchaseItemsImport: (items: PurchaseItemToImport[]) => void;
    onNoteItemsImport: (items: NoteLineToImport[]) => void;
}

const round4 = (n: number) => Math.round(n * 1e4) / 1e4;
const fmtQty = (n: number) => String(round4(n)).replace(".", ",");

interface CombinedPurchaseItem {
    id: string;
    itemId: string;
    itemName?: string;
    itemCode?: string;
    itemModel?: string;
    itemUnit?: string;
    coefficient: number;
    purchaseRef?: string;
    remainingQty: number;
    remainingPieces?: number;
    batchDate?: string;
    stockByWarehouse?: WarehouseQty[];
}

interface PurchaseDetail {
    loading: boolean;
    items: CombinedPurchaseItem[];
}

export function MovementMaterialDialog({
    open,
    onOpenChange,
    rowId,
    activeTab,
    selectedJob,
    jobBatchAvailability,
    fromWarehouseId,
    inventory,
    itemsLoading,
    onItemSearch,
    onItemSelect,
    onReturnBatchSelect,
    onPurchaseItemsImport,
    onNoteItemsImport,
}: MovementMaterialDialogProps) {
    const isEntryWithJob = activeTab === "entry" && !!selectedJob;
    const defaultDialogTab = isEntryWithJob ? "cantiere" : "magazzino";

    const [dialogTab, setDialogTab] = useState(defaultDialogTab);
    const [searchTerm, setSearchTerm] = useState("");

    const [notes, setNotes] = useState<LoadNote[]>([]);
    const [notesLoading, setNotesLoading] = useState(false);
    const [expandedNoteIds, setExpandedNoteIds] = useState<Set<string>>(new Set());
    const [checkedItems, setCheckedItems] = useState<Set<string>>(new Set());
    const [noteItemLoading, setNoteItemLoading] = useState<string | null>(null);
    // Importazione di più righe: selezione e pagina di verifica
    const [selectedNoteItemIds, setSelectedNoteItemIds] = useState<Set<string>>(new Set());
    const [noteStep, setNoteStep] = useState<"list" | "review">("list");
    const [notePlan, setNotePlan] = useState<NotePlanEntry[]>([]);
    const [noteTotals, setNoteTotals] = useState<Record<string, number>>({});
    const [planning, setPlanning] = useState(false);

    // Purchase tab state
    const [purchaseSearchTerm, setPurchaseSearchTerm] = useState("");
    const [purchaseDateFilter, setPurchaseDateFilter] = useState("");
    const [purchasesData, setPurchasesData] = useState<Purchase[]>([]);
    const [purchasesLoading, setPurchasesLoading] = useState(false);
    const [expandedPurchaseIds, setExpandedPurchaseIds] = useState<Set<string>>(new Set());
    const [purchaseDetailsMap, setPurchaseDetailsMap] = useState<Record<string, PurchaseDetail>>({});
    const [selectedPurchaseItemIds, setSelectedPurchaseItemIds] = useState<Set<string>>(new Set());

    const showPurchaseTab = activeTab === "exit" || activeTab === "sale" || activeTab === "transfer";

    // Quantità degli articoli elencati che stanno in un magazzino diverso da quello di partenza
    // Discrepanze d'inventario degli articoli elencati: avviso nella ricerca (solo uscite, vendite, entrate)
    const [residuals, setResiduals] = useState<Record<string, number>>({});
    useEffect(() => {
        if (!open || inventory.length === 0 || (activeTab !== "exit" && activeTab !== "sale" && activeTab !== "entry")) return;
        let alive = true;
        inventoryCountsApi.getResiduals(inventory.map((i) => i.id))
            .then((r) => { if (alive) setResiduals((prev) => ({ ...prev, ...r })); })
            .catch(() => { /* funzione non ancora creata o utente senza permessi: nessun avviso */ });
        return () => { alive = false; };
    }, [open, inventory, activeTab]);

    const [otherStock, setOtherStock] = useState<Record<string, { name: string; quantity: number }[]>>({});

    useEffect(() => {
        setOtherStock({});
        if (!open || !fromWarehouseId || inventory.length === 0) return;
        let cancelled = false;
        Promise.all([inventoryApi.getStockByWarehouse(inventory.map((i) => i.id)), warehousesApi.getAll()])
            .then(([stock, warehouses]) => {
                if (cancelled) return;
                const map: Record<string, { name: string; quantity: number }[]> = {};
                stock.forEach((rows, itemId) => {
                    map[itemId] = rows
                        .filter((r) => r.warehouseId !== fromWarehouseId)
                        .map((r) => ({
                            name: shortWarehouseName(warehouses.find((w) => w.id === r.warehouseId)?.name),
                            quantity: round4(r.quantity),
                        }));
                });
                setOtherStock(map);
            })
            .catch((error) => console.error("Failed to load stock by warehouse", error));
        return () => { cancelled = true; };
    }, [open, fromWarehouseId, inventory]);

    useEffect(() => {
        if (open) {
            setDialogTab(isEntryWithJob ? "cantiere" : "magazzino");
            setSearchTerm("");
            setSelectedNoteItemIds(new Set());
            setNoteStep("list");
            setNotePlan([]);
            setPurchaseSearchTerm("");
            setPurchaseDateFilter("");
            setPurchasesData([]);
            setExpandedPurchaseIds(new Set());
            setPurchaseDetailsMap({});
            setSelectedPurchaseItemIds(new Set());
        }
    }, [open, isEntryWithJob]);

    useEffect(() => {
        if (open && dialogTab === "note") {
            fetchNotes();
        }
    }, [open, dialogTab, selectedJob?.id]);

    useEffect(() => {
        if (!open || dialogTab !== "acquisti") return;
        const delay = purchaseSearchTerm ? 500 : 0;
        const handler = setTimeout(async () => {
            setPurchasesLoading(true);
            try {
                const { data } = await purchasesApi.getPaginated({
                    page: 1,
                    limit: 20,
                    search: purchaseSearchTerm,
                });
                setPurchasesData(data);
            } catch (error) {
                console.error("Failed to fetch purchases", error);
                notify.error("Errore nel caricamento degli acquisti");
            } finally {
                setPurchasesLoading(false);
            }
        }, delay);
        return () => clearTimeout(handler);
    }, [open, dialogTab, purchaseSearchTerm]);

    // Debounced search for Magazzino tab
    useEffect(() => {
        if (dialogTab !== "magazzino") return;
        const handler = setTimeout(() => {
            onItemSearch(searchTerm);
        }, 300);
        return () => clearTimeout(handler);
    }, [searchTerm, dialogTab, onItemSearch]);

    const fetchNotes = async () => {
        setNotesLoading(true);
        try {
            const allNotes = await loadNotesService.getAll({
                status: "pending",
                jobId: selectedJob?.id,
            });
            setNotes(
                allNotes.sort((a, b) => {
                    const dateDiff = new Date(b.date).getTime() - new Date(a.date).getTime();
                    if (dateDiff !== 0) return dateDiff;
                    return (a.jobDescription || "").localeCompare(b.jobDescription || "");
                })
            );
        } catch (error) {
            console.error("Failed to fetch notes", error);
            notify.error("Errore nel caricamento delle note di carico");
        } finally {
            setNotesLoading(false);
        }
    };

    const filteredBatches = useMemo(() => {
        const sorted = [...jobBatchAvailability].sort((a, b) =>
            a.itemName.localeCompare(b.itemName)
        );
        if (!searchTerm.trim()) return sorted;
        return sorted.filter((b) => matchesSearch([b.itemName, b.itemCode, b.itemModel], searchTerm));
    }, [jobBatchAvailability, searchTerm]);

    const handleSelectBatch = (batch: any) => {
        onReturnBatchSelect(rowId, batch);
        onOpenChange(false);
    };

    const handleSelectItem = (item: InventoryItem) => {
        onItemSelect(rowId, item);
        onOpenChange(false);
    };

    const handleUseNoteItem = async (noteItem: LoadNoteItem) => {
        setNoteItemLoading(noteItem.id);
        try {
            let inventoryItem = inventory.find((inv) => inv.id === noteItem.inventoryId);
            if (!inventoryItem && noteItem.inventoryId) {
                inventoryItem = await inventoryApi.getById(noteItem.inventoryId);
            }
            if (!inventoryItem) return;

            const prefill = {
                pieces: noteItem.pieces?.toString(),
                quantity: noteItem.quantity?.toString(),
            };

            // Auto-check the item in the note
            const parentNote = notes.find((n) => n.items.some((i) => i.id === noteItem.id));
            if (parentNote) {
                // Spunta sempre (non alterna): usarla due volte non deve toglierla
                setItemChecked(parentNote.id, noteItem.id, true);
            }

            if (isEntryWithJob) {
                const matchingBatch = jobBatchAvailability.find(
                    (b) => b.itemId === inventoryItem!.id
                );
                if (matchingBatch) {
                    onReturnBatchSelect(rowId, matchingBatch, prefill);
                    onOpenChange(false);
                    return;
                }
            }

            onItemSelect(rowId, inventoryItem, prefill);
            onOpenChange(false);
        } catch (error) {
            console.error("Failed to use note item", error);
            notify.error("Errore durante l'utilizzo dell'articolo della nota");
        } finally {
            setNoteItemLoading(null);
        }
    };

    // Spunta o toglie la spunta di una riga (registrata o ancora da fare), aggiornando anche lo stato a schermo
    const setItemChecked = async (noteId: string, itemId: string, checked: boolean) => {
        setCheckedItems((prev) => {
            const next = new Set(prev);
            checked ? next.add(itemId) : next.delete(itemId);
            return next;
        });
        setNotes((prev) =>
            prev.map((n) =>
                n.id === noteId
                    ? { ...n, items: n.items.map((i) => (i.id === itemId ? { ...i, isChecked: checked } : i)) }
                    : n
            )
        );
        try {
            await loadNotesService.toggleItemCheck(noteId, itemId, checked);
        } catch (error) {
            console.error("Failed to toggle item check", error);
            notify.error("Errore nell'aggiornamento dello stato dell'articolo");
        }
    };

    const toggleNoteSelection = (itemId: string) => {
        setSelectedNoteItemIds((prev) => {
            const next = new Set(prev);
            next.has(itemId) ? next.delete(itemId) : next.add(itemId);
            return next;
        });
    };

    // Analizza le righe selezionate: quali si importano direttamente, quali vanno divise su più lotti,
    // quali hanno disponibilità insufficiente (le sceglie l'utente) e quali non si possono importare
    const buildNotePlan = async (): Promise<{ plan: NotePlanEntry[]; totals: Record<string, number> }> => {
        const selected: { note: LoadNote; item: LoadNoteItem }[] = [];
        for (const note of notes) {
            for (const item of note.items) {
                if (selectedNoteItemIds.has(item.id) && !item.isChecked) selected.push({ note, item });
            }
        }

        const pool = new Map<string, number>(); // disponibilità residua per lotto, condivisa tra righe dello stesso articolo
        const totals: Record<string, number> = {};
        const batchCache = new Map<string, any[]>();
        const otherCache = new Map<string, string>(); // articolo -> materiale che sta in un altro magazzino

        const batchesFor = async (inventoryId: string): Promise<any[]> => {
            const cached = batchCache.get(inventoryId);
            if (cached) return cached;
            let list: any[];
            if (isEntryWithJob) {
                // Reso: solo il materiale già portato in questa commessa. I lotti veri prima di quelli fittizi.
                list = jobBatchAvailability
                    .filter((b) => b.itemId === inventoryId && (b.quantity ?? 0) > 0.0001)
                    .map((b) => ({
                        id: b.purchaseItemId,
                        purchaseRef: b.purchaseRef,
                        remainingQty: b.quantity,
                        remainingPieces: b.pieces,
                        date: b.date,
                        isFictitious: !!b.isFictitious,
                    }))
                    .sort((a, b) => Number(a.isFictitious) - Number(b.isFictitious));
            } else {
                const all = await inventoryApi.getAvailableBatches(inventoryId);
                const withStock = all.filter((b: any) => (b.remainingQty ?? 0) > 0.0001);
                const away = new Map<string, number>();
                list = [];
                for (const b of withStock) {
                    const location = locateLot(b.stockByWarehouse, fromWarehouseId);
                    location?.away.forEach((a) => away.set(a.name, (away.get(a.name) ?? 0) + a.quantity));
                    // hereQty: la parte del lotto che si trova nel magazzino di partenza
                    const hereQty = location ? Math.min(Number(b.remainingQty), location.quantity) : Number(b.remainingQty);
                    if (hereQty > 0.0001) list.push({ ...b, hereQty });
                }
                if (away.size > 0) {
                    otherCache.set(inventoryId, [...away].map(([name, q]) => `${fmtQty(q)} in ${name}`).join(", "));
                }
            }
            list.forEach((b) => {
                pool.set(b.id, b.hereQty ?? b.remainingQty);
                totals[b.id] = b.hereQty ?? b.remainingQty;
            });
            batchCache.set(inventoryId, list);
            return list;
        };

        const newKey = () => Math.random().toString(36).slice(2);
        const plan: NotePlanEntry[] = [];
        for (const { note, item } of selected) {
            const noteLabel = note.jobDescription || note.notes || "Appunto generico";
            const base = { noteId: note.id, noteLabel, item, rows: [], batches: [] as any[], available: 0 };
            const qty = Number(item.quantity);
            if (!(qty > 0)) {
                plan.push({ ...base, kind: "blocked", decision: "skip", reason: "quantità non valida" });
                continue;
            }

            const batches = await batchesFor(item.inventoryId);
            const elsewhere = otherCache.get(item.inventoryId);
            // Reso di un articolo mai portato in commessa: non si può scaricare
            if (batches.length === 0 && isEntryWithJob) {
                plan.push({ ...base, kind: "blocked", decision: "skip", reason: "mai portato in questa commessa" });
                continue;
            }

            // Un solo lotto basta: il primo, in ordine di data, che lo copre per intero
            const single = batches.find((b) => (pool.get(b.id) ?? 0) + 0.0001 >= qty);
            if (single) {
                pool.set(single.id, (pool.get(single.id) ?? 0) - qty);
                plan.push({
                    ...base,
                    kind: "ok",
                    decision: "import",
                    batches,
                    rows: [{ key: newKey(), batchId: single.id, qty: String(qty), fictitious: false }],
                });
                continue;
            }

            // Più lotti in ordine di data (FIFO); se non bastano, il resto è proposto come fittizio
            const available = batches.reduce((s, b) => s + (pool.get(b.id) ?? 0), 0);
            const short = available + 0.0001 < qty;
            if (short && activeTab === "transfer") {
                plan.push({
                    ...base,
                    kind: "blocked",
                    decision: "skip",
                    reason: `a magazzino ce ne sono solo ${fmtQty(available)} su ${fmtQty(qty)}${elsewhere ? ` (altri ${elsewhere})` : ""}`,
                });
                continue;
            }
            let need = qty;
            const rows: NotePlanEntry["rows"] = [];
            for (const b of batches) {
                if (need <= 0.0001) break;
                const take = Math.min(pool.get(b.id) ?? 0, need);
                if (take <= 0.0001) continue;
                rows.push({ key: newKey(), batchId: b.id, qty: String(round4(take)), fictitious: false });
                pool.set(b.id, (pool.get(b.id) ?? 0) - take);
                need -= take;
            }
            if (need > 0.0001) rows.push({ key: newKey(), batchId: NO_BATCH, qty: String(round4(need)), fictitious: true });
            plan.push({
                ...base,
                kind: short ? "short" : "split",
                // La disponibilità insufficiente la decide l'utente: di default resta in sospeso
                decision: short ? "skip" : "import",
                batches,
                rows,
                available: round4(available),
                elsewhere: short ? elsewhere : undefined,
            });
        }
        return { plan, totals };
    };

    const planToLines = (plan: NotePlanEntry[]): NoteLineToImport[] => {
        const lines: NoteLineToImport[] = [];
        for (const entry of plan) {
            if (entry.kind === "blocked" || entry.decision !== "import") continue;
            const coef = entry.item.coefficient || 1;
            const rows = entry.rows.filter((r) => parseFloat(r.qty) > 0);
            for (const row of rows) {
                const qty = parseFloat(row.qty);
                const batch = row.fictitious ? undefined : entry.batches.find((b) => b.id === row.batchId);
                const isSingle = rows.length === 1;
                const pieces = isSingle && entry.item.pieces ? String(entry.item.pieces) : String(round4(qty / coef));
                const fictitious = row.fictitious || (isEntryWithJob ? !!batch?.isFictitious : activeTab === "transfer");
                lines.push({
                    itemId: entry.item.inventoryId,
                    itemName: entry.item.inventoryName || "",
                    itemCode: entry.item.inventoryCode || "",
                    itemUnit: entry.item.inventoryUnit || "PZ",
                    itemBrand: entry.item.inventoryBrand || undefined,
                    itemModel: entry.item.inventoryModel || undefined,
                    coefficient: coef,
                    quantity: String(round4(qty)),
                    pieces,
                    purchaseItemId: batch?.id,
                    purchaseRef: batch?.purchaseRef,
                    isFictitious: fictitious,
                    availableBatches: entry.batches,
                });
            }
        }
        return lines;
    };

    const commitNotePlan = (plan: NotePlanEntry[]) => {
        const lines = planToLines(plan);
        if (lines.length === 0) return;
        onNoteItemsImport(lines);
        // Spunta solo le righe importate: le altre restano in sospeso
        plan
            .filter((e) => e.kind !== "blocked" && e.decision === "import" && e.rows.some((r) => parseFloat(r.qty) > 0))
            .forEach((e) => setItemChecked(e.noteId, e.item.id, true));
        onOpenChange(false);
    };

    const handleImportNoteSelection = async () => {
        if (selectedNoteItemIds.size === 0) return;
        setPlanning(true);
        try {
            const { plan, totals } = await buildNotePlan();
            // Se è tutto lineare si importa subito; altrimenti si passa dalla pagina di verifica
            if (plan.length > 0 && plan.every((e) => e.kind === "ok")) {
                commitNotePlan(plan);
            } else {
                setNotePlan(plan);
                setNoteTotals(totals);
                setNoteStep("review");
            }
        } catch (error) {
            console.error("Failed to prepare note import", error);
            notify.error("Errore nella preparazione dell'importazione");
        } finally {
            setPlanning(false);
        }
    };

    const toggleExpanded = (noteId: string) => {
        const next = new Set(expandedNoteIds);
        next.has(noteId) ? next.delete(noteId) : next.add(noteId);
        setExpandedNoteIds(next);
    };

    const fetchPurchaseDetails = async (purchaseId: string, fallbackRef: string) => {
        setPurchaseDetailsMap((prev) => ({
            ...prev,
            [purchaseId]: { loading: true, items: prev[purchaseId]?.items || [] },
        }));
        try {
            const [items, availability] = await Promise.all([
                purchasesApi.getItems(purchaseId),
                purchasesApi.getPurchaseBatchAvailability(purchaseId),
            ]);
            const availMap = new Map(availability.map((a: any) => [a.id, a]));
            const combined: CombinedPurchaseItem[] = items.map((item) => {
                const avail = availMap.get(item.id) as any;
                return {
                    id: item.id,
                    itemId: item.itemId,
                    itemName: item.itemName,
                    itemCode: item.itemCode,
                    itemModel: item.itemModel,
                    itemUnit: item.itemUnit,
                    coefficient: item.coefficient || 1,
                    purchaseRef: avail?.purchaseRef || fallbackRef,
                    remainingQty: avail?.remainingQty ?? 0,
                    remainingPieces: avail?.remainingPieces,
                    batchDate: avail?.date,
                    stockByWarehouse: avail?.stockByWarehouse,
                };
            });
            setPurchaseDetailsMap((prev) => ({
                ...prev,
                [purchaseId]: { loading: false, items: combined },
            }));
        } catch (error) {
            console.error("Failed to fetch purchase details", error);
            notify.error("Errore nel caricamento dei dettagli dell'acquisto");
            setPurchaseDetailsMap((prev) => ({
                ...prev,
                [purchaseId]: { loading: false, items: [] },
            }));
        }
    };

    const togglePurchaseExpanded = (purchaseId: string, fallbackRef: string) => {
        const next = new Set(expandedPurchaseIds);
        if (next.has(purchaseId)) {
            next.delete(purchaseId);
        } else {
            next.add(purchaseId);
            if (!purchaseDetailsMap[purchaseId]) {
                fetchPurchaseDetails(purchaseId, fallbackRef);
            }
        }
        setExpandedPurchaseIds(next);
    };

    const togglePurchaseItem = (itemId: string) => {
        const next = new Set(selectedPurchaseItemIds);
        next.has(itemId) ? next.delete(itemId) : next.add(itemId);
        setSelectedPurchaseItemIds(next);
    };

    const handleImportSelected = () => {
        const itemsToImport: PurchaseItemToImport[] = [];
        for (const detail of Object.values(purchaseDetailsMap)) {
            for (const item of detail.items) {
                if (selectedPurchaseItemIds.has(item.id)) {
                    itemsToImport.push({
                        purchaseItemId: item.id,
                        itemId: item.itemId,
                        itemName: item.itemName,
                        itemCode: item.itemCode,
                        itemModel: item.itemModel,
                        itemUnit: item.itemUnit,
                        coefficient: item.coefficient,
                        purchaseRef: item.purchaseRef,
                        remainingQty: item.remainingQty,
                        remainingPieces: item.remainingPieces,
                        batchDate: item.batchDate,
                        stockByWarehouse: item.stockByWarehouse,
                    });
                }
            }
        }
        if (itemsToImport.length === 0) return;
        onPurchaseItemsImport(itemsToImport);
        onOpenChange(false);
    };

    const filteredPurchases = useMemo(() => {
        if (!purchaseDateFilter) return purchasesData;
        return purchasesData.filter((p) => p.deliveryNoteDate.startsWith(purchaseDateFilter));
    }, [purchasesData, purchaseDateFilter]);

    const tabItems = isEntryWithJob
        ? [
            { value: "cantiere", label: "In Cantiere", icon: <Package />, help: "materiale già portato in questo cantiere, disponibile per un reso. «Fittizio» significa scaricato senza aggancio a un lotto." },
            { value: "note", label: "Note di Carico", icon: <FileText />, help: "importa materiale già elencato in una nota di carico registrata." },
        ]
        : [
            { value: "magazzino", label: "Magazzino", icon: <Search />, help: "cerca tra tutti gli articoli a magazzino, indipendentemente dal cantiere." },
            { value: "note", label: "Note di Carico", icon: <FileText />, help: "importa materiale già elencato in una nota di carico registrata." },
            ...(showPurchaseTab ? [{ value: "acquisti", label: "Da Acquisto", icon: <ShoppingCart />, help: "importa righe direttamente da una bolla d'acquisto già registrata." }] : []),
        ];

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="flex h-[85vh] max-h-[720px] max-w-3xl flex-col gap-0 p-0">
                <DialogHeader className="sr-only">
                    <DialogTitle>Seleziona Materiale</DialogTitle>
                </DialogHeader>

                <Tabs
                    value={dialogTab}
                    onValueChange={setDialogTab}
                    className="flex flex-col flex-1 overflow-hidden"
                >
                    <div className="px-6 pt-5 shrink-0">
                        <NotchTabs
                            title="Seleziona Materiale"
                            items={tabItems}
                            value={dialogTab}
                            onValueChange={setDialogTab}
                            tabWidth={150}
                        >
                            <NotchHelp title="Dove cercare il materiale" lines={tabItems.map(t => `${t.label}: ${t.help}`)} />
                        </NotchTabs>
                    </div>

                    {/* ---- IN CANTIERE (entry + job) ---- */}
                    {isEntryWithJob && (
                        <TabsContent
                            value="cantiere"
                            className="flex-1 overflow-hidden flex flex-col px-6 pb-6 mt-4"
                        >
                            <Input
                                placeholder="Cerca per nome o codice..."
                                value={searchTerm}
                                onChange={(e) => setSearchTerm(e.target.value)}
                                autoFocus
                                className="mb-3 shrink-0"
                            />
                            <div className="flex-1 overflow-y-auto border rounded-md">
                                <Table>
                                    <TableHeader>
                                        <TableRow>
                                            <TableHead>Articolo</TableHead>
                                            <TableHead>Rif. Acquisto</TableHead>
                                            <TableHead className="text-right">In Cantiere</TableHead>
                                            <TableHead className="w-[90px]"></TableHead>
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                        {filteredBatches.length === 0 ? (
                                            <TableRow>
                                                <TableCell
                                                    colSpan={4}
                                                    className="text-center py-8 text-muted-foreground"
                                                >
                                                    <Package className="h-8 w-8 mx-auto mb-2 opacity-20" />
                                                    <p className="text-sm">Nessun articolo trovato</p>
                                                </TableCell>
                                            </TableRow>
                                        ) : (
                                            filteredBatches.map((batch, idx) => (
                                                <TableRow
                                                    key={idx}
                                                    {...ctxItem(batch.itemId, batch.itemName, batch.itemCode)}
                                                    className="cursor-pointer hover:bg-muted/50"
                                                    onClick={() => handleSelectBatch(batch)}
                                                >
                                                    <TableCell className="py-2">
                                                        <div className="text-sm font-medium flex flex-wrap items-center gap-1.5">
                                                            <span>
                                                                {batch.itemName}
                                                                {batch.itemModel && (
                                                                    <span className="text-muted-foreground font-normal ml-1">
                                                                        ({batch.itemModel})
                                                                    </span>
                                                                )}
                                                            </span>
                                                            {batch.isFictitious && (
                                                                <Badge variant="outline" className="bg-amber-50 dark:bg-amber-900/30 text-amber-700 dark:text-amber-400 border-amber-200 dark:border-amber-800 text-[10px] h-5 px-1.5 font-normal">
                                                                    Fittizio
                                                                </Badge>
                                                            )}
                                                        </div>
                                                        <div className="text-[10px] text-muted-foreground font-mono">
                                                            {batch.itemCode}
                                                        </div>
                                                    </TableCell>
                                                    <TableCell className="py-2 text-xs text-muted-foreground">
                                                        <div>{batch.purchaseRef || "-"}</div>
                                                        {batch.purchaseDate && (
                                                            <div className="text-[10px]">
                                                                (
                                                                {new Date(batch.purchaseDate).toLocaleDateString(
                                                                    "it-IT"
                                                                )}
                                                                )
                                                            </div>
                                                        )}
                                                    </TableCell>
                                                    <TableCell className="py-2 text-right">
                                                        <div className="text-sm font-bold">
                                                            {batch.quantity} {batch.itemUnit}
                                                        </div>
                                                        {batch.pieces != null && (
                                                            <div className="text-[10px] text-muted-foreground">
                                                                {batch.pieces} pz
                                                            </div>
                                                        )}
                                                    </TableCell>
                                                    <TableCell className="py-2 text-center">
                                                        <Button
                                                            size="sm"
                                                            variant="secondary"
                                                            className="h-7 text-xs"
                                                            onClick={(e) => {
                                                                e.stopPropagation();
                                                                handleSelectBatch(batch);
                                                            }}
                                                        >
                                                            Seleziona
                                                        </Button>
                                                    </TableCell>
                                                </TableRow>
                                            ))
                                        )}
                                    </TableBody>
                                </Table>
                            </div>
                        </TabsContent>
                    )}

                    {/* ---- MAGAZZINO (non-entry) ---- */}
                    {!isEntryWithJob && (
                        <TabsContent
                            value="magazzino"
                            className="flex-1 overflow-hidden flex flex-col px-6 pb-6 mt-4"
                        >
                            <div className="relative mb-3 shrink-0">
                                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                                <Input
                                    placeholder="Cerca per codice, nome, variante, marca..."
                                    className="pl-9"
                                    value={searchTerm}
                                    onChange={(e) => setSearchTerm(e.target.value)}
                                    autoFocus
                                />
                            </div>
                            <div className="flex-1 overflow-y-auto border rounded-md">
                                <Table>
                                    <TableHeader>
                                        <TableRow>
                                            <TableHead>Codice</TableHead>
                                            <TableHead>Descrizione</TableHead>
                                            <TableHead className="text-right">Giacenza</TableHead>
                                            <TableHead className="w-[50px]"></TableHead>
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                        {itemsLoading ? (
                                            <TableRow>
                                                <TableCell colSpan={4} className="text-center py-8">
                                                    <Loader2 className="h-6 w-6 mx-auto animate-spin text-muted-foreground" />
                                                </TableCell>
                                            </TableRow>
                                        ) : inventory.length === 0 ? (
                                            <TableRow>
                                                <TableCell
                                                    colSpan={4}
                                                    className="text-center py-8 text-muted-foreground"
                                                >
                                                    <Package className="h-8 w-8 mx-auto mb-2 opacity-20" />
                                                    <p className="text-sm">Nessun articolo trovato</p>
                                                </TableCell>
                                            </TableRow>
                                        ) : (
                                            inventory.map((item) => {
                                                const away = (otherStock[item.id] ?? []).filter((s) => s.quantity > 0.001);
                                                const here = away.length
                                                    ? Math.max(0, round4(away.reduce((rest, s) => rest - s.quantity, item.quantity)))
                                                    : item.quantity;
                                                return (
                                                <TableRow
                                                    key={item.id}
                                                    {...ctxItem(item.id, item.name, item.code)}
                                                    className="cursor-pointer hover:bg-muted/50"
                                                    onClick={() => handleSelectItem(item)}
                                                >
                                                    <TableCell className="font-mono text-xs py-2">
                                                        {item.code}
                                                    </TableCell>
                                                    <TableCell className="py-2">
                                                        <div className="font-medium text-sm">
                                                            {item.name}<MostUsedBadge usageCount={item.usageCount} />
                                                            {item.model && (
                                                                <span className="text-muted-foreground font-normal ml-1">
                                                                    ({item.model})
                                                                </span>
                                                            )}
                                                        </div>
                                                        <div className="text-xs text-muted-foreground">
                                                            {item.brand}
                                                        </div>
                                                        {residuals[item.id] !== undefined && residuals[item.id] !== 0 && (
                                                            <Badge variant="outline" className={`mt-1 h-5 px-1.5 text-[10px] ${residuals[item.id] < 0 ? "border-red-300 bg-red-50 text-red-700" : "border-emerald-300 bg-emerald-50 text-emerald-700"}`}
                                                                title="Discrepanza d'inventario: nel passaggio successivo puoi spuntare «Sistemo la discrepanza»">
                                                                Discrepanza inventario · {residuals[item.id] < 0 ? "Eccesso" : "Difetto"} a sistema: {Math.abs(residuals[item.id])}
                                                            </Badge>
                                                        )}
                                                    </TableCell>
                                                    <TableCell className="text-right py-2">
                                                        <Badge
                                                            variant="outline"
                                                            className={
                                                                item.quantity <= 0
                                                                    ? "text-red-600 border-red-200"
                                                                    : here <= 0
                                                                    ? "text-blue-700 border-blue-200 dark:text-blue-300"
                                                                    : item.quantity <= item.minStock
                                                                    ? "text-amber-600 border-amber-200"
                                                                    : ""
                                                            }
                                                        >
                                                            {here} {item.unit}
                                                        </Badge>
                                                        {away.map((s) => (
                                                            <div key={s.name} className="mt-0.5 text-[10px] text-blue-700 dark:text-blue-300">
                                                                {here > 0 ? "altri " : ""}{s.quantity} disponibili in {s.name}
                                                            </div>
                                                        ))}
                                                    </TableCell>
                                                    <TableCell className="py-2 text-center">
                                                        <Button
                                                            size="sm"
                                                            variant="ghost"
                                                            className="h-7 w-7 p-0"
                                                            onClick={(e) => {
                                                                e.stopPropagation();
                                                                handleSelectItem(item);
                                                            }}
                                                        >
                                                            <PlusCircle className="h-4 w-4" />
                                                        </Button>
                                                    </TableCell>
                                                </TableRow>
                                                );
                                            })
                                        )}
                                    </TableBody>
                                </Table>
                            </div>
                        </TabsContent>
                    )}

                    {/* ---- NOTE DI CARICO ---- */}
                    <TabsContent
                        value="note"
                        className="flex-1 overflow-hidden flex flex-col px-6 pb-6 mt-4"
                    >
                        {noteStep === "review" ? (
                            <NoteImportReview
                                plan={notePlan}
                                totals={noteTotals}
                                onChange={setNotePlan}
                                onBack={() => setNoteStep("list")}
                                onConfirm={() => commitNotePlan(notePlan)}
                                linesCount={planToLines(notePlan).length}
                                allowNone={activeTab !== "transfer"}
                            />
                        ) : (
                        <>
                        {notesLoading ? (
                            <div className="flex justify-center py-8">
                                <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                            </div>
                        ) : notes.length === 0 ? (
                            <div className="text-center py-8 text-muted-foreground">
                                <FileText className="h-10 w-10 mx-auto mb-2 opacity-20" />
                                <p className="text-sm">Nessuna nota attiva trovata</p>
                                {selectedJob && (
                                    <p className="text-xs mt-1 text-muted-foreground">
                                        Filtrate per commessa selezionata
                                    </p>
                                )}
                            </div>
                        ) : (
                            <div className="flex-1 overflow-y-auto space-y-2 pr-1">
                                {notes.map((note) => {
                                    const isExpanded = expandedNoteIds.has(note.id);
                                    const uncheckedCount = note.items.filter(
                                        (i) => !checkedItems.has(i.id) && !i.isChecked
                                    ).length;

                                    return (
                                        <Collapsible
                                            key={note.id}
                                            open={isExpanded}
                                            onOpenChange={() => toggleExpanded(note.id)}
                                        >
                                            <CollapsibleTrigger asChild>
                                                <div className="flex items-center gap-2 p-3 rounded-lg border bg-card hover:bg-muted/50 cursor-pointer transition-colors">
                                                    <div
                                                        className={`flex-shrink-0 p-1.5 rounded ${
                                                            note.noteType === "uscita"
                                                                ? "bg-amber-500/10 text-amber-600"
                                                                : "bg-green-500/10 text-green-600"
                                                        }`}
                                                    >
                                                        {note.noteType === "uscita" ? (
                                                            <ArrowUpRight className="h-4 w-4" />
                                                        ) : (
                                                            <ArrowDownRight className="h-4 w-4" />
                                                        )}
                                                    </div>
                                                    <div className="flex-1 min-w-0">
                                                        <div className="flex items-center gap-2">
                                                            <span className="text-xs text-muted-foreground">
                                                                {format(new Date(note.date), "d MMM", {
                                                                    locale: it,
                                                                })}
                                                            </span>
                                                            {uncheckedCount > 0 && (
                                                                <Badge
                                                                    variant="secondary"
                                                                    className="text-[10px] px-1.5 py-0"
                                                                >
                                                                    {uncheckedCount}
                                                                </Badge>
                                                            )}
                                                        </div>
                                                        <div className="font-medium text-sm truncate">
                                                            {note.jobDescription ||
                                                                note.notes ||
                                                                "Appunto generico"}
                                                        </div>
                                                    </div>
                                                    {isExpanded ? (
                                                        <ChevronDown className="h-4 w-4 text-muted-foreground shrink-0" />
                                                    ) : (
                                                        <ChevronRight className="h-4 w-4 text-muted-foreground shrink-0" />
                                                    )}
                                                </div>
                                            </CollapsibleTrigger>

                                            <CollapsibleContent>
                                                <div className="ml-4 pl-4 border-l-2 border-muted mt-1 space-y-1">
                                                    {note.notes && (
                                                        <div className="text-xs italic text-muted-foreground py-1 px-2">
                                                            "{note.notes}"
                                                        </div>
                                                    )}
                                                    {note.items.map((item) => {
                                                        const isChecked =
                                                            checkedItems.has(item.id) || item.isChecked;
                                                        const isLoading = noteItemLoading === item.id;
                                                        return (
                                                            <div
                                                                key={item.id}
                                                                {...ctxItem(item.inventoryId, item.inventoryName, item.inventoryCode)}
                                                                className={`flex items-center gap-2 p-2 rounded border text-sm transition-colors ${
                                                                    isChecked
                                                                        ? "bg-muted/30 border-transparent opacity-60"
                                                                        : "bg-background hover:border-primary/50"
                                                                }`}
                                                            >
                                                                {isChecked ? (
                                                                    <span className="h-4 w-4 shrink-0" />
                                                                ) : (
                                                                    <Checkbox
                                                                        checked={selectedNoteItemIds.has(item.id)}
                                                                        onCheckedChange={() => toggleNoteSelection(item.id)}
                                                                        aria-label="Seleziona per importare"
                                                                    />
                                                                )}
                                                                <div
                                                                    className={`flex-1 min-w-0 ${
                                                                        isChecked
                                                                            ? "line-through text-muted-foreground"
                                                                            : ""
                                                                    }`}
                                                                >
                                                                    <span className="font-medium">
                                                                        {item.inventoryName}
                                                                    </span>
                                                                    {item.inventoryModel && (
                                                                        <span className="text-xs text-muted-foreground ml-1">
                                                                            ({item.inventoryModel})
                                                                        </span>
                                                                    )}
                                                                </div>
                                                                <div
                                                                    className={`text-xs font-semibold whitespace-nowrap ${
                                                                        isChecked ? "text-muted-foreground" : ""
                                                                    }`}
                                                                >
                                                                    {item.quantity} {item.inventoryUnit}
                                                                </div>
                                                                <Button
                                                                    size="icon"
                                                                    variant="ghost"
                                                                    className={`h-7 w-7 flex-shrink-0 ${isChecked ? "text-emerald-600" : "text-muted-foreground"}`}
                                                                    title={isChecked ? "Registrata: clicca per togliere la spunta" : "Segna come registrata"}
                                                                    onClick={(e) => {
                                                                        e.stopPropagation();
                                                                        setItemChecked(note.id, item.id, !isChecked);
                                                                        setSelectedNoteItemIds((prev) => {
                                                                            const next = new Set(prev);
                                                                            next.delete(item.id);
                                                                            return next;
                                                                        });
                                                                    }}
                                                                >
                                                                    {isChecked ? <CheckCircle2 className="h-4 w-4" /> : <Circle className="h-4 w-4" />}
                                                                </Button>
                                                                {!isChecked && (
                                                                    <Button
                                                                        size="icon"
                                                                        variant="ghost"
                                                                        className="h-7 w-7 text-primary flex-shrink-0"
                                                                        title="Usa subito in questa riga"
                                                                        disabled={isLoading}
                                                                        onClick={(e) => {
                                                                            e.stopPropagation();
                                                                            handleUseNoteItem(item);
                                                                        }}
                                                                    >
                                                                        {isLoading ? (
                                                                            <Loader2 className="h-3 w-3 animate-spin" />
                                                                        ) : (
                                                                            <PlusCircle className="h-4 w-4" />
                                                                        )}
                                                                    </Button>
                                                                )}
                                                            </div>
                                                        );
                                                    })}
                                                </div>
                                            </CollapsibleContent>
                                        </Collapsible>
                                    );
                                })}
                            </div>
                        )}
                        </>
                        )}

                        {noteStep !== "review" && selectedNoteItemIds.size > 0 && (
                            <div className="shrink-0 pt-3 border-t mt-3">
                                <Button className="w-full" onClick={handleImportNoteSelection} disabled={planning}>
                                    {planning ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <PlusCircle className="h-4 w-4 mr-2" />}
                                    Importa selezionati ({selectedNoteItemIds.size})
                                </Button>
                            </div>
                        )}
                    </TabsContent>
                    {/* ---- DA ACQUISTO (uscita, vendita, trasferimento) ---- */}
                    {showPurchaseTab && <TabsContent
                        value="acquisti"
                        className="flex-1 overflow-hidden flex flex-col px-6 pb-6 mt-4"
                    >
                        <div className="flex gap-2 mb-3 shrink-0">
                            <div className="relative flex-1">
                                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                                <Input
                                    placeholder="Cerca per numero bolla o fornitore..."
                                    className="pl-9"
                                    value={purchaseSearchTerm}
                                    onChange={(e) => setPurchaseSearchTerm(e.target.value)}
                                    autoFocus
                                />
                            </div>
                            <Input
                                type="date"
                                className="w-[150px]"
                                value={purchaseDateFilter}
                                onChange={(e) => setPurchaseDateFilter(e.target.value)}
                                title="Filtra per data"
                            />
                        </div>

                        {purchasesLoading ? (
                            <div className="flex justify-center py-8">
                                <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                            </div>
                        ) : filteredPurchases.length === 0 ? (
                            <div className="text-center py-8 text-muted-foreground">
                                <ShoppingCart className="h-10 w-10 mx-auto mb-2 opacity-20" />
                                <p className="text-sm">Nessun acquisto trovato</p>
                            </div>
                        ) : (
                            <div className="flex-1 overflow-y-auto space-y-2 pr-1">
                                {filteredPurchases.map((purchase) => {
                                    const isExpanded = expandedPurchaseIds.has(purchase.id);
                                    const detail = purchaseDetailsMap[purchase.id];
                                    const selectedCount =
                                        detail?.items.filter((i) =>
                                            selectedPurchaseItemIds.has(i.id)
                                        ).length || 0;

                                    return (
                                        <Collapsible
                                            key={purchase.id}
                                            open={isExpanded}
                                            onOpenChange={() =>
                                                togglePurchaseExpanded(
                                                    purchase.id,
                                                    purchase.deliveryNoteNumber
                                                )
                                            }
                                        >
                                            <CollapsibleTrigger asChild>
                                                <div className="flex items-center gap-2 p-3 rounded-lg border bg-card hover:bg-muted/50 cursor-pointer transition-colors">
                                                    <div className="flex-shrink-0 p-1.5 rounded bg-blue-500/10 text-blue-600">
                                                        <ShoppingCart className="h-4 w-4" />
                                                    </div>
                                                    <div className="flex-1 min-w-0">
                                                        <div className="flex items-center gap-2">
                                                            <span className="font-mono text-xs font-semibold">
                                                                {purchase.deliveryNoteNumber}
                                                            </span>
                                                            <span className="text-xs text-muted-foreground">
                                                                {format(
                                                                    new Date(purchase.deliveryNoteDate),
                                                                    "d MMM yyyy",
                                                                    { locale: it }
                                                                )}
                                                            </span>
                                                            {selectedCount > 0 && (
                                                                <Badge
                                                                    variant="secondary"
                                                                    className="text-[10px] px-1.5 py-0"
                                                                >
                                                                    {selectedCount}
                                                                </Badge>
                                                            )}
                                                        </div>
                                                        <div className="font-medium text-sm truncate">
                                                            {purchase.supplierName || "—"}
                                                        </div>
                                                    </div>
                                                    {isExpanded ? (
                                                        <ChevronDown className="h-4 w-4 text-muted-foreground shrink-0" />
                                                    ) : (
                                                        <ChevronRight className="h-4 w-4 text-muted-foreground shrink-0" />
                                                    )}
                                                </div>
                                            </CollapsibleTrigger>

                                            <CollapsibleContent>
                                                <div className="ml-4 pl-4 border-l-2 border-muted mt-1 space-y-1">
                                                    {!detail || detail.loading ? (
                                                        <div className="flex justify-center py-4">
                                                            <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
                                                        </div>
                                                    ) : detail.items.length === 0 ? (
                                                        <p className="text-xs text-muted-foreground py-2 px-2">
                                                            Nessuna voce trovata
                                                        </p>
                                                    ) : (
                                                        detail.items.map((item) => {
                                                            const isSelected =
                                                                selectedPurchaseItemIds.has(item.id);
                                                            const isExhausted =
                                                                item.remainingQty <= 0 &&
                                                                (item.remainingPieces == null ||
                                                                    item.remainingPieces <= 0);
                                                            const location = locateLot(item.stockByWarehouse, fromWarehouseId);
                                                            const elsewhere = !isExhausted && isElsewhere(location);
                                                            const unavailable = isExhausted || elsewhere;
                                                            const split = !isExhausted && !!location?.away.length;
                                                            const shownQty = split ? Math.min(item.remainingQty, location!.quantity) : item.remainingQty;
                                                            const shownPieces = split && item.remainingPieces != null
                                                                ? Math.min(item.remainingPieces, location!.pieces)
                                                                : item.remainingPieces;

                                                            return (
                                                                <div
                                                                    key={item.id}
                                                                    {...ctxItem(item.itemId, item.itemName, item.itemCode)}
                                                                    className={`flex items-center gap-2 p-2 rounded border text-sm transition-colors ${
                                                                        isExhausted
                                                                            ? "opacity-40 cursor-not-allowed bg-muted/20"
                                                                            : elsewhere
                                                                            ? "cursor-not-allowed bg-blue-50/50 dark:bg-blue-950/20"
                                                                            : isSelected
                                                                            ? "bg-blue-50 border-blue-200 dark:bg-blue-900/20 dark:border-blue-800 cursor-pointer"
                                                                            : "bg-background hover:border-primary/50 cursor-pointer"
                                                                    }`}
                                                                    onClick={() =>
                                                                        !unavailable &&
                                                                        togglePurchaseItem(item.id)
                                                                    }
                                                                >
                                                                    <Checkbox
                                                                        checked={isSelected}
                                                                        disabled={unavailable}
                                                                        onCheckedChange={() =>
                                                                            !unavailable &&
                                                                            togglePurchaseItem(item.id)
                                                                        }
                                                                    />
                                                                    <div className="flex-1 min-w-0">
                                                                        <span className="font-medium">
                                                                            {item.itemName}
                                                                            {item.itemModel && <span className="text-muted-foreground font-normal"> ({item.itemModel})</span>}
                                                                        </span>
                                                                        {item.itemCode && (
                                                                            <span className="font-mono text-[10px] text-muted-foreground ml-1">
                                                                                ({item.itemCode})
                                                                            </span>
                                                                        )}
                                                                    </div>
                                                                    <div className="text-xs font-semibold whitespace-nowrap">
                                                                        {shownPieces != null && shownPieces > 0
                                                                            ? `${shownPieces} pz / `
                                                                            : ""}
                                                                        {shownQty}{" "}
                                                                        {item.itemUnit || ""}
                                                                        {isExhausted && (
                                                                            <span className="text-muted-foreground ml-1 font-normal">
                                                                                (esaurito)
                                                                            </span>
                                                                        )}
                                                                        {split && (
                                                                            <span className="ml-1 font-normal text-blue-700 dark:text-blue-300">
                                                                                ({elsewhere ? "" : "altri "}{location!.away.map((a) => `${a.quantity} disponibili in ${a.name}`).join(", ")})
                                                                            </span>
                                                                        )}
                                                                    </div>
                                                                </div>
                                                            );
                                                        })
                                                    )}
                                                </div>
                                            </CollapsibleContent>
                                        </Collapsible>
                                    );
                                })}
                            </div>
                        )}

                        {selectedPurchaseItemIds.size > 0 && (
                            <div className="shrink-0 pt-3 border-t mt-3">
                                <Button className="w-full" onClick={handleImportSelected}>
                                    <PlusCircle className="h-4 w-4 mr-2" />
                                    Importa selezionati ({selectedPurchaseItemIds.size})
                                </Button>
                            </div>
                        )}
                    </TabsContent>}
                </Tabs>
            </DialogContent>
        </Dialog>
    );
}
