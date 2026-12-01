"use client";

import { useEffect, useState } from "react";
import { Loader2, Pencil, Plus, Trash2 } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { confirmDialog } from "@/components/ui/confirm-host";
import { notify } from "@/lib/notify";

interface NamedItem { id: string; name: string }

interface SimpleNameListProps<T extends NamedItem> {
  title: string;
  description: string;
  // Parole usate nei messaggi, es. "marca" / "una marca"
  singular: string;
  api: {
    getAll: () => Promise<T[]>;
    create: (name: string) => Promise<T>;
    update: (id: string, name: string) => Promise<T>;
    delete: (id: string) => Promise<unknown>;
  };
}

const byName = (a: NamedItem, b: NamedItem) => a.name.localeCompare(b.name);

// Elenco di nomi modificabile (aggiungi, rinomina, elimina): stesso aspetto per Marche, Tipologie e Unità di misura
export function SimpleNameList<T extends NamedItem>({ title, description, singular, api }: SimpleNameListProps<T>) {
  const [items, setItems] = useState<T[]>([]);
  const [loading, setLoading] = useState(true);
  const [newName, setNewName] = useState("");
  const [adding, setAdding] = useState(false);
  const [renaming, setRenaming] = useState<T | null>(null);
  const [renameValue, setRenameValue] = useState("");
  const [savingRename, setSavingRename] = useState(false);

  useEffect(() => {
    api.getAll()
      .then(data => setItems([...data].sort(byName)))
      .catch(() => notify.error(`Errore nel caricamento: ${title}`))
      .finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const add = async () => {
    const name = newName.trim();
    if (!name) return;
    if (items.some(i => i.name.toLowerCase() === name.toLowerCase())) {
      notify.warning(`Esiste già: ${name}`);
      return;
    }
    try {
      setAdding(true);
      const created = await api.create(name);
      setItems(prev => [...prev, created].sort(byName));
      setNewName("");
    } catch {
      notify.error(`Errore nell'aggiunta (${singular})`);
    } finally {
      setAdding(false);
    }
  };

  const remove = async (item: T) => {
    if (!await confirmDialog(`Vuoi eliminare «${item.name}»?`)) return;
    try {
      await api.delete(item.id);
      setItems(prev => prev.filter(i => i.id !== item.id));
    } catch {
      notify.error(`Errore nell'eliminazione (${singular})`);
    }
  };

  const saveRename = async () => {
    const name = renameValue.trim();
    if (!renaming || !name) return;
    try {
      setSavingRename(true);
      const updated = await api.update(renaming.id, name);
      setItems(prev => prev.map(i => (i.id === renaming.id ? updated : i)).sort(byName));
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
        <CardTitle>{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex gap-2">
          <Input
            placeholder={`Nuova ${singular}…`}
            className="max-w-sm"
            value={newName}
            onChange={e => setNewName(e.target.value)}
            onKeyDown={e => e.key === "Enter" && add()}
          />
          <Button onClick={add} disabled={adding || !newName.trim()}>
            {adding ? <Loader2 className="h-4 w-4 animate-spin" /> : <><Plus className="mr-2 h-4 w-4" />Aggiungi</>}
          </Button>
        </div>

        {loading ? (
          <div className="flex items-center gap-2 text-slate-500"><Loader2 className="h-4 w-4 animate-spin" />Caricamento…</div>
        ) : items.length === 0 ? (
          <p className="text-sm italic text-muted-foreground">Nessun elemento presente.</p>
        ) : (
          <div className="divide-y rounded-lg border bg-white dark:bg-slate-900">
            {items.map(item => (
              <div key={item.id} className="flex items-center gap-2 px-3 py-2">
                <span className="min-w-0 flex-1 truncate text-sm">{item.name}</span>
                <Button variant="ghost" size="icon" aria-label={`Rinomina ${item.name}`} onClick={() => { setRenaming(item); setRenameValue(item.name); }}>
                  <Pencil className="h-4 w-4" />
                </Button>
                <Button variant="ghost" size="icon" aria-label={`Elimina ${item.name}`} className="text-red-600 hover:bg-red-50 hover:text-red-700" onClick={() => remove(item)}>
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
