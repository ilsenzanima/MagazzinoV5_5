"use client";

import { useEffect, useState } from "react";
import { Loader2, Pencil, Plus, Trash2 } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { confirmDialog } from "@/components/ui/confirm-host";
import { notify } from "@/lib/notify";
import { warehousesApi } from "@/lib/services/warehouses";
import type { Warehouse } from "@/lib/types";

// Elenco dei magazzini (sedi): aggiungi, rinomina, scegli la principale, elimina
export function WarehousesList() {
  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
  const [loading, setLoading] = useState(true);
  const [name, setName] = useState("");
  const [address, setAddress] = useState("");
  const [isPrimary, setIsPrimary] = useState(false);
  const [adding, setAdding] = useState(false);
  const [renaming, setRenaming] = useState<Warehouse | null>(null);
  const [renameValue, setRenameValue] = useState("");
  const [savingRename, setSavingRename] = useState(false);

  const load = async () => {
    try {
      setWarehouses(await warehousesApi.getAll());
    } catch {
      notify.error("Errore nel caricamento dei magazzini");
    } finally {
      setLoading(false);
    }
  };
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { load(); }, []);

  const add = async () => {
    if (!name.trim()) return;
    try {
      setAdding(true);
      await warehousesApi.create({ name, address: address || undefined, isPrimary });
      setName(""); setAddress(""); setIsPrimary(false);
      await load(); // ricarica: cambiando la principale cambiano anche le altre
    } catch {
      notify.error("Errore nell'aggiunta del magazzino");
    } finally {
      setAdding(false);
    }
  };

  const remove = async (w: Warehouse) => {
    if (!await confirmDialog(`Vuoi eliminare «${w.name}»?`)) return;
    try {
      await warehousesApi.delete(w.id);
      setWarehouses(prev => prev.filter(x => x.id !== w.id));
    } catch {
      notify.error("Errore nell'eliminazione del magazzino");
    }
  };

  const makePrimary = async (id: string) => {
    try {
      await warehousesApi.update(id, { isPrimary: true });
      await load();
    } catch {
      notify.error("Errore nell'aggiornamento del magazzino");
    }
  };

  const saveRename = async () => {
    const value = renameValue.trim();
    if (!renaming || !value) return;
    try {
      setSavingRename(true);
      const updated = await warehousesApi.update(renaming.id, { name: value });
      setWarehouses(prev => prev.map(w => (w.id === renaming.id ? updated : w)));
      setRenaming(null);
    } catch {
      notify.error("Errore durante la rinomina");
    } finally {
      setSavingRename(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Magazzini</CardTitle>
        <CardDescription>Sedi disponibili per presenze, DDT e giacenze.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <Input placeholder="Nome magazzino…" className="sm:max-w-xs" value={name} onChange={e => setName(e.target.value)} />
          <Input placeholder="Indirizzo (facoltativo)…" className="sm:flex-1" value={address} onChange={e => setAddress(e.target.value)} />
          <label className="flex items-center gap-2 text-sm text-muted-foreground">
            <Checkbox checked={isPrimary} onCheckedChange={v => setIsPrimary(v === true)} />
            Principale
          </label>
          <Button onClick={add} disabled={adding || !name.trim()}>
            {adding ? <Loader2 className="h-4 w-4 animate-spin" /> : <><Plus className="mr-2 h-4 w-4" />Aggiungi</>}
          </Button>
        </div>

        {loading ? (
          <div className="flex items-center gap-2 text-slate-500"><Loader2 className="h-4 w-4 animate-spin" />Caricamento…</div>
        ) : warehouses.length === 0 ? (
          <p className="text-sm italic text-muted-foreground">Nessun magazzino presente.</p>
        ) : (
          <div className="divide-y rounded-lg border bg-white dark:bg-slate-900">
            {warehouses.map(w => (
              <div key={w.id} className="flex items-center gap-2 px-3 py-2">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="truncate text-sm font-medium">{w.name}</span>
                    {w.isPrimary && <Badge className="bg-blue-600">Principale</Badge>}
                  </div>
                  {w.address && <p className="truncate text-xs text-muted-foreground">{w.address}</p>}
                </div>
                {!w.isPrimary && <Button variant="outline" size="sm" onClick={() => makePrimary(w.id)}>Rendi principale</Button>}
                <Button variant="ghost" size="icon" aria-label={`Rinomina ${w.name}`} onClick={() => { setRenaming(w); setRenameValue(w.name); }}>
                  <Pencil className="h-4 w-4" />
                </Button>
                <Button variant="ghost" size="icon" aria-label={`Elimina ${w.name}`} className="text-red-600 hover:bg-red-50 hover:text-red-700" onClick={() => remove(w)}>
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            ))}
          </div>
        )}
      </CardContent>

      <Dialog open={!!renaming} onOpenChange={v => !v && setRenaming(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>Rinomina</DialogTitle></DialogHeader>
          <div className="space-y-1 py-2">
            <Label>Nome</Label>
            <Input value={renameValue} onChange={e => setRenameValue(e.target.value)} onKeyDown={e => e.key === "Enter" && saveRename()} autoFocus />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setRenaming(null)}>Annulla</Button>
            <Button onClick={saveRename} disabled={savingRename || !renameValue.trim()}>
              {savingRename && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}Salva
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  );
}
