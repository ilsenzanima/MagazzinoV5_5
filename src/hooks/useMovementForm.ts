import { useState, useEffect, useCallback, useRef, useMemo } from "react";
import { useRouter } from "next/navigation";
import { inventoryApi } from "@/lib/services/inventory";
import { jobsApi } from "@/lib/services/jobs";
import { warehousesApi } from "@/lib/services/warehouses";
import { InventoryItem, Job, Warehouse, DeliveryNote } from "@/lib/types";
import { createMovement, updateMovement } from "@/app/movements/actions";
import { notify } from "@/lib/notify";
import { isElsewhere, locateLot, WarehouseQty } from "@/lib/utils/lot-warehouse";
import { deliveryNoteDraftsApi } from "@/lib/services/delivery-note-drafts";
import { buildNoteNumber } from "@/lib/utils/note-number";
import { inventoryCountsApi } from "@/lib/services/inventory-counts";
import { adjustCapacity } from "@/lib/utils/discrepancy-adjust";

export interface PurchaseItemToImport {
    purchaseItemId: string;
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

// Riga pronta da una nota di carico: lotto già scelto e lotti tra cui poter cambiare
export interface NoteLineToImport {
    itemId: string;
    itemName: string;
    itemCode: string;
    itemUnit: string;
    itemBrand?: string;
    itemModel?: string;
    coefficient: number;
    quantity: string;
    pieces: string;
    purchaseItemId?: string;
    purchaseRef?: string;
    isFictitious: boolean;
    availableBatches: any[];
}

export interface MovementLine {
    id?: string;
    tempId: string;
    itemId: string;
    itemName: string;
    itemCode: string;
    itemUnit: string;
    itemBrand?: string;
    itemModel?: string; // variante dell'articolo
    itemCategory?: string;
    itemDescription?: string;
    coefficient: number;
    quantity: string;
    pieces: string;
    kgEccedenza: string;
    purchaseItemId?: string;
    purchaseRef?: string;
    isFictitious: boolean;
    adjustsDiscrepancy?: boolean; // "Sistemo la discrepanza": riga fittizia che scala la discrepanza di inventario
    availableBatches: any[];
    batchesLoading: boolean;
}

const emptyLine = (): MovementLine => ({
    tempId: Math.random().toString(36).substr(2, 9),
    itemId: "",
    itemName: "",
    itemCode: "",
    itemUnit: "PZ",
    coefficient: 1,
    quantity: "",
    pieces: "",
    kgEccedenza: "",
    isFictitious: false,
    availableBatches: [],
    batchesLoading: false,
});

const ensureTrailingEmpty = (lines: MovementLine[]): MovementLine[] => {
    const last = lines[lines.length - 1];
    if (!last || last.itemId || last.quantity || last.pieces) {
        return [...lines, emptyLine()];
    }
    return lines;
};

interface UseMovementFormProps {
    initialInventory: InventoryItem[];
    initialJobs: Job[];
    initialNote?: DeliveryNote;
    // Se presente, initialNote è una bozza: si compila come una modifica ma si salva come nuova bolla
    draftId?: string;
}

export function useMovementForm({ initialInventory, initialJobs, initialNote, draftId }: UseMovementFormProps) {
    const router = useRouter();
    const [loading, setLoading] = useState(false);

    const hasInitial = !!initialNote;
    const isEditing = hasInitial && !draftId;
    // Righe della bolla che hanno già consumato i lotti (solo una bolla emessa; una bozza non muove il magazzino)
    const consumedItems = isEditing ? (initialNote?.items ?? []) : [];
    const [savingDraft, setSavingDraft] = useState(false);
    const editingId = initialNote?.id;

    const [inventory, setInventory] = useState<InventoryItem[]>(initialInventory);
    const [jobs, setJobs] = useState<Job[]>(initialJobs);
    const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
    const [fromWarehouseId, setFromWarehouseId] = useState<string>(initialNote?.fromWarehouseId || "");
    const [toWarehouseId, setToWarehouseId] = useState<string>(initialNote?.toWarehouseId || "");

    const [isJobSelectorOpen, setIsJobSelectorOpen] = useState(false);
    const [jobsLoading, setJobsLoading] = useState(false);
    const [itemsLoading, setItemsLoading] = useState(false);

    const [activeTab, setActiveTab] = useState<"entry" | "exit" | "sale" | "waste" | "transfer">(
        initialNote?.type || "exit"
    );
    // In una bozza di trasferimento la T non sta nel campo: la aggiunge la numerazione
    const [numberPart, setNumberPart] = useState(() => {
        const part = initialNote?.number.split("/")[0] || "";
        return draftId && initialNote?.type === "transfer" ? part.replace(/^T/i, "") : part;
    });
    const [date, setDate] = useState(
        initialNote?.date.split("T")[0] || new Date().toISOString().split("T")[0]
    );
    const [selectedJob, setSelectedJob] = useState<Job | null>(
        initialNote?.jobId ? initialJobs.find((j) => j.id === initialNote.jobId) || null : null
    );
    const [causal, setCausal] = useState(initialNote?.causal || "");
    const [pickupLocation, setPickupLocation] = useState(initialNote?.pickupLocation || "");
    const [deliveryLocation, setDeliveryLocation] = useState(initialNote?.deliveryLocation || "");

    const [transportMean, setTransportMean] = useState(initialNote?.transportMean || "Mittente");
    const [transportTime, setTransportTime] = useState(initialNote?.transportTime || "");
    const [appearance, setAppearance] = useState(initialNote?.appearance || "A VISTA");
    // Righe che questa bolla (in modifica) rettificava gia: servono per poter togliere la rettifica
    const originalAdjustIds = useMemo(
        () => new Set((initialNote && !draftId ? initialNote.items ?? [] : []).filter((it) => it.adjustsInventoryDiscrepancy).map((it) => it.id)),
        [initialNote, draftId]
    );

    const [packagesCount, setPackagesCount] = useState<string>(
        initialNote?.packagesCount?.toString() || "1"
    );
    const [notes, setNotes] = useState(initialNote?.notes || "");

    const [lines, setLines] = useState<MovementLine[]>(() => {
        if (initialNote?.items && initialNote.items.length > 0) {
            return ensureTrailingEmpty(
                initialNote.items.map((item) => ({
                    id: draftId ? undefined : item.id,
                    tempId: item.id || Math.random().toString(36).substr(2, 9),
                    itemId: item.inventoryId,
                    itemName: item.inventoryName || "",
                    itemCode: item.inventoryCode || "",
                    itemUnit: item.inventoryUnit || "PZ",
                    itemBrand: item.inventoryBrand,
                    itemModel: item.inventoryModel,
                    itemCategory: item.inventoryCategory,
                    itemDescription: item.inventoryDescription,
                    coefficient: item.coefficient || 1,
                    quantity: item.quantity ? item.quantity.toString() : "",
                    pieces: item.pieces?.toString() || "",
                    kgEccedenza: item.kgEccedenza?.toString() || "",
                    purchaseItemId: item.purchaseItemId,
                    purchaseRef: item.purchaseNumber || undefined,
                    isFictitious: item.isFictitious || false,
                    adjustsDiscrepancy: item.adjustsInventoryDiscrepancy === true,
                    availableBatches: [],
                    batchesLoading: false,
                }))
            );
        }
        return [emptyLine()];
    });

    // Discrepanze di inventario residue (pezzi) degli articoli nelle righe: servono alla spunta "Sistemo la discrepanza"
    const [residualByItem, setResidualByItem] = useState<Record<string, number>>({});
    const originalAdjustSigned = useMemo(() => {
        const out: Record<string, number> = {};
        if (initialNote && !draftId && (initialNote.type === "exit" || initialNote.type === "sale" || initialNote.type === "entry")) {
            for (const it of initialNote.items ?? []) {
                if (!it.adjustsInventoryDiscrepancy) continue;
                const p = it.pieces ?? 0;
                out[it.inventoryId] = (out[it.inventoryId] ?? 0) + (initialNote.type === "entry" ? -p : p);
            }
        }
        return out;
    }, [initialNote, draftId]);

    const [jobInventory, setJobInventory] = useState<any[]>([]);
    const [jobBatchAvailability, setJobBatchAvailability] = useState<any[]>([]);

    // Magazzino da cui si preleva: solo uscita, vendita e trasferimento ne hanno uno
    const restrictedWarehouseId =
        activeTab === "exit" || activeTab === "sale" || activeTab === "transfer" ? fromWarehouseId : "";

    // Righe come le vede la pagina: per ogni lotto si dice quanto c'è nel magazzino di partenza
    // (hereQty / herePieces), quanto sta altrove (away) e se è tutto in un altro magazzino (elsewhere).
    const markedLines = useMemo(() => {
        // Quanto questa bolla ha già preso da un lotto torna disponibile, se non cambia magazzino
        const ownItems = isEditing && fromWarehouseId === initialNote?.fromWarehouseId ? initialNote?.items ?? [] : [];
        const ownOf = (lotId: string) =>
            ownItems
                .filter((i) => i.purchaseItemId === lotId && (initialNote?.type === "transfer" || !i.isFictitious))
                .reduce(
                    (sum, i) => ({ quantity: sum.quantity + (i.quantity ?? 0), pieces: sum.pieces + (i.pieces ?? 0) }),
                    { quantity: 0, pieces: 0 }
                );
        return lines.map((line) => ({
            ...line,
            availableBatches: line.availableBatches.map((b: any) => {
                const location = locateLot(b.stockByWarehouse, restrictedWarehouseId, ownOf(b.id));
                const elsewhere = isElsewhere(location);
                const split = !!location && !elsewhere && location.away.length > 0;
                return {
                    ...b,
                    elsewhere: elsewhere ? location!.away.map((a) => a.name).join(", ") : undefined,
                    away: location?.away,
                    hereQty: split ? Math.min(b.remainingQty, location.quantity) : undefined,
                    herePieces: split && b.remainingPieces != null ? Math.min(b.remainingPieces, location.pieces) : undefined,
                };
            }),
        }));
    }, [lines, restrictedWarehouseId, fromWarehouseId, isEditing, initialNote]);

    const yearSuffix = date
        ? new Date(date).getFullYear().toString().slice(-2)
        : new Date().getFullYear().toString().slice(-2);
    // Solo i trasferimenti nuovi: le bolle già emesse tengono il numero che hanno
    const transferNumbering = activeTab === "transfer" && !isEditing;
    const fullNumber = buildNoteNumber(numberPart, yearSuffix, transferNumbering);

    // Passando da o a Trasferimento cambia la numerazione: il numero già scritto non vale più
    const changeActiveTab = (tab: typeof activeTab) => {
        if (!isEditing && (tab === "transfer") !== (activeTab === "transfer")) setNumberPart("");
        setActiveTab(tab);
    };

    useEffect(() => {
        warehousesApi.getAll().then((list) => {
            setWarehouses(list);
            // Solo per un movimento nuovo precompiliamo col magazzino principale.
            // In modifica i campi restano quelli salvati finché l'utente non
            // sceglie esplicitamente un magazzino dai menu a tendina.
            if (!hasInitial) {
                const primary = list.find((w) => w.isPrimary);
                if (primary) {
                    setFromWarehouseId(primary.id);
                    setToWarehouseId(primary.id);
                }
            }
        }).catch(console.error);
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    // Quale ruolo (da/a) si applica a un tab, e su quale campo di testo
    // (ritiro/consegna) va scritto il magazzino corrispondente. Uscita/Vendita
    // usano solo "da" (ritiro), Entrata/Reso solo "a" (consegna: un reso torna
    // sempre in un magazzino, tipicamente quello principale), Trasferimento
    // usa entrambi, Eccedenze solo "a" (la destinazione del deposito temporaneo
    // è selezionabile, di default la sede operativa).
    const warehouseRoles = (
        tab: "entry" | "exit" | "sale" | "waste" | "transfer"
    ): { from: "pickup" | null; to: "delivery" | null } => {
        if (tab === "entry") return { from: null, to: "delivery" };
        if (tab === "exit" || tab === "sale") return { from: "pickup", to: null };
        if (tab === "transfer") return { from: "pickup", to: "delivery" };
        if (tab === "waste") return { from: null, to: "delivery" };
        return { from: null, to: null };
    };

    const warehouseText = (w: Warehouse) => (w.address ? `${w.name}\n${w.address}` : w.name);

    const handleFromWarehouseSelect = useCallback(
        (warehouseId: string) => {
            setFromWarehouseId(warehouseId);
            const warehouse = warehouses.find((w) => w.id === warehouseId);
            if (!warehouse) return;
            if (warehouseRoles(activeTab).from === "pickup") setPickupLocation(warehouseText(warehouse));
        },
        [warehouses, activeTab]
    );

    const handleToWarehouseSelect = useCallback(
        (warehouseId: string) => {
            setToWarehouseId(warehouseId);
            const warehouse = warehouses.find((w) => w.id === warehouseId);
            if (!warehouse) return;
            if (warehouseRoles(activeTab).to === "delivery") setDeliveryLocation(warehouseText(warehouse));
        },
        [warehouses, activeTab]
    );

    // In modifica, i campi causale/luoghi/note salvati non vanno sovrascritti
    // con i default finché l'utente non cambia tab o cantiere. Il "lato magazzino"
    // di ritiro/consegna non viene mai toccato da questo effect: lo scrivono solo
    // handleFromWarehouseSelect/handleToWarehouseSelect, così un cambio di
    // commessa non cancella eventuali integrazioni manuali fatte dall'utente
    // sulla dicitura del magazzino.
    const editingDefaultsSuppressed = useRef(hasInitial);
    const initialTabJob = useRef({ tab: activeTab, jobId: selectedJob?.id ?? null });

    useEffect(() => {
        if (editingDefaultsSuppressed.current) {
            if (
                activeTab === initialTabJob.current.tab &&
                (selectedJob?.id ?? null) === initialTabJob.current.jobId
            ) {
                return;
            }
            editingDefaultsSuppressed.current = false;
        }

        let jobAddress = "";
        if (selectedJob) {
            if (selectedJob.clientName) {
                jobAddress += `CLIENTE: ${selectedJob.clientName}`;
                if (selectedJob.clientAddress) jobAddress += ` - ${selectedJob.clientAddress}`;
                jobAddress += `\n`;
            }
            const siteAddr = selectedJob.siteAddress || "";
            const clientAddr = selectedJob.clientAddress || "";
            const normalize = (s: string) => s.toLowerCase().replace(/\s+/g, " ").trim();
            const destinationText =
                siteAddr && clientAddr && normalize(siteAddr) === normalize(clientAddr)
                    ? "Stessa"
                    : selectedJob.siteAddress || `${selectedJob.code} - ${selectedJob.description}`;
            jobAddress += `DESTINAZIONE: ${destinationText}`;
        }

        if (activeTab === "entry") {
            setCausal("Rientro da cantiere");
            setPickupLocation(jobAddress || "DESTINAZIONE");
            setTransportTime("17:00");
        } else if (activeTab === "exit") {
            setCausal("Uscita merce per cantiere");
            setDeliveryLocation(jobAddress || "DESTINAZIONE");
            setTransportTime("08:00");
        } else if (activeTab === "sale") {
            setCausal("Vendita");
            setDeliveryLocation(jobAddress || "Cliente");
            setTransportTime("08:00");
        } else if (activeTab === "waste") {
            setCausal("Trasporto eccedenze cantiere");
            setPickupLocation(jobAddress || "CANTIERE");
            setTransportTime("08:00");
            // La destinazione (deposito temporaneo) è "lato magazzino": la scrive
            // handleToWarehouseSelect, di default sulla sede operativa.
        } else if (activeTab === "transfer") {
            setCausal("Trasferimento tra magazzini");
            setTransportTime("08:00");
            // pickup/delivery sono entrambi "lato magazzino": li scrivono
            // handleFromWarehouseSelect/handleToWarehouseSelect.
        }

        if (selectedJob) {
            const parts: string[] = [];
            if (selectedJob.cig) parts.push(`CIG: ${selectedJob.cig}`);
            if (selectedJob.cup) parts.push(`CUP: ${selectedJob.cup}`);
            setNotes(parts.length > 0 ? parts.join(" ") : "");
        } else {
            setNotes("");
        }
    }, [activeTab, selectedJob]);

    // Solo per un movimento nuovo (non in modifica): precompila/riallinea il
    // lato/i magazzino ad ogni cambio di tab o di magazzino selezionato.
    // Le Eccedenze sono un caso speciale sul lato "a": il deposito temporaneo
    // di default è la sede operativa (non quella principale), a meno che
    // l'utente non abbia già scelto esplicitamente un magazzino diverso dal
    // default generico. Un solo effect: due effect separati che scrivono
    // entrambi su toWarehouseId nello stesso render si sovrascrivono a
    // vicenda (l'ultimo vince), quindi la logica va tenuta unita qui.
    useEffect(() => {
        if (hasInitial) return;
        const roles = warehouseRoles(activeTab);

        if (roles.from === "pickup" && fromWarehouseId) {
            handleFromWarehouseSelect(fromWarehouseId);
        }

        if (roles.to === "delivery") {
            if (activeTab === "waste") {
                const primary = warehouses.find((w) => w.isPrimary);
                const isGenericDefault = !toWarehouseId || toWarehouseId === primary?.id;
                const target = isGenericDefault
                    ? warehouses.find((w) => !w.isPrimary && /operativ/i.test(w.name)) ||
                      warehouses.find((w) => !w.isPrimary) ||
                      primary
                    : warehouses.find((w) => w.id === toWarehouseId);
                if (target) handleToWarehouseSelect(target.id);
            } else if (toWarehouseId) {
                handleToWarehouseSelect(toWarehouseId);
            }
        }
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [activeTab, fromWarehouseId, toWarehouseId, warehouses, isEditing]);

    useEffect(() => {
        if (activeTab === "entry" && selectedJob) {
            Promise.allSettled([
                inventoryApi.getJobBatchAvailability(selectedJob.id),
                inventoryApi.getJobFictitiousBatchAvailability(selectedJob.id),
                inventoryApi.getJobInventory(selectedJob.id),
            ]).then(([batchResult, fictitiousBatchResult, inventoryResult]) => {
                const realBatches: any[] = batchResult.status === "fulfilled" ? batchResult.value || [] : [];
                const fictitiousBatches: any[] = fictitiousBatchResult.status === "fulfilled" ? fictitiousBatchResult.value || [] : [];

                // Merge: keep all real batches, add fictitious-only batches
                // (deduplicate by itemId+purchaseItemId to avoid showing same batch twice)
                const realKeys = new Set(realBatches.map((b: any) => `${b.itemId}:${b.purchaseItemId ?? "null"}`));
                const fictitiousOnly = fictitiousBatches.filter(
                    (b: any) => !realKeys.has(`${b.itemId}:${b.purchaseItemId ?? "null"}`)
                );
                const combined = [...realBatches, ...fictitiousOnly];

                setJobBatchAvailability(combined);

                if (hasInitial && combined.length > 0) {
                    setLines((prev) =>
                        prev.map((line) => {
                            if (!line.itemId || line.availableBatches.length > 0) return line;
                            const itemBatches = combined
                                .filter((b: any) => b.itemId === line.itemId && !!b.isFictitious === !!line.isFictitious)
                                .map((b: any) => {
                                    const totalQty = consumedItems
                                        .filter((item) => item.purchaseItemId === b.purchaseItemId)
                                        .reduce((sum, item) => sum + (item.quantity ?? 0), 0);
                                    const totalPieces = consumedItems
                                        .filter((item) => item.purchaseItemId === b.purchaseItemId)
                                        .reduce((sum, item) => sum + (item.pieces ?? 0), 0);
                                    return {
                                        id: b.purchaseItemId,
                                        purchaseRef: b.purchaseRef,
                                        remainingQty: (b.quantity ?? 0) + totalQty,
                                        remainingPieces: b.pieces != null ? b.pieces + totalPieces : b.pieces,
                                        date: b.date,
                                    };
                                });
                            return itemBatches.length > 0 ? { ...line, availableBatches: itemBatches } : line;
                        })
                    );
                }

                if (inventoryResult.status === "fulfilled") setJobInventory(inventoryResult.value || []);
            });
        } else {
            setJobInventory([]);
            setJobBatchAvailability([]);
        }
    }, [activeTab, selectedJob, hasInitial]);

    // When editing exit/sale/transfer: load available batches for each existing line
    const exitSaleBatchesLoaded = useRef(false);
    useEffect(() => {
        if (!hasInitial || exitSaleBatchesLoaded.current) return;
        if (activeTab !== "exit" && activeTab !== "sale" && activeTab !== "transfer") return;
        exitSaleBatchesLoaded.current = true;

        const itemLines = lines.filter((l) => l.itemId && l.availableBatches.length === 0);
        if (itemLines.length === 0) return;

        setLines((prev) =>
            prev.map((l) =>
                l.itemId && l.availableBatches.length === 0 ? { ...l, batchesLoading: true } : l
            )
        );

        itemLines.forEach(async (line) => {
            try {
                const batches: any[] = await inventoryApi.getAvailableBatches(line.itemId);
                // Add back quantities that this bolla originally consumed from each lot
                const adjustedBatches = batches.map((b) => {
                    const totalQty = consumedItems
                        .filter((item) => item.purchaseItemId === b.id)
                        .reduce((sum, item) => sum + (item.quantity ?? 0), 0);
                    const totalPieces = consumedItems
                        .filter((item) => item.purchaseItemId === b.id)
                        .reduce((sum, item) => sum + (item.pieces ?? 0), 0);
                    if (totalQty === 0 && totalPieces === 0) return b;
                    return {
                        ...b,
                        remainingQty: (b.remainingQty ?? 0) + totalQty,
                        remainingPieces: b.remainingPieces != null ? b.remainingPieces + totalPieces : b.remainingPieces,
                    };
                });
                const validBatches = adjustedBatches.filter((b) => {
                    if (b.remainingPieces !== undefined && b.remainingPieces !== null)
                        return b.remainingPieces > 0.001;
                    return b.remainingQty > 0.001;
                });
                // Ensure the currently-selected batch is always present even if exhausted
                if (line.purchaseItemId && !validBatches.find((b) => b.id === line.purchaseItemId)) {
                    const found = adjustedBatches.find((b) => b.id === line.purchaseItemId);
                    if (found) {
                        validBatches.unshift(found);
                    } else {
                        // Batch not returned by API (fully exhausted server-side):
                        // reconstruct from initialNote items, then fallback to direct DB query
                        const originalItems = (initialNote?.items ?? []).filter(
                            (item) => item.purchaseItemId === line.purchaseItemId
                        );
                        const totalQty = originalItems.reduce((s, i) => s + (i.quantity ?? 0), 0);
                        const totalPieces = originalItems.reduce((s, i) => s + (i.pieces ?? 0), 0);
                        let purchaseRef = originalItems[0]?.purchaseNumber ?? null;
                        if (!purchaseRef && line.purchaseItemId) {
                            const info = await inventoryApi.getPurchaseItemRef(line.purchaseItemId);
                            purchaseRef = info?.purchaseRef ?? null;
                        }
                        validBatches.unshift({
                            id: line.purchaseItemId,
                            purchaseRef,
                            remainingQty: draftId ? 0 : totalQty,
                            remainingPieces: totalPieces > 0 ? (draftId ? 0 : totalPieces) : null,
                        });
                    }
                }
                setLines((prev) =>
                    prev.map((l) =>
                        l.tempId === line.tempId
                            ? { ...l, batchesLoading: false, availableBatches: validBatches }
                            : l
                    )
                );
            } catch {
                setLines((prev) =>
                    prev.map((l) =>
                        l.tempId === line.tempId ? { ...l, batchesLoading: false } : l
                    )
                );
            }
        });
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [hasInitial, activeTab]);

    useEffect(() => {
        const completedCount = lines.filter((l) => l.itemId && l.quantity).length;
        setPackagesCount((completedCount > 0 ? completedCount : 1).toString());
    }, [lines]);

    const handleJobSearch = useCallback(async (term: string) => {
        setJobsLoading(true);
        try {
            const { data } = await jobsApi.getPaginated({ page: 1, limit: 50, search: term, status: "active" });
            setJobs(data);
        } catch (error) {
            console.error("Failed to search jobs", error);
            notify.error("Errore durante la ricerca dei cantieri");
        } finally {
            setJobsLoading(false);
        }
    }, []);

    const handleItemSearch = useCallback(async (term: string) => {
        setItemsLoading(true);
        try {
            const { items } = await inventoryApi.getPaginated({ page: 1, limit: 50, search: term });
            setInventory(items);
        } catch (error) {
            console.error("Failed to search items", error);
            notify.error("Errore durante la ricerca articoli");
        } finally {
            setItemsLoading(false);
        }
    }, []);

    const handleJobSelect = (job: Job) => {
        setSelectedJob(job);
        setIsJobSelectorOpen(false);
    };

    const handleInlineItemSelect = useCallback(
        async (
            rowId: string,
            item: InventoryItem,
            prefill?: { pieces?: string; quantity?: string }
        ) => {
            const tab = activeTab;
            setLines((prev) => {
                const updated = prev.map((line) => {
                    if (line.tempId !== rowId) return line;
                    return {
                        ...line,
                        itemId: item.id,
                        itemName: item.name,
                        itemCode: item.code,
                        itemUnit: item.unit,
                        itemBrand: item.brand,
                        itemModel: item.model,
                        itemCategory: item.type,
                        itemDescription: item.description,
                        coefficient: item.coefficient || 1,
                        quantity: tab === "waste" ? "1" : (prefill?.quantity || ""),
                        pieces: prefill?.pieces || "",
                        purchaseItemId: undefined,
                        purchaseRef: undefined,
                        isFictitious: tab === "waste" || tab === "transfer",
                        availableBatches: [],
                        batchesLoading: tab === "exit" || tab === "sale" || tab === "transfer",
                    };
                });
                return ensureTrailingEmpty(updated);
            });

            if (tab === "exit" || tab === "sale" || tab === "transfer") {
                try {
                    const batches = await inventoryApi.getAvailableBatches(item.id);
                    const validBatches = batches.filter((b: any) => {
                        if (b.remainingPieces !== undefined && b.remainingPieces !== null)
                            return b.remainingPieces > 0.001;
                        return b.remainingQty > 0.001;
                    });
                    // All lots exhausted: show them anyway and auto-flag as fittizio
                    const allExhausted = validBatches.length === 0 && batches.length > 0;
                    const batchesToShow = allExhausted ? batches : validBatches;
                    // Si propone il primo lotto che si trova nel magazzino di partenza
                    const preferred = batchesToShow.find((b: any) => !isElsewhere(locateLot(b.stockByWarehouse, fromWarehouseId)));
                    setLines((prev) =>
                        prev.map((line) => {
                            if (line.tempId !== rowId) return line;
                            return {
                                ...line,
                                batchesLoading: false,
                                availableBatches: batchesToShow,
                                purchaseItemId: preferred?.id,
                                purchaseRef: preferred?.purchaseRef,
                                isFictitious: allExhausted ? true : line.isFictitious,
                            };
                        })
                    );
                } catch (err) {
                    console.error("Failed to load batches", err);
                    notify.error("Errore nel caricamento dei lotti disponibili");
                    setLines((prev) =>
                        prev.map((line) => {
                            if (line.tempId !== rowId) return line;
                            return { ...line, batchesLoading: false, availableBatches: [] };
                        })
                    );
                }
            }
        },
        [activeTab, fromWarehouseId]
    );

    const handleInlineReturnBatchSelect = useCallback(
        (rowId: string, batch: any, prefill?: { pieces?: string; quantity?: string }) => {
            const allItemBatches = jobBatchAvailability
                .filter((b) => b.itemId === batch.itemId && !!b.isFictitious === !!batch.isFictitious)
                .map((b) => ({
                    id: b.purchaseItemId,
                    purchaseRef: b.purchaseRef,
                    remainingQty: b.quantity,
                    remainingPieces: b.pieces,
                    date: b.date,
                }));

            const batchesForLine =
                allItemBatches.length > 0
                    ? allItemBatches
                    : [
                          {
                              id: batch.purchaseItemId,
                              purchaseRef: batch.purchaseRef,
                              remainingQty: batch.quantity,
                              remainingPieces: batch.pieces,
                              date: undefined,
                          },
                      ];

            setLines((prev) => {
                const updated = prev.map((line) => {
                    if (line.tempId !== rowId) return line;
                    return {
                        ...line,
                        itemId: batch.itemId,
                        itemName: batch.itemName,
                        itemCode: batch.itemCode,
                        itemUnit: batch.itemUnit,
                        itemBrand: batch.itemBrand,
                        itemModel: batch.itemModel,
                        coefficient: batch.coefficient || 1,
                        quantity: prefill?.quantity || "",
                        pieces: prefill?.pieces || "",
                        purchaseItemId: batch.purchaseItemId,
                        purchaseRef: batch.purchaseRef,
                        isFictitious: batch.isFictitious === true,
                        availableBatches: batchesForLine,
                        batchesLoading: false,
                    };
                });
                return ensureTrailingEmpty(updated);
            });
        },
        [jobBatchAvailability]
    );

    // Carica la discrepanza residua degli articoli presenti nelle righe (solo uscite, vendite, entrate)
    const activeTabRef = useRef(activeTab);
    const residualRef = useRef(residualByItem);
    const originalAdjustRef = useRef(originalAdjustSigned);
    activeTabRef.current = activeTab;
    residualRef.current = residualByItem;
    originalAdjustRef.current = originalAdjustSigned;
    const itemIdsKey = Array.from(new Set(lines.map((l) => l.itemId).filter(Boolean))).sort().join(",");
    useEffect(() => {
        if (activeTab !== "exit" && activeTab !== "sale" && activeTab !== "entry") return;
        if (!itemIdsKey) return;
        let alive = true;
        inventoryCountsApi
            .getResiduals(itemIdsKey.split(","))
            .then((r) => { if (alive) setResidualByItem((prev) => ({ ...prev, ...r })); })
            .catch(() => { /* funzione non ancora creata o utente senza permessi: nessuna spunta */ });
        return () => { alive = false; };
    }, [itemIdsKey, activeTab]);

    const handleInlineLineChange = useCallback((rowId: string, field: string, value: any) => {
        // Capture item info for async batch reload (needed for isFictitious toggle)
        let itemIdForBatchReload: string | undefined;

        setLines((prev) => {
            const updated = prev.map((line) => {
                if (line.tempId !== rowId) return line;

                const updates: Partial<MovementLine> = { [field]: value };

                if (field === "pieces") {
                    const pieces = parseFloat(value);
                    const coef = line.coefficient || 1;
                    if (!isNaN(pieces) && coef > 0) {
                        updates.quantity = (pieces * coef).toFixed(2);
                    } else if (value === "") {
                        updates.quantity = "";
                    }
                } else if (field === "quantity") {
                    const quantity = parseFloat(value);
                    const coef = line.coefficient || 1;
                    if (!isNaN(quantity) && coef > 0) {
                        updates.pieces = coef !== 1 ? (quantity / coef).toFixed(2) : value;
                    } else if (value === "") {
                        updates.pieces = "";
                    }
                } else if (field === "purchaseItemId") {
                    const batch = line.availableBatches.find((b: any) => b.id === value);
                    updates.purchaseRef = batch?.purchaseRef;
                } else if (field === "adjustsDiscrepancy") {
                    // La rettifica muove la giacenza come una normale uscita/entrata (la spunta Fittizio resta a scelta).
                    // Se i pezzi sono vuoti si propone la discrepanza residua.
                    if (value === true && !(parseFloat(line.pieces) > 0)) {
                        const cap = adjustCapacity({ ...line, adjustsDiscrepancy: false }, prev, activeTabRef.current, residualRef.current, originalAdjustRef.current);
                        if (cap.eligible && cap.max > 0) {
                            const coef = line.coefficient || 1;
                            updates.pieces = String(cap.max);
                            updates.quantity = (cap.max * coef).toFixed(2);
                        }
                    }
                } else if (
                    field === "isFictitious" &&
                    (activeTab === "exit" || activeTab === "sale") &&
                    line.itemId
                ) {
                    // Mark as loading — batch list will be refreshed after state update
                    itemIdForBatchReload = line.itemId;
                    updates.batchesLoading = true;
                }

                return { ...line, ...updates };
            });
            return ensureTrailingEmpty(updated);
        });

        // Async batch reload when the fittizio flag is toggled on exit/sale lines
        if (itemIdForBatchReload) {
            const itemId = itemIdForBatchReload;

            if (value === true) {
                // Show ALL lots (including exhausted) so the user can pick one for price attribution.
                // Sorted: available first, then most recent first.
                inventoryApi
                    .getAllBatchesForItem(itemId)
                    .then((allBatches) => {
                        setLines((prev) =>
                            prev.map((l) => {
                                if (l.tempId !== rowId) return l;
                                // Keep the existing selection if it's still in the list
                                const keepExisting = allBatches.find((b) => b.id === l.purchaseItemId);
                                const preferred = keepExisting ?? allBatches[0];
                                return {
                                    ...l,
                                    batchesLoading: false,
                                    availableBatches: allBatches,
                                    purchaseItemId: preferred?.id,
                                    purchaseRef: preferred?.purchaseRef,
                                };
                            })
                        );
                    })
                    .catch(() => {
                        setLines((prev) =>
                            prev.map((l) =>
                                l.tempId === rowId ? { ...l, batchesLoading: false } : l
                            )
                        );
                    });
            } else {
                // Restore to available-only lots (FIFO order)
                inventoryApi
                    .getAvailableBatches(itemId)
                    .then((batches) => {
                        const validBatches = batches.filter((b: any) => {
                            if (b.remainingPieces !== undefined && b.remainingPieces !== null)
                                return b.remainingPieces > 0.001;
                            return b.remainingQty > 0.001;
                        });
                        setLines((prev) =>
                            prev.map((l) => {
                                if (l.tempId !== rowId) return l;
                                const preferred = validBatches.find((b: any) => !isElsewhere(locateLot(b.stockByWarehouse, fromWarehouseId)));
                                return {
                                    ...l,
                                    batchesLoading: false,
                                    availableBatches: validBatches,
                                    purchaseItemId: preferred?.id,
                                    purchaseRef: preferred?.purchaseRef,
                                };
                            })
                        );
                    })
                    .catch(() => {
                        setLines((prev) =>
                            prev.map((l) =>
                                l.tempId === rowId ? { ...l, batchesLoading: false } : l
                            )
                        );
                    });
            }
        }
    }, [activeTab, fromWarehouseId]);

    const handleInlineLineRemove = useCallback((rowId: string) => {
        setLines((prev) => {
            if (prev.length === 1) return [emptyLine()];
            const updated = prev.filter((l) => l.tempId !== rowId);
            return ensureTrailingEmpty(updated);
        });
    }, []);

    const handleInlineLineDuplicate = useCallback((rowId: string) => {
        setLines((prev) => {
            const rowIndex = prev.findIndex((l) => l.tempId === rowId);
            if (rowIndex === -1) return prev;
            const row = prev[rowIndex];
            if (!row.itemId) return prev;

            const newRow: MovementLine = {
                ...row,
                id: undefined,
                tempId: Math.random().toString(36).substr(2, 9),
                quantity: "",
                pieces: "",
                purchaseItemId: undefined,
                purchaseRef: undefined,
            };

            const newLines = [...prev];
            newLines.splice(rowIndex + 1, 0, newRow);
            const last = newLines[newLines.length - 1];
            if (last.itemId || last.quantity || last.pieces) {
                newLines.push(emptyLine());
            }
            return newLines;
        });
    }, []);

    // Divide una riga su più lotti: la prima parte resta sulla riga, le altre diventano righe nuove subito sotto
    const handleInlineLineSplit = useCallback((rowId: string, patches: Partial<MovementLine>[]) => {
        setLines((prev) => {
            const rowIndex = prev.findIndex((l) => l.tempId === rowId);
            if (rowIndex === -1 || patches.length === 0) return prev;
            const row = prev[rowIndex];
            const [first, ...others] = patches;
            const rows: MovementLine[] = [
                { ...row, ...first },
                ...others.map((patch) => ({
                    ...row,
                    ...patch,
                    id: undefined,
                    tempId: Math.random().toString(36).substr(2, 9),
                })),
            ];
            return ensureTrailingEmpty([...prev.slice(0, rowIndex), ...rows, ...prev.slice(rowIndex + 1)]);
        });
    }, []);

    const handlePurchaseItemsImport = useCallback(
        (items: PurchaseItemToImport[]) => {
            const tab = activeTab;
            setLines((prev) => {
                const filledLines = prev.filter((l) => l.itemId || l.quantity || l.pieces);
                // Da un lotto diviso tra più magazzini si importa solo quello che c'è in quello di partenza
                const here = (item: PurchaseItemToImport) => {
                    const location = locateLot(item.stockByWarehouse, tab === "waste" ? "" : fromWarehouseId);
                    return location && location.away.length > 0 ? location : null;
                };
                const newLines: MovementLine[] = items.map((item) => ({
                    tempId: Math.random().toString(36).substr(2, 9),
                    itemId: item.itemId,
                    itemName: item.itemName || "",
                    itemCode: item.itemCode || "",
                    itemModel: item.itemModel,
                    itemUnit: item.itemUnit || "PZ",
                    coefficient: item.coefficient || 1,
                    quantity: tab === "waste" ? "1" : (here(item)?.quantity ?? item.remainingQty).toString(),
                    pieces: tab !== "waste" ? ((here(item)?.pieces ?? item.remainingPieces)?.toString() || "") : "",
                    kgEccedenza: "",
                    purchaseItemId: item.purchaseItemId,
                    purchaseRef: item.purchaseRef,
                    isFictitious: tab === "waste" || tab === "transfer",
                    availableBatches: [
                        {
                            id: item.purchaseItemId,
                            purchaseRef: item.purchaseRef,
                            remainingQty: item.remainingQty,
                            remainingPieces: item.remainingPieces,
                            date: item.batchDate,
                            stockByWarehouse: item.stockByWarehouse,
                        },
                    ],
                    batchesLoading: false,
                }));
                return ensureTrailingEmpty([...filledLines, ...newLines]);
            });
        },
        [activeTab, fromWarehouseId]
    );

    const handleNoteItemsImport = useCallback((items: NoteLineToImport[]) => {
        setLines((prev) => {
            const filledLines = prev.filter((l) => l.itemId || l.quantity || l.pieces);
            const newLines: MovementLine[] = items.map((item) => ({
                tempId: Math.random().toString(36).substr(2, 9),
                kgEccedenza: "",
                batchesLoading: false,
                ...item,
            }));
            return ensureTrailingEmpty([...filledLines, ...newLines]);
        });
    }, []);

    // Salva (o aggiorna) la bozza: niente controlli sui lotti e nessun effetto sul magazzino
    const handleSaveDraft = async () => {
        if (!numberPart) {
            notify.warning("Inserisci il numero del documento");
            return;
        }
        const roles = warehouseRoles(activeTab);
        try {
            setSavingDraft(true);
            await deliveryNoteDraftsApi.save(
                {
                    type: activeTab,
                    number: fullNumber,
                    date,
                    jobId: selectedJob?.id,
                    causal,
                    pickupLocation,
                    deliveryLocation,
                    fromWarehouseId: roles.from === "pickup" ? fromWarehouseId || undefined : undefined,
                    toWarehouseId: roles.to === "delivery" ? toWarehouseId || undefined : undefined,
                    transportMean,
                    transportTime,
                    appearance,
                    packagesCount: parseInt(packagesCount) || 1,
                    notes,
                    items: lines
                        .filter((l) => l.itemId)
                        .map((l) => ({
                            inventoryId: l.itemId,
                            inventoryName: l.itemName,
                            inventoryCode: l.itemCode,
                            inventoryUnit: l.itemUnit,
                            inventoryBrand: l.itemBrand,
                            inventoryModel: l.itemModel,
                            inventoryCategory: l.itemCategory,
                            inventoryDescription: l.itemDescription,
                            quantity: parseFloat(l.quantity) || 0,
                            pieces: l.pieces ? parseFloat(l.pieces) : undefined,
                            kgEccedenza: l.kgEccedenza ? parseFloat(l.kgEccedenza) : undefined,
                            coefficient: l.coefficient,
                            purchaseItemId: l.purchaseItemId,
                            purchaseNumber: l.purchaseRef,
                            isFictitious: l.isFictitious,
                            adjustsInventoryDiscrepancy: l.adjustsDiscrepancy === true,
                        })),
                },
                draftId
            );
            notify.success("Bozza salvata");
            router.push("/movements");
            router.refresh();
        } catch (error: any) {
            console.error("Draft save failed", error);
            notify.error(`Errore nel salvataggio della bozza: ${error.message}`);
        } finally {
            setSavingDraft(false);
        }
    };

    const handleDeleteDraft = async () => {
        if (!draftId) return;
        try {
            setSavingDraft(true);
            await deliveryNoteDraftsApi.delete(draftId);
            router.push("/movements");
            router.refresh();
        } catch (error: any) {
            notify.error(`Errore nell'eliminazione della bozza: ${error.message}`);
        } finally {
            setSavingDraft(false);
        }
    };

    const handleSubmit = async () => {
        if (!numberPart) {
            notify.warning("Inserisci il numero del documento");
            return;
        }

        // La destinazione serve sempre, tranne per la vendita (che può non avere una commessa):
        // senza, il movimento sposta merce senza dire dove e squilibra il magazzino.
        // I vecchi movimenti salvati senza commessa restano modificabili.
        const destinationRequired = !isEditing || !!initialNote?.jobId;
        if (destinationRequired && (activeTab === "entry" || activeTab === "exit" || activeTab === "waste") && !selectedJob) {
            notify.warning("Seleziona la commessa di destinazione: senza non si può salvare questo movimento (solo la vendita può farne a meno)");
            return;
        }
        if (activeTab === "transfer" && (!fromWarehouseId || !toWarehouseId)) {
            notify.warning("Indica il magazzino di partenza e quello di destinazione");
            return;
        }

        if (activeTab === "transfer" && fromWarehouseId && toWarehouseId && fromWarehouseId === toWarehouseId) {
            notify.warning("Il magazzino di partenza e di destinazione coincidono: scegli due magazzini diversi");
            return;
        }

        const validLines = markedLines.filter((l) => {
            if (!l.itemId) return false;
            if (activeTab === "waste") return !!l.kgEccedenza && parseFloat(l.kgEccedenza) > 0;
            return !!l.quantity && parseFloat(l.quantity) > 0;
        });
        if (validLines.length === 0) {
            notify.warning(
                activeTab === "waste"
                    ? "Inserisci il peso (kg) per almeno un articolo"
                    : "Inserisci almeno una riga"
            );
            return;
        }

        for (const line of validLines) {
            if (line.adjustsDiscrepancy) {
                const cap = adjustCapacity(line, lines, activeTab, residualByItem, originalAdjustSigned);
                const pcs = parseFloat(line.pieces) || 0;
                if (!cap.eligible) {
                    notify.warning(`«${line.itemName}»: non c'è nessuna discrepanza da sistemare con questo tipo di movimento. Togli la spunta.`);
                    return;
                }
                if (pcs > cap.max + 0.0001) {
                    notify.warning(`«${line.itemName}»: puoi sistemare al massimo ${cap.max} pezzi di discrepanza.`);
                    return;
                }
            }
        }

        for (const line of validLines) {
            // Non si preleva da un lotto che sta in un altro magazzino (le righe fittizie di uscita/vendita sì)
            if (activeTab === "transfer" || ((activeTab === "exit" || activeTab === "sale") && !line.isFictitious)) {
                const elsewhere = line.purchaseItemId
                    ? line.availableBatches.find((b: any) => b.id === line.purchaseItemId)?.elsewhere
                    : line.availableBatches.every((b: any) => b.elsewhere) ? line.availableBatches[0]?.elsewhere : undefined;
                if (elsewhere) {
                    notify.warning(
                        `"${line.itemName || 'articolo'}" si trova in ${elsewhere}: scegli un lotto di questo magazzino, cambia magazzino di partenza o registra prima un trasferimento`
                    );
                    return;
                }
                // Lotto diviso tra più magazzini: non oltre quanto c'è in quello di partenza
                const lot = line.availableBatches.find((b: any) => b.id === line.purchaseItemId);
                if (lot?.hereQty != null && parseFloat(line.quantity) > lot.hereQty + 0.001) {
                    notify.warning(
                        `Quantità eccessiva per "${line.itemName}": nel magazzino di partenza ce ne sono ${lot.hereQty}, il resto è in ${lot.away.map((a: any) => a.name).join(", ")}`
                    );
                    return;
                }
            }
            if ((activeTab === "exit" || activeTab === "sale") && !line.isFictitious) {
                // Validazione: il lotto deve essere selezionato per movimenti di uscita/vendita non fittizi
                if (!line.purchaseItemId) {
                    notify.warning(
                        `Seleziona un lotto di riferimento per "${line.itemName || 'articolo'}"`
                    );
                    return;
                }
                const batch = line.availableBatches.find((b: any) => b.id === line.purchaseItemId);
                if (line.purchaseItemId && batch) {
                    const pieces = parseFloat(line.pieces);
                    const qty = parseFloat(line.quantity);
                    if (!isNaN(pieces) && batch.remainingPieces != null && pieces > batch.remainingPieces) {
                        notify.warning(
                            `Quantità eccessiva per "${line.itemName}". Disponibile: ${batch.remainingPieces} pezzi`
                        );
                        return;
                    } else if (!isNaN(qty) && qty > batch.remainingQty) {
                        notify.warning(
                            `Quantità eccessiva per "${line.itemName}". Disponibile: ${batch.remainingQty}`
                        );
                        return;
                    }
                }
            }
            if (activeTab === "transfer" && !line.purchaseItemId) {
                // Il Trasferimento è sempre fittizio (non tocca la giacenza reale), ma va
                // comunque agganciato a un lotto per sapere quale partita si è spostata.
                notify.warning(
                    `Seleziona un lotto di riferimento per "${line.itemName || 'articolo'}"`
                );
                return;
            }
            if (activeTab === "entry" && selectedJob && line.purchaseItemId && !line.isFictitious) {
                const batch = line.availableBatches.find((b: any) => b.id === line.purchaseItemId);
                if (batch) {
                    const qty = parseFloat(line.quantity);
                    if (!isNaN(qty) && qty > batch.remainingQty) {
                        notify.warning(
                            `Quantità eccessiva per il reso di "${line.itemName}". In carico: ${batch.remainingQty}`
                        );
                        return;
                    }
                }
            }
        }

        let finalNotes = notes;
        if (activeTab === "waste") {
            const siteAddr =
                selectedJob?.siteAddress ||
                selectedJob?.clientAddress ||
                pickupLocation ||
                "cantiere";
            const destinationWarehouse = warehouses.find((w) => w.id === toWarehouseId);
            const destinationText = destinationWarehouse
                ? `${destinationWarehouse.name}${destinationWarehouse.address ? ` (${destinationWarehouse.address})` : ""}`
                : "sede di deposito temporaneo";
            const wasteNote = `Materiali eccedenti provenienti dal cantiere di ${siteAddr} e diretti a ${destinationText} per deposito temporaneo.`;
            finalNotes = finalNotes ? `${finalNotes}\n${wasteNote}` : wasteNote;
        }

        const roles = warehouseRoles(activeTab);
        const noteData = {
            type: activeTab,
            number: fullNumber,
            date,
            jobId: selectedJob?.id,
            causal,
            pickupLocation,
            deliveryLocation,
            fromWarehouseId: roles.from === "pickup" ? fromWarehouseId || undefined : undefined,
            toWarehouseId: roles.to === "delivery" ? toWarehouseId || undefined : undefined,
            transportMean,
            transportTime,
            appearance,
            packagesCount: parseInt(packagesCount) || 1,
            notes: finalNotes,
        };

        const itemsData = validLines.map((l) => ({
            id: l.id,
            inventoryId: l.itemId,
            quantity: parseFloat(l.quantity),
            pieces: l.pieces ? parseFloat(l.pieces) : undefined,
            kgEccedenza: l.kgEccedenza ? parseFloat(l.kgEccedenza) : undefined,
            coefficient: l.coefficient,
            purchaseItemId: l.purchaseItemId,
            isFictitious: l.isFictitious,
            // true = rettifica; false solo per togliere la rettifica da una riga che l'aveva; altrimenti non si manda nulla
            adjustsInventoryDiscrepancy:
                l.adjustsDiscrepancy === true && (activeTab === "exit" || activeTab === "sale" || activeTab === "entry")
                    ? true
                    : l.id && originalAdjustIds.has(l.id)
                        ? false
                        : undefined,
            price: 0,
        }));

        try {
            setLoading(true);
            if (isEditing && editingId) {
                const result = await updateMovement(editingId, noteData, itemsData);
                if (result && !result.success) throw new Error(result.error);
            } else {
                const result = await createMovement(noteData, itemsData);
                if (!result.success) throw new Error(result.error);
                // La bolla vera è stata creata con gli stessi dati: la bozza non serve più
                if (draftId) await deliveryNoteDraftsApi.delete(draftId).catch(console.error);
            }
            router.push("/movements");
            router.refresh();
        } catch (error: any) {
            console.error(isEditing ? "Update failed" : "Create failed", error);
            alert(`Errore durante il salvataggio: ${error.message}`);
        } finally {
            setLoading(false);
        }
    };

    return {
        loading,
        isEditing,
        inventory,
        jobs,
        warehouses,
        fromWarehouseId,
        toWarehouseId,
        handleFromWarehouseSelect,
        handleToWarehouseSelect,
        isJobSelectorOpen,
        setIsJobSelectorOpen,
        jobsLoading,
        itemsLoading,
        activeTab,
        setActiveTab: changeActiveTab,
        numberPart,
        transferNumbering,
        setNumberPart,
        date,
        setDate,
        selectedJob,
        setSelectedJob,
        causal,
        setCausal,
        pickupLocation,
        setPickupLocation,
        deliveryLocation,
        setDeliveryLocation,
        transportMean,
        setTransportMean,
        transportTime,
        setTransportTime,
        appearance,
        setAppearance,
        packagesCount,
        setPackagesCount,
        notes,
        setNotes,
        lines: markedLines,
        restrictedWarehouseId,
        jobBatchAvailability,
        jobInventory,
        yearSuffix,
        fullNumber,
        handleJobSearch,
        handleItemSearch,
        handleJobSelect,
        handleInlineItemSelect,
        handleInlineReturnBatchSelect,
        handleInlineLineChange,
        residualByItem,
        originalAdjustSigned,
        handleInlineLineRemove,
        handleInlineLineDuplicate,
        handleInlineLineSplit,
        handlePurchaseItemsImport,
        handleNoteItemsImport,
        handleSubmit,
        draftId,
        savingDraft,
        handleSaveDraft,
        handleDeleteDraft,
    };
}
