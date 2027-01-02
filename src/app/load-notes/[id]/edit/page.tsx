"use client"

import { useState, useEffect, useCallback } from "react";
import { useParams, useRouter } from "next/navigation";
import DashboardLayout from "@/components/layout/DashboardLayout";
import { Button } from "@/components/ui/button";
import { NotchTabs, NotchActions, NotchButton } from "@/components/ui/notch-tabs";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { ArrowLeft, Save, Search, Loader2, X, Trash, Lock } from "lucide-react";
import Link from "next/link";
import { Label } from "@/components/ui/label";
import { Table, TableHeader, TableRow, TableHead, TableBody, TableCell } from "@/components/ui/table";
import { toast } from "sonner";
import { loadNotesService } from "@/lib/services/load-notes";
import { NoteLineDialog, NoteLineResult } from "@/components/load-notes/NoteLineDialog";
import { applyNoteLine } from "@/lib/utils/note-lines";
import { JobSelectorDialog } from "@/components/jobs/JobSelectorDialog";
import { inventoryApi, jobsApi, InventoryItem, Job } from "@/lib/api";
import { FieldTip } from "@/components/ui/field-tip";
import { BlockBrowserBack } from "@/components/BlockBrowserBack";
import { confirmDialog } from "@/components/ui/confirm-host";

interface NoteLine {
    tempId: string;
    itemId: string;
    itemName: string;
    itemModel?: string;
    itemCode?: string;
    pieces: string;
    quantity: string;
    coefficient: number;
    unit: string;
    isChecked?: boolean;
    // Id della riga già salvata (le righe nuove non ce l'hanno)
    itemRowId?: string;
}

const emptyLine = (): NoteLine => ({
    tempId: Math.random().toString(36).substr(2, 9),
    itemId: "",
    itemName: "",
    pieces: "",
    quantity: "",
    coefficient: 1,
    unit: "PZ",
    isChecked: false,
});

const ensureTrailingEmpty = (lines: NoteLine[]): NoteLine[] => {
    const last = lines[lines.length - 1];
    if (!last || last.itemId || last.pieces || last.quantity) {
        return [...lines, emptyLine()];
    }
    return lines;
};

export default function EditLoadNotePage() {
    const params = useParams();
    const router = useRouter();
    const noteId = params.id as string;

    const [isLoading, setIsLoading] = useState(false);
    const [initialLoading, setInitialLoading] = useState(true);
    const [itemsLoading, setItemsLoading] = useState(false);
    const [jobsLoading, setJobsLoading] = useState(false);

    const [inventory, setInventory] = useState<InventoryItem[]>([]);
    const [jobs, setJobs] = useState<Job[]>([]);

    const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
    const [noteType, setNoteType] = useState<'uscita' | 'reso'>('uscita');
    const [selectedJob, setSelectedJob] = useState<Job | null>(null);
    const [notes, setNotes] = useState("");

    const [lines, setLines] = useState<NoteLine[]>([emptyLine()]);

    const [isJobSelectorOpen, setIsJobSelectorOpen] = useState(false);
    const [isItemSelectorOpen, setIsItemSelectorOpen] = useState(false);
    const [openItemSelectorForRowId, setOpenItemSelectorForRowId] = useState<string | null>(null);
    const [continueAfterAdd, setContinueAfterAdd] = useState(false);

    const isValid = selectedJob || notes.trim().length > 0;

    useEffect(() => {
        loadData();
    }, [noteId]);

    const loadData = async () => {
        try {
            setInitialLoading(true);

            const noteData = await loadNotesService.getById(noteId);
            if (noteData) {
                setDate(noteData.date);
                setNoteType(noteData.noteType);
                setNotes(noteData.notes || "");

                const existingLines: NoteLine[] = noteData.items.map(item => ({
                    tempId: item.id,
                    itemId: item.inventoryId,
                    itemName: item.inventoryName,
                    itemModel: item.inventoryModel,
                    itemCode: item.inventoryCode,
                    pieces: (item.pieces || item.quantity).toString(),
                    quantity: item.quantity.toString(),
                    coefficient: item.coefficient || 1,
                    unit: item.inventoryUnit || "PZ",
                    isChecked: item.isChecked,
                    itemRowId: item.id,
                }));
                // Always end with an empty row
                setLines([...existingLines, emptyLine()]);

                if (noteData.jobId) {
                    setSelectedJob({
                        id: noteData.jobId,
                        code: noteData.jobCode || "",
                        name: noteData.jobDescription || ""
                    } as Job);
                }
            }

            const [inventoryData, jobsData] = await Promise.all([
                inventoryApi.getPaginated({ page: 1, limit: 50 }),
                jobsApi.getPaginated({ page: 1, limit: 50, status: 'active' })
            ]);
            setInventory(inventoryData.items);
            setJobs(jobsData.data);
        } catch (error) {
            console.error("Failed to load data", error);
            toast.error("Errore nel caricamento della nota");
        } finally {
            setInitialLoading(false);
        }
    };

    const handleItemSearch = useCallback(async (term: string) => {
        setItemsLoading(true);
        try {
            const { items } = await inventoryApi.getPaginated({ page: 1, limit: 50, search: term });
            setInventory(items);
        } catch (error) {
            console.error("Failed to search items", error);
            toast.error("Errore nella ricerca dei materiali. Riprova.");
        } finally {
            setItemsLoading(false);
        }
    }, []);

    const handleJobSearch = useCallback(async (term: string) => {
        setJobsLoading(true);
        try {
            const { data } = await jobsApi.getPaginated({ page: 1, limit: 50, search: term, status: 'active' });
            setJobs(data);
        } catch (error) {
            console.error("Failed to search jobs", error);
            toast.error("Errore nella ricerca delle commesse. Riprova.");
        } finally {
            setJobsLoading(false);
        }
    }, []);

    const openItemSelector = (rowId: string) => {
        // Le righe spuntate sono già state registrate in un movimento: non si toccano
        if (lines.find(l => l.tempId === rowId)?.isChecked) return;
        setOpenItemSelectorForRowId(rowId);
        setIsItemSelectorOpen(true);
    };

    // Riga confermata dal modale (materiale, pezzi e quantità)
    const handleLineConfirm = ({ item, pieces, quantity }: NoteLineResult, next: boolean) => {
        if (!openItemSelectorForRowId) return;
        // Materiale già nella nota: la quantità si somma alla riga esistente (niente doppioni)
        const { lines: applied, merged } = applyNoteLine(
            lines, openItemSelectorForRowId, item.id,
            line => ({
                ...line,
                itemId: item.id,
                itemName: item.name,
                itemModel: item.model,
                itemCode: item.code,
                coefficient: item.coefficient ? Number(item.coefficient) : 1,
                unit: item.unit || 'PZ',
                pieces,
                quantity,
            }),
            pieces, quantity,
        );
        setLines(ensureTrailingEmpty(applied));
        if (merged) toast.info(`"${item.name}" era già nella nota: quantità sommata alla riga esistente.`);
        setOpenItemSelectorForRowId(null);
        setIsItemSelectorOpen(false);
        if (next) setContinueAfterAdd(true);
    };

    // Con «Aggiungi e continua» il modale si riapre sulla riga vuota successiva
    useEffect(() => {
        if (!continueAfterAdd) return;
        const last = lines[lines.length - 1];
        if (last && !last.itemId) {
            setContinueAfterAdd(false);
            setOpenItemSelectorForRowId(last.tempId);
            setIsItemSelectorOpen(true);
        }
    }, [continueAfterAdd, lines]);

    const handleJobSelect = (job: Job) => {
        setSelectedJob(job);
        setIsJobSelectorOpen(false);
    };

    const handleLinePiecesChange = (tempId: string, piecesStr: string) => {
        setLines(prev => {
            const updated = prev.map(line => {
                if (line.tempId !== tempId) return line;
                const pieces = parseFloat(piecesStr);
                const quantity = !isNaN(pieces)
                    ? (pieces * line.coefficient).toFixed(2)
                    : line.quantity;
                return { ...line, pieces: piecesStr, quantity };
            });
            return ensureTrailingEmpty(updated);
        });
    };

    const handleLineQuantityChange = (tempId: string, quantityStr: string) => {
        setLines(prev => {
            const updated = prev.map(line => {
                if (line.tempId !== tempId) return line;
                const quantity = parseFloat(quantityStr);
                let piecesStr = line.pieces;
                if (!isNaN(quantity)) {
                    piecesStr = line.coefficient !== 1
                        ? (quantity / line.coefficient).toFixed(2)
                        : quantity.toString();
                }
                return { ...line, quantity: quantityStr, pieces: piecesStr };
            });
            return ensureTrailingEmpty(updated);
        });
    };

    const removeLine = (tempId: string) => {
        setLines(prev => {
            if (prev.find(l => l.tempId === tempId)?.isChecked) return prev;
            if (prev.length === 1) return [emptyLine()];
            const updated = prev.filter(l => l.tempId !== tempId);
            return ensureTrailingEmpty(updated);
        });
    };

    const handleSave = async () => {
        if (!isValid) {
            toast.error("Devi selezionare una commessa o inserire delle note.");
            return;
        }

        const validLines = lines.filter(l => l.itemId && l.quantity);
        setIsLoading(true);
        try {
            await loadNotesService.update(noteId, {
                date,
                jobId: selectedJob?.id,
                notes,
                items: validLines.map(l => ({
                    inventoryId: l.itemId,
                    quantity: parseFloat(l.quantity),
                    pieces: parseFloat(l.pieces) || parseFloat(l.quantity),
                    coefficient: l.coefficient,
                    isChecked: l.isChecked,
                    id: l.itemRowId
                }))
            });

            toast.success("Nota aggiornata con successo");
            router.push(`/load-notes/${noteId}`);
        } catch (error) {
            toast.error("Errore durante il salvataggio");
        } finally {
            setIsLoading(false);
        }
    };

    if (initialLoading) {
        return (
            <DashboardLayout>
                <div className="flex justify-center items-center h-full">
                    <Loader2 className="h-8 w-8 animate-spin text-primary" />
                </div>
            </DashboardLayout>
        );
    }

    return (
        <DashboardLayout>
          <BlockBrowserBack />
            <div className="w-full pb-10">
                <div className="mb-6 space-y-2">
                    <Link href={`/load-notes/${noteId}`} className="inline-flex items-center text-sm text-muted-foreground hover:text-foreground">
                        <ArrowLeft className="h-4 w-4 mr-1" />
                        Torna al Dettaglio
                    </Link>
                    <NotchTabs title="Modifica Nota di Carico">
                        <NotchActions>
                            <Link href={`/load-notes/${noteId}`}><NotchButton type="button">Annulla</NotchButton></Link>
                            <NotchButton type="button" onClick={handleSave} disabled={!isValid || isLoading} className="border-blue-700 bg-blue-600 text-white hover:bg-blue-700 hover:text-white [&_svg]:text-white">
                                {isLoading ? <Loader2 className="animate-spin" /> : <Save />} Salva
                            </NotchButton>
                        </NotchActions>
                    </NotchTabs>
                </div>

                <div className="space-y-6">
                    {/* Dettagli generali */}
                    <Card>
                        <CardHeader>
                            <CardTitle>Dettagli Generali</CardTitle>
                        </CardHeader>
                        <CardContent className="grid grid-cols-1 md:grid-cols-3 gap-4">
                            <div className="space-y-2">
                                <Label>Data</Label>
                                <Input
                                    type="date"
                                    value={date}
                                    onChange={e => setDate(e.target.value)}
                                />
                            </div>

                            <div className="space-y-2">
                                <Label className="flex items-center">
                                    Commessa {!notes && <span className="text-destructive text-xs">*</span>}
                                    <FieldTip text="Basta compilare Commessa o Note, non servono entrambi." />
                                </Label>
                                <div
                                    className="flex items-center justify-between border rounded-md px-3 py-2 cursor-pointer hover:bg-muted h-10"
                                    onClick={() => setIsJobSelectorOpen(true)}
                                >
                                    {selectedJob ? (
                                        <div className="flex flex-col overflow-hidden flex-1">
                                            <span className="font-medium text-sm truncate">{selectedJob.code}</span>
                                            <span className="text-[10px] text-muted-foreground truncate">{selectedJob.name}</span>
                                        </div>
                                    ) : (
                                        <span className="text-sm text-muted-foreground">Seleziona commessa...</span>
                                    )}
                                    {selectedJob ? (
                                        <X
                                            className="h-4 w-4 text-muted-foreground hover:text-destructive flex-shrink-0"
                                            onClick={(e) => { e.stopPropagation(); setSelectedJob(null); }}
                                        />
                                    ) : (
                                        <Search className="h-4 w-4 text-muted-foreground flex-shrink-0" />
                                    )}
                                </div>
                            </div>

                            <div className="space-y-2 md:col-span-3">
                                <Label>Note / Appunti {!selectedJob && <span className="text-destructive text-xs">*</span>}</Label>
                                <Textarea
                                    placeholder="Note libere..."
                                    className="h-24 resize-none"
                                    value={notes}
                                    onChange={e => setNotes(e.target.value)}
                                />
                                {!isValid && (
                                    <p className="text-[10px] text-destructive">
                                        * Compila almeno una Commessa o le Note
                                    </p>
                                )}
                            </div>
                        </CardContent>
                    </Card>

                    {/* Lista Materiali */}
                    <Card>
                        <CardHeader>
                            <CardTitle>Lista Materiali</CardTitle>
                            <CardDescription>Clicca su una riga per selezionare il materiale, poi inserisci pezzi o quantità</CardDescription>
                        </CardHeader>
                        <CardContent className="p-0 sm:p-6 sm:pt-0">
                            <div className="overflow-x-auto">
                                <Table>
                                    <TableHeader>
                                        <TableRow>
                                            <TableHead>Materiale</TableHead>
                                            <TableHead className="w-[90px] text-center">
                                                <span className="inline-flex items-center justify-center w-full">
                                                    Pezzi
                                                    <FieldTip text="Collegato alla Quantità dal coefficiente dell'articolo: modificando uno dei due campi, l'altro si ricalcola automaticamente." />
                                                </span>
                                            </TableHead>
                                            <TableHead className="w-[110px] text-center">Quantità</TableHead>
                                            <TableHead className="w-[44px]"></TableHead>
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                        {lines.map((line, index) => {
                                            const isLast = index === lines.length - 1;
                                            return (
                                                <TableRow key={line.tempId} className={`group ${line.isChecked ? "bg-muted/40" : ""}`}>
                                                    {/* Materiale */}
                                                    <TableCell
                                                        className={`select-none py-2 ${line.isChecked ? "cursor-not-allowed" : "cursor-pointer"}`}
                                                        onClick={() => openItemSelector(line.tempId)}
                                                    >
                                                        {line.itemId ? (
                                                            <div className="space-y-0.5">
                                                                <div className="font-mono text-[10px] text-muted-foreground leading-none">{line.itemCode}</div>
                                                                <div className="font-medium text-sm leading-tight">{line.itemName}</div>
                                                                {line.itemModel && (
                                                                    <div className="text-xs text-muted-foreground leading-none">{line.itemModel}</div>
                                                                )}
                                                            </div>
                                                        ) : (
                                                            <div className="flex items-center gap-2 text-muted-foreground py-1">
                                                                <Search className="h-4 w-4 shrink-0" />
                                                                <span className="text-sm">Cerca materiale...</span>
                                                            </div>
                                                        )}
                                                    </TableCell>

                                                    {/* Pezzi */}
                                                    <TableCell className="py-2 px-1">
                                                        <Input
                                                            type="number"
                                                            inputMode="decimal"
                                                            min="0"
                                                            step="0.01"
                                                            value={line.pieces}
                                                            onChange={e => handleLinePiecesChange(line.tempId, e.target.value)}
                                                            placeholder="0"
                                                            className="h-9 text-center px-1"
                                                            disabled={!line.itemId || line.isChecked}
                                                        />
                                                    </TableCell>

                                                    {/* Quantità */}
                                                    <TableCell className="py-2 px-1">
                                                        <div className="flex items-center gap-1">
                                                            <Input
                                                                type="number"
                                                                inputMode="decimal"
                                                                min="0"
                                                                step="0.01"
                                                                value={line.quantity}
                                                                onChange={e => handleLineQuantityChange(line.tempId, e.target.value)}
                                                                placeholder="0.00"
                                                                className="h-9 text-center px-1"
                                                                disabled={!line.itemId || line.isChecked}
                                                            />
                                                            <span className="text-[10px] text-muted-foreground shrink-0 hidden sm:block">{line.unit}</span>
                                                        </div>
                                                    </TableCell>

                                                    {/* Elimina */}
                                                    <TableCell className="py-2 px-1">
                                                        {line.isChecked ? (
                                                            <span title="Riga spuntata: già registrata, non si può modificare. Per cambiarla togli prima la spunta dal dettaglio della nota." className="flex h-8 w-8 items-center justify-center text-muted-foreground">
                                                                <Lock className="h-4 w-4" />
                                                            </span>
                                                        ) : (
                                                        <Button
                                                            variant="ghost"
                                                            size="icon"
                                                            onClick={async () => { if (line.itemId && !await confirmDialog("Togliere questa riga?")) return; removeLine(line.tempId) }}
                                                            className={`h-8 w-8 transition-opacity ${isLast && !line.itemId ? 'opacity-0 pointer-events-none' : 'text-destructive hover:bg-destructive/10 opacity-100 sm:opacity-0 sm:group-hover:opacity-100'}`}
                                                            tabIndex={-1}
                                                        >
                                                            <Trash className="h-4 w-4" />
                                                        </Button>
                                                        )}
                                                    </TableCell>
                                                </TableRow>
                                            );
                                        })}
                                    </TableBody>
                                </Table>
                            </div>
                        </CardContent>
                    </Card>
                </div>
            </div>

            <NoteLineDialog
                open={isItemSelectorOpen}
                onClose={() => { setIsItemSelectorOpen(false); setOpenItemSelectorForRowId(null); }}
                items={inventory}
                onSearch={handleItemSearch}
                loading={itemsLoading}
                onConfirm={handleLineConfirm}
            />

            <JobSelectorDialog
                open={isJobSelectorOpen}
                onOpenChange={setIsJobSelectorOpen}
                onSelect={handleJobSelect}
                jobs={jobs}
                onSearch={handleJobSearch}
                loading={jobsLoading}
            />
        </DashboardLayout>
    );
}
