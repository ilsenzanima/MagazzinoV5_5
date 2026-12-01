"use client";

import { useEffect, useState } from "react";
import { Loader2, Pencil, Plus, Trash2 } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { confirmDialog } from "@/components/ui/confirm-host";
import { notify } from "@/lib/notify";
import { suppliersApi, supplierGroupsApi, type Supplier, type SupplierGroup } from "@/lib/api";

const byName = (a: { name: string }, b: { name: string }) => a.name.localeCompare(b.name);

// Gruppi di fatturazione condivisa: più fornitori fatturati da un fornitore terzo
export function SupplierGroupsList() {
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [groups, setGroups] = useState<SupplierGroup[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<SupplierGroup | null>(null);
  const [name, setName] = useState("");
  const [memberIds, setMemberIds] = useState<string[]>([]);
  const [visibleInPurchases, setVisibleInPurchases] = useState(false);
  const [showMembersInInvoices, setShowMembersInInvoices] = useState(true);
  const [saving, setSaving] = useState(false);

  const loadGroups = async () => {
    try {
      setGroups(await supplierGroupsApi.getAll());
    } catch {
      notify.error("Errore nel caricamento dei gruppi fornitori");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    suppliersApi.getAll().then(setSuppliers).catch(() => notify.error("Errore nel caricamento dei fornitori"));
    // eslint-disable-next-line react-hooks/set-state-in-effect
    loadGroups();
  }, []);

  const openDialog = (group?: SupplierGroup) => {
    setEditing(group ?? null);
    setName(group?.name ?? "");
    setMemberIds(group?.memberSupplierIds ?? []);
    setVisibleInPurchases(group?.visibleInPurchases ?? false);
    setShowMembersInInvoices(group?.showMembersInInvoices ?? true);
    setDialogOpen(true);
  };

  const toggleMember = (id: string) => setMemberIds(prev => (prev.includes(id) ? prev.filter(s => s !== id) : [...prev, id]));

  const save = async () => {
    const n = name.trim();
    if (!n) return;
    if (memberIds.length < 2) {
      notify.warning("Seleziona almeno due fornitori da raggruppare.");
      return;
    }
    try {
      setSaving(true);
      const options = { visibleInPurchases, showMembersInInvoices };
      if (editing) {
        await supplierGroupsApi.update(editing.id, n, memberIds, options);
        if (n !== editing.name) {
          const updated = await suppliersApi.update(editing.billingSupplierId, { name: n });
          setSuppliers(prev => prev.map(s => (s.id === updated.id ? updated : s)).sort(byName));
        }
      } else {
        if (suppliers.some(s => s.name.toLowerCase() === n.toLowerCase())) {
          notify.warning("Esiste già un fornitore con questo nome.");
          return;
        }
        // Il fornitore di fatturazione nasce come un fornitore normale, così si sceglie come gli altri nelle fatture
        const billing = await suppliersApi.create({ name: n });
        await supplierGroupsApi.create(n, billing.id, memberIds, options);
        setSuppliers(prev => [...prev, billing].sort(byName));
      }
      setDialogOpen(false);
      await loadGroups();
    } catch {
      notify.error("Errore nel salvataggio del gruppo fornitori");
    } finally {
      setSaving(false);
    }
  };

  const remove = async (group: SupplierGroup) => {
    if (!await confirmDialog(`Vuoi eliminare il gruppo «${group.name}»?`)) return;
    try {
      await supplierGroupsApi.delete(group.id);
      setGroups(prev => prev.filter(g => g.id !== group.id));
    } catch {
      notify.error("Errore nell'eliminazione del gruppo");
    }
  };

  return (
    <Card>
      <CardHeader className="flex flex-row items-start justify-between gap-3">
        <div>
          <CardTitle>Fatturazione condivisa</CardTitle>
          <CardDescription>
            Raggruppa due o più fornitori i cui acquisti vengono fatturati da un fornitore terzo. Creando una fattura con il gruppo, vedrai gli acquisti di tutti i fornitori associati.
          </CardDescription>
        </div>
        <Button onClick={() => openDialog()}><Plus className="mr-2 h-4 w-4" />Nuovo gruppo</Button>
      </CardHeader>
      <CardContent>
        {loading ? (
          <div className="flex items-center gap-2 text-slate-500"><Loader2 className="h-4 w-4 animate-spin" />Caricamento…</div>
        ) : groups.length === 0 ? (
          <p className="text-sm italic text-muted-foreground">Nessun gruppo di fatturazione condivisa presente.</p>
        ) : (
          <div className="divide-y rounded-lg border bg-white dark:bg-slate-900">
            {groups.map(group => (
              <div key={group.id} className="flex items-start gap-2 px-3 py-2">
                <div className="min-w-0 flex-1">
                  <span className="text-sm font-medium">{group.name}</span>
                  <p className="text-xs text-muted-foreground">
                    Bolle aggregate da: {group.memberSupplierIds.map(id => suppliers.find(s => s.id === id)?.name).filter(Boolean).join(", ")}
                  </p>
                  <div className="mt-1 flex flex-wrap gap-2">
                    {group.visibleInPurchases && <Badge variant="outline" className="text-xs">Visibile in Ordini/Acquisti</Badge>}
                    {!group.showMembersInInvoices && <Badge variant="outline" className="text-xs">Senza aggregazione in fattura</Badge>}
                  </div>
                </div>
                <Button variant="ghost" size="icon" aria-label={`Modifica ${group.name}`} onClick={() => openDialog(group)}><Pencil className="h-4 w-4" /></Button>
                <Button variant="ghost" size="icon" aria-label={`Elimina ${group.name}`} className="text-red-600 hover:bg-red-50 hover:text-red-700" onClick={() => remove(group)}><Trash2 className="h-4 w-4" /></Button>
              </div>
            ))}
          </div>
        )}
      </CardContent>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editing ? "Modifica gruppo" : "Nuovo gruppo di fatturazione condivisa"}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-1">
              <Label>Nome gruppo</Label>
              <Input value={name} onChange={e => setName(e.target.value)} placeholder="Es. Fatturazione condivisa XYZ" autoFocus />
            </div>
            <div className="space-y-1">
              <Label>Fornitori associati (almeno 2)</Label>
              <div className="max-h-60 space-y-1 overflow-y-auto rounded-md border p-2">
                {suppliers.filter(s => s.id !== editing?.billingSupplierId).map(s => (
                  <label key={s.id} className="flex cursor-pointer items-center gap-2 rounded px-2 py-1.5 hover:bg-slate-50 dark:hover:bg-slate-800">
                    <Checkbox checked={memberIds.includes(s.id)} onCheckedChange={() => toggleMember(s.id)} />
                    <span className="text-sm">{s.name}</span>
                  </label>
                ))}
              </div>
            </div>
            <div className="flex items-center justify-between gap-4 border-t pt-3">
              <div>
                <Label className="text-sm">Mostra in Ordini e Acquisti</Label>
                <p className="text-xs text-muted-foreground">
                  Se attivo, il fornitore «{name || "di fatturazione"}» è selezionabile anche per registrare ordini e bolle. Se disattivo, è disponibile solo per le fatture.
                </p>
              </div>
              <Switch checked={visibleInPurchases} onCheckedChange={setVisibleInPurchases} />
            </div>
            <div className="flex items-center justify-between gap-4 border-t pt-3">
              <div>
                <Label className="text-sm">Aggrega bolle dei fornitori associati</Label>
                <p className="text-xs text-muted-foreground">
                  Se attivo, scegliendo questo fornitore in una fattura vedrai anche le bolle non fatturate dei fornitori associati. Se disattivo, vedrai solo le sue.
                </p>
              </div>
              <Switch checked={showMembersInInvoices} onCheckedChange={setShowMembersInInvoices} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>Annulla</Button>
            <Button onClick={save} disabled={saving || !name.trim()}>
              {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}Salva
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  );
}
