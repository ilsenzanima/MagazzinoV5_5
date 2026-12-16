"use client"

import { useCallback, useEffect, useState } from "react"
import Link from "next/link"
import { Link2, Link2Off, Loader2, Search, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { useAuth } from "@/components/auth-provider"
import { confirmDialog } from "@/components/ui/confirm-host"
import { inventoryApi, LinkGroup } from "@/lib/services/inventory"
import { InventoryItem } from "@/lib/types"
import { notify } from "@/lib/notify"

const label = (i: { name: string; model?: string }) => [i.name, i.model].filter(Boolean).join(" ")

// Cerca un articolo (stessa ricerca tollerante del resto del sito) e lo sceglie con un clic
function ItemPicker({ placeholder, exclude, onPick }: { placeholder: string; exclude: string[]; onPick: (i: InventoryItem) => void }) {
  const [q, setQ] = useState("")
  const [results, setResults] = useState<InventoryItem[]>([])
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    if (q.trim().length < 2) { setResults([]); return }
    setLoading(true)
    const h = setTimeout(() => {
      inventoryApi.getPaginated({ page: 1, limit: 8, search: q.trim() })
        .then(r => setResults(r.items))
        .catch(console.error)
        .finally(() => setLoading(false))
    }, 300)
    return () => clearTimeout(h)
  }, [q])

  const visible = results.filter(r => !exclude.includes(r.id))
  return (
    <div className="space-y-2">
      <div className="relative">
        <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-slate-400" />
        <Input className="pl-8" placeholder={placeholder} value={q} onChange={e => setQ(e.target.value)} />
        {loading && <Loader2 className="absolute right-2.5 top-2.5 h-4 w-4 animate-spin text-slate-400" />}
      </div>
      {visible.length > 0 && (
        <ul className="max-h-60 divide-y overflow-auto rounded-md border bg-white text-sm dark:divide-slate-700 dark:bg-slate-900">
          {visible.map(r => (
            <li key={r.id}>
              <button type="button" className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left hover:bg-slate-50 dark:hover:bg-slate-800"
                onClick={() => { onPick(r); setQ(""); setResults([]) }}>
                <span>{label(r)} <span className="text-xs text-slate-400">· {[r.brand, r.code].filter(Boolean).join(" · ")}</span></span>
                <span className="shrink-0 text-xs text-slate-500">giacenza {r.quantity} {r.unit}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

export function CollegamentiArticoli() {
  const { userRole } = useAuth()
  const admin = userRole === "admin"
  const [groups, setGroups] = useState<LinkGroup[]>([])
  const [loading, setLoading] = useState(true)
  const [principal, setPrincipal] = useState<InventoryItem | null>(null)
  const [clones, setClones] = useState<InventoryItem[]>([])
  const [saving, setSaving] = useState(false)

  const load = useCallback(async () => {
    try { setGroups(await inventoryApi.getAllLinks()) }
    catch (e) { console.error(e); notify.error("Non sono riuscito a caricare i collegamenti") }
    finally { setLoading(false) }
  }, [])
  useEffect(() => { load() }, [load])

  if (!admin) return <p className="p-6 text-sm text-slate-500">Solo gli amministratori possono gestire i collegamenti.</p>

  const link = async () => {
    if (!principal || clones.length === 0) return
    const names = clones.map(c => `«${label(c)}»`).join(", ")
    const ok = await confirmDialog(
      `Collegare ${names} a «${label(principal)}»?\n\nGiacenze, lotti e storico passano al principale e i nomi diventano alias. Si può sempre scollegare.`
    )
    if (!ok) return
    setSaving(true)
    try {
      await inventoryApi.linkItems(principal.id, clones.map(c => c.id))
      notify.success("Articoli collegati")
      setPrincipal(null); setClones([])
      await load()
    } catch (e: any) {
      console.error(e)
      notify.error(e?.message || "Collegamento non riuscito")
    } finally { setSaving(false) }
  }

  const unlink = async (cloneId: string, cloneName: string) => {
    if (!(await confirmDialog(`Scollegare «${cloneName}»?\n\nTorna ad essere un articolo separato, con i suoi acquisti, bolle e giacenza di prima.`))) return
    try {
      await inventoryApi.unlinkItem(cloneId)
      notify.success("Articolo scollegato")
      await load()
    } catch (e: any) {
      console.error(e)
      notify.error(e?.message || "Scollegamento non riuscito")
    }
  }

  return (
    <div className="space-y-6 p-1">
      <Card>
        <CardHeader><CardTitle className="flex items-center gap-2 text-base"><Link2 className="h-4 w-4" /> Nuovo collegamento</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          <p className="text-sm text-slate-500">
            Uno per tutti e tutti per uno: scegli l&apos;articolo da tenere (principale) e quelli da inglobare. Sul sito resta una sola voce, con giacenze e lotti sommati e gli altri nomi come alias.
          </p>
          <div className="grid gap-6 md:grid-cols-2">
            <div className="space-y-2">
              <p className="text-sm font-medium">1. Articolo principale (quello da tenere)</p>
              {principal ? (
                <div className="flex items-center justify-between rounded-md border bg-blue-50 px-3 py-2 text-sm dark:bg-blue-950">
                  <span>{label(principal)} <span className="text-xs text-slate-500">· {principal.code}</span></span>
                  <button type="button" aria-label="Togli" onClick={() => setPrincipal(null)}><X className="h-4 w-4 text-slate-500" /></button>
                </div>
              ) : (
                <ItemPicker placeholder="Cerca il principale..." exclude={clones.map(c => c.id)} onPick={setPrincipal} />
              )}
            </div>
            <div className="space-y-2">
              <p className="text-sm font-medium">2. Articoli da collegare (i «cloni»)</p>
              {clones.map(c => (
                <div key={c.id} className="flex items-center justify-between rounded-md border px-3 py-2 text-sm">
                  <span>{label(c)} <span className="text-xs text-slate-500">· {c.code} · giacenza {c.quantity} {c.unit}</span></span>
                  <button type="button" aria-label="Togli" onClick={() => setClones(clones.filter(x => x.id !== c.id))}><X className="h-4 w-4 text-slate-500" /></button>
                </div>
              ))}
              <ItemPicker placeholder="Cerca un clone da aggiungere..." exclude={[...(principal ? [principal.id] : []), ...clones.map(c => c.id)]}
                onPick={i => setClones([...clones, i])} />
            </div>
          </div>
          <Button onClick={link} disabled={!principal || clones.length === 0 || saving} className="bg-blue-600 hover:bg-blue-700">
            {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Link2 className="mr-2 h-4 w-4" />}
            Collega
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle className="text-base">Collegamenti attivi</CardTitle></CardHeader>
        <CardContent>
          {loading ? <Loader2 className="h-5 w-5 animate-spin text-slate-400" /> : groups.length === 0 ? (
            <p className="text-sm text-slate-400">Nessun articolo collegato.</p>
          ) : (
            <div className="space-y-4">
              {groups.map(g => (
                <div key={g.id} className="rounded-md border p-3">
                  <div className="flex items-center justify-between">
                    <Link href={`/inventory/${g.id}`} className="font-medium text-blue-700 hover:underline">{label(g)}</Link>
                    <span className="text-xs text-slate-500">{g.code} · giacenza {g.quantity} {g.unit}</span>
                  </div>
                  <ul className="mt-2 space-y-1">
                    {g.clones.map(c => (
                      <li key={c.id} className="flex items-center justify-between text-sm">
                        <span>↳ {label(c)} <span className="text-xs text-slate-400">· {c.code}{c.linkedByName ? ` · da ${c.linkedByName}` : ""}</span></span>
                        <Button size="sm" variant="outline" onClick={() => unlink(c.id, label(c))}>
                          <Link2Off className="mr-1 h-3.5 w-3.5" /> Scollega
                        </Button>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
