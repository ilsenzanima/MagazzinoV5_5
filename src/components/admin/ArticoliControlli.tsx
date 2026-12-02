"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import Link from "next/link"
import { AlertTriangle, ExternalLink, Loader2, ShieldCheck } from "lucide-react"
import { NotchTabs, NotchActions, NotchHelp, NotchSearch } from "@/components/ui/notch-tabs"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Checkbox } from "@/components/ui/checkbox"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { useAuth } from "@/components/auth-provider"
import { inventoryApi, UntrackedStockItem, NegativeLotMovement, OrphanedJobReference } from "@/lib/services/inventory"
import { InventoryItem } from "@/lib/types"
import { notify } from "@/lib/notify"

type UnverifiedItem = InventoryItem & { createdAt: string }

type Kind = "nuovi" | "fuori-lotto" | "lotti-negativi" | "commesse-eliminate"

const KIND_LABEL: Record<Kind, string> = {
  nuovi: "Nuovo articolo",
  "fuori-lotto": "Fuori lotto",
  "lotti-negativi": "Lotto negativo",
  "commesse-eliminate": "Materiali orfani di commesse",
}
const KINDS = Object.keys(KIND_LABEL) as Kind[]

const HELP = [
  "Nuovo articolo: appena creato, in attesa di verifica. Controlla i dati (in particolare il coefficiente) e spunta quando è tutto corretto.",
  "Fuori lotto: lo stock a magazzino non è tutto coperto da lotti d'acquisto residui, di solito per un movimento agganciato al lotto sbagliato.",
  "Lotto negativo: riga di bolla collegata a un lotto d'acquisto la cui quantità residua è scesa sotto zero. Apri la bolla e correggi il lotto.",
  "Materiali orfani di commesse: acquisto o bolla ancora collegato a una commessa spostata nel cestino. Da controllare prima di eliminarla per sempre.",
]

interface Row {
  key: string
  kind: Kind
  code: string
  title: string
  sub?: string
  detail: string
  detailTone?: string
  date?: string
  href: string
  itemId?: string
}

const headCls = "text-xs font-semibold uppercase tracking-wide text-slate-600"
const headRow = "bg-slate-100 hover:bg-slate-100 dark:bg-muted"

function formatDate(iso: string, withTime = false): string {
  return new Date(iso).toLocaleDateString("it-IT", {
    day: "2-digit", month: "short", year: "numeric", ...(withTime ? { hour: "2-digit", minute: "2-digit" } : {}),
  })
}

function Empty({ loading, icon: Icon, text }: { loading: boolean; icon: typeof ShieldCheck; text: string }) {
  return (
    <TableRow>
      <TableCell colSpan={9} className="py-14 text-center text-slate-400 dark:text-slate-500">
        {loading ? <Loader2 className="mx-auto h-6 w-6 animate-spin" /> : (<><Icon className="mx-auto mb-2 h-10 w-10 opacity-20" />{text}</>)}
      </TableCell>
    </TableRow>
  )
}

const openLink = (href: string) => (
  <Link href={href} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-sm font-medium text-blue-600 hover:underline">
    Apri <ExternalLink className="h-3.5 w-3.5" />
  </Link>
)

// Controllo articoli + Anomalie: un'unica tabella, la colonna «Tipo» prende il posto delle vecchie schede
export function ArticoliControlli() {
  const { userRole } = useAuth()
  const [kind, setKind] = useState<"all" | Kind>("all")
  const [search, setSearch] = useState("")

  const [items, setItems] = useState<UnverifiedItem[]>([])
  const [untracked, setUntracked] = useState<UntrackedStockItem[]>([])
  const [negative, setNegative] = useState<NegativeLotMovement[]>([])
  const [orphaned, setOrphaned] = useState<OrphanedJobReference[]>([])
  const [loading, setLoading] = useState(true)
  const [verifying, setVerifying] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    const [a, b, c, d] = await Promise.allSettled([
      inventoryApi.getUnverified(),
      inventoryApi.getUntrackedStock(),
      inventoryApi.getNegativeLotMovements(),
      inventoryApi.getOrphanedJobReferences(),
    ])
    if (a.status === "fulfilled") setItems(a.value as UnverifiedItem[]); else notify.error("Errore nel caricamento degli articoli da controllare")
    if (b.status === "fulfilled") setUntracked(b.value); else notify.error("Errore nel caricamento degli articoli fuori lotto")
    if (c.status === "fulfilled") setNegative(c.value); else notify.error("Errore nel caricamento dei lotti negativi")
    if (d.status === "fulfilled") setOrphaned(d.value); else notify.error("Errore nel caricamento delle materiali orfani di commesse")
    setLoading(false)
  }, [])

  useEffect(() => { if (userRole === "admin") load() }, [userRole, load])

  const handleVerify = async (id: string) => {
    setVerifying(id)
    try {
      await inventoryApi.verify(id)
      setItems(prev => prev.filter(i => i.id !== id))
      notify.success("Articolo verificato")
    } catch (error) {
      console.error("Failed to verify item", error)
      notify.error("Errore durante la verifica")
    } finally {
      setVerifying(null)
    }
  }

  const allRows = useMemo<Row[]>(() => [
    ...items.map((i): Row => ({
      key: `n-${i.id}`, kind: "nuovi", code: i.code, title: i.name, sub: i.model || undefined,
      detail: [i.brand, i.type].filter(Boolean).join(" · "), date: i.createdAt, href: `/inventory/${i.id}`, itemId: i.id,
    })),
    ...untracked.map((i): Row => ({
      key: `f-${i.itemId}`, kind: "fuori-lotto", code: i.code, title: i.name, sub: i.model || undefined,
      detail: `Fuori lotto ${i.untrackedQuantity} ${i.unit} su ${i.totalQuantity} ${i.unit}`, detailTone: "text-orange-600", href: `/inventory/${i.itemId}`,
    })),
    ...negative.map((r): Row => ({
      key: `l-${r.purchaseItemId}-${r.deliveryNoteItemId}`, kind: "lotti-negativi", code: r.code, title: r.name,
      detail: `Residuo ${r.remainingQuantity} ${r.unit} · lotto ${r.purchaseRef} · bolla ${r.deliveryNoteNumber}`, detailTone: "text-red-600",
      date: r.deliveryNoteDate, href: `/movements/${r.deliveryNoteId}/edit`,
    })),
    ...orphaned.map((r): Row => ({
      key: `c-${r.sourceType}-${r.sourceId}`, kind: "commesse-eliminate", code: r.jobCode, title: r.reference,
      sub: r.sourceType === "purchase" ? "Acquisto" : "Bolla",
      detail: `Commessa ${r.jobCode} nel cestino`, date: r.referenceDate,
      href: r.sourceType === "purchase" ? `/purchases/${r.sourceId}` : `/movements/${r.sourceId}/edit`,
    })),
  ], [items, untracked, negative, orphaned])

  const counts: Record<Kind, number> = { nuovi: items.length, "fuori-lotto": untracked.length, "lotti-negativi": negative.length, "commesse-eliminate": orphaned.length }
  const q = search.trim().toLowerCase()
  const rows = allRows.filter(r => (kind === "all" || r.kind === kind) && (!q || [r.code, r.title, r.sub, r.detail].some(v => (v ?? "").toLowerCase().includes(q))))

  if (userRole !== "admin") {
    return <div className="py-24 text-center text-slate-500"><ShieldCheck className="mx-auto mb-4 h-12 w-12 opacity-20" />Accesso riservato agli amministratori.</div>
  }

  return (
    <div className="space-y-4">
      <NotchTabs title="Controllo articoli">
        <NotchHelp wide title="Controllo articoli" lines={HELP} />
        <NotchActions>
          <NotchSearch value={search} onChange={setSearch} placeholder="Cerca codice, articolo, riferimento..." />
        </NotchActions>
      </NotchTabs>

      <div className="flex flex-wrap items-center gap-3">
        <Select value={kind} onValueChange={v => setKind(v as "all" | Kind)}>
          <SelectTrigger className="w-full bg-white sm:w-64"><SelectValue placeholder="Tutti i tipi" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Tutti i tipi ({allRows.length})</SelectItem>
            {KINDS.map(k => <SelectItem key={k} value={k}>{KIND_LABEL[k]} ({counts[k]})</SelectItem>)}
          </SelectContent>
        </Select>
        {!loading && <span className="text-sm text-slate-600">{rows.length} mostrati su {allRows.length}</span>}
      </div>

      {/* Schede: telefono */}
      <div className="space-y-3 md:hidden">
        {rows.length === 0 ? (
          <div className="py-14 text-center text-slate-400 dark:text-slate-500">
            {loading ? <Loader2 className="mx-auto h-6 w-6 animate-spin" /> : (<><ShieldCheck className="mx-auto mb-2 h-10 w-10 opacity-20" />Nessuna anomalia rilevata</>)}
          </div>
        ) : rows.map(r => (
          <div key={r.key} className="rounded-xl border bg-card p-4 shadow-sm">
            <div className="flex items-start justify-between gap-3">
              <span className="inline-flex min-w-0 items-center gap-1.5 text-sm font-medium">
                {r.kind === "nuovi" ? <ShieldCheck className="h-4 w-4 shrink-0 text-blue-600" /> : <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" />}
                <span className="truncate">{KIND_LABEL[r.kind]}</span>
              </span>
              {r.date && <span className="shrink-0 text-xs text-slate-500">{formatDate(r.date, r.kind === "nuovi")}</span>}
            </div>
            <p className="mt-2 break-words font-semibold">{r.title}{r.sub && <span className="ml-1 text-xs font-normal text-slate-500">({r.sub})</span>}</p>
            <p className="font-mono text-xs text-slate-500">{r.code}</p>
            {r.detail && <p className={`mt-1 break-words text-sm ${r.detailTone ?? "text-slate-600"}`}>{r.detail}</p>}
            <div className="mt-3 flex items-center justify-between gap-3 border-t pt-3">
              {r.itemId ? (
                <label className="flex items-center gap-2 text-sm">
                  <Checkbox checked={false} disabled={verifying === r.itemId} onCheckedChange={() => handleVerify(r.itemId!)} className="h-5 w-5" />
                  Segna come verificato
                </label>
              ) : <span />}
              {openLink(r.href)}
            </div>
          </div>
        ))}
      </div>

      <div className="hidden overflow-hidden rounded-xl border bg-card shadow-sm md:block">
        <Table className="table-fixed border-collapse [&_td]:px-2 [&_th]:px-2">
          <TableHeader>
            <TableRow className={headRow}>
              <TableHead className={`w-44 ${headCls}`}>Tipo</TableHead>
              <TableHead className={`w-32 ${headCls}`}>Codice</TableHead>
              <TableHead className={headCls}>Articolo / riferimento</TableHead>
              <TableHead className={`hidden md:table-cell ${headCls}`}>Dettaglio</TableHead>
              <TableHead className={`hidden w-32 lg:table-cell ${headCls}`}>Data</TableHead>
              <TableHead className={`w-36 ${headCls}`} />
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.length === 0 ? <Empty loading={loading} icon={ShieldCheck} text="Nessuna anomalia rilevata" /> : rows.map(r => (
              <TableRow key={r.key}>
                <TableCell className="py-2 text-sm">
                  <span className="inline-flex items-center gap-1.5">
                    {r.kind === "nuovi" ? <ShieldCheck className="h-4 w-4 text-blue-600" /> : <AlertTriangle className="h-4 w-4 text-amber-600" />}
                    {KIND_LABEL[r.kind]}
                  </span>
                </TableCell>
                <TableCell className="truncate py-2 font-mono text-xs text-slate-500">{r.code}</TableCell>
                <TableCell className="truncate py-2 font-medium">{r.title}{r.sub && <span className="ml-1 text-xs font-normal text-slate-500">({r.sub})</span>}</TableCell>
                <TableCell className={`hidden truncate py-2 text-sm md:table-cell ${r.detailTone ?? "text-slate-600"}`}>{r.detail}</TableCell>
                <TableCell className="hidden py-2 text-xs text-slate-500 lg:table-cell">{r.date ? formatDate(r.date, r.kind === "nuovi") : ""}</TableCell>
                <TableCell className="py-2">
                  <div className="flex items-center justify-end gap-3">
                    {r.itemId && <Checkbox checked={false} disabled={verifying === r.itemId} onCheckedChange={() => handleVerify(r.itemId!)} className="h-5 w-5" aria-label={`Segna come verificato: ${r.title}`} title="Segna come verificato" />}
                    {openLink(r.href)}
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  )
}
