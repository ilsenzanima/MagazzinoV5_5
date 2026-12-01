"use client";

import { useEffect, useState } from "react";
import { Loader2, Pencil, Plus, Trash2 } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { confirmDialog } from "@/components/ui/confirm-host";
import { notify } from "@/lib/notify";

interface DocType {
  id: string;
  name: string;
  allowsFolders?: boolean;
  isPhotoGallery?: boolean;
}

interface DocumentTypesListProps<T extends DocType> {
  title: string;
  description: string;
  api: {
    getAll: () => Promise<T[]>;
    create: (name: string, allowsFolders?: boolean) => Promise<T>;
    update: (id: string, name: string) => Promise<T>;
    delete: (id: string) => Promise<unknown>;
    // Solo per i tipi che permettono le cartelle / le raccolte di foto
    setAllowsFolders?: (id: string, value: boolean) => Promise<T>;
    setIsPhotoGallery?: (id: string, value: boolean) => Promise<T>;
  };
}

const byName = (a: DocType, b: DocType) => a.name.localeCompare(b.name);

// Elenco dei tipi di documento (Offerte, Cantiere, Conformità...): stesso aspetto per tutti, gli interruttori compaiono solo dove servono
export function DocumentTypesList<T extends DocType>({ title, description, api }: DocumentTypesListProps<T>) {
  const hasFolders = !!api.setAllowsFolders;
  const hasPhotos = !!api.setIsPhotoGallery;
  const [items, setItems] = useState<T[]>([]);
  const [loading, setLoading] = useState(true);
  const [newName, setNewName] = useState("");
  const [newFolders, setNewFolders] = useState(false);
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

  const replace = (updated: T) => setItems(prev => prev.map(i => (i.id === updated.id ? updated : i)).sort(byName));

  const add = async () => {
    const name = newName.trim();
    if (!name) return;
    if (items.some(i => i.name.toLowerCase() === name.toLowerCase())) {
      notify.warning("Esiste già un tipo di documento con questo nome.");
      return;
    }
    try {
      setAdding(true);
      const created = await api.create(name, hasFolders ? newFolders : undefined);
      setItems(prev => [...prev, created].sort(byName));
      setNewName("");
      setNewFolders(false);
    } catch {
      notify.error("Errore nell'aggiunta del tipo di documento");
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
      notify.error("Errore nell'eliminazione del tipo di documento");
    }
  };

  const toggle = async (fn: ((id: string, v: boolean) => Promise<T>) | undefined, id: string, v: boolean) => {
    if (!fn) return;
    try {
      replace(await fn(id, v));
    } catch {
      notify.error("Errore nell'aggiornamento del tipo di documento");
    }
  };

  const saveRename = async () => {
    const name = renameValue.trim();
    if (!renaming || !name) return;
    try {
      setSavingRename(true);
      const updated = await api.update(renaming.id, name);
      replace(updated);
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
        <div className="flex flex-wrap items-center gap-2">
          <Input
            placeholder="Nuovo tipo di documento…"
            className="max-w-sm"
            value={newName}
            onChange={e => setNewName(e.target.value)}
            onKeyDown={e => e.key === "Enter" && add()}
          />
          {hasFolders && (
            <label className="flex items-center gap-1.5 text-xs text-slate-600">
              <Switch checked={newFolders} onCheckedChange={setNewFolders} />
              Consenti cartelle
            </label>
          )}
          <Button onClick={add} disabled={adding || !newName.trim()}>
            {adding ? <Loader2 className="h-4 w-4 animate-spin" /> : <><Plus className="mr-2 h-4 w-4" />Aggiungi</>}
          </Button>
        </div>

        {loading ? (
          <div className="flex items-center gap-2 text-slate-500"><Loader2 className="h-4 w-4 animate-spin" />Caricamento…</div>
        ) : items.length === 0 ? (
          <p className="text-sm italic text-muted-foreground">Nessun tipo di documento presente.</p>
        ) : (
          <div className="divide-y rounded-lg border bg-white dark:bg-slate-900">
            {items.map(item => (
              <div key={item.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2">
                <span className="min-w-0 flex-1 truncate text-sm">{item.name}</span>
                {hasFolders && (
                  <label className="flex items-center gap-1.5 text-xs text-slate-500">
                    <Switch checked={!!item.allowsFolders} onCheckedChange={v => toggle(api.setAllowsFolders, item.id, v)} />
                    Cartelle
                  </label>
                )}
                {hasPhotos && (
                  <label className="flex items-center gap-1.5 text-xs text-slate-500" title="In tabella una riga per raccolta (e per ogni cartella), che apre la pagina delle miniature">
                    <Switch checked={!!item.isPhotoGallery} onCheckedChange={v => toggle(api.setIsPhotoGallery, item.id, v)} />
                    Raccolta foto
                  </label>
                )}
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
