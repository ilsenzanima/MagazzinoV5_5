"use client";

import { useState } from "react";
import { Plus, X, Loader2 } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { notify } from "@/lib/notify";
import { inventoryApi, cleanAliases, MAX_ALIASES, MAX_ALIAS_LENGTH } from "@/lib/api";

interface ItemAliasesProps {
    itemId: string;
    aliases: string[];
    canEdit: boolean;
    onChange: (aliases: string[]) => void;
}

// «Altri nomi» dell'articolo (es. «viti nere»): si cercano insieme al nome. Si salvano subito, senza entrare in Modifica.
export function ItemAliases({ itemId, aliases, canEdit, onChange }: ItemAliasesProps) {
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
        if (next.length === aliases.length) { setText(""); return; } // già presente
        if (await save(next)) setText("");
    };

    if (!canEdit && aliases.length === 0) return null;

    return (
        <div>
            <p className="text-[11px] text-slate-400 dark:text-slate-500">Altri nomi (si cercano insieme al nome)</p>
            <div className="mt-1 flex flex-wrap gap-1.5">
                {aliases.length === 0 && <span className="text-sm text-slate-400">Nessuno. Aggiungi i nomi con cui questo articolo viene chiamato.</span>}
                {aliases.map(a => (
                    <span key={a} className="inline-flex items-center gap-1 rounded-full border bg-slate-50 px-2.5 py-0.5 text-xs text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
                        {a}
                        {canEdit && (
                            <button type="button" aria-label={`Togli ${a}`} disabled={saving}
                                className="text-slate-400 hover:text-red-600"
                                onClick={() => save(aliases.filter(x => x !== a))}>
                                <X className="h-3 w-3" />
                            </button>
                        )}
                    </span>
                ))}
            </div>
            {canEdit && (
                <div className="mt-2 flex gap-2">
                    <Input
                        value={text}
                        maxLength={MAX_ALIAS_LENGTH}
                        placeholder="Es. viti nere (Invio per aggiungere)"
                        onChange={e => setText(e.target.value)}
                        onKeyDown={e => { if (e.key === "Enter") { e.preventDefault(); add(); } }}
                    />
                    <Button type="button" variant="outline" size="icon" onClick={add} disabled={saving || !text.trim()} aria-label="Aggiungi nome">
                        {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
                    </Button>
                </div>
            )}
        </div>
    );
}
