"use client";

import { useEffect, useState } from "react";
import { Loader2, Pencil, Plus, Trash2 } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { confirmDialog } from "@/components/ui/confirm-host";
import { notify } from "@/lib/notify";
import { costAnalysisVoceUnitsApi, type CostAnalysisVoceUnit } from "@/lib/services/cost-analysis-voce-units";
import { invalidateVoceUnits } from "@/lib/cost-analysis-units";

// Unità opzionali delle voci di analisi costi (es. €/ora con quantità in «ore»)
export function VoceUnitsList() {
  const [units, setUnits] = useState<CostAnalysisVoceUnit[]>([]);
  const [loading, setLoading] = useState(true);
  const [name, setName] = useState("");
  const [qty, setQty] = useState("");
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<CostAnalysisVoceUnit | null>(null);
  const [editName, setEditName] = useState("");
  const [editQty, setEditQty] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    costAnalysisVoceUnitsApi.getAll()
      .then(setUnits)
      .catch(() => notify.error("Errore nel caricamento delle unità delle analisi costi"))
      .finally(() => setLoading(false));
  }, []);

  const add = async () => {
    const n = name.trim();
    if (!n) return;
    if (units.some(u => u.name.toLowerCase() === n.toLowerCase())) {
      notify.warning("Esiste già un'unità con questo nome.");
      return;
    }
    try {
      setAdding(true);
      const created = await costAnalysisVoceUnitsApi.create(n, qty.trim(), Math.max(0, ...units.map(u => u.sortOrder)) + 1);
      setUnits(prev => [...prev, created]);
      setName(""); setQty("");
      invalidateVoceUnits();
    } catch {
      notify.error("Errore nell'aggiunta dell'unità");
    } finally {
      setAdding(false);
    }
  };

  const save = async () => {
    if (!editing) return;
    const n = editName.trim();
    if (!n) return;
    if (units.some(u => u.id !== editing.id && u.name.toLowerCase() === n.toLowerCase())) {
      notify.warning("Esiste già un'unità con questo nome.");
      return;
    }
    try {
      setSaving(true);
      const updated = await costAnalysisVoceUnitsApi.update(editing.id, editing.name, n, editQty.trim());
      setUnits(prev => prev.map(u => (u.id === updated.id ? updated : u)));
      invalidateVoceUnits();
      setEditing(null);
    } catch {
      notify.error("Errore nel salvataggio dell'unità");
    } finally {
      setSaving(false);
    }
  };

  const remove = async (u: CostAnalysisVoceUnit) => {
    if (!await confirmDialog(`Vuoi eliminare l'unità «${u.name}»?`)) return;
    try {
      await costAnalysisVoceUnitsApi.delete(u.id);
      setUnits(prev => prev.filter(x => x.id !== u.id));
      invalidateVoceUnits();
    } catch {
      notify.error("Errore nell'eliminazione dell'unità");
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Unità analisi costi</CardTitle>
        <CardDescription>
          Unità di misura opzionali per le voci generiche, di trasporto e di posa (es. €/ora con quantità in «ore»). Servono solo a rendere leggibile la voce: chi non le vuole usare lascia «Nessuna». I materiali di magazzino usano in automatico l&apos;unità dell&apos;articolo.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex flex-wrap gap-2">
          <Input placeholder="Nome unità (es. ora)…" className="max-w-[14rem]" value={name} onChange={e => setName(e.target.value)} onKeyDown={e => e.key === "Enter" && add()} />
          <Input placeholder="Sulla quantità (es. ore), facoltativo" className="max-w-xs" value={qty} onChange={e => setQty(e.target.value)} onKeyDown={e => e.key === "Enter" && add()} />
          <Button onClick={add} disabled={adding || !name.trim()}>
            {adding ? <Loader2 className="h-4 w-4 animate-spin" /> : <><Plus className="mr-2 h-4 w-4" />Aggiungi</>}
          </Button>
        </div>

        {loading ? (
          <div className="flex items-center gap-2 text-slate-500"><Loader2 className="h-4 w-4 animate-spin" />Caricamento…</div>
        ) : units.length === 0 ? (
          <p className="text-sm italic text-muted-foreground">Nessuna unità presente: le voci restano «solo euro».</p>
        ) : (
          <div className="divide-y rounded-lg border bg-white dark:bg-slate-900">
            {units.map(u => (
              <div key={u.id} className="flex items-center gap-2 px-3 py-2">
                <span className="min-w-0 flex-1 truncate text-sm">
                  €/{u.name}
                  {u.qtyLabel && u.qtyLabel !== u.name && <span className="text-xs text-muted-foreground"> · quantità in {u.qtyLabel}</span>}
                </span>
                <Button variant="ghost" size="icon" aria-label={`Modifica ${u.name}`} onClick={() => { setEditing(u); setEditName(u.name); setEditQty(u.qtyLabel); }}>
                  <Pencil className="h-4 w-4" />
                </Button>
                <Button variant="ghost" size="icon" aria-label={`Elimina ${u.name}`} className="text-red-600 hover:bg-red-50 hover:text-red-700" onClick={() => remove(u)}>
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            ))}
          </div>
        )}
      </CardContent>

      <Dialog open={!!editing} onOpenChange={v => !v && setEditing(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>Modifica unità</DialogTitle></DialogHeader>
          <div className="space-y-3 py-2">
            <div className="space-y-1">
              <Label>Nome (sul prezzo, es. €/ora)</Label>
              <Input value={editName} onChange={e => setEditName(e.target.value)} autoFocus />
            </div>
            <div className="space-y-1">
              <Label>Sulla quantità (es. ore), facoltativo</Label>
              <Input value={editQty} onChange={e => setEditQty(e.target.value)} onKeyDown={e => e.key === "Enter" && save()} />
            </div>
            <p className="text-xs text-muted-foreground">Cambiando il nome, le voci che usavano il vecchio nome passano al nuovo.</p>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditing(null)}>Annulla</Button>
            <Button onClick={save} disabled={saving || !editName.trim()}>
              {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}Salva
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  );
}
