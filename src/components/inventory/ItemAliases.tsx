"use client";

import { useState } from "react";
import { X, Loader2, Link2 } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { notify } from "@/lib/notify";
import { inventoryApi, cleanAliases, MAX_ALIASES, MAX_ALIAS_LENGTH } from "@/lib/api";

interface ItemAliasesProps {
    itemId: string;
    aliases: string[];
    // Alias nati dal collegamento di un altro articolo: non si tolgono a mano (si scollega dalla pagina admin)
    lockedAliases?: string[];
    canEdit: boolean;
    onChange: (aliases: string[]) => void;
    // La finestra «Aggiungi alias» si apre dal pulsante flottante della scheda articolo
    addOpen: boolean;
    onAddOpenChange: (open: boolean) => void;
}

// Scheda «Altri nomi» dell'articolo (es. «viti nere»): si cercano insieme al nome. Si salvano subito, senza entrare in Modifica.
export function ItemAliases({ itemId, aliases, lockedAliases = [], canEdit, onChange, addOpen, onAddOpenChange }: ItemAliasesProps) {
    const [text, setText] = useState("");
    const [saving, setSaving] = useState(false);

    const save = async (next: string[]) => {
        setSaving(true);
        try {
            const saved = await inventoryApi.setAliases(itemId, next);
            onChange(saved);
            return true;
        } catch (e) {
            console.error(e);
            notify.error("Non sono riuscito a salvare gli altri nomi");
            return false;
        } finally {
            setSaving(false);
        }
    };

    const add = async () => {
        if (!text.trim() || saving) return;
        if (aliases.length >= MAX_ALIASES) { notify.error(`Massimo ${MAX_ALIASES} altri nomi per articolo`); return; }
        const next = cleanAliases([...aliases, text]);
        if (next.length === aliases.length) { notify.info("Questo nome c'è già"); return; }
        if (await save(next)) { setText(""); onAddOpenChange(false); }
    };

    // Chi non può modificare vede la scheda solo se ci sono alias
    if (!canEdit && aliases.length === 0) return null;

    return (
        <>
            <Card className="lg:col-span-5">
                <CardHeader><CardTitle className="text-base">Altri nomi</CardTitle></CardHeader>
                <CardContent>
                    {aliases.length === 0 ? (
                        <p className="text-sm text-slate-400">Nessuno. Usa il pulsante + in basso per aggiungere un nome con cui questo articolo viene chiamato (es. «viti nere»).</p>
                    ) : (
                        <div className="flex flex-wrap gap-2">
                            {aliases.map(a => (
                                <span key={a} className="inline-flex items-center gap-1.5 rounded-full border bg-slate-50 px-3 py-1 text-sm text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
                                    {a}
                                    {lockedAliases.includes(a) ? (
                                        <span title="Articolo collegato: si scollega dagli Strumenti admin" aria-label={`${a} è un articolo collegato`} className="text-blue-500">
                                            <Link2 className="h-3.5 w-3.5" />
                                        </span>
                                    ) : canEdit && (
                                        <button type="button" aria-label={`Togli ${a}`} disabled={saving}
                                            className="text-slate-400 hover:text-red-600"
                                            onClick={() => save(aliases.filter(x => x !== a))}>
                                            <X className="h-3.5 w-3.5" />
                                        </button>
                                    )}
                                </span>
                            ))}
                        </div>
                    )}
                    <p className="mt-3 text-[11px] text-slate-400 dark:text-slate-500">Si cercano insieme al nome in tutte le ricerche di articoli.</p>
                </CardContent>
            </Card>

            <Dialog open={addOpen} onOpenChange={(o) => { onAddOpenChange(o); if (!o) setText(""); }}>
                <DialogContent className="sm:max-w-md">
                    <DialogHeader>
                        <DialogTitle>Aggiungi alias</DialogTitle>
                        <DialogDescription>Un altro nome con cui questo articolo viene chiamato. Si cerca insieme al nome.</DialogDescription>
                    </DialogHeader>
                    <Input
                        autoFocus
                        value={text}
                        maxLength={MAX_ALIAS_LENGTH}
                        placeholder="Es. viti nere"
                        onChange={e => setText(e.target.value)}
                        onKeyDown={e => { if (e.key === "Enter") { e.preventDefault(); add(); } }}
                    />
                    <DialogFooter>
                        <Button variant="outline" onClick={() => onAddOpenChange(false)}>Annulla</Button>
                        <Button onClick={add} disabled={saving || !text.trim()}>
                            {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}Aggiungi
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </>
    );
}
