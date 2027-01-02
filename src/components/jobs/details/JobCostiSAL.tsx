"use client"

import { useState, useEffect, useMemo, useRef, Fragment } from "react"
import Link from "next/link"
import { Card, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Badge } from "@/components/ui/badge"
import { Checkbox } from "@/components/ui/checkbox"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog"
import { ConfirmDeleteDialog } from "@/components/ui/confirm-delete-dialog"
import { todayIso } from "@/lib/utils/local-date"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { Loader2, Tag, X, Clock, ChevronDown, ChevronRight, PlusCircle, Settings, Users, Package, Euro, ReceiptText, Download, Paperclip, ExternalLink, Pencil } from "lucide-react"
import { useIsMobile } from "@/hooks/use-mobile"
import { purchasesApi, attendanceApi, correctionsApi, Movement, Purchase } from "@/lib/api"
import { salApi, salCostsApi, salNamesApi, SalItem, SalCost, WorkerHoursSalData } from "@/lib/services/sal"
import { loadJobPriceMap } from "@/lib/services/job-price-lookup"
import { purchaseAuditApi } from "@/lib/services/purchase-audit"
import { movementUnitPrice } from "@/lib/utils/job-prices"
import { createClient } from "@/lib/supabase/client"
import { notify } from "@/lib/notify"
import * as XLSX from "xlsx-js-style"
import { useBatchUpload } from "@/hooks/useBatchUpload"
import { UploadStatusBar } from "@/components/ui/upload-status-row"
import { formatNumber } from "@/lib/utils/format"
import { FloatingAddButton } from "@/components/ui/floating-add-button"
import { NotchTabs, NotchActions, NotchButton, NotchStat } from "@/components/ui/notch-tabs"
import { confirmDialog } from "@/components/ui/confirm-host"

interface JobCostiSALProps {
    jobId: string
    jobCode?: string
    jobName?: string
    materialCost: number
    movements: Movement[]
}

type SalRowKind = 'exit' | 'entry' | 'ddt'

interface SalRow {
    id: string
    type: 'movement' | 'purchase'   // used for SAL tagging API
    kind: SalRowKind                 // used for badge display
    date: string
    description: string
    detail?: string
    pieces?: number   // signed: positive = uscita, negative = reso/rientro
    unit?: string
    amount: number
    salNames: string[]
    isFictitious?: boolean
    // For exit child rows: DDT/fornitore di provenienza del materiale
    purchaseId?: string
    purchaseRef?: string    // DDT number (e.g. "DDT-123")
    supplierName?: string
}

interface MaterialGroup {
    groupId: string
    kind: SalRowKind
    date: string
    description: string
    detail?: string
    totalAmount: number
    totalPieces?: number
    children: SalRow[]
    linkHref?: string    // internal route to navigate to (load-note or purchase); opens in same tab on mobile, new tab on desktop
    isSale?: boolean     // bolla di vendita: logica delle uscite, ma etichetta «Vendita»
}

interface WorkerCostRow {
    workerId: string
    workerName: string
    normalHours: number
    transferHours: number
    normalCost: number
    trasfertaCost: number
    total: number
    // Presenti solo nella vista «Tutti»: servono per l'elenco mese per mese
    hourlyRate?: number
    trasfertaRate?: number
    days?: { date: string; normalHours: number; transferHours: number }[]
}

const MESI_IT = ['Gennaio', 'Febbraio', 'Marzo', 'Aprile', 'Maggio', 'Giugno', 'Luglio', 'Agosto', 'Settembre', 'Ottobre', 'Novembre', 'Dicembre']
const monthLabel = (key: string) => `${MESI_IT[Number(key.slice(5, 7)) - 1]} ${key.slice(0, 4)}`

// ─── Contenuto di una scheda: totale e pulsanti vanno nella striscia scura, qui resta solo la tabella ───
function Section({
    visible, total, statLabel = 'Totale', actions, children,
}: {
    visible: boolean
    icon?: React.ReactNode
    title?: string
    total?: number
    statLabel?: string
    expanded?: boolean
    onToggle?: () => void
    badge?: React.ReactNode
    actions?: React.ReactNode
    children: React.ReactNode
}) {
    if (!visible) return null
    const fmt = (n: number) => formatNumber(n, { minimumFractionDigits: 2, maximumFractionDigits: 2 })
    return (
        <>
            <NotchActions>
                {total !== undefined && <NotchStat label={statLabel} value={`€ ${fmt(total)}`} />}
                {actions}
            </NotchActions>
            <Card>
                <CardContent className="p-4">
                    {children}
                </CardContent>
            </Card>
        </>
    )
}

// ─── Worker hours cross-table ────────────────────────────────────────────────
function WorkerHoursTable({ data }: { data: WorkerHoursSalData }) {
    const fmt = (n: number) => formatNumber(n, { minimumFractionDigits: 2, maximumFractionDigits: 2 })
    const allDates = [...new Set(data.workers.flatMap(w => w.days.map(d => d.date)))].sort()
    if (data.workers.length === 0) {
        return <p className="text-sm text-slate-400 text-center py-4">Nessuna presenza nel periodo.</p>
    }
    return (
        <div className="overflow-x-auto">
            <table className="w-full text-xs border-collapse">
                <thead>
                    <tr className="bg-slate-100 dark:bg-slate-800">
                        <th className="text-left p-2 border border-slate-200 dark:border-slate-700 font-semibold">Data</th>
                        {data.workers.map(w => (
                            <th key={w.workerId} className="text-center p-2 border border-slate-200 dark:border-slate-700 font-semibold capitalize">
                                {w.workerName}
                            </th>
                        ))}
                    </tr>
                </thead>
                <tbody>
                    {allDates.map(date => (
                        <tr key={date} className="border-b border-slate-100 hover:bg-slate-50">
                            <td className="p-2 border border-slate-200 dark:border-slate-700 text-slate-500 whitespace-nowrap">
                                {new Date(date).toLocaleDateString('it-IT', { weekday: 'short', day: '2-digit', month: '2-digit' })}
                            </td>
                            {data.workers.map(w => {
                                const day = w.days.find(d => d.date === date)
                                const total = day ? day.normalHours + day.transferHours : 0
                                return (
                                    <td key={w.workerId} className="text-center p-2 border border-slate-200 dark:border-slate-700">
                                        {total > 0 ? (
                                            <span>{total}h{day && day.transferHours > 0 ? <span className="text-slate-400"> (T)</span> : null}</span>
                                        ) : (
                                            <span className="text-slate-200">—</span>
                                        )}
                                    </td>
                                )
                            })}
                        </tr>
                    ))}
                    <tr className="bg-slate-50 dark:bg-slate-800/50 font-semibold">
                        <td className="p-2 border border-slate-200 dark:border-slate-700">Totale</td>
                        {data.workers.map(w => (
                            <td key={w.workerId} className="text-center p-2 border border-slate-200 dark:border-slate-700">
                                <div>{(w.totalNormal + w.totalTransfer).toFixed(1)}h</div>
                                <div className="text-slate-500 font-normal">€ {fmt(w.totalCost)}</div>
                            </td>
                        ))}
                    </tr>
                </tbody>
                <tfoot>
                    <tr className="bg-blue-600 text-white">
                        <td className="p-2 font-semibold">Totale Complessivo</td>
                        <td colSpan={data.workers.length} className="text-right p-2 font-bold">€ {fmt(data.grandTotal)}</td>
                    </tr>
                </tfoot>
            </table>
        </div>
    )
}

// ─── Main component ──────────────────────────────────────────────────────────
export function JobCostiSAL({ jobId, jobCode, jobName, materialCost, movements }: JobCostiSALProps) {
    const jobLabel = `${jobCode ?? ''} ${jobName ?? ''}`.trim() || jobId
    const { isMobile } = useIsMobile()
    const supabase = createClient()
    // ── Data ──────────────────────────────────────────────────────────────────
    const [purchases, setPurchases] = useState<Purchase[]>([])
    const [salItems, setSalItems] = useState<SalItem[]>([])
    const [salCosts, setSalCosts] = useState<SalCost[]>([])
    const [workerCosts, setWorkerCosts] = useState<WorkerCostRow[]>([])
    const [salNamesData, setSalNamesData] = useState<string[]>([])
    // Prezzo unitario di commessa per articolo (Analisi Costi), usato per valorizzare i materiali
    const [jobPriceMap, setJobPriceMap] = useState<Map<string, number>>(new Map())
    // Lotti «non calcolare»: le righe prelevate da quei lotti restano al prezzo del lotto
    const [excludedLotKeys, setExcludedLotKeys] = useState<Set<string>>(new Set())
    const [pricesReady, setPricesReady] = useState(false)
    const [loading, setLoading] = useState(true)

    // ── Layout ────────────────────────────────────────────────────────────────
    const [costTab, setCostTab] = useState<'materiali' | 'ore' | 'altri' | 'totali'>('totali')

    // ── SAL filter ────────────────────────────────────────────────────────────
    const [activeFilter, setActiveFilter] = useState<'all' | string>('all')

    // ── Materials section ─────────────────────────────────────────────────────
    const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())
    const [expandedGroups, setExpandedGroups] = useState<Set<string>>(new Set())
    const toggleGroupExpanded = (groupId: string) => setExpandedGroups(prev => {
        const next = new Set(prev); next.has(groupId) ? next.delete(groupId) : next.add(groupId); return next
    })

    // ── Ore Operai section ────────────────────────────────────────────────────
    const [expandedWHItems, setExpandedWHItems] = useState<Set<string>>(new Set())
    const toggleWHExpanded = (id: string) => setExpandedWHItems(prev => {
        const next = new Set(prev); next.has(id) ? next.delete(id) : next.add(id); return next
    })
    // Elenco mese per mese di ogni operaio + assegnazione di totale o singolo mese a un TAG
    const [expandedWorkers, setExpandedWorkers] = useState<Set<string>>(new Set())
    const toggleWorkerExpanded = (id: string) => setExpandedWorkers(prev => {
        const next = new Set(prev); next.has(id) ? next.delete(id) : next.add(id); return next
    })
    const [tagTarget, setTagTarget] = useState<{ workerId: string; monthKey: string | null } | null>(null)
    const [tagTargetName, setTagTargetName] = useState('')
    const [tagTargetMode, setTagTargetMode] = useState<'new' | 'existing'>('new')
    const [tagTargetSaving, setTagTargetSaving] = useState(false)
    const [isAddSalOpen, setIsAddSalOpen] = useState(false)
    const [addSalName, setAddSalName] = useState('')
    const [addSalMode, setAddSalMode] = useState<'new' | 'existing'>('new')
    const [isSaving, setIsSaving] = useState(false)

    // ── Worker hours section ──────────────────────────────────────────────────
    const [isWorkerHoursOpen, setIsWorkerHoursOpen] = useState(false)
    const [whDateFrom, setWhDateFrom] = useState('')
    const [whDateTo, setWhDateTo] = useState('')
    const [whSalName, setWhSalName] = useState('')
    const [whSaving, setWhSaving] = useState(false)
    const [whDateHint, setWhDateHint] = useState<{ first: string | null; last: string | null } | null>(null)
    const [viewingWH, setViewingWH] = useState<WorkerHoursSalData | null>(null)
    const [viewingWHTitle, setViewingWHTitle] = useState('')

    // ── Other costs section ───────────────────────────────────────────────────
    const [isAddCostOpen, setIsAddCostOpen] = useState(false)
    const [newCostDesc, setNewCostDesc] = useState('')
    const [newCostAmount, setNewCostAmount] = useState('')
    const [newCostSal, setNewCostSal] = useState('__none__')
    const [newCostFiles, setNewCostFiles] = useState<File[]>([])
    const [costSaving, setCostSaving] = useState(false)
    const [editingCostSal, setEditingCostSal] = useState<string | null>(null)
    const [editCostSalValue, setEditCostSalValue] = useState('')
    const [editingCost, setEditingCost] = useState<SalCost | null>(null)
    const [editCostDesc, setEditCostDesc] = useState('')
    const [editCostAmount, setEditCostAmount] = useState('')
    const [editCostSaving, setEditCostSaving] = useState(false)
    const [dragOverAddCost, setDragOverAddCost] = useState(false)
    const [dragOverRowId, setDragOverRowId] = useState<string | null>(null)
    const [uploadingCostId, setUploadingCostId] = useState<string | null>(null)
    const salCostsRef = useRef(salCosts)
    useEffect(() => { salCostsRef.current = salCosts }, [salCosts])
    const costDocBatchUpload = useBatchUpload()
    const addCostBatchUpload = useBatchUpload()

    // ── Manage SAL dialog ─────────────────────────────────────────────────────
    const [isManageSalOpen, setIsManageSalOpen] = useState(false)
    const [editingNames, setEditingNames] = useState<Record<string, string>>({})
    const [manageSaving, setManageSaving] = useState<string | null>(null)
    const [newSalInput, setNewSalInput] = useState('')
    const [newSalSaving, setNewSalSaving] = useState(false)

    // ── Load data ──────────────────────────────────────────────────────────────
    const loadData = async () => {
        try {
            setLoading(true)
            const [purData, salData, costData, wcData, namesData] = await Promise.all([
                purchasesApi.getByJobId(jobId),
                salApi.getByJobId(jobId),
                salCostsApi.getByJobId(jobId),
                attendanceApi.getWorkerCostsByJobId(jobId),
                salNamesApi.getByJobId(jobId),
            ])
            setPurchases(purData.filter(p => p.orderType !== 'order'))
            setSalItems(salData)
            setSalCosts(costData)
            setWorkerCosts(wcData.rows)
            setSalNamesData(namesData)
        } catch (e) {
            console.error('Failed to load SAL data', e)
        } finally {
            setLoading(false)
        }
    }

    useEffect(() => { loadData() }, [jobId])

    // ── Prezzi di commessa (stessa regola dell'Analisi Costi) ───────────────────
    // Per ogni articolo valorizzato in questa scheda (uscite, rientri, acquisti diretti):
    // prezzo impostato in analisi, altrimenti il prezzo più alto registrato negli acquisti,
    // anche per gli articoli non ancora importati nell'analisi. Vedi loadJobPriceMap.
    const priceItemIdsKey = useMemo(() => {
        const ids = new Set<string>()
        for (const m of movements) {
            if ((m.type === 'exit' || m.type === 'sale' || m.type === 'entry' || m.type === 'purchase') && m.itemId) ids.add(m.itemId)
        }
        return Array.from(ids).sort().join(',')
    }, [movements])

    useEffect(() => {
        let cancelled = false
        Promise.all([
            loadJobPriceMap(jobId, priceItemIdsKey ? priceItemIdsKey.split(',') : []),
            purchaseAuditApi.getExcludedLotKeys().catch(() => new Set<string>()),
        ])
            .then(([map, excluded]) => {
                if (cancelled) return
                setJobPriceMap(map)
                setExcludedLotKeys(excluded)
            })
            .catch(e => {
                console.error('Failed to load job prices', e)
                if (!cancelled) notify.error("Impossibile caricare i prezzi di commessa: i costi mostrati usano i prezzi dei lotti.")
            })
            .finally(() => { if (!cancelled) setPricesReady(true) })
        return () => { cancelled = true }
    }, [jobId, priceItemIdsKey])

    // ── Derived: SAL names (union of items + standalone names) ────────────────
    const salNames = useMemo(() => {
        const fromItems = salItems.map(s => s.salName).filter((n): n is string => n !== null)
        const all = [...new Set([...salNamesData, ...fromItems])]
        return all.sort()
    }, [salItems, salNamesData])

    // ── Derived: tag map (itemType:itemId → salNames[]) ───────────────────────
    const salTagMap = useMemo(() => {
        const map = new Map<string, string[]>()
        salItems.filter(s => s.itemType !== 'worker_hours' && s.itemId && s.salName).forEach(s => {
            const key = `${s.itemType}:${s.itemId}`
            const existing = map.get(key) || []
            if (!existing.includes(s.salName!)) map.set(key, [...existing, s.salName!])
        })
        return map
    }, [salItems])

    // ── Derived: grouped material rows ───────────────────────────────────────
    const allMaterialGroups: MaterialGroup[] = useMemo(() => {
        const groups: MaterialGroup[] = []

        // ── 1. Exit / Entry movements grouped by delivery note ────────────────
        const movMap = new Map<string, { kind: SalRowKind; isSale: boolean; date: string; ref: string; deliveryNoteId?: string; children: SalRow[] }>()
        movements
            // Le bolle interne di vendita (type 'sale') pesano sulla commessa come le uscite
            .filter(m => m.type === 'exit' || m.type === 'sale' || m.type === 'entry')
            .forEach(m => {
                const gk = m.deliveryNoteId || `ref:${m.reference}`
                const kind: SalRowKind = m.type === 'entry' ? 'entry' : 'exit'
                if (!movMap.has(gk)) movMap.set(gk, { kind, isSale: m.type === 'sale', date: m.date, ref: m.reference, deliveryNoteId: m.deliveryNoteId, children: [] })
                const g = movMap.get(gk)!
                const sign = kind === 'entry' ? -1 : 1
                const rawPieces = m.pieces ?? (Math.abs(m.quantity || 0) * (m.coefficient || 1))
                g.children.push({
                    id: m.id, type: 'movement', kind,
                    date: m.date,
                    description: [m.itemName, m.itemModel].filter(Boolean).join(' — ') || m.itemCode || '—',
                    pieces: sign * Math.abs(rawPieces),
                    unit: m.itemUnit,
                    amount: sign * Math.abs(m.quantity || 0) * movementUnitPrice(m, jobPriceMap, excludedLotKeys),
                    salNames: salTagMap.get(`movement:${m.id}`) || [],
                    isFictitious: m.isFictitious === true,
                    // For exit rows: provenance info from the original purchase
                    ...(kind === 'exit' && {
                        purchaseId: m.purchaseId,
                        purchaseRef: m.purchaseNumber,
                        supplierName: m.supplierName,
                    }),
                })
            })
        movMap.forEach((g, gk) => {
            const isRealNote = !gk.startsWith('ref:')
            groups.push({
                groupId: gk,
                kind: g.kind,
                isSale: g.isSale,
                date: g.date,
                description: `Bolla ${g.ref}`,
                totalAmount: g.children.reduce((s, c) => s + c.amount, 0),
                totalPieces: g.children.reduce((s, c) => s + (c.pieces ?? 0), 0),
                children: g.children,
                linkHref: isRealNote ? `/movements/${gk}` : undefined,
            })
        })

        // ── 2. DDT (purchases) with individual items from stock_movements_view ─
        purchases.forEach(p => {
            const items = movements.filter(m => m.type === 'purchase' && m.purchaseId === p.id)
            const children: SalRow[] = items.map(m => ({
                id: m.id, type: 'movement' as const, kind: 'ddt' as SalRowKind,
                date: m.date,
                description: [m.itemName, m.itemModel].filter(Boolean).join(' — ') || m.itemCode || '—',
                pieces: m.pieces ?? (Math.abs(m.quantity || 0) * (m.coefficient || 1)),
                unit: m.itemUnit,
                amount: Math.abs(m.quantity || 0) * movementUnitPrice(m, jobPriceMap, excludedLotKeys),
                salNames: salTagMap.get(`movement:${m.id}`) || [],
                isFictitious: false,
            }))
            const childTotal = children.reduce((s, c) => s + c.amount, 0)
            groups.push({
                groupId: p.id,
                kind: 'ddt',
                date: p.deliveryNoteDate || p.createdAt,
                description: `DDT ${p.deliveryNoteNumber || p.id.slice(0, 8)}`,
                detail: p.supplierName,
                totalAmount: childTotal || p.totalAmount || 0,
                totalPieces: children.reduce((s, c) => s + (c.pieces ?? 0), 0),
                children,
                linkHref: `/purchases/${p.id}`,
            })
        })

        return groups.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
    }, [movements, purchases, salTagMap, jobPriceMap, excludedLotKeys])

    // ── Derived: filtered groups (children filtered when TAG is active) ───────
    const filteredMaterialGroups: MaterialGroup[] = useMemo(() => {
        if (activeFilter === 'all') return allMaterialGroups
        return allMaterialGroups
            .map(g => {
                const children = activeFilter === '__no_tag__'
                    ? g.children.filter(c => c.salNames.length === 0)
                    : g.children.filter(c => c.salNames.includes(activeFilter))
                return {
                    ...g,
                    children,
                    totalAmount: children.reduce((s, c) => s + c.amount, 0),
                    totalPieces: children.reduce((s, c) => s + (c.pieces ?? 0), 0),
                }
            })
            .filter(g => g.children.length > 0)
    }, [allMaterialGroups, activeFilter])

    // flat list of all visible child rows (for selection helpers)
    const allVisibleChildRows = useMemo(
        () => filteredMaterialGroups.flatMap(g => g.children),
        [filteredMaterialGroups]
    )

    // ── Derived: giorni già salvati in un TAG (operaio|data) per non contarli due volte ──
    const savedWorkerDays = useMemo(() => {
        const set = new Set<string>()
        for (const item of salItems) {
            if (item.itemType !== 'worker_hours' || !item.workerHoursData) continue
            for (const w of item.workerHoursData.workers) for (const d of w.days || []) set.add(`${w.workerId}|${d.date}`)
        }
        return set
    }, [salItems])

    // ── Derived: mesi dal primo all'ultimo mese lavorato nella commessa (anche quelli senza ore) ──
    const monthKeys = useMemo(() => {
        let min = '', max = ''
        for (const r of workerCosts) for (const d of r.days || []) {
            const k = d.date.slice(0, 7)
            if (!min || k < min) min = k
            if (!max || k > max) max = k
        }
        if (!min) return [] as string[]
        const out: string[] = []
        let y = Number(min.slice(0, 4)), m = Number(min.slice(5, 7))
        const endY = Number(max.slice(0, 4)), endM = Number(max.slice(5, 7))
        while (y < endY || (y === endY && m <= endM)) {
            out.push(`${y}-${String(m).padStart(2, '0')}`)
            m++; if (m > 12) { m = 1; y++ }
        }
        return out
    }, [workerCosts])

    const monthsOfWorker = (row: WorkerCostRow) => monthKeys.map(key => {
        const days = (row.days || []).filter(d => d.date.startsWith(key))
        const normal = days.reduce((x, d) => x + d.normalHours, 0)
        const transfer = days.reduce((x, d) => x + d.transferHours, 0)
        const transferDays = days.filter(d => d.transferHours > 0).length
        const cost = (normal + transfer) * (row.hourlyRate ?? 0) + transferDays * (row.trasfertaRate ?? 0)
        const free = days.filter(d => !savedWorkerDays.has(`${row.workerId}|${d.date}`))
        return { key, normal, transfer, cost, worked: days.length > 0, allSaved: days.length > 0 && free.length === 0 }
    })

    // ── Derived: filtered worker rows ─────────────────────────────────────────
    const filteredWorkerRows = useMemo(() => {
        if (activeFilter === 'all' || activeFilter === '__no_tag__') return workerCosts
        // Aggregate from worker_hours SAL items for this SAL
        const whItems = salItems.filter(s => s.itemType === 'worker_hours' && s.salName === activeFilter)
        const wMap = new Map<string, WorkerCostRow>()
        for (const item of whItems) {
            if (!item.workerHoursData) continue
            for (const w of item.workerHoursData.workers) {
                if (!wMap.has(w.workerId)) {
                    wMap.set(w.workerId, {
                        workerId: w.workerId,
                        workerName: w.workerName,
                        normalHours: 0,
                        transferHours: 0,
                        normalCost: 0,
                        trasfertaCost: 0,
                        total: 0,
                    })
                }
                const e = wMap.get(w.workerId)!
                const wTransferDays = (w.days || []).filter(d => d.transferHours > 0).length
                e.normalHours += w.totalNormal
                e.transferHours += w.totalTransfer
                e.normalCost += w.totalNormal * w.hourlyRate
                e.trasfertaCost += w.totalTransfer * w.hourlyRate + wTransferDays * w.trasfertaRate
                e.total += w.totalCost
            }
        }
        return Array.from(wMap.values()).sort((a, b) => b.total - a.total)
    }, [workerCosts, salItems, activeFilter])

    // ── Derived: filtered other costs ─────────────────────────────────────────
    const filteredCosts = useMemo(() => {
        if (activeFilter === 'all') return salCosts
        if (activeFilter === '__no_tag__') return salCosts.filter(c => !c.salName)
        return salCosts.filter(c => c.salName === activeFilter)
    }, [salCosts, activeFilter])

    // ── Derived: totals ───────────────────────────────────────────────────────
    const materialTotal = useMemo(
        () => filteredMaterialGroups.reduce((s, g) => s + g.totalAmount, 0),
        [filteredMaterialGroups]
    )
    const workerTotal = useMemo(
        () => filteredWorkerRows.reduce((s, r) => s + r.total, 0),
        [filteredWorkerRows]
    )
    const otherCostsTotal = useMemo(
        () => filteredCosts.reduce((s, c) => s + c.amount, 0),
        [filteredCosts]
    )
    const grandTotal = materialTotal + workerTotal + otherCostsTotal

    const fmt = (n: number) => formatNumber(n, { minimumFractionDigits: 2, maximumFractionDigits: 2 })

    // ── Excel export ──────────────────────────────────────────────────────────
    const handleExport = (scope: 'all' | string) => {
        const wb = XLSX.utils.book_new()
        const fmtN = (n: number) => Math.round(n * 100) / 100
        const isAll = scope === 'all'
        const today = todayIso()
        const fileLabel = isAll ? 'Completo' : scope.replace(/\s+/g, '_')

        // Nome cantiere dalle prop
        const jobSlug = [jobCode, jobName]
            .filter(Boolean)
            .join('_')
            .replace(/[^a-zA-Z0-9_\-àáèéìíòóùú]/g, '_')
            .replace(/_+/g, '_')
            .replace(/^_|_$/g, '')
            .slice(0, 40)

        // ── Palette colori SAL (ARGB, 8 char) ────────────────────────────────
        const SAL_LIGHT  = ['FFD6E4FF','FFD4EDDA','FFFFF3CD','FFFFD6CC','FFE8D5FC','FFFCE4D6','FFD9F2F7','FFE2EFDA']
        const SAL_MID    = ['FF9DC3F0','FF9CD4B4','FFFFD966','FFFFB3A0','FFC5A8E8','FFFAB588','FF8EC8D5','FFA8C88E']
        const salColorMap = new Map<string, { light: string; mid: string }>()
        salNames.forEach((n, i) => salColorMap.set(n, { light: SAL_LIGHT[i % 8], mid: SAL_MID[i % 8] }))
        const getSalColor = (names: string[]) => names.length > 0 ? salColorMap.get(names[0]) : undefined

        // ── Cell builder helpers ──────────────────────────────────────────────
        type XS = Record<string, any>
        const xc = (v: any, s: XS = {}) => ({ v, t: typeof v === 'number' ? 'n' : 's', s })
        const hdrCell = (v: string, bgRgb = 'FF334155') => xc(v, {
            fill: { patternType: 'solid', fgColor: { rgb: bgRgb } },
            font: { bold: true, color: { rgb: 'FFFFFFFF' } },
        })
        const titleCell = (v: string) => xc(v, {
            fill: { patternType: 'solid', fgColor: { rgb: 'FF1E3A5F' } },
            font: { bold: true, sz: 13, color: { rgb: 'FFFFFFFF' } },
        })
        const totalCell = (v: any) => xc(v, {
            fill: { patternType: 'solid', fgColor: { rgb: 'FF1E3A5F' } },
            font: { bold: true, color: { rgb: 'FFFFFFFF' } },
        })
        const grayCell = (v: any) => xc(v, {
            fill: { patternType: 'solid', fgColor: { rgb: 'FFF1F5F9' } },
        })
        const salHdrCell = (v: string, mid: string) => xc(v, {
            fill: { patternType: 'solid', fgColor: { rgb: mid } },
            font: { bold: true },
        })
        const salDataCell = (v: any, light: string) => xc(v, {
            fill: { patternType: 'solid', fgColor: { rgb: light } },
        })

        // ── Helper: scoped groups/workers/costs ───────────────────────────────
        const groupsForScope = (sal: string | 'all') => {
            if (sal === 'all') return allMaterialGroups
            return allMaterialGroups.map(g => {
                const children = g.children.filter(c => c.salNames.includes(sal))
                return { ...g, children, totalAmount: children.reduce((s, c) => s + c.amount, 0), totalPieces: children.reduce((s, c) => s + (c.pieces ?? 0), 0) }
            }).filter(g => g.children.length > 0)
        }
        const workerRowsForScope = (sal: string | 'all') => {
            if (sal === 'all') return workerCosts
            const wMap = new Map<string, WorkerCostRow>()
            for (const item of salItems.filter(s => s.itemType === 'worker_hours' && s.salName === sal)) {
                if (!item.workerHoursData) continue
                for (const w of item.workerHoursData.workers) {
                    const p = wMap.get(w.workerId) ?? { workerId: w.workerId, workerName: w.workerName, normalHours: 0, transferHours: 0, normalCost: 0, trasfertaCost: 0, total: 0 }
                    const wTrDays = (w.days || []).filter(d => d.transferHours > 0).length
                    wMap.set(w.workerId, { ...p, normalHours: p.normalHours + w.totalNormal, transferHours: p.transferHours + w.totalTransfer, normalCost: p.normalCost + w.totalNormal * w.hourlyRate, trasfertaCost: p.trasfertaCost + w.totalTransfer * w.hourlyRate + wTrDays * w.trasfertaRate, total: p.total + w.totalCost })
                }
            }
            return [...wMap.values()]
        }

        const expGroups      = groupsForScope(scope)
        const expWorkerRows  = workerRowsForScope(scope)
        const expCosts       = isAll ? salCosts : salCosts.filter(c => c.salName === scope)
        const expMatTotal    = expGroups.reduce((s, g) => s + g.totalAmount, 0)
        const expWorkerTotal = expWorkerRows.reduce((s, r) => s + r.total, 0)
        const expCostsTotal  = expCosts.reduce((s, c) => s + c.amount, 0)
        const expGrandTotal  = expMatTotal + expWorkerTotal + expCostsTotal

        // ── Sheet 1 — Riepilogo ───────────────────────────────────────────────
        const ws1: any[][] = []
        ws1.push([titleCell(isAll ? 'Riepilogo Completo' : `Riepilogo SAL: ${scope}`), xc(today)])
        ws1.push([])
        ws1.push([hdrCell('Categoria'), hdrCell('Importo (€)')])
        ws1.push([xc('Materiali'), xc(fmtN(expMatTotal))])
        ws1.push([xc('Ore Operai'), xc(fmtN(expWorkerTotal))])
        ws1.push([xc('Altri Costi'), xc(fmtN(expCostsTotal))])
        ws1.push([])
        ws1.push([totalCell('TOTALE'), totalCell(fmtN(expGrandTotal))])

        if (isAll && salNames.length > 0) {
            ws1.push([])
            ws1.push([])
            ws1.push([hdrCell('Riepilogo per SAL')])
            ws1.push([hdrCell('SAL'), hdrCell('Materiali (€)'), hdrCell('Ore Operai (€)'), hdrCell('Altri Costi (€)'), hdrCell('Totale (€)')])

            for (const salName of salNames) {
                const col = salColorMap.get(salName)
                const salMat    = groupsForScope(salName).reduce((s, g) => s + g.totalAmount, 0)
                const salWorker = workerRowsForScope(salName).reduce((s, r) => s + r.total, 0)
                const salOther  = salCosts.filter(c => c.salName === salName).reduce((s, c) => s + c.amount, 0)
                const cells = [salName, fmtN(salMat), fmtN(salWorker), fmtN(salOther), fmtN(salMat + salWorker + salOther)]
                ws1.push(col ? cells.map(v => salDataCell(v, col.light)) : cells.map(v => xc(v)))
            }

            // Senza SAL (sempre incluso: materiali + ore + altri costi non assegnati)
            const noSalMat    = allMaterialGroups.flatMap(g => g.children.filter(c => c.salNames.length === 0)).reduce((s, c) => s + c.amount, 0)
            const noSalWorker = Math.max(0, workerCosts.reduce((s, r) => s + r.total, 0) - salNames.reduce((sum, n) => sum + workerRowsForScope(n).reduce((s, r) => s + r.total, 0), 0))
            const noSalOther  = salCosts.filter(c => !c.salName).reduce((s, c) => s + c.amount, 0)
            const noSalTotal  = noSalMat + noSalWorker + noSalOther
            ws1.push([grayCell('(senza SAL)'), grayCell(fmtN(noSalMat)), grayCell(fmtN(noSalWorker)), grayCell(fmtN(noSalOther)), grayCell(fmtN(noSalTotal))])
        }

        const sheet1 = XLSX.utils.aoa_to_sheet(ws1)
        sheet1['!cols'] = [{ wch: 24 }, { wch: 16 }, { wch: 16 }, { wch: 16 }, { wch: 16 }]
        XLSX.utils.book_append_sheet(wb, sheet1, 'Riepilogo')

        // ── Sheet 2 — Materiali ───────────────────────────────────────────────
        const hdrMat = ['Documento','Tipo','Data','Articolo','Acquisto origine','Pezzi','Unità','Importo (€)','SAL']
        const mat: any[][] = [hdrMat.map(h => hdrCell(h))]

        expGroups.forEach(g => {
            const tipo = g.kind === 'ddt' ? 'Acquisto' : g.kind === 'exit' ? (g.isSale ? 'Vendita' : 'Uscita') : 'Rientro'
            g.children.forEach(c => {
                const col = getSalColor(c.salNames)
                // Acquisto origine: DDT provenienza per le uscite, il DDT stesso per gli acquisti
                let origine = ''
                if (c.kind === 'exit') {
                    const parts = [c.purchaseRef && `DDT ${c.purchaseRef}`, c.supplierName].filter(Boolean)
                    origine = parts.join(' · ') || '—'
                } else if (c.kind === 'ddt') {
                    origine = [g.description, g.detail].filter(Boolean).join(' · ')
                } else {
                    origine = '—'
                }
                const row = [g.description, tipo, c.date, c.description, origine, fmtN(c.pieces ?? 0), c.unit || '', fmtN(c.amount), c.salNames.join(', ')]
                mat.push(col ? row.map(v => salDataCell(v, col.light)) : row.map(v => xc(v)))
            })
        })
        mat.push(['','','','','', xc(''), totalCell('TOTALE'), totalCell(fmtN(expMatTotal)), xc('')])

        const sheet2 = XLSX.utils.aoa_to_sheet(mat)
        sheet2['!cols'] = [{ wch: 22 },{ wch: 10 },{ wch: 12 },{ wch: 32 },{ wch: 28 },{ wch: 9 },{ wch: 6 },{ wch: 14 },{ wch: 18 }]
        XLSX.utils.book_append_sheet(wb, sheet2, 'Materiali')

        // ── Sheet 3 — Ore Operai ──────────────────────────────────────────────
        const hdrOre = ['Operaio','Ore Normali','Ore Trasferta','Costo Norm. (€)','Costo Trasf. (€)','Totale (€)']
        const ore: any[][] = [hdrOre.map(h => hdrCell(h))]
        expWorkerRows.forEach(r => {
            ore.push([r.workerName, fmtN(r.normalHours), fmtN(r.transferHours), fmtN(r.normalCost), fmtN(r.trasfertaCost), fmtN(r.total)].map(v => xc(v)))
        })
        ore.push([xc(''), xc(''), xc(''), xc(''), totalCell('TOTALE'), totalCell(fmtN(expWorkerTotal))])

        // Cross-table per SAL entry
        const whSalItems = salItems.filter(s => s.itemType === 'worker_hours' && (isAll || s.salName === scope))
        if (whSalItems.length > 0) {
            ore.push([])
            ore.push([hdrCell('── Dettaglio presenze per operaio e giorno ──')])

            for (const whi of whSalItems) {
                if (!whi.workerHoursData) continue
                const d = whi.workerHoursData
                const col = whi.salName ? salColorMap.get(whi.salName) : undefined

                ore.push([])
                ore.push([
                    col ? salHdrCell(`SAL: ${whi.salName || '(nessun SAL)'}`, col.mid) : hdrCell(`SAL: ${whi.salName || '(nessun SAL)'}`),
                    xc(`Periodo: ${d.dateFrom} → ${d.dateTo}`),
                ])

                const allDates = [...new Set(d.workers.flatMap(w => w.days.map(day => day.date)))].sort()
                ore.push([
                    col ? salHdrCell('Giorno', col.mid) : hdrCell('Giorno'),
                    ...d.workers.map(w => col ? salHdrCell(w.workerName, col.mid) : hdrCell(w.workerName)),
                ])

                for (const dateStr of allDates) {
                    const label = new Date(dateStr + 'T00:00:00').toLocaleDateString('it-IT', { weekday: 'short', day: '2-digit', month: '2-digit' })
                    const row: any[] = [col ? salDataCell(label, col.light) : xc(label)]
                    for (const worker of d.workers) {
                        const day = worker.days.find(day => day.date === dateStr)
                        let cell = ''
                        if (day && (day.normalHours > 0 || day.transferHours > 0)) {
                            const parts = []
                            if (day.normalHours > 0) parts.push(`${day.normalHours}N`)
                            if (day.transferHours > 0) parts.push(`${day.transferHours}T`)
                            cell = parts.join('+')
                        }
                        row.push(col ? salDataCell(cell, col.light) : xc(cell))
                    }
                    ore.push(row)
                }

                const totRow: any[] = [totalCell('TOTALE')]
                for (const worker of d.workers) {
                    totRow.push(totalCell(`${fmtN(worker.totalNormal)}N+${fmtN(worker.totalTransfer)}T = €${fmtN(worker.totalCost)}`))
                }
                ore.push(totRow)
            }
        }

        const sheet3 = XLSX.utils.aoa_to_sheet(ore)
        sheet3['!cols'] = [{ wch: 16 },{ wch: 14 },{ wch: 14 },{ wch: 16 },{ wch: 16 },{ wch: 14 }]
        XLSX.utils.book_append_sheet(wb, sheet3, 'Ore Operai')

        // ── Sheet 4 — Altri Costi ─────────────────────────────────────────────
        const hdrCosti = ['Descrizione','SAL','Importo (€)']
        const costi: any[][] = [hdrCosti.map(h => hdrCell(h))]
        expCosts.forEach(c => {
            const col = c.salName ? salColorMap.get(c.salName) : undefined
            const row = [c.description, c.salName || '', fmtN(c.amount)]
            costi.push(col ? row.map(v => salDataCell(v, col.light)) : row.map(v => xc(v)))
        })
        costi.push([xc(''), totalCell('TOTALE'), totalCell(fmtN(expCostsTotal))])

        const sheet4 = XLSX.utils.aoa_to_sheet(costi)
        sheet4['!cols'] = [{ wch: 35 },{ wch: 18 },{ wch: 14 }]
        XLSX.utils.book_append_sheet(wb, sheet4, 'Altri Costi')

        const nameParts = [jobSlug, fileLabel, today].filter(Boolean)
        XLSX.writeFile(wb, `${nameParts.join('_')}.xlsx`)
    }

    // ── Materials: toggle selection ───────────────────────────────────────────
    const toggleSelect = (id: string) => {
        setSelectedIds(prev => {
            const next = new Set(prev); next.has(id) ? next.delete(id) : next.add(id); return next
        })
    }
    const toggleGroupSelection = (group: MaterialGroup) => {
        const ids = group.children.map(c => c.id)
        const allSel = ids.every(id => selectedIds.has(id))
        setSelectedIds(prev => {
            const next = new Set(prev)
            allSel ? ids.forEach(id => next.delete(id)) : ids.forEach(id => next.add(id))
            return next
        })
    }
    const toggleSelectAll = () => {
        const allIds = allVisibleChildRows.map(r => r.id)
        const allSel = allIds.length > 0 && allIds.every(id => selectedIds.has(id))
        setSelectedIds(allSel ? new Set() : new Set(allIds))
    }

    // ── Materials: add to SAL ─────────────────────────────────────────────────
    const handleOpenAddSal = () => {
        setAddSalName('')
        setAddSalMode(salNames.length > 0 ? 'existing' : 'new')
        setIsAddSalOpen(true)
    }
    const handleAddSal = async () => {
        const name = addSalName.trim()
        if (!name) return
        try {
            setIsSaving(true)
            const items = allVisibleChildRows.filter(r => selectedIds.has(r.id)).map(r => ({ itemType: r.type, itemId: r.id }))
            await salApi.tagItems(jobId, name, items)
            setIsAddSalOpen(false)
            setSelectedIds(new Set())
            await loadData()
            notify.success(`${items.length} voci aggiunte al TAG "${name}"`)
        } catch (e) {
            console.error(e)
            notify.error("Errore durante l'aggiunta al TAG")
        } finally {
            setIsSaving(false)
        }
    }
    const handleRemoveFromSal = async (row: SalRow, salName: string) => {
        if (!await confirmDialog(`Togliere questa riga dal TAG «${salName}»? La riga resta nei costi della commessa.`)) return
        try {
            await salApi.deleteItemsByJobSalAndRef(jobId, salName, row.type, row.id)
            await loadData()
        } catch (e) {
            console.error(e)
            notify.error("Errore durante la rimozione dal TAG")
        }
    }

    // ── Worker hours: load preview ─────────────────────────────────────────────
    const buildWorkerHoursData = async (): Promise<WorkerHoursSalData> => {
            const [attData, corrData] = await Promise.all([
                attendanceApi.getByJobIdAndDateRange(jobId, whDateFrom, whDateTo),
                correctionsApi.getByJobIdAndDateRange(jobId, whDateFrom, whDateTo),
            ])
            const wMap = new Map<string, { workerName: string; hourlyRate: number; trasfertaRate: number; dayMap: Map<string, { normal: number; transfer: number }> }>()
            attData.filter(a => a.status === 'presence' || a.status === 'transfer').forEach(a => {
                if (!a.workerId) return
                if (!wMap.has(a.workerId)) {
                    wMap.set(a.workerId, { workerName: a.workerName || a.workerId, hourlyRate: a.hourlyRate ?? 25, trasfertaRate: a.trasfertaRate ?? 15, dayMap: new Map() })
                }
                const entry = wMap.get(a.workerId)!
                const day = entry.dayMap.get(a.date) || { normal: 0, transfer: 0 }
                if (a.status === 'transfer') day.transfer += a.hours
                else day.normal += a.hours
                entry.dayMap.set(a.date, day)
            })
            corrData.forEach(c => {
                if (!c.workerId || !wMap.has(c.workerId)) return
                const entry = wMap.get(c.workerId)!
                const day = entry.dayMap.get(c.date) || { normal: 0, transfer: 0 }
                day.normal = Math.max(0, day.normal + c.hoursDelta)
                entry.dayMap.set(c.date, day)
            })
            let grandTotal = 0
            const workers = Array.from(wMap.entries()).map(([workerId, e]) => {
                const days = Array.from(e.dayMap.entries()).sort((a, b) => a[0].localeCompare(b[0])).map(([date, h]) => ({ date, normalHours: h.normal, transferHours: h.transfer }))
                const totalNormal = days.reduce((s, d) => s + d.normalHours, 0)
                const totalTransfer = days.reduce((s, d) => s + d.transferHours, 0)
                const transferDays = days.filter(d => d.transferHours > 0).length
                const totalCost = (totalNormal + totalTransfer) * e.hourlyRate + transferDays * e.trasfertaRate
                grandTotal += totalCost
                return { workerId, workerName: e.workerName, days, totalNormal, totalTransfer, hourlyRate: e.hourlyRate, trasfertaRate: e.trasfertaRate, totalCost }
            })
            return { dateFrom: whDateFrom, dateTo: whDateTo, workers, grandTotal }
    }
    // Un solo passaggio: calcola le ore del periodo e le salva nel TAG
    const handleSaveWorkerHours = async () => {
        if (!whDateFrom || !whDateTo) return
        if (whDateFrom > whDateTo) { notify.error("La data di inizio è dopo la data di fine"); return }
        let whPreview: WorkerHoursSalData
        try {
            setWhSaving(true)
            whPreview = await buildWorkerHoursData()
        } catch (e) {
            console.error(e)
            notify.error("Errore nel caricamento delle presenze")
            setWhSaving(false)
            return
        }
        if (whPreview.workers.length === 0) {
            notify.error("Nessuna presenza in questo periodo")
            setWhSaving(false)
            return
        }
        // Blocco: niente doppioni, le ore già salvate in un TAG non si possono calcolare di nuovo
        const already = whPreview.workers.filter(w => w.days.some(d => savedWorkerDays.has(`${w.workerId}|${d.date}`)))
        if (already.length > 0) {
            notify.error(`Alcune ore di questo periodo sono già in un TAG (${already.map(w => w.workerName).join(', ')}). Scegli un periodo che non si sovrapponga.`)
            setWhSaving(false)
            return
        }
        try {
            setWhSaving(true)
            await salApi.addWorkerHours(jobId, whSalName.trim(), whPreview)
            setIsWorkerHoursOpen(false)
            setWhDateFrom(''); setWhDateTo(''); setWhSalName('')
            await loadData()
            notify.success("Ore operai aggiunte al TAG")
        } catch (e) {
            console.error(e)
            notify.error("Errore durante il salvataggio delle ore operai")
        } finally {
            setWhSaving(false)
        }
    }
    const openTagTarget = (workerId: string, monthKey: string | null) => {
        setTagTarget({ workerId, monthKey })
        setTagTargetName(salNames[0] || '')
        setTagTargetMode(salNames.length > 0 ? 'existing' : 'new')
    }
    // Salva nel TAG il totale (o un mese) di un operaio, saltando i giorni già salvati in un TAG
    const handleSaveTagTarget = async () => {
        if (!tagTarget) return
        const row = workerCosts.find(r => r.workerId === tagTarget.workerId)
        const name = tagTargetName.trim()
        if (!row || !name) return
        const all = (row.days || []).filter(d => !tagTarget.monthKey || d.date.startsWith(tagTarget.monthKey))
        const days = all.filter(d => !savedWorkerDays.has(`${row.workerId}|${d.date}`))
        if (days.length === 0) {
            notify.error("Queste ore sono già salvate in un TAG")
            return
        }
        const hourlyRate = row.hourlyRate ?? 0, trasfertaRate = row.trasfertaRate ?? 0
        const totalNormal = days.reduce((x, d) => x + d.normalHours, 0)
        const totalTransfer = days.reduce((x, d) => x + d.transferHours, 0)
        const transferDays = days.filter(d => d.transferHours > 0).length
        const totalCost = (totalNormal + totalTransfer) * hourlyRate + transferDays * trasfertaRate
        const data: WorkerHoursSalData = {
            dateFrom: days[0].date,
            dateTo: days[days.length - 1].date,
            workers: [{ workerId: row.workerId, workerName: row.workerName, days, totalNormal, totalTransfer, hourlyRate, trasfertaRate, totalCost }],
            grandTotal: totalCost,
        }
        try {
            setTagTargetSaving(true)
            await salApi.addWorkerHours(jobId, name, data)
            setTagTarget(null)
            await loadData()
            notify.success(days.length < all.length
                ? `Ore aggiunte al TAG "${name}" (${all.length - days.length} giorni già in un TAG sono stati saltati)`
                : `Ore aggiunte al TAG "${name}"`)
        } catch (e) {
            console.error(e)
            notify.error("Errore durante il salvataggio delle ore operai")
        } finally {
            setTagTargetSaving(false)
        }
    }
    const handleOpenWorkerHours = async () => {
        setWhDateFrom(''); setWhDateTo('')
        setWhSalName(activeFilter !== 'all' ? activeFilter : (salNames[0] || ''))
        setWhDateHint(null)
        setIsWorkerHoursOpen(true)
        try {
            const range = await attendanceApi.getJobPresenceDateRange(jobId)
            setWhDateHint(range)
        } catch { /* non bloccante */ }
    }

    // ── Worker hours: edit TAG inline ─────────────────────────────────────────
    const [editingWhTag, setEditingWhTag] = useState<string | null>(null)
    const [editWhTagValue, setEditWhTagValue] = useState('')
    const handleUpdateWhTag = async (itemId: string) => {
        try {
            await salApi.updateItemSalName(itemId, editWhTagValue === '__none__' ? null : editWhTagValue)
            setEditingWhTag(null)
            await loadData()
        } catch (e) {
            console.error(e)
            notify.error("Errore durante l'aggiornamento del TAG")
        }
    }

    // ── Worker: click row to view hours ───────────────────────────────────────
    const handleViewWorkerDetail = (row: WorkerCostRow) => {
        if (activeFilter !== 'all') {
            // Build WorkerHoursSalData for this specific worker from salItems
            const whItems = salItems.filter(s => s.itemType === 'worker_hours' && s.salName === activeFilter)
            const allDays: WorkerHoursSalData['workers'][0]['days'] = []
            let totalNormal = 0, totalTransfer = 0, totalCost = 0
            let hourlyRate = 25, trasfertaRate = 15
            for (const item of whItems) {
                const w = item.workerHoursData?.workers.find(w => w.workerId === row.workerId)
                if (!w) continue
                allDays.push(...w.days)
                totalNormal += w.totalNormal
                totalTransfer += w.totalTransfer
                totalCost += w.totalCost
                hourlyRate = w.hourlyRate
                trasfertaRate = w.trasfertaRate
            }
            setViewingWH({
                dateFrom: whItems[0]?.dateFrom || '',
                dateTo: whItems[whItems.length - 1]?.dateTo || '',
                workers: [{ workerId: row.workerId, workerName: row.workerName, days: allDays.sort((a, b) => a.date.localeCompare(b.date)), totalNormal, totalTransfer, hourlyRate, trasfertaRate, totalCost }],
                grandTotal: totalCost,
            })
        } else {
            // Build a simple summary view from workerCosts data (no daily breakdown)
            setViewingWH({
                dateFrom: '', dateTo: '',
                workers: [{
                    workerId: row.workerId,
                    workerName: row.workerName,
                    days: [],
                    totalNormal: row.normalHours,
                    totalTransfer: row.transferHours,
                    hourlyRate: row.normalHours > 0 ? row.normalCost / row.normalHours : 0,
                    trasfertaRate: row.transferHours > 0 ? row.trasfertaCost / row.transferHours : 0,
                    totalCost: row.total,
                }],
                grandTotal: row.total,
            })
        }
        setViewingWHTitle(row.workerName)
    }

    // ── Other costs: add ──────────────────────────────────────────────────────
    const handleAddCost = async () => {
        const desc = newCostDesc.trim()
        const amount = parseFloat(newCostAmount.replace(',', '.'))
        if (!desc || isNaN(amount)) return
        try {
            setCostSaving(true)
            const salNameVal = newCostSal === '__none__' ? null : newCostSal
            const cost = await salCostsApi.add(jobId, desc, amount, salNameVal)
            if (newCostFiles.length > 0) {
                const urls: string[] = []
                const { failedCount } = await addCostBatchUpload.run(newCostFiles, async (f) => {
                    urls.push(await salCostsApi.uploadDocument(f, jobLabel))
                })
                await salCostsApi.updateDocumentUrls(cost.id, urls)
                if (failedCount > 0) notify.error(failedCount > 1 ? `${failedCount} allegati non caricati` : "Un allegato non è stato caricato")
            }
            setIsAddCostOpen(false)
            setNewCostDesc(''); setNewCostAmount(''); setNewCostSal('__none__'); setNewCostFiles([])
            addCostBatchUpload.reset()
            await loadData()
            notify.success("Costo aggiunto")
        } catch (e) {
            console.error(e)
            notify.error("Errore durante il salvataggio del costo")
        } finally {
            setCostSaving(false)
        }
    }
    const handleUpdateCostSal = async (costId: string, salName: string | null) => {
        try {
            await salCostsApi.updateSal(costId, salName)
            setEditingCostSal(null)
            await loadData()
        } catch (e) {
            console.error(e)
            notify.error("Errore durante l'aggiornamento del TAG")
        }
    }
    const handleOpenEditCost = (cost: SalCost) => {
        setEditingCost(cost)
        setEditCostDesc(cost.description)
        setEditCostAmount(String(cost.amount))
    }
    const handleSaveEditCost = async () => {
        if (!editingCost) return
        const desc = editCostDesc.trim()
        const amount = parseFloat(editCostAmount.replace(',', '.'))
        if (!desc || isNaN(amount)) return
        try {
            setEditCostSaving(true)
            await salCostsApi.update(editingCost.id, desc, amount)
            setEditingCost(null)
            await loadData()
            notify.success("Costo aggiornato")
        } catch (e) {
            console.error(e)
            notify.error("Errore durante l'aggiornamento del costo")
        } finally {
            setEditCostSaving(false)
        }
    }
    const handleAddCostFilesDrop = (e: React.DragEvent<HTMLLabelElement>) => {
        e.preventDefault()
        setDragOverAddCost(false)
        if (e.dataTransfer.files?.length) setNewCostFiles(Array.from(e.dataTransfer.files))
    }
    const handleRowDocDrop = (e: React.DragEvent<HTMLLabelElement>, costId: string, existingUrls: string[]) => {
        e.preventDefault()
        setDragOverRowId(null)
        const f = e.dataTransfer.files?.[0]
        if (f) handleUploadCostDoc(costId, existingUrls, f)
    }
    const handleUploadCostDoc = async (costId: string, existingUrls: string[], file: File) => {
        setUploadingCostId(costId)
        const { failedCount, statuses } = await costDocBatchUpload.run([file], async (f) => {
            const url = await salCostsApi.uploadDocument(f, jobLabel)
            await salCostsApi.updateDocumentUrls(costId, [...existingUrls, url])
        })
        if (failedCount > 0) notify.error(statuses[0]?.error || "Errore durante il caricamento del documento")
        await loadData()
        setUploadingCostId(null)
        costDocBatchUpload.reset()
    }
    const handleDeleteCostDoc = async (costId: string, existingUrls: string[], url: string) => {
        if (!await confirmDialog("Eliminare questo documento?")) return
        // Elenco aggiornato dopo la conferma: un caricamento finito nel frattempo non va perso
        existingUrls = salCostsRef.current.find(c => c.id === costId)?.documentUrls ?? existingUrls
        try {
            if (!url.includes('/')) {
                await salCostsApi.updateDocumentUrls(costId, existingUrls.filter(u => u !== url))
                await loadData()
                return
            }
            const path = url.split('/public/documents/')[1] || url.split('/documents/')[1]
            if (path) await supabase.storage.from('documents').remove([path])
            await salCostsApi.updateDocumentUrls(costId, existingUrls.filter(u => u !== url))
            await loadData()
        } catch (e) {
            console.error(e)
            notify.error("Errore durante la rimozione del documento")
        }
    }
    const openDocument = async (url: string) => {
        if (!url.includes('/')) {
            const downloadUrl = `/api/drive/download?fileId=${encodeURIComponent(url)}&fileName=documento.pdf`
            // Se il documento e' un formato Office questa route risponde con un redirect
            // all'anteprima nativa di Google Docs/Sheets/Slides: in quel caso apriamo
            // direttamente l'URL invece di scaricare il body (che sarebbe la pagina HTML
            // di redirect). Per tutti gli altri formati verifichiamo prima l'esito reale
            // della chiamata, cosi' un errore mostra un messaggio leggibile invece di
            // aprire una scheda con il JSON grezzo dell'errore.
            const win = window.open('', '_blank')
            try {
                const res = await fetch(downloadUrl, { redirect: 'follow' })
                if (res.redirected) {
                    if (win) win.location.href = res.url
                    else window.open(res.url, '_blank')
                    return
                }
                if (!res.ok) {
                    win?.close()
                    const body = await res.json().catch(() => null)
                    notify.error(body?.error || "Impossibile aprire il documento da Google Drive")
                    return
                }
                const blob = await res.blob()
                const objectUrl = URL.createObjectURL(blob)
                if (win) win.location.href = objectUrl
                else window.open(objectUrl, '_blank')
            } catch (e) {
                console.error(e)
                win?.close()
                notify.error("Impossibile aprire il documento: errore di connessione a Google Drive")
            }
            return
        }
        try {
            const path = url.split('/public/documents/')[1] || url.split('/documents/')[1]
            if (!path) { window.open(url, '_blank'); return }
            const { data, error } = await supabase.storage.from('documents').createSignedUrl(path, 3600)
            if (error || !data?.signedUrl) { window.open(url, '_blank'); return }
            window.open(data.signedUrl, '_blank')
        } catch {
            window.open(url, '_blank')
        }
    }
    const handleDeleteCost = async (costId: string) => {
        if (!await confirmDialog("Eliminare questo costo? Verranno eliminati anche i suoi documenti.")) return
        try {
            const cost = salCosts.find(c => c.id === costId)
            if (cost?.documentUrls?.length) {
                const paths = cost.documentUrls
                    .filter(u => u.includes('/'))
                    .map(u => u.split('/public/documents/')[1] || u.split('/documents/')[1])
                    .filter(Boolean) as string[]
                if (paths.length) await supabase.storage.from('documents').remove(paths)
            }
            await salCostsApi.delete(costId)
            await loadData()
        } catch (e) {
            console.error(e)
            notify.error("Errore durante l'eliminazione del costo")
        }
    }

    // ── Manage SAL ────────────────────────────────────────────────────────────
    const handleCreateSal = async () => {
        const name = newSalInput.trim()
        if (!name || salNames.includes(name)) return
        try {
            setNewSalSaving(true)
            await salNamesApi.create(jobId, name)
            setNewSalInput('')
            await loadData()
            notify.success(`TAG "${name}" creato`)
        } catch (e) {
            console.error(e)
            notify.error("Errore durante la creazione del SAL")
        } finally {
            setNewSalSaving(false)
        }
    }
    const handleRenameSal = async (oldName: string) => {
        const newName = (editingNames[oldName] || '').trim()
        if (!newName || newName === oldName) return
        try {
            setManageSaving(oldName)
            await Promise.all([
                salApi.renameSal(jobId, oldName, newName),
                salCostsApi.renameSalInCosts(jobId, oldName, newName),
                salNamesApi.rename(jobId, oldName, newName),
            ])
            await loadData()
            setEditingNames(prev => { const n = { ...prev }; delete n[oldName]; return n })
            if (activeFilter === oldName) setActiveFilter(newName)
        } catch (e) {
            console.error(e)
            notify.error("Errore durante la rinomina del SAL")
        } finally {
            setManageSaving(null)
        }
    }
    const [salToDelete, setSalToDelete] = useState<string | null>(null)
    const handleDeleteSal = (name: string) => setSalToDelete(name)
    const doDeleteSal = async () => {
        const name = salToDelete
        setSalToDelete(null)
        if (!name) return
        try {
            setManageSaving(name)
            await Promise.all([
                salApi.deleteSal(jobId, name),
                salNamesApi.delete(jobId, name),
            ])
            await loadData()
            if (activeFilter === name) setActiveFilter('all')
        } catch (e) {
            console.error(e)
            notify.error("Errore durante l'eliminazione del SAL")
        } finally {
            setManageSaving(null)
        }
    }

    // ─────────────────────────────────────────────────────────────────────────
    if (loading || !pricesReady) return (
        <div className="flex justify-center py-12">
            <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
        </div>
    )

    return (
        <div className="space-y-4">
        <NotchTabs
            title="Costi"
            value={costTab}
            onValueChange={v => setCostTab(v as typeof costTab)}
            items={[
                { value: 'totali', label: 'Totali', icon: <Euro /> },
                { value: 'materiali', label: 'Materiali', icon: <Package /> },
                { value: 'ore', label: 'Ore operai', icon: <Users /> },
                { value: 'altri', label: 'Altri costi', icon: <ReceiptText /> },
            ]}
        >

            {/* Tasto azione nella barra scura: Gestisci TAG ed Esporta Excel */}
            <NotchActions>
                    <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                            <NotchButton className="w-8 px-0" title="Gestisci TAG ed esporta in Excel" aria-label="Gestisci TAG ed esporta in Excel">
                                <Settings />
                            </NotchButton>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                            <DropdownMenuItem onClick={() => {
                                setEditingNames(Object.fromEntries(salNames.map(n => [n, n])))
                                setNewSalInput('')
                                setIsManageSalOpen(true)
                            }}>
                                <Settings className="h-4 w-4 mr-2" />Gestisci TAG
                            </DropdownMenuItem>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem onClick={() => handleExport('all')}>
                                <Download className="h-4 w-4 mr-2" />Esporta Excel: tutti i dati
                            </DropdownMenuItem>
                            {salNames.map(name => (
                                <DropdownMenuItem key={name} onClick={() => handleExport(name)}>
                                    <Download className="h-4 w-4 mr-2" />Esporta Excel: solo TAG {name}
                                </DropdownMenuItem>
                            ))}
                        </DropdownMenuContent>
                    </DropdownMenu>
            </NotchActions>

            {/* ── TAG filter bar ─────────────────────────────────────────── */}
            <div className="flex items-center gap-2 flex-wrap">
                <span className="text-xs text-slate-500 mr-1">TAG:</span>
                <Button
                    key="all"
                    variant={activeFilter === 'all' ? "default" : "outline"}
                    size="sm"
                    onClick={() => { setActiveFilter('all'); setSelectedIds(new Set()) }}
                    className={activeFilter === 'all' ? "bg-blue-600" : ""}
                >
                    Tutti
                </Button>
                {salNames.map(f => (
                    <Button
                        key={f}
                        variant={activeFilter === f ? "default" : "outline"}
                        size="sm"
                        onClick={() => { setActiveFilter(f); setSelectedIds(new Set()) }}
                        className={activeFilter === f ? "bg-blue-600" : ""}
                    >
                        {f}
                    </Button>
                ))}
                <Button
                    key="__no_tag__"
                    variant={activeFilter === '__no_tag__' ? "default" : "outline"}
                    size="sm"
                    onClick={() => { setActiveFilter('__no_tag__'); setSelectedIds(new Set()) }}
                    className={activeFilter === '__no_tag__' ? "bg-slate-600" : ""}
                >
                    senza TAG
                </Button>
                <div className="flex items-center gap-2 ml-auto">
                </div>
            </div>

            {/* ── 1. Materiali ──────────────────────────────────────────── */}
            <Section
                icon={<Package className="h-5 w-5" />}
                title="Materiali"
                total={materialTotal}
                visible={costTab === 'materiali'}
            >
                {filteredMaterialGroups.length === 0 ? (
                    <p className="text-sm text-slate-400 text-center py-6">
                        {activeFilter === 'all' ? 'Nessun materiale trovato.' : activeFilter === '__no_tag__' ? 'Nessun materiale senza TAG.' : `Nessun materiale per il TAG "${activeFilter}".`}
                    </p>
                ) : (() => {
                    const allIds = allVisibleChildRows.map(r => r.id)
                    const allSel = allIds.length > 0 && allIds.every(id => selectedIds.has(id))
                    const someSel = !allSel && allIds.some(id => selectedIds.has(id))
                    const totalPieces = filteredMaterialGroups.reduce((s, g) => s + (g.totalPieces ?? 0), 0)
                    return (
                        <div className="overflow-x-auto">
                            <table className="w-full text-sm">
                                <thead>
                                    <tr className="border-b bg-slate-50 dark:bg-slate-800/50">
                                        <th className="p-2 w-6"></th>
                                        <th className="p-2 w-8">
                                            <Checkbox
                                                checked={allSel ? true : someSel ? 'indeterminate' : false}
                                                onCheckedChange={toggleSelectAll}
                                            />
                                        </th>
                                        <th className="text-left p-2 font-medium text-slate-500">Data</th>
                                        <th className="text-left p-2 font-medium text-slate-500">Tipo</th>
                                        <th className="text-left p-2 font-medium text-slate-500">Descrizione</th>
                                        <th className="text-right p-2 font-medium text-slate-500">Pezzi</th>
                                        <th className="text-right p-2 font-medium text-slate-500">Importo</th>
                                        <th className="text-left p-2 font-medium text-slate-500">TAG</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {filteredMaterialGroups.map(group => {
                                        const isOpen = expandedGroups.has(group.groupId)
                                        const gIds = group.children.map(c => c.id)
                                        const gAllSel = gIds.length > 0 && gIds.every(id => selectedIds.has(id))
                                        const gSomeSel = !gAllSel && gIds.some(id => selectedIds.has(id))
                                        // aggregate SAL names from children
                                        const groupSalNames = [...new Set(group.children.flatMap(c => c.salNames))]
                                        return (
                                            <>
                                                {/* ── Parent row ── */}
                                                <tr key={group.groupId} className="border-b border-slate-200 dark:border-slate-700 bg-slate-50/60 dark:bg-slate-800/20 hover:bg-slate-100 dark:hover:bg-slate-800/40">
                                                    <td className="p-2">
                                                        {group.children.length > 0 ? (
                                                            <button onClick={() => toggleGroupExpanded(group.groupId)} className="text-slate-400 hover:text-slate-700">
                                                                {isOpen ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
                                                            </button>
                                                        ) : <span className="w-4 inline-block" />}
                                                    </td>
                                                    <td className="p-2">
                                                        <Checkbox
                                                            checked={gAllSel ? true : gSomeSel ? 'indeterminate' : false}
                                                            onCheckedChange={() => toggleGroupSelection(group)}
                                                        />
                                                    </td>
                                                    <td className="p-2 text-slate-500 whitespace-nowrap text-xs">
                                                        {new Date(group.date).toLocaleDateString('it-IT')}
                                                    </td>
                                                    <td className="p-2">
                                                        {group.kind === 'exit' && <Badge variant="outline" className="border-blue-300 text-blue-700 text-xs">{group.isSale ? 'Vendita' : 'Uscita'}</Badge>}
                                                        {group.kind === 'entry' && <Badge variant="outline" className="border-orange-300 text-orange-700 text-xs">Rientro</Badge>}
                                                        {group.kind === 'ddt' && <Badge variant="outline" className="border-purple-300 text-purple-700 text-xs">Acquisto</Badge>}
                                                    </td>
                                                    <td className="p-2">
                                                        {group.linkHref ? (
                                                            <Link
                                                                href={group.linkHref}
                                                                target={isMobile ? undefined : "_blank"}
                                                                rel={isMobile ? undefined : "noopener noreferrer"}
                                                                className="font-semibold text-blue-700 dark:text-blue-400 hover:underline inline-flex items-center gap-1"
                                                                onClick={e => e.stopPropagation()}
                                                            >
                                                                {group.description}
                                                                {!isMobile && <ExternalLink className="h-3 w-3 opacity-60 shrink-0" />}
                                                            </Link>
                                                        ) : (
                                                            <div className="font-semibold text-slate-800 dark:text-slate-200">{group.description}</div>
                                                        )}
                                                        {group.detail && <div className="text-xs text-slate-400">{group.detail}</div>}
                                                        {group.children.length > 0 && (
                                                            <div className="text-xs text-slate-400">{group.children.length} {group.children.length === 1 ? 'articolo' : 'articoli'}</div>
                                                        )}
                                                    </td>
                                                    <td className={`p-2 text-right font-mono whitespace-nowrap text-xs ${(group.totalPieces ?? 0) < 0 ? 'text-red-600' : 'text-slate-600'}`}>
                                                        {group.totalPieces !== undefined
                                                            ? formatNumber(group.totalPieces, { maximumFractionDigits: 3 })
                                                            : '—'}
                                                    </td>
                                                    <td className={`p-2 text-right font-mono font-medium ${group.totalAmount < 0 ? 'text-red-600' : 'text-slate-700 dark:text-slate-300'}`}>
                                                        {group.totalAmount !== 0 ? `€ ${fmt(group.totalAmount)}` : '—'}
                                                    </td>
                                                    <td className="p-2">
                                                        <div className="flex flex-wrap gap-1">
                                                            {groupSalNames.map(name => (
                                                                <span key={name} className="text-xs bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300 rounded px-1.5 py-0.5">{name}</span>
                                                            ))}
                                                        </div>
                                                    </td>
                                                </tr>

                                                {/* ── Child rows ── */}
                                                {isOpen && group.children.map(child => (
                                                    <tr key={child.id} className="border-b border-slate-100 dark:border-slate-800/60 bg-white dark:bg-slate-900/20 hover:bg-slate-50/80">
                                                        <td className="p-2"></td>
                                                        <td className="p-2 pl-4">
                                                            <Checkbox checked={selectedIds.has(child.id)} onCheckedChange={() => toggleSelect(child.id)} />
                                                        </td>
                                                        <td className="p-2 text-slate-400 whitespace-nowrap text-xs">
                                                            {new Date(child.date).toLocaleDateString('it-IT')}
                                                        </td>
                                                        <td className="p-2"></td>
                                                        <td className="p-2 pl-4">
                                                            <div className="text-slate-700 dark:text-slate-300 flex flex-wrap items-center gap-1.5">
                                                                <span>{child.description}</span>
                                                                {child.isFictitious && (
                                                                    <Badge variant="outline" className="bg-amber-50 dark:bg-amber-900/30 text-amber-700 dark:text-amber-400 border-amber-200 dark:border-amber-800 text-[10px] h-5 px-1.5 font-normal">
                                                                        Fittizio
                                                                    </Badge>
                                                                )}
                                                                {child.kind === 'exit' && (child.supplierName || child.purchaseRef) && (
                                                                    <span className="text-xs text-slate-400">
                                                                        ({[
                                                                            child.purchaseRef && `DDT ${child.purchaseRef}`,
                                                                            child.supplierName,
                                                                        ].filter(Boolean).join(' · ')})
                                                                    </span>
                                                                )}
                                                            </div>
                                                        </td>
                                                        <td className={`p-2 text-right font-mono text-xs whitespace-nowrap ${(child.pieces ?? 0) < 0 ? 'text-red-500' : 'text-slate-500'}`}>
                                                            {child.pieces !== undefined
                                                                ? `${formatNumber(child.pieces, { maximumFractionDigits: 3 })}${child.unit ? ' ' + child.unit : ''}`
                                                                : '—'}
                                                        </td>
                                                        <td className={`p-2 text-right font-mono text-xs ${child.amount < 0 ? 'text-red-500' : 'text-slate-600'}`}>
                                                            {child.amount !== 0 ? `€ ${fmt(child.amount)}` : '—'}
                                                        </td>
                                                        <td className="p-2">
                                                            <div className="flex flex-wrap gap-1">
                                                                {child.salNames.map(name => (
                                                                    <span key={name} className="inline-flex items-center gap-1 text-xs bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300 rounded px-1.5 py-0.5">
                                                                        {name}
                                                                        <button onClick={() => handleRemoveFromSal(child, name)} className="hover:text-red-500">
                                                                            <X className="h-3 w-3" />
                                                                        </button>
                                                                    </span>
                                                                ))}
                                                            </div>
                                                        </td>
                                                    </tr>
                                                ))}
                                            </>
                                        )
                                    })}
                                </tbody>
                                <tfoot>
                                    <tr className="border-t-2 border-slate-200 bg-slate-50 dark:bg-slate-800/50 font-semibold text-sm">
                                        <td colSpan={5} className="p-2 text-slate-600">Totale</td>
                                        <td className={`p-2 text-right font-mono ${totalPieces < 0 ? 'text-red-600' : 'text-slate-700'}`}>
                                            {formatNumber(totalPieces, { maximumFractionDigits: 3 })}
                                        </td>
                                        <td className={`p-2 text-right font-mono ${materialTotal < 0 ? 'text-red-600' : 'text-slate-700'}`}>
                                            € {fmt(materialTotal)}
                                        </td>
                                        <td className="p-2"></td>
                                    </tr>
                                </tfoot>
                            </table>
                        </div>
                    )
                })()}
            </Section>

            {/* ── 2. Ore Operai ─────────────────────────────────────────── */}
            <Section
                icon={<Users className="h-5 w-5" />}
                title="Ore Operai"
                total={workerTotal}
                visible={costTab === 'ore'}
            >
                {(() => {
                    const whItems = salItems.filter(s =>
                        s.itemType === 'worker_hours' &&
                        (activeFilter === 'all' || (activeFilter === '__no_tag__' ? !s.salName : s.salName === activeFilter))
                    )

                    if (filteredWorkerRows.length === 0 && whItems.length === 0) {
                        return (
                            <p className="text-sm text-slate-400 text-center py-6">
                                {activeFilter === 'all' || activeFilter === '__no_tag__' ? 'Nessuna presenza registrata.' : `Nessuna ore operai per il TAG "${activeFilter}".`}
                            </p>
                        )
                    }

                    return (
                        <div className="space-y-3">
                            {/* Riepilogo per operaio */}
                            {filteredWorkerRows.length > 0 && (
                                <div className="overflow-x-auto">
                                    <table className="w-full text-sm">
                                        <thead>
                                            <tr className="border-b bg-slate-50 dark:bg-slate-800/50">
                                                <th className="text-left p-2 font-medium text-slate-500">Operaio</th>
                                                <th className="text-right p-2 font-medium text-slate-500">Ore Norm.</th>
                                                <th className="text-right p-2 font-medium text-slate-500">Ore Trasf.</th>
                                                <th className="text-right p-2 font-medium text-slate-500">Costo</th>
                                                <th className="w-10 p-2"></th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {filteredWorkerRows.map(row => {
                                                const hasMonths = !!row.days
                                                const isOpen = hasMonths && expandedWorkers.has(row.workerId)
                                                return (
                                                    <Fragment key={row.workerId}>
                                                        <tr className="border-b border-slate-100 dark:border-slate-800">
                                                            <td className="p-2 font-medium text-slate-800 dark:text-slate-200 capitalize">
                                                                {hasMonths ? (
                                                                    <button className="flex items-center gap-1 capitalize text-left" onClick={() => toggleWorkerExpanded(row.workerId)} title="Mostra le ore mese per mese">
                                                                        {isOpen ? <ChevronDown className="h-4 w-4 text-slate-400" /> : <ChevronRight className="h-4 w-4 text-slate-400" />}
                                                                        {row.workerName}
                                                                    </button>
                                                                ) : row.workerName}
                                                            </td>
                                                            <td className="p-2 text-right text-slate-600">{row.normalHours.toFixed(1)}h</td>
                                                            <td className="p-2 text-right text-slate-600">{row.transferHours.toFixed(1)}h</td>
                                                            <td className="p-2 text-right font-medium">€ {fmt(row.total)}</td>
                                                            <td className="p-2 text-right">
                                                                {hasMonths && (row.days!.length > 0 && row.days!.every(d => savedWorkerDays.has(`${row.workerId}|${d.date}`))
                                                                    ? <span className="text-[10px] text-slate-400" title="Tutte le ore sono già in un TAG">in TAG</span>
                                                                    : <button className="text-slate-400 hover:text-blue-600" title="Aggiungi il totale a un TAG" onClick={() => openTagTarget(row.workerId, null)}>
                                                                        <Tag className="h-4 w-4" />
                                                                    </button>)}
                                                            </td>
                                                        </tr>
                                                        {isOpen && monthsOfWorker(row).map(m => (
                                                            <tr key={m.key} className="border-b border-slate-100 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/30 text-xs">
                                                                <td className="py-1.5 pl-8 pr-2 text-slate-600">{monthLabel(m.key)}</td>
                                                                <td className="p-1.5 text-right text-slate-600">{m.worked ? `${m.normal.toFixed(1)}h` : '—'}</td>
                                                                <td className="p-1.5 text-right text-slate-600">{m.worked ? `${m.transfer.toFixed(1)}h` : '—'}</td>
                                                                <td className="p-1.5 text-right">{m.worked ? `€ ${fmt(m.cost)}` : '—'}</td>
                                                                <td className="p-1.5 text-right">
                                                                    {m.worked && (m.allSaved
                                                                        ? <span className="text-[10px] text-slate-400" title="Tutte le ore di questo mese sono già in un TAG">in TAG</span>
                                                                        : <button className="text-slate-400 hover:text-blue-600" title="Aggiungi questo mese a un TAG" onClick={() => openTagTarget(row.workerId, m.key)}>
                                                                            <Tag className="h-3.5 w-3.5" />
                                                                        </button>)}
                                                                </td>
                                                            </tr>
                                                        ))}
                                                    </Fragment>
                                                )
                                            })}
                                        </tbody>
                                    </table>
                                </div>
                            )}

                            {/* Dettaglio giornaliero per registrazione SAL — espandibile inline */}
                            {whItems.length > 0 && (
                                <div className="border-t pt-3 space-y-2">
                                    <p className="text-xs font-medium text-slate-500 uppercase tracking-wide mb-1">Dettaglio presenze per SAL</p>
                                    {whItems.map(item => {
                                        const isOpen = expandedWHItems.has(item.id)
                                        return (
                                            <div key={item.id} className="border border-slate-200 dark:border-slate-700 rounded-md overflow-hidden">
                                                {/* Header row */}
                                                <div
                                                    className="flex items-center gap-2 px-3 py-2 bg-slate-50 dark:bg-slate-800/40 cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-800/60 select-none"
                                                    onClick={() => toggleWHExpanded(item.id)}
                                                >
                                                    {isOpen
                                                        ? <ChevronDown className="h-4 w-4 text-slate-400 shrink-0" />
                                                        : <ChevronRight className="h-4 w-4 text-slate-400 shrink-0" />
                                                    }
                                                    {editingWhTag === item.id ? (
                                                        <div className="flex items-center gap-1 shrink-0" onClick={e => e.stopPropagation()}>
                                                            <Select value={editWhTagValue} onValueChange={setEditWhTagValue}>
                                                                <SelectTrigger className="h-7 text-xs w-36">
                                                                    <SelectValue placeholder="Nessun TAG" />
                                                                </SelectTrigger>
                                                                <SelectContent>
                                                                    <SelectItem value="__none__">Nessun TAG</SelectItem>
                                                                    {salNames.map(n => <SelectItem key={n} value={n}>{n}</SelectItem>)}
                                                                </SelectContent>
                                                            </Select>
                                                            <Button size="sm" className="h-7 text-xs px-2" onClick={() => handleUpdateWhTag(item.id)}>OK</Button>
                                                            <Button size="sm" variant="ghost" className="h-7 text-xs px-1" onClick={() => setEditingWhTag(null)}>✕</Button>
                                                        </div>
                                                    ) : (
                                                        <button
                                                            className="text-xs bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-300 rounded px-1.5 py-0.5 font-medium shrink-0 hover:bg-blue-200"
                                                            title="Clicca per cambiare TAG"
                                                            onClick={e => { e.stopPropagation(); setEditingWhTag(item.id); setEditWhTagValue(item.salName || '__none__') }}
                                                        >
                                                            {item.salName || <span className="italic opacity-60">senza TAG</span>}
                                                        </button>
                                                    )}
                                                    <span className="text-xs text-slate-500">
                                                        {item.dateFrom && item.dateTo
                                                            ? `${new Date(item.dateFrom).toLocaleDateString('it-IT')} – ${new Date(item.dateTo).toLocaleDateString('it-IT')}`
                                                            : '—'}
                                                    </span>
                                                    <span className="ml-auto text-sm font-semibold text-slate-700 dark:text-slate-300 shrink-0">
                                                        {item.workerHoursData ? `€ ${fmt(item.workerHoursData.grandTotal)}` : '—'}
                                                    </span>
                                                    <button
                                                        onClick={async e => { e.stopPropagation(); if (!await confirmDialog("Togliere questa voce dal TAG?")) return; salApi.deleteItem(item.id).then(loadData) }}
                                                        className="text-slate-300 hover:text-red-500 shrink-0 ml-1"
                                                    >
                                                        <X className="h-3.5 w-3.5" />
                                                    </button>
                                                </div>
                                                {/* Cross-table: visible when expanded */}
                                                {isOpen && item.workerHoursData && (
                                                    <div className="p-3 bg-white dark:bg-slate-900/20">
                                                        <WorkerHoursTable data={item.workerHoursData} />
                                                    </div>
                                                )}
                                            </div>
                                        )
                                    })}
                                </div>
                            )}
                        </div>
                    )
                })()}
            </Section>

            {/* ── 3. Altri Costi ────────────────────────────────────────── */}
            <Section
                icon={<ReceiptText className="h-5 w-5" />}
                title="Altri Costi"
                total={otherCostsTotal}
                visible={costTab === 'altri'}
            >
                {filteredCosts.length === 0 ? (
                    <p className="text-sm text-slate-400 text-center py-6">
                        {activeFilter === 'all' ? 'Nessun costo aggiuntivo.' : activeFilter === '__no_tag__' ? 'Nessun costo senza TAG.' : `Nessun costo per il TAG "${activeFilter}".`}
                    </p>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full text-sm">
                            <thead>
                                <tr className="border-b bg-slate-50 dark:bg-slate-800/50">
                                    <th className="text-left p-2 font-medium text-slate-500">Descrizione</th>
                                    <th className="text-left p-2 font-medium text-slate-500">TAG</th>
                                    <th className="text-right p-2 font-medium text-slate-500">Importo</th>
                                    <th className="text-left p-2 font-medium text-slate-500">Allegati</th>
                                    <th className="w-8 p-2"></th>
                                </tr>
                            </thead>
                            <tbody>
                                {filteredCosts.map(cost => (
                                    <tr key={cost.id} className="border-b border-slate-100 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/30">
                                        <td className="p-2 font-medium text-slate-800 dark:text-slate-200">
                                            <button
                                                onClick={() => handleOpenEditCost(cost)}
                                                className="text-left hover:underline decoration-dotted"
                                                title="Clicca per modificare"
                                            >
                                                {cost.description}
                                            </button>
                                        </td>
                                        <td className="p-2">
                                            {editingCostSal === cost.id ? (
                                                <div className="flex items-center gap-1">
                                                    <Select value={editCostSalValue} onValueChange={setEditCostSalValue}>
                                                        <SelectTrigger className="h-7 text-xs w-32">
                                                            <SelectValue placeholder="Nessun TAG" />
                                                        </SelectTrigger>
                                                        <SelectContent>
                                                            <SelectItem value="__none__">Nessun TAG</SelectItem>
                                                            {salNames.map(n => <SelectItem key={n} value={n}>{n}</SelectItem>)}
                                                        </SelectContent>
                                                    </Select>
                                                    <Button size="sm" className="h-7 text-xs px-2" onClick={() => handleUpdateCostSal(cost.id, editCostSalValue === '__none__' ? null : editCostSalValue)}>OK</Button>
                                                    <Button size="sm" variant="ghost" className="h-7 text-xs px-1" onClick={() => setEditingCostSal(null)}>✕</Button>
                                                </div>
                                            ) : (
                                                <button
                                                    className="text-xs rounded px-1.5 py-0.5 hover:bg-slate-100"
                                                    onClick={() => { setEditingCostSal(cost.id); setEditCostSalValue(cost.salName || '__none__') }}
                                                    title="Clicca per cambiare TAG"
                                                >
                                                    {cost.salName
                                                        ? <span className="bg-blue-100 text-blue-800 rounded px-1.5 py-0.5">{cost.salName}</span>
                                                        : <span className="text-slate-400 italic">—</span>}
                                                </button>
                                            )}
                                        </td>
                                        <td className="p-2 text-right font-mono font-medium">
                                            <button
                                                onClick={() => handleOpenEditCost(cost)}
                                                className="hover:underline decoration-dotted"
                                                title="Clicca per modificare"
                                            >
                                                € {fmt(cost.amount)}
                                            </button>
                                        </td>
                                        <td className="p-2">
                                            <div className="flex items-center gap-1 flex-wrap">
                                                {cost.documentUrls.map((url, i) => (
                                                    <div key={i} className="flex items-center gap-0.5">
                                                        <button
                                                            onClick={() => openDocument(url)}
                                                            className="text-xs text-blue-600 hover:underline flex items-center gap-0.5"
                                                            title={`Documento ${i + 1}`}
                                                        >
                                                            <Paperclip className="h-3 w-3" />
                                                            <span>{i + 1}</span>
                                                        </button>
                                                        <button
                                                            onClick={() => handleDeleteCostDoc(cost.id, cost.documentUrls, url)}
                                                            className="text-slate-300 hover:text-red-500"
                                                        >
                                                            <X className="h-3 w-3" />
                                                        </button>
                                                    </div>
                                                ))}
                                                <label
                                                    className={`cursor-pointer rounded px-1 ${dragOverRowId === cost.id ? 'bg-blue-100 text-blue-600' : 'text-slate-400 hover:text-blue-600'}`}
                                                    title="Allega documento (clicca o trascina un file qui)"
                                                    onDragOver={e => { e.preventDefault(); setDragOverRowId(cost.id) }}
                                                    onDragLeave={() => setDragOverRowId(null)}
                                                    onDrop={e => handleRowDocDrop(e, cost.id, cost.documentUrls)}
                                                >
                                                    {uploadingCostId === cost.id
                                                        ? <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                                        : <Paperclip className="h-3.5 w-3.5" />
                                                    }
                                                    <input
                                                        type="file"
                                                        className="hidden"
                                                        accept=".pdf,.jpg,.jpeg,.png,.webp"
                                                        onChange={e => {
                                                            const f = e.target.files?.[0]
                                                            if (f) handleUploadCostDoc(cost.id, cost.documentUrls, f)
                                                            e.target.value = ''
                                                        }}
                                                    />
                                                </label>
                                            </div>
                                            {uploadingCostId === cost.id && (
                                                <div className="w-20">
                                                    <UploadStatusBar state={costDocBatchUpload.statuses[0]} />
                                                </div>
                                            )}
                                        </td>
                                        <td className="p-2">
                                            <div className="flex items-center gap-1.5">
                                                <button onClick={() => handleOpenEditCost(cost)} className="text-slate-300 hover:text-blue-600" title="Modifica">
                                                    <Pencil className="h-3.5 w-3.5" />
                                                </button>
                                                <button onClick={() => handleDeleteCost(cost.id)} className="text-slate-300 hover:text-red-500" title="Elimina">
                                                    <X className="h-3.5 w-3.5" />
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </Section>

            {/* ── 4. Totali ──────────────────────────────────────────────── */}
            <Section
                icon={<Euro className="h-5 w-5" />}
                visible={costTab === 'totali'}
                total={grandTotal}
                statLabel="Totale complessivo"
            >
                <table className="w-full text-sm">
                    <tbody>
                        <tr className="border-b border-slate-100">
                            <td className="py-2 text-slate-600 flex items-center gap-2">
                                <Package className="h-4 w-4 text-slate-400" /> Materiali
                            </td>
                            <td className="py-2 text-right font-mono">€ {fmt(materialTotal)}</td>
                        </tr>
                        <tr className="border-b border-slate-100">
                            <td className="py-2 text-slate-600 flex items-center gap-2">
                                <Users className="h-4 w-4 text-slate-400" /> Ore Operai
                            </td>
                            <td className="py-2 text-right font-mono">€ {fmt(workerTotal)}</td>
                        </tr>
                        <tr className="border-b border-slate-100">
                            <td className="py-2 text-slate-600 flex items-center gap-2">
                                <ReceiptText className="h-4 w-4 text-slate-400" /> Altri Costi
                            </td>
                            <td className="py-2 text-right font-mono">€ {fmt(otherCostsTotal)}</td>
                        </tr>
                        <tr className="bg-blue-50 dark:bg-blue-900/20 font-bold text-blue-800 dark:text-blue-200">
                            <td className="py-3 px-2 rounded-l flex items-center gap-2">
                                <Euro className="h-4 w-4" /> Totale Complessivo
                            </td>
                            <td className="py-3 px-2 text-right font-mono text-lg rounded-r">€ {fmt(grandTotal)}</td>
                        </tr>
                    </tbody>
                </table>
            </Section>

            {/* ── Dialogs ─────────────────────────────────────────────────── */}

            {/* Add to TAG */}
            <Dialog open={isAddSalOpen} onOpenChange={setIsAddSalOpen}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>Aggiungi al TAG</DialogTitle>
                        <DialogDescription>Assegna le {selectedIds.size} voci selezionate a un TAG.</DialogDescription>
                    </DialogHeader>
                    <div className="space-y-4 py-2">
                        {salNames.length > 0 && (
                            <div className="flex gap-2">
                                <Button variant={addSalMode === 'existing' ? 'default' : 'outline'} size="sm" onClick={() => setAddSalMode('existing')}>TAG esistente</Button>
                                <Button variant={addSalMode === 'new' ? 'default' : 'outline'} size="sm" onClick={() => setAddSalMode('new')}>Nuovo TAG</Button>
                            </div>
                        )}
                        {addSalMode === 'existing' && salNames.length > 0 ? (
                            <div className="space-y-2">
                                <Label>Seleziona TAG</Label>
                                <Select value={addSalName} onValueChange={setAddSalName}>
                                    <SelectTrigger><SelectValue placeholder="Seleziona un TAG" /></SelectTrigger>
                                    <SelectContent>{salNames.map(n => <SelectItem key={n} value={n}>{n}</SelectItem>)}</SelectContent>
                                </Select>
                            </div>
                        ) : (
                            <div className="space-y-2">
                                <Label>Nome TAG</Label>
                                <Input placeholder="Es. TAG 1, Fase Luglio, ..." value={addSalName} onChange={e => setAddSalName(e.target.value)} />
                            </div>
                        )}
                    </div>
                    <DialogFooter>
                        <Button variant="outline" onClick={() => setIsAddSalOpen(false)}>Annulla</Button>
                        <Button onClick={handleAddSal} disabled={!addSalName.trim() || isSaving}>
                            {isSaving && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}Conferma
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            {/* Totale o mese di un operaio → TAG */}
            <Dialog open={!!tagTarget} onOpenChange={o => { if (!o) setTagTarget(null) }}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>Aggiungi ore al TAG</DialogTitle>
                        <DialogDescription>
                            {tagTarget && `${workerCosts.find(r => r.workerId === tagTarget.workerId)?.workerName ?? ''} · ${tagTarget.monthKey ? monthLabel(tagTarget.monthKey) : 'tutte le ore'}. I giorni già salvati in un TAG vengono saltati.`}
                        </DialogDescription>
                    </DialogHeader>
                    <div className="space-y-4 py-2">
                        {salNames.length > 0 && (
                            <div className="flex gap-2">
                                <Button variant={tagTargetMode === 'existing' ? 'default' : 'outline'} size="sm" onClick={() => setTagTargetMode('existing')}>TAG esistente</Button>
                                <Button variant={tagTargetMode === 'new' ? 'default' : 'outline'} size="sm" onClick={() => { setTagTargetMode('new'); setTagTargetName('') }}>Nuovo TAG</Button>
                            </div>
                        )}
                        {tagTargetMode === 'existing' && salNames.length > 0 ? (
                            <div className="space-y-2">
                                <Label>Seleziona TAG</Label>
                                <Select value={tagTargetName} onValueChange={setTagTargetName}>
                                    <SelectTrigger><SelectValue placeholder="Seleziona un TAG" /></SelectTrigger>
                                    <SelectContent>{salNames.map(n => <SelectItem key={n} value={n}>{n}</SelectItem>)}</SelectContent>
                                </Select>
                            </div>
                        ) : (
                            <div className="space-y-2">
                                <Label>Nome TAG</Label>
                                <Input placeholder="Es. TAG 1, Fase Luglio, ..." value={tagTargetName} onChange={e => setTagTargetName(e.target.value)} />
                            </div>
                        )}
                    </div>
                    <DialogFooter>
                        <Button variant="outline" onClick={() => setTagTarget(null)}>Annulla</Button>
                        <Button onClick={handleSaveTagTarget} disabled={!tagTargetName.trim() || tagTargetSaving}>
                            {tagTargetSaving && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}Conferma
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            {/* Worker Hours */}
            <Dialog open={isWorkerHoursOpen} onOpenChange={setIsWorkerHoursOpen}>
                <DialogContent className="max-w-xl max-h-[90vh] overflow-y-auto">
                    <DialogHeader>
                        <DialogTitle>Aggiungi ore operai al TAG</DialogTitle>
                        <DialogDescription>Scegli il periodo e il TAG: le ore vengono calcolate e salvate in automatico. Le ore già salvate in un TAG non si possono aggiungere di nuovo.</DialogDescription>
                    </DialogHeader>
                    <div className="space-y-4 py-2">
                        {whDateHint?.first && (
                            <div className="flex items-center gap-2 text-xs text-slate-500 bg-slate-50 dark:bg-slate-800 rounded p-2">
                                <span>Prima presenza:</span>
                                <button className="font-semibold text-blue-600 hover:underline" onClick={() => { setWhDateFrom(whDateHint.first!) }}>
                                    {new Date(whDateHint.first).toLocaleDateString('it-IT')}
                                </button>
                                <span className="mx-1">—</span>
                                <span>Ultima:</span>
                                <button className="font-semibold text-blue-600 hover:underline" onClick={() => { setWhDateTo(whDateHint.last!) }}>
                                    {new Date(whDateHint.last!).toLocaleDateString('it-IT')}
                                </button>
                                <button className="ml-auto text-blue-600 hover:underline font-medium" onClick={() => { setWhDateFrom(whDateHint.first!); setWhDateTo(whDateHint.last!) }}>
                                    Usa entrambe
                                </button>
                            </div>
                        )}
                        <div className="grid grid-cols-2 gap-4">
                            <div className="space-y-2">
                                <Label>Data inizio</Label>
                                <Input type="date" value={whDateFrom} onChange={e => setWhDateFrom(e.target.value)} />
                            </div>
                            <div className="space-y-2">
                                <Label>Data fine</Label>
                                <Input type="date" value={whDateTo} onChange={e => setWhDateTo(e.target.value)} />
                            </div>
                        </div>
                        <div className="space-y-2">
                            <Label>TAG (opzionale)</Label>
                            <div className="flex gap-2">
                                <Select value={whSalName} onValueChange={setWhSalName}>
                                    <SelectTrigger className="flex-1"><SelectValue placeholder="Seleziona o digita un TAG" /></SelectTrigger>
                                    <SelectContent>
                                        {salNames.map(n => <SelectItem key={n} value={n}>{n}</SelectItem>)}
                                    </SelectContent>
                                </Select>
                                <Input
                                    placeholder="Nuovo nome TAG..."
                                    value={salNames.includes(whSalName) ? '' : whSalName}
                                    onChange={e => setWhSalName(e.target.value)}
                                    className="flex-1"
                                />
                            </div>
                        </div>
                    </div>
                    <DialogFooter>
                        <Button variant="outline" onClick={() => setIsWorkerHoursOpen(false)}>Annulla</Button>
                        <Button onClick={handleSaveWorkerHours} disabled={!whDateFrom || !whDateTo || whSaving}>
                            {whSaving && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}Calcola e aggiungi al TAG
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            {/* View Worker Hours */}
            <Dialog open={!!viewingWH} onOpenChange={open => !open && setViewingWH(null)}>
                <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
                    <DialogHeader>
                        <DialogTitle>{viewingWHTitle || 'Ore Operai'}</DialogTitle>
                        {viewingWH?.dateFrom && (
                            <DialogDescription>
                                {new Date(viewingWH.dateFrom).toLocaleDateString('it-IT')} – {new Date(viewingWH.dateTo).toLocaleDateString('it-IT')}
                            </DialogDescription>
                        )}
                    </DialogHeader>
                    {viewingWH && <WorkerHoursTable data={viewingWH} />}
                </DialogContent>
            </Dialog>

            {/* Add Cost */}
            <Dialog open={isAddCostOpen} onOpenChange={setIsAddCostOpen}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>Aggiungi Costo</DialogTitle>
                        <DialogDescription>Aggiungi un costo aggiuntivo alla commessa.</DialogDescription>
                    </DialogHeader>
                    <div className="space-y-4 py-2">
                        <div className="space-y-2">
                            <Label>Descrizione</Label>
                            <Input placeholder="Es. Noleggio ponteggio, Smaltimento, ..." value={newCostDesc} onChange={e => setNewCostDesc(e.target.value)} />
                        </div>
                        <div className="space-y-2">
                            <Label>Importo (€)</Label>
                            <Input type="number" step="0.01" min="0" placeholder="0.00" value={newCostAmount} onChange={e => setNewCostAmount(e.target.value)} />
                        </div>
                        <div className="space-y-2">
                            <Label>TAG (opzionale)</Label>
                            <Select value={newCostSal} onValueChange={setNewCostSal}>
                                <SelectTrigger><SelectValue placeholder="Nessun TAG" /></SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="__none__">Nessun TAG</SelectItem>
                                    {salNames.map(n => <SelectItem key={n} value={n}>{n}</SelectItem>)}
                                </SelectContent>
                            </Select>
                        </div>
                        <div className="space-y-2">
                            <Label>Allegati (opzionale, puoi anche trascinare i file qui)</Label>
                            <label
                                className={`flex items-center gap-2 cursor-pointer border border-dashed rounded-md p-3 transition-colors ${dragOverAddCost ? 'border-blue-400 bg-blue-50/40 dark:bg-blue-950' : 'border-slate-300 hover:border-blue-400 hover:bg-blue-50/40'}`}
                                onDragOver={e => { e.preventDefault(); setDragOverAddCost(true) }}
                                onDragLeave={() => setDragOverAddCost(false)}
                                onDrop={handleAddCostFilesDrop}
                            >
                                <Paperclip className="h-4 w-4 text-slate-400 shrink-0" />
                                <span className="text-sm text-slate-500">
                                    {newCostFiles.length === 0 ? 'Clicca o trascina qui i documenti…' : `${newCostFiles.length} file selezionati`}
                                </span>
                                <input
                                    type="file"
                                    multiple
                                    className="hidden"
                                    accept=".pdf,.jpg,.jpeg,.png,.webp"
                                    disabled={costSaving}
                                    onChange={e => setNewCostFiles(Array.from(e.target.files || []))}
                                />
                            </label>
                            {newCostFiles.length > 0 && (
                                <ul className="text-xs text-slate-500 space-y-1 pl-1">
                                    {newCostFiles.map((f, i) => (
                                        <li key={i}>
                                            <span className="flex items-center gap-1">
                                                <Paperclip className="h-3 w-3" />{f.name}
                                            </span>
                                            {costSaving && <UploadStatusBar state={addCostBatchUpload.statuses[i]} />}
                                        </li>
                                    ))}
                                </ul>
                            )}
                        </div>
                    </div>
                    <DialogFooter>
                        <Button variant="outline" onClick={() => setIsAddCostOpen(false)}>Annulla</Button>
                        <Button onClick={handleAddCost} disabled={!newCostDesc.trim() || !newCostAmount || costSaving}>
                            {costSaving && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}Salva
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            {/* Modifica Costo */}
            <Dialog open={!!editingCost} onOpenChange={open => { if (!open) setEditingCost(null) }}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>Modifica Costo</DialogTitle>
                        <DialogDescription>Modifica descrizione e importo del costo.</DialogDescription>
                    </DialogHeader>
                    <div className="space-y-4 py-2">
                        <div className="space-y-2">
                            <Label>Descrizione</Label>
                            <Input placeholder="Es. Noleggio ponteggio, Smaltimento, ..." value={editCostDesc} onChange={e => setEditCostDesc(e.target.value)} />
                        </div>
                        <div className="space-y-2">
                            <Label>Importo (€)</Label>
                            <Input type="number" step="0.01" min="0" placeholder="0.00" value={editCostAmount} onChange={e => setEditCostAmount(e.target.value)} />
                        </div>
                    </div>
                    <DialogFooter>
                        <Button variant="outline" onClick={() => setEditingCost(null)}>Annulla</Button>
                        <Button onClick={handleSaveEditCost} disabled={!editCostDesc.trim() || !editCostAmount || editCostSaving}>
                            {editCostSaving && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}Salva
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            {/* Gestisci TAG */}
            <Dialog open={isManageSalOpen} onOpenChange={setIsManageSalOpen}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>Gestisci TAG</DialogTitle>
                        <DialogDescription>Crea, rinomina o elimina i TAG.</DialogDescription>
                    </DialogHeader>
                    <div className="space-y-4 py-2">
                        {/* Crea nuovo TAG */}
                        <div className="space-y-2">
                            <Label className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Crea nuovo TAG</Label>
                            <div className="flex gap-2">
                                <Input
                                    placeholder="Es. TAG 1, Fase Luglio…"
                                    value={newSalInput}
                                    onChange={e => setNewSalInput(e.target.value)}
                                    onKeyDown={e => e.key === 'Enter' && handleCreateSal()}
                                    className="flex-1"
                                />
                                <Button
                                    size="sm"
                                    onClick={handleCreateSal}
                                    disabled={!newSalInput.trim() || salNames.includes(newSalInput.trim()) || newSalSaving}
                                    className="bg-blue-600 hover:bg-blue-700"
                                >
                                    {newSalSaving ? <Loader2 className="h-4 w-4 animate-spin" /> : <PlusCircle className="h-4 w-4" />}
                                </Button>
                            </div>
                            {newSalInput.trim() && salNames.includes(newSalInput.trim()) && (
                                <p className="text-xs text-red-500">Nome già esistente</p>
                            )}
                        </div>

                        {/* Elenco TAG esistenti */}
                        {salNames.length > 0 && (
                            <div className="space-y-2">
                                <Label className="text-xs font-semibold text-slate-500 uppercase tracking-wide">TAG esistenti</Label>
                                {salNames.map(name => (
                                    <div key={name} className="flex items-center gap-2">
                                        <Input
                                            value={editingNames[name] ?? name}
                                            onChange={e => setEditingNames(prev => ({ ...prev, [name]: e.target.value }))}
                                            className="flex-1"
                                        />
                                        <Button size="sm" variant="outline"
                                            disabled={manageSaving === name || (editingNames[name] || '').trim() === name || !(editingNames[name] || '').trim()}
                                            onClick={() => handleRenameSal(name)}
                                        >
                                            {manageSaving === name ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Rinomina'}
                                        </Button>
                                        <Button size="sm" variant="destructive" disabled={manageSaving === name} onClick={() => handleDeleteSal(name)}>
                                            <X className="h-4 w-4" />
                                        </Button>
                                    </div>
                                ))}
                            </div>
                        )}
                        {salNames.length === 0 && (
                            <p className="text-sm text-slate-400 text-center py-2">Nessun TAG creato.</p>
                        )}
                    </div>
                    <DialogFooter>
                        <Button variant="outline" onClick={() => setIsManageSalOpen(false)}>Chiudi</Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            <ConfirmDeleteDialog
                open={!!salToDelete}
                onOpenChange={(o) => { if (!o) setSalToDelete(null) }}
                title="Elimina TAG"
                description={`Eliminare il TAG "${salToDelete ?? ''}" e tutte le sue voci?`}
                onConfirm={doDeleteSal}
            />
        </NotchTabs>
        <FloatingAddButton
            label="Azioni"
            actions={[
                { label: selectedIds.size > 0 ? `Aggiungi al TAG (${selectedIds.size})` : "Aggiungi al TAG", onClick: () => {
                    if (selectedIds.size === 0) { notify.error("Seleziona prima le voci dei Materiali da aggiungere al TAG"); setCostTab('materiali'); return }
                    handleOpenAddSal()
                } },
                { label: "Aggiungi ore operai al TAG", onClick: handleOpenWorkerHours },
                { label: "Aggiungi costo", onClick: () => {
                    setNewCostDesc(''); setNewCostAmount('')
                    setNewCostSal(activeFilter !== 'all' ? activeFilter : '__none__')
                    setIsAddCostOpen(true)
                } },
            ]}
        />
        </div>
    )
}
