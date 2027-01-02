"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { ConfirmDeleteDialog } from "@/components/ui/confirm-delete-dialog"
import { InlineNote } from "@/components/jobs/details/JobDocuments"
import { NotchBack } from "@/components/ui/notch-tabs"
import { RowActionsMenu } from "@/components/ui/row-actions"
import { FloatingAddButton } from "@/components/ui/floating-add-button"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Loader2, Hammer, Pencil, Trash2, Download, Printer, FileSpreadsheet, Plus, X, Info, CalendarDays } from "lucide-react"
import { notify } from "@/lib/notify"
import { useHistoryStep } from "@/hooks/useHistoryStep"
import { jobWorkDocumentsApi, isMissingTable } from "@/lib/services/job-work-documents"
import { corpoCosts, corpoSqm, documentTotals, economiaCalc, fmtEur, fmtNum, parseNum, type WorkDocument, type WorkLine } from "@/lib/lavorazioni/calc"
import { downloadWorkExcel, downloadWorkPdf, printWorkPdf, type WorkExportDoc } from "@/lib/lavorazioni/export"
import { confirmDialog } from "@/components/ui/confirm-host"

interface Props {
    jobId: string
    jobLabel?: string
    // Nome del documento aperto (o null nell'elenco): la striscia con le schede lo mostra al posto delle schede
    onEditingChange?: (name: string | null) => void
}

// Cella di testo: si salva quando si esce dal campo
function TextCell({ value, onCommit, placeholder, className = "" }: { value: string; onCommit: (v: string) => void; placeholder?: string; className?: string }) {
    const [v, setV] = useState(value)
    useEffect(() => setV(value), [value])
    return <Input className={`h-8 text-xs ${className}`} value={v} placeholder={placeholder}
        onChange={e => setV(e.target.value)} onBlur={() => v !== value && onCommit(v)}
        onKeyDown={e => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur() }} />
}

// Cella numerica: mostra il valore (scritto o calcolato); si salva solo se l'utente l'ha cambiato
function NumCell({ value, onCommit, readOnly, placeholder = "", calc, decimals = 2 }: {
    value: number | null; onCommit?: (v: number | null) => void; readOnly?: boolean; placeholder?: string; calc?: boolean; decimals?: number
}) {
    const shown = value == null ? "" : decimals === 2 && calc ? fmtEur(value) : fmtNum(value, decimals)
    const [v, setV] = useState(shown)
    useEffect(() => setV(shown), [shown])
    return <Input className={`h-8 text-xs text-right font-mono ${readOnly || calc ? "bg-slate-50 dark:bg-slate-800/50" : ""}`} inputMode="decimal"
        value={v} placeholder={placeholder} readOnly={readOnly}
        onChange={e => setV(e.target.value)}
        onBlur={() => { if (readOnly || v === shown) return; onCommit?.(parseNum(v)) }}
        onKeyDown={e => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur() }} />
}

const toDay = (iso: string) => {
    const d = new Date(iso)
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

const th = "border-r text-xs font-semibold uppercase tracking-wide text-slate-600 whitespace-nowrap px-2"

export function JobLavorazioniEconomie({ jobId, jobLabel = "", onEditingChange }: Props) {
    const [docs, setDocs] = useState<WorkDocument[]>([])
    const [lines, setLines] = useState<WorkLine[]>([])
    const [loading, setLoading] = useState(true)
    const [missing, setMissing] = useState(false)
    const [exporting, setExporting] = useState(false)
    const [openId, openDoc, closeDoc] = useHistoryStep<string>("magWorkDoc")

    const [createOpen, setCreateOpen] = useState(false)
    const [newName, setNewName] = useState("")
    const [saving, setSaving] = useState(false)
    const [renameTarget, setRenameTarget] = useState<WorkDocument | null>(null)
    const [renameName, setRenameName] = useState("")
    const [deleteTarget, setDeleteTarget] = useState<WorkDocument | null>(null)
    const [dateTarget, setDateTarget] = useState<WorkDocument | null>(null)
    const [dateValue, setDateValue] = useState("")

    const load = useCallback(async () => {
        try {
            setLoading(true)
            const d = await jobWorkDocumentsApi.getByJobId(jobId)
            setDocs(d)
            setLines(await jobWorkDocumentsApi.getLines(d.map(x => x.id)))
            setMissing(false)
        } catch (e) {
            if (isMissingTable(e)) setMissing(true)
            else notify.error("Errore nel caricamento delle lavorazioni")
        } finally { setLoading(false) }
    }, [jobId])
    useEffect(() => { load() }, [load])

    const linesOf = useCallback((docId: string) => lines.filter(l => l.documentId === docId), [lines])
    const exportDocs = (list: WorkDocument[]): WorkExportDoc[] => list.map(doc => ({ doc, lines: linesOf(doc.id) }))

    const runExport = async (list: WorkDocument[], mode: 'pdf' | 'excel' | 'print') => {
        if (list.length === 0) return
        try {
            setExporting(true)
            const ex = exportDocs(list)
            if (mode === 'pdf') await downloadWorkPdf(ex, jobLabel)
            else if (mode === 'excel') await downloadWorkExcel(ex, jobLabel)
            else await printWorkPdf(ex, jobLabel)
        } catch { notify.error("Esportazione non riuscita") }
        finally { setExporting(false) }
    }

    const handleCreate = async () => {
        const name = newName.trim()
        if (!name) return
        try {
            setSaving(true)
            const d = await jobWorkDocumentsApi.create(jobId, name)
            setDocs(p => [d, ...p]); setCreateOpen(false); setNewName(""); openDoc(d.id)
        } catch (e) { notify.error(isMissingTable(e) ? "La tabella non esiste ancora: serve lanciare la migrazione SQL" : "Errore durante la creazione") }
        finally { setSaving(false) }
    }
    const handleRename = async () => {
        if (!renameTarget || !renameName.trim()) return
        try {
            const u = await jobWorkDocumentsApi.rename(renameTarget.id, renameName.trim())
            setDocs(p => p.map(d => d.id === u.id ? u : d)); setRenameTarget(null)
        } catch { notify.error("Errore durante il salvataggio") }
    }
    const saveDate = async (d: WorkDocument, day: string) => {
        if (!day || day === toDay(d.createdAt)) return
        try {
            const u = await jobWorkDocumentsApi.setDate(d.id, day)
            setDocs(p => p.map(x => x.id === u.id ? u : x))
        } catch { notify.error("Errore durante il salvataggio della data") }
    }
    const saveNote = async (d: WorkDocument, note: string) => {
        if (note === (d.note ?? "")) return
        try {
            const u = await jobWorkDocumentsApi.setNote(d.id, note)
            setDocs(p => p.map(x => x.id === u.id ? u : x))
        } catch { notify.error("Errore durante il salvataggio della nota") }
    }
    const handleDelete = async () => {
        if (!deleteTarget) return
        try {
            await jobWorkDocumentsApi.delete(deleteTarget.id)
            setDocs(p => p.filter(d => d.id !== deleteTarget.id)); setLines(p => p.filter(l => l.documentId !== deleteTarget.id))
            notify.success("Documento eliminato")
        } catch { notify.error("Errore durante l'eliminazione") }
        finally { setDeleteTarget(null) }
    }

    // ── righe ──
    const addLine = async (docId: string, kind: 'corpo' | 'economia') => {
        try {
            const order = linesOf(docId).filter(l => l.kind === kind).length
            const l = await jobWorkDocumentsApi.addLine(docId, kind, order)
            setLines(p => [...p, l])
        } catch { notify.error("Errore durante l'aggiunta della riga") }
    }
    const patchLine = async (l: WorkLine, fields: Partial<WorkLine>) => {
        setLines(p => p.map(x => x.id === l.id ? { ...x, ...fields } : x))
        try { await jobWorkDocumentsApi.updateLine(l.id, fields); void jobWorkDocumentsApi.touch(l.documentId) }
        catch { notify.error("Errore durante il salvataggio della riga"); load() }
    }
    const removeLine = async (l: WorkLine) => {
        if (!await confirmDialog("Eliminare questa riga?")) return
        setLines(p => p.filter(x => x.id !== l.id))
        try { await jobWorkDocumentsApi.deleteLine(l.id) } catch { notify.error("Errore durante l'eliminazione della riga"); load() }
    }

    const openName = openId ? (docs.find(d => d.id === openId)?.name ?? "") : null
    useEffect(() => { onEditingChange?.(openName) }, [openName]) // eslint-disable-line react-hooks/exhaustive-deps
    useEffect(() => () => { onEditingChange?.(null) }, []) // eslint-disable-line react-hooks/exhaustive-deps

    const totalsAll = useMemo(() => documentTotals(lines), [lines])

    if (loading) return <div className="flex justify-center py-12"><Loader2 className="h-8 w-8 animate-spin text-blue-600" /></div>

    if (missing) return (
        <p className="flex items-start gap-2 text-sm text-amber-800 bg-amber-50 dark:bg-amber-950/30 dark:text-amber-300 rounded-md p-4">
            <Info className="h-4 w-4 mt-0.5 shrink-0" />
            Questa scheda non è ancora attiva: manca un aggiornamento del database. Avvisa un Admin.
        </p>
    )

    // ── Documento aperto ──
    const doc = openId ? docs.find(d => d.id === openId) : undefined
    if (openId && doc) {
        const dl = linesOf(doc.id)
        const corpo = dl.filter(l => l.kind === 'corpo')
        const eco = dl.filter(l => l.kind === 'economia')
        const t = documentTotals(dl)
        return (
            <div className="space-y-5">
                <NotchBack onClick={closeDoc}>Torna ai documenti</NotchBack>
                <div className="flex flex-wrap items-center justify-end gap-2">
                    <Button variant="outline" size="sm" disabled={exporting} onClick={() => runExport([doc], 'pdf')}><Download className="h-4 w-4 mr-1" />PDF</Button>
                    <Button variant="outline" size="sm" disabled={exporting} onClick={() => runExport([doc], 'excel')}><FileSpreadsheet className="h-4 w-4 mr-1" />Excel</Button>
                    <Button variant="outline" size="sm" disabled={exporting} onClick={() => runExport([doc], 'print')}><Printer className="h-4 w-4 mr-1" />Stampa</Button>
                </div>

                {corpo.length === 0 && eco.length === 0 && (
                    <p className="text-sm text-slate-400 text-center py-10">Documento vuoto. Usa il pulsante blu + in basso a destra per aggiungere una riga di lavorazione (a corpo) o di economia (a ore).</p>
                )}

                {corpo.length > 0 && <section className="space-y-2">
                    <h4 className="text-sm font-semibold">Lavorazioni a corpo</h4>
                    <p className="text-xs text-slate-500">Scrivi base e altezza e i mq si calcolano da soli; oppure scrivi direttamente i mq. Del costo scrivi solo uno dei due (unitario o totale): l&apos;altro si calcola. Se la quantità è vuota vale 1.</p>
                    <div className="overflow-x-auto">
                        <Table className="border-collapse min-w-[56rem]">
                            <TableHeader><TableRow className="bg-slate-100 hover:bg-slate-100 dark:bg-muted">
                                <TableHead className={`${th} w-[28%]`}>Descrizione</TableHead>
                                <TableHead className={`${th} text-right`}>Base (m)</TableHead>
                                <TableHead className={`${th} text-right`}>Altezza (m)</TableHead>
                                <TableHead className={`${th} text-right`}>mq</TableHead>
                                <TableHead className={`${th} text-right`}>Quantità</TableHead>
                                <TableHead className={`${th} text-right`}>Costo unitario €</TableHead>
                                <TableHead className={`${th} text-right`}>Costo totale €</TableHead>
                                <TableHead className="w-10" />
                            </TableRow></TableHeader>
                            <TableBody>
                                                {corpo.map(l => {
                                    const c = corpoCosts(l)
                                    const hasBH = l.base != null && l.height != null
                                    return (
                                        <TableRow key={l.id}>
                                            <TableCell className="border-r p-1"><TextCell value={l.description} placeholder="Es. Parete REI 120 piano terra" onCommit={v => patchLine(l, { description: v })} /></TableCell>
                                            <TableCell className="border-r p-1"><NumCell value={l.base} onCommit={v => patchLine(l, { base: v, ...(v != null && l.height != null ? { sqm: null } : {}) })} /></TableCell>
                                            <TableCell className="border-r p-1"><NumCell value={l.height} onCommit={v => patchLine(l, { height: v, ...(v != null && l.base != null ? { sqm: null } : {}) })} /></TableCell>
                                            <TableCell className="border-r p-1"><NumCell value={corpoSqm(l)} calc={hasBH} readOnly={hasBH} onCommit={v => patchLine(l, { sqm: v })} /></TableCell>
                                            <TableCell className="border-r p-1"><NumCell value={l.quantity} placeholder="1" onCommit={v => patchLine(l, { quantity: v })} /></TableCell>
                                            <TableCell className="border-r p-1"><NumCell value={c.unit} calc={l.costMode === 'total'} onCommit={v => patchLine(l, { unitCost: v, totalCost: null, costMode: 'unit' })} /></TableCell>
                                            <TableCell className="border-r p-1"><NumCell value={c.total} calc={l.costMode !== 'total'} onCommit={v => patchLine(l, { totalCost: v, unitCost: null, costMode: 'total' })} /></TableCell>
                                            <TableCell className="p-1"><button aria-label="Elimina riga" className="p-1 text-slate-400 hover:text-red-600" onClick={() => removeLine(l)}><X className="h-4 w-4" /></button></TableCell>
                                        </TableRow>
                                    )
                                })}
                            </TableBody>
                        </Table>
                    </div>
                    <p className="text-right text-sm font-semibold">Totale a corpo: € {fmtEur(t.corpo)}</p>
                </section>}

                {eco.length > 0 && <section className="space-y-2">
                    <h4 className="text-sm font-semibold">Lavorazioni in economia</h4>
                    <p className="text-xs text-slate-500">Le ore totali sono persone × ore per persona; il costo totale è ore totali × costo orario.</p>
                    <div className="overflow-x-auto">
                        <Table className="border-collapse min-w-[44rem]">
                            <TableHeader><TableRow className="bg-slate-100 hover:bg-slate-100 dark:bg-muted">
                                <TableHead className={`${th} w-[34%]`}>Descrizione</TableHead>
                                <TableHead className={`${th} text-right`}>Ore per persona</TableHead>
                                <TableHead className={`${th} text-right`}>Persone</TableHead>
                                <TableHead className={`${th} text-right`}>Ore totali</TableHead>
                                <TableHead className={`${th} text-right`}>Costo orario €</TableHead>
                                <TableHead className={`${th} text-right`}>Costo totale €</TableHead>
                                <TableHead className="w-10" />
                            </TableRow></TableHeader>
                            <TableBody>
                                {eco.map(l => {
                                    const e = economiaCalc(l)
                                    return (
                                        <TableRow key={l.id}>
                                            <TableCell className="border-r p-1"><TextCell value={l.description} placeholder="Es. Sistemazione impianto a fine lavori" onCommit={v => patchLine(l, { description: v })} /></TableCell>
                                            <TableCell className="border-r p-1"><NumCell value={l.hoursEach} onCommit={v => patchLine(l, { hoursEach: v })} /></TableCell>
                                            <TableCell className="border-r p-1"><NumCell value={l.persons} onCommit={v => patchLine(l, { persons: v })} /></TableCell>
                                            <TableCell className="border-r p-1"><NumCell value={e.totalHours} readOnly calc /></TableCell>
                                            <TableCell className="border-r p-1"><NumCell value={l.hourlyRate} onCommit={v => patchLine(l, { hourlyRate: v })} /></TableCell>
                                            <TableCell className="border-r p-1"><NumCell value={e.total} readOnly calc /></TableCell>
                                            <TableCell className="p-1"><button aria-label="Elimina riga" className="p-1 text-slate-400 hover:text-red-600" onClick={() => removeLine(l)}><X className="h-4 w-4" /></button></TableCell>
                                        </TableRow>
                                    )
                                })}
                            </TableBody>
                        </Table>
                    </div>
                    <p className="text-right text-sm font-semibold">Totale in economia: {fmtNum(t.economiaHours)} ore · € {fmtEur(t.economia)}</p>
                </section>}

                <FloatingAddButton label="Aggiungi riga" actions={[
                    { label: "Riga lavorazione (a corpo)", onClick: () => addLine(doc.id, 'corpo') },
                    { label: "Riga economia (a ore)", onClick: () => addLine(doc.id, 'economia') },
                ]} />

                {dl.length > 0 && <div className="rounded-md bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 p-3 flex items-center justify-between">
                    <span className="font-bold text-blue-800 dark:text-blue-200">TOTALE DOCUMENTO</span>
                    <span className="font-bold font-mono text-blue-700 dark:text-blue-300">€ {fmtEur(t.total)}</span>
                </div>}
            </div>
        )
    }

    // ── Elenco documenti ──
    return (
        <div className="space-y-4">
            {docs.length > 0 && (
                <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm text-slate-500 mr-1">Tutti i documenti insieme:</span>
                    <Button variant="outline" size="sm" disabled={exporting} onClick={() => runExport(docs, 'pdf')}><Download className="h-4 w-4 mr-1" />PDF</Button>
                    <Button variant="outline" size="sm" disabled={exporting} onClick={() => runExport(docs, 'excel')}><FileSpreadsheet className="h-4 w-4 mr-1" />Excel</Button>
                    <Button variant="outline" size="sm" disabled={exporting} onClick={() => runExport(docs, 'print')}><Printer className="h-4 w-4 mr-1" />Stampa</Button>
                    <span className="ml-auto text-sm font-semibold">Totale generale: € {fmtEur(totalsAll.total)}</span>
                </div>
            )}
            {docs.length === 0 ? (
                <div className="text-center py-12 space-y-3">
                    <p className="text-sm text-slate-400">Nessun documento. Crea il primo per fare il resoconto di lavorazioni a corpo e in economia.</p>
                    <Button onClick={() => setCreateOpen(true)}><Plus className="h-4 w-4 mr-1" />Nuovo documento</Button>
                </div>
            ) : (
                <Table className="border-collapse">
                    <TableHeader><TableRow className="bg-slate-100 hover:bg-slate-100 dark:bg-muted">
                        <TableHead className={`${th} w-1/3`}>Titolo</TableHead>
                        <TableHead className={th}>Note</TableHead>
                        <TableHead className={`${th} w-44`}>Data</TableHead>
                        <TableHead className={`${th} w-32 text-right`}>Totale €</TableHead>
                        <TableHead className="w-[4.5rem]" />
                    </TableRow></TableHeader>
                    <TableBody>
                        {docs.map(d => (
                            <TableRow key={d.id} className="cursor-pointer" onClick={() => openDoc(d.id)}>
                                <TableCell className="border-r py-2"><span className="flex items-center gap-2 font-medium"><Hammer className="h-4 w-4 shrink-0 text-amber-600" />{d.name}</span></TableCell>
                                <TableCell className="border-r py-1" onClick={e => e.stopPropagation()}><InlineNote value={d.note ?? ""} onSave={n => saveNote(d, n)} /></TableCell>
                                <TableCell className="border-r py-1" onClick={e => e.stopPropagation()}>
                                    <Input type="date" className="h-8 w-40 text-sm" aria-label="Data del documento" value={toDay(d.createdAt)} onChange={e => saveDate(d, e.target.value)} />
                                </TableCell>
                                <TableCell className="border-r py-2 text-right font-mono text-sm">{fmtEur(documentTotals(linesOf(d.id)).total)}</TableCell>
                                <TableCell className="py-2" onClick={e => e.stopPropagation()}>
                                    <div className="flex justify-end">
                                        <RowActionsMenu ariaLabel="Azioni documento" items={[
                                            { label: "Apri", icon: <Hammer />, onClick: () => openDoc(d.id) },
                                            { label: "Scarica PDF", icon: <Download />, disabled: exporting, onClick: () => runExport([d], 'pdf') },
                                            { label: "Scarica Excel", icon: <FileSpreadsheet />, disabled: exporting, onClick: () => runExport([d], 'excel') },
                                            { label: "Stampa", icon: <Printer />, disabled: exporting, onClick: () => runExport([d], 'print') },
                                            { label: "Cambia data", icon: <CalendarDays />, onClick: () => { setDateTarget(d); setDateValue(toDay(d.createdAt)) } },
                                            { label: "Rinomina", icon: <Pencil />, onClick: () => { setRenameTarget(d); setRenameName(d.name) } },
                                            { label: "Elimina", icon: <Trash2 />, danger: true, onClick: () => setDeleteTarget(d) },
                                        ]} />
                                    </div>
                                </TableCell>
                            </TableRow>
                        ))}
                    </TableBody>
                </Table>
            )}

            <FloatingAddButton onClick={() => setCreateOpen(true)} label="Nuovo documento" />

            <Dialog open={createOpen} onOpenChange={setCreateOpen}>
                <DialogContent>
                    <DialogHeader><DialogTitle>Nuovo documento</DialogTitle></DialogHeader>
                    <div className="space-y-1 py-2">
                        <label className="text-sm font-medium">Titolo *</label>
                        <Input autoFocus value={newName} onChange={e => setNewName(e.target.value)} onKeyDown={e => e.key === 'Enter' && handleCreate()} placeholder="Es. Lavorazioni di dicembre, Variante piano terra…" />
                    </div>
                    <DialogFooter>
                        <Button variant="outline" onClick={() => setCreateOpen(false)}>Annulla</Button>
                        <Button onClick={handleCreate} disabled={!newName.trim() || saving}>{saving && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}Crea</Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            <Dialog open={!!renameTarget} onOpenChange={o => !o && setRenameTarget(null)}>
                <DialogContent>
                    <DialogHeader><DialogTitle>Rinomina documento</DialogTitle></DialogHeader>
                    <div className="py-2"><Input autoFocus value={renameName} onChange={e => setRenameName(e.target.value)} onKeyDown={e => e.key === 'Enter' && handleRename()} /></div>
                    <DialogFooter>
                        <Button variant="outline" onClick={() => setRenameTarget(null)}>Annulla</Button>
                        <Button onClick={handleRename} disabled={!renameName.trim()}>Salva</Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            <Dialog open={!!dateTarget} onOpenChange={o => !o && setDateTarget(null)}>
                <DialogContent>
                    <DialogHeader><DialogTitle>Cambia data</DialogTitle></DialogHeader>
                    <div className="space-y-1 py-2">
                        <p className="text-xs text-slate-500">Di default è il giorno di creazione: puoi segnare una data specifica.</p>
                        <Input type="date" autoFocus value={dateValue} onChange={e => setDateValue(e.target.value)} />
                    </div>
                    <DialogFooter>
                        <Button variant="outline" onClick={() => setDateTarget(null)}>Annulla</Button>
                        <Button disabled={!dateValue} onClick={() => { if (dateTarget) void saveDate(dateTarget, dateValue); setDateTarget(null) }}>Salva</Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            <ConfirmDeleteDialog open={!!deleteTarget} onOpenChange={o => !o && setDeleteTarget(null)} title="Elimina documento"
                description={`Eliminare il documento "${deleteTarget?.name}" con tutte le sue righe? L'azione è irreversibile.`} onConfirm={handleDelete} />
        </div>
    )
}
