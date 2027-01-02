"use client";

import { useState } from "react";
import { ctxItem } from "@/lib/context-menu/targets"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "@/components/ui/table";
import { Search, Loader2, Trash2, Package, Copy } from "lucide-react";
import { format } from "date-fns";
import { MovementLine, PurchaseItemToImport, NoteLineToImport } from "@/hooks/useMovementForm";
import { InventoryItem, Job } from "@/lib/types";
import { MovementMaterialDialog } from "./MovementMaterialDialog";
import { MovementLineDialog } from "./MovementLineDialog";
import { FieldTip } from "@/components/ui/field-tip";
import { adjustCapacity } from "@/lib/utils/discrepancy-adjust";
import { confirmDialog } from "@/components/ui/confirm-host";

interface MovementInlineTableProps {
    lines: MovementLine[];
    activeTab: "entry" | "exit" | "sale" | "waste" | "transfer";
    selectedJob?: Job | null;
    jobBatchAvailability: any[];
    // Magazzino di partenza (vuoto se il movimento non preleva da un magazzino)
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
    onLineChange: (rowId: string, field: string, value: any) => void;
    onRemove: (rowId: string) => void;
    onDuplicate: (rowId: string) => void;
    onSplit: (rowId: string, patches: Partial<MovementLine>[]) => void;
    onPurchaseItemsImport: (items: PurchaseItemToImport[]) => void;
    onNoteItemsImport: (items: NoteLineToImport[]) => void;
    // Discrepanze di inventario residue per articolo (pezzi) e quota gia rettificata da questa bolla (se si modifica)
    residualByItem?: Record<string, number>;
    originalAdjustSigned?: Record<string, number>;
}

export function MovementInlineTable({
    lines,
    activeTab,
    selectedJob,
    jobBatchAvailability,
    fromWarehouseId,
    inventory,
    itemsLoading,
    onItemSearch,
    onItemSelect,
    onReturnBatchSelect,
    onLineChange,
    onRemove,
    onDuplicate,
    onSplit,
    onPurchaseItemsImport,
    onNoteItemsImport,
    residualByItem = {},
    originalAdjustSigned = {},
}: MovementInlineTableProps) {
    const [dialogOpen, setDialogOpen] = useState(false);
    const [activeRowId, setActiveRowId] = useState<string>("");

    // Pagina 2 (lotto e quantità) per la riga appena scelta
    const [detailOpen, setDetailOpen] = useState(false);
    const [detailRowId, setDetailRowId] = useState<string>("");

    const openDialogForRow = (rowId: string) => {
        setActiveRowId(rowId);
        setDialogOpen(true);
    };

    const openDetailForRow = (rowId: string) => {
        setDetailRowId(rowId);
        setDetailOpen(true);
    };

    // «Aggiungi e continua»: si riparte dalla scelta del materiale sulla prima riga vuota
    const continueWithNextRow = () => {
        setDetailOpen(false);
        const nextEmpty = lines.find((l) => !l.itemId);
        if (nextEmpty) openDialogForRow(nextEmpty.tempId);
    };

    const needsDestination = (activeTab === "entry" || activeTab === "exit" || activeTab === "waste") && !selectedJob;

    const isEntryWithJob = activeTab === "entry" && !!selectedJob;
    const showLotto = activeTab === "exit" || activeTab === "sale" || activeTab === "entry" || activeTab === "transfer";
    const showFittizio = activeTab !== "waste" && activeTab !== "transfer";
    const showKgEccedenza = activeTab === "waste";
    // Colonna "Sistemo la discrepanza": solo se almeno un articolo ha una discrepanza compensabile con questo tipo di bolla
    const showRettifica = lines.some((l) => adjustCapacity(l, lines, activeTab, residualByItem, originalAdjustSigned).eligible || l.adjustsDiscrepancy);
    const showPiecesAndQty = activeTab !== "waste";

    return (
        <>
            <Card>
                <CardHeader className="pb-2">
                    <CardTitle className="text-sm font-medium text-slate-500 flex items-center gap-2">
                        <Package className="h-4 w-4" />
                        Righe Documento
                        <span className="text-xs font-normal text-muted-foreground ml-1">
                            — clicca sulla cella materiale per cercare
                        </span>
                    </CardTitle>
                </CardHeader>
                <CardContent className="p-0 sm:px-6 sm:pb-6">
                    {needsDestination && (
                        <p className="mx-4 mb-2 rounded bg-amber-50 p-2 text-xs text-amber-800 dark:bg-amber-950/30 dark:text-amber-200 sm:mx-0">
                            Seleziona la commessa di destinazione: senza non si può salvare questo movimento (solo la vendita può farne a meno).
                        </p>
                    )}
                    <div className="overflow-x-auto">
                        <Table>
                            <TableHeader>
                                <TableRow>
                                    <TableHead className="min-w-[160px]">Materiale</TableHead>
                                    {showLotto && (
                                        <TableHead className="min-w-[160px]">
                                            <span className="inline-flex items-center">
                                                Lotto
                                                <FieldTip text="L'acquisto da cui viene scalato il materiale, in ordine FIFO (si consuma prima il lotto più vecchio). 'Esaurito' significa che quel lotto non ha più quantità residua." />
                                            </span>
                                        </TableHead>
                                    )}
                                    {showFittizio && (
                                        <TableHead className="w-[72px] text-center">
                                            <span className="inline-flex items-center">
                                                Fittizio
                                                <FieldTip text="Registra il movimento senza scalare da un lotto specifico né spostare merce reale: serve per pareggiare i conti. Si blocca da solo quando tutti i lotti disponibili sono esauriti." />
                                            </span>
                                        </TableHead>
                                    )}
                                    {showRettifica && (
                                        <TableHead className="w-[96px] text-center">
                                            <span className="inline-flex items-center">
                                                Sistemo discrepanza
                                                <FieldTip text="Per gli articoli con una discrepanza d'inventario: la riga muove la giacenza come una normale uscita/entrata e porta la discrepanza a zero (puoi comunque spuntare Fittizio). Eccesso a sistema si sistema con un'uscita, difetto a sistema con un'entrata; al massimo i pezzi della discrepanza residua." />
                                            </span>
                                        </TableHead>
                                    )}
                                    {showPiecesAndQty && (
                                        <TableHead className="w-[88px] text-center">
                                            <span className="inline-flex items-center">
                                                Pezzi
                                                <FieldTip text="Collegato alla Quantità dal coefficiente di moltiplicazione dell'articolo: modificando uno dei due campi, l'altro si ricalcola automaticamente." />
                                            </span>
                                        </TableHead>
                                    )}
                                    {showPiecesAndQty && (
                                        <TableHead className="w-[100px] text-center">Quantità</TableHead>
                                    )}
                                    {showPiecesAndQty && (
                                        <TableHead className="w-[44px] text-center">U.M.</TableHead>
                                    )}
                                    {showKgEccedenza && (
                                        <TableHead className="w-[120px] text-center text-violet-700 dark:text-violet-400">Peso (kg)</TableHead>
                                    )}
                                    {/* Actions: dividi + elimina */}
                                    <TableHead className="w-[72px]"></TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {lines.map((line, index) => {
                                    const isLast = index === lines.length - 1;
                                    const isEmpty = !line.itemId;

                                    // Cantiere batch info for entry lotto badge
                                    const cantiereBatch = line.availableBatches[0];

                                    // Lotti in un altro magazzino: non si possono scaricare da qui (le righe fittizie sì)
                                    const blocksElsewhere = activeTab === "transfer" || !line.isFictitious;
                                    const elsewhere = !blocksElsewhere
                                        ? undefined
                                        : line.purchaseItemId
                                            ? line.availableBatches.find((b) => b.id === line.purchaseItemId)?.elsewhere
                                            : line.availableBatches.every((b) => b.elsewhere) ? line.availableBatches[0]?.elsewhere : undefined;

                                    // Lock fittizio when all lots are exhausted (exit/sale only)
                                    const allBatchesExhausted =
                                        (activeTab === "exit" || activeTab === "sale") &&
                                        line.availableBatches.length > 0 &&
                                        line.availableBatches.every((b) =>
                                            (b.remainingPieces ?? b.remainingQty ?? 0) <= 0.001
                                        );

                                    return (
                                        <TableRow key={line.tempId} className="group" {...ctxItem(line.itemId, line.itemName, line.itemCode)}>
                                            {/* Materiale */}
                                            <TableCell
                                                className="cursor-pointer select-none py-2"
                                                onClick={() => openDialogForRow(line.tempId)}
                                            >
                                                {line.itemId ? (
                                                    <div className="space-y-0.5">
                                                        <div className="font-mono text-[10px] text-muted-foreground leading-none">
                                                            {line.itemCode}
                                                        </div>
                                                        <div className="font-medium text-sm leading-tight">
                                                            {line.itemName}
                                                            {line.itemModel && <span className="text-slate-400 dark:text-slate-500 font-normal"> ({line.itemModel})</span>}
                                                        </div>
                                                        {elsewhere && (
                                                            <Badge
                                                                variant="outline"
                                                                className="border-blue-300 bg-blue-50 text-[10px] font-normal text-blue-700 dark:border-blue-800 dark:bg-blue-950/30 dark:text-blue-300"
                                                            >
                                                                In {elsewhere}
                                                            </Badge>
                                                        )}
                                                    </div>
                                                ) : (
                                                    <div className="flex items-center gap-2 text-muted-foreground py-1">
                                                        <Search className="h-4 w-4 shrink-0" />
                                                        <span className="text-sm">
                                                            {isEntryWithJob
                                                                ? "Cerca in cantiere..."
                                                                : "Cerca materiale..."}
                                                        </span>
                                                    </div>
                                                )}
                                            </TableCell>

                                            {/* Lotto */}
                                            {showLotto && (
                                                <TableCell className="py-1 px-2">
                                                    {line.batchesLoading ? (
                                                        <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
                                                    ) : (activeTab === "exit" || activeTab === "sale" || activeTab === "transfer") &&
                                                      line.itemId ? (
                                                        line.availableBatches.length === 0 ? (
                                                            <span className="text-xs text-amber-600">
                                                                {activeTab === "transfer" ? "Nessun lotto" : "Nessun lotto — usa Fittizio"}
                                                            </span>
                                                        ) : (
                                                            <Select
                                                                value={line.purchaseItemId || ""}
                                                                onValueChange={(v) =>
                                                                    onLineChange(
                                                                        line.tempId,
                                                                        "purchaseItemId",
                                                                        v
                                                                    )
                                                                }
                                                            >
                                                                <SelectTrigger className="h-8 text-xs">
                                                                    <SelectValue placeholder="Seleziona lotto..." />
                                                                </SelectTrigger>
                                                                <SelectContent>
                                                                    {line.availableBatches.map((batch) => {
                                                                        const isExhausted =
                                                                            (batch.remainingPieces ??
                                                                                batch.remainingQty ??
                                                                                0) <= 0.001;
                                                                        return (
                                                                            <SelectItem
                                                                                key={batch.id}
                                                                                value={batch.id}
                                                                                disabled={blocksElsewhere && !!batch.elsewhere}
                                                                                className={
                                                                                    isExhausted
                                                                                        ? "opacity-60"
                                                                                        : ""
                                                                                }
                                                                            >
                                                                                <span className="font-medium">
                                                                                    {batch.purchaseRef ||
                                                                                        "Nessun Rif."}
                                                                                </span>
                                                                                <span className="text-muted-foreground ml-1 text-xs">
                                                                                    {" "}
                                                                                    {isExhausted
                                                                                        ? "— Esaurito"
                                                                                        : `— Pz: ${batch.herePieces ?? (batch.hereQty ?? batch.remainingPieces ?? batch.remainingQty)} / ${batch.hereQty ?? batch.remainingQty}`}
                                                                                    {batch.date &&
                                                                                        ` (${format(
                                                                                            new Date(batch.date),
                                                                                            "dd/MM/yy"
                                                                                        )})`}
                                                                                    {batch.elsewhere && ` · in ${batch.elsewhere}`}
                                                                                    {batch.hereQty != null && ` · altri ${batch.away.map((a: any) => `${a.quantity} in ${a.name}`).join(", ")}`}
                                                                                </span>
                                                                            </SelectItem>
                                                                        );
                                                                    })}
                                                                </SelectContent>
                                                            </Select>
                                                        )
                                                    ) : activeTab === "entry" && line.itemId ? (
                                                        line.availableBatches.length > 1 ? (
                                                            <Select
                                                                value={line.purchaseItemId || ""}
                                                                onValueChange={(v) =>
                                                                    onLineChange(
                                                                        line.tempId,
                                                                        "purchaseItemId",
                                                                        v
                                                                    )
                                                                }
                                                            >
                                                                <SelectTrigger className="h-8 text-xs">
                                                                    <SelectValue placeholder="Seleziona lotto..." />
                                                                </SelectTrigger>
                                                                <SelectContent>
                                                                    {line.availableBatches.map((batch) => (
                                                                        <SelectItem
                                                                            key={batch.id}
                                                                            value={batch.id}
                                                                        >
                                                                            <span className="font-medium">
                                                                                {batch.purchaseRef || "Nessun Rif."}
                                                                            </span>
                                                                            <span className="text-muted-foreground ml-1 text-xs">
                                                                                {" "}—{" "}
                                                                                {batch.remainingPieces != null
                                                                                    ? `${batch.remainingPieces} pz / `
                                                                                    : ""}
                                                                                {batch.remainingQty != null
                                                                                    ? `${batch.remainingQty} ${line.itemUnit}`
                                                                                    : ""}
                                                                            </span>
                                                                        </SelectItem>
                                                                    ))}
                                                                </SelectContent>
                                                            </Select>
                                                        ) : line.purchaseRef ? (
                                                            <div className="space-y-0.5">
                                                                <Badge
                                                                    variant="outline"
                                                                    className="text-[10px] font-mono"
                                                                >
                                                                    {line.purchaseRef}
                                                                </Badge>
                                                                {cantiereBatch && (
                                                                    <div className="text-[10px] text-muted-foreground leading-none">
                                                                        {cantiereBatch.remainingPieces != null
                                                                            ? `${cantiereBatch.remainingPieces} pz`
                                                                            : ""}{" "}
                                                                        {cantiereBatch.remainingQty != null
                                                                            ? `/ ${cantiereBatch.remainingQty} ${line.itemUnit}`
                                                                            : ""}
                                                                    </div>
                                                                )}
                                                            </div>
                                                        ) : (
                                                            <span className="text-muted-foreground text-xs">—</span>
                                                        )
                                                    ) : (
                                                        <span className="text-muted-foreground text-xs">—</span>
                                                    )}
                                                </TableCell>
                                            )}

                                            {/* Fittizio */}
                                            {showFittizio && (
                                                <TableCell className="py-1 text-center">
                                                    {line.itemId ? (
                                                        <Checkbox
                                                            checked={line.isFictitious}
                                                            disabled={allBatchesExhausted}
                                                            onCheckedChange={(v) =>
                                                                onLineChange(
                                                                    line.tempId,
                                                                    "isFictitious",
                                                                    v as boolean
                                                                )
                                                            }
                                                        />
                                                    ) : null}
                                                </TableCell>
                                            )}

                                            {/* Sistemo la discrepanza */}
                                            {showRettifica && (() => {
                                                const cap = adjustCapacity(line, lines, activeTab, residualByItem, originalAdjustSigned);
                                                return (
                                                    <TableCell className="py-1 text-center">
                                                        {line.itemId && (cap.eligible || line.adjustsDiscrepancy) ? (
                                                            <div className="flex flex-col items-center gap-0.5">
                                                                <Checkbox
                                                                    checked={!!line.adjustsDiscrepancy}
                                                                    onCheckedChange={(v) => onLineChange(line.tempId, "adjustsDiscrepancy", v as boolean)}
                                                                />
                                                                <span className="text-[10px] leading-none text-slate-500">max {cap.max} pz</span>
                                                            </div>
                                                        ) : null}
                                                    </TableCell>
                                                );
                                            })()}

                                            {/* Pezzi */}
                                            {showPiecesAndQty && (
                                                <TableCell className="py-1 px-1">
                                                    <Input
                                                        type="number"
                                                        inputMode="decimal"
                                                        min="0"
                                                        step="0.01"
                                                        value={line.pieces}
                                                        onChange={(e) =>
                                                            onLineChange(line.tempId, "pieces", e.target.value)
                                                        }
                                                        placeholder="0"
                                                        className="h-8 text-center px-1 text-sm"
                                                        disabled={isEmpty}
                                                    />
                                                </TableCell>
                                            )}

                                            {/* Quantità */}
                                            {showPiecesAndQty && (
                                                <TableCell className="py-1 px-1">
                                                    <Input
                                                        type="number"
                                                        inputMode="decimal"
                                                        min="0"
                                                        step="0.01"
                                                        value={line.quantity}
                                                        onChange={(e) =>
                                                            onLineChange(
                                                                line.tempId,
                                                                "quantity",
                                                                e.target.value
                                                            )
                                                        }
                                                        placeholder="0.00"
                                                        className="h-8 text-center px-1 text-sm"
                                                        disabled={isEmpty}
                                                    />
                                                </TableCell>
                                            )}

                                            {/* U.M. */}
                                            {showPiecesAndQty && (
                                                <TableCell className="py-1 text-center">
                                                    <span className="text-[11px] text-muted-foreground">
                                                        {line.itemUnit || ""}
                                                    </span>
                                                </TableCell>
                                            )}

                                            {/* kg Eccedenza */}
                                            {showKgEccedenza && (
                                                <TableCell className="py-1 px-1">
                                                    <Input
                                                        type="number"
                                                        inputMode="decimal"
                                                        min="0"
                                                        step="0.001"
                                                        value={line.kgEccedenza}
                                                        onChange={(e) =>
                                                            onLineChange(line.tempId, "kgEccedenza", e.target.value)
                                                        }
                                                        placeholder="0.000"
                                                        className="h-8 text-center px-1 text-sm border-violet-300 focus:border-violet-500 dark:border-violet-700"
                                                        disabled={isEmpty}
                                                    />
                                                </TableCell>
                                            )}

                                            {/* Actions: Dividi + Elimina */}
                                            <TableCell className="py-1 px-1">
                                                <div className="flex items-center gap-0.5">
                                                    {/* Dividi */}
                                                    <Button
                                                        variant="ghost"
                                                        size="icon"
                                                        title="Dividi riga"
                                                        onClick={() => onDuplicate(line.tempId)}
                                                        className={`h-7 w-7 transition-opacity ${
                                                            isEmpty
                                                                ? "opacity-0 pointer-events-none"
                                                                : "text-blue-500 hover:bg-blue-50 dark:hover:bg-blue-900/20 opacity-100 sm:opacity-0 sm:group-hover:opacity-100"
                                                        }`}
                                                        tabIndex={-1}
                                                    >
                                                        <Copy className="h-3.5 w-3.5" />
                                                    </Button>
                                                    {/* Elimina */}
                                                    <Button
                                                        variant="ghost"
                                                        size="icon"
                                                        title="Elimina riga"
                                                        onClick={async () => { if (line.itemId && !await confirmDialog("Togliere questa riga?")) return; onRemove(line.tempId) }}
                                                        className={`h-7 w-7 transition-opacity ${
                                                            isLast && isEmpty
                                                                ? "opacity-0 pointer-events-none"
                                                                : "text-destructive hover:bg-destructive/10 opacity-100 sm:opacity-0 sm:group-hover:opacity-100"
                                                        }`}
                                                        tabIndex={-1}
                                                    >
                                                        <Trash2 className="h-3.5 w-3.5" />
                                                    </Button>
                                                </div>
                                            </TableCell>
                                        </TableRow>
                                    );
                                })}
                            </TableBody>
                        </Table>
                    </div>
                </CardContent>
            </Card>

            <MovementMaterialDialog
                open={dialogOpen}
                onOpenChange={setDialogOpen}
                rowId={activeRowId}
                activeTab={activeTab}
                selectedJob={selectedJob}
                jobBatchAvailability={jobBatchAvailability}
                fromWarehouseId={fromWarehouseId}
                inventory={inventory}
                itemsLoading={itemsLoading}
                onItemSearch={onItemSearch}
                onItemSelect={(rowId, item, prefill) => { onItemSelect(rowId, item, prefill); openDetailForRow(rowId); }}
                onReturnBatchSelect={(rowId, batch, prefill) => { onReturnBatchSelect(rowId, batch, prefill); openDetailForRow(rowId); }}
                onPurchaseItemsImport={onPurchaseItemsImport}
                onNoteItemsImport={onNoteItemsImport}
            />

            <MovementLineDialog
                open={detailOpen}
                onClose={() => setDetailOpen(false)}
                line={lines.find((l) => l.tempId === detailRowId)}
                activeTab={activeTab}
                selectedJob={selectedJob}
                jobBatchAvailability={jobBatchAvailability}
                onLineChange={onLineChange}
                lines={lines}
                residualByItem={residualByItem}
                originalAdjustSigned={originalAdjustSigned}
                onSplit={onSplit}
                onBack={() => { setDetailOpen(false); openDialogForRow(detailRowId); }}
                onNext={continueWithNextRow}
            />
        </>
    );
}
