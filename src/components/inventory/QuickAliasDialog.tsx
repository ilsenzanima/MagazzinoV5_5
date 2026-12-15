"use client";

import { useState } from "react";
import { Loader2 } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { notify } from "@/lib/notify";
import { inventoryApi, MAX_ALIAS_LENGTH, MAX_ALIASES } from "@/lib/api";

interface QuickAliasDialogProps {
    // Articolo a cui aggiungere il nome (null = finestra chiusa)
    item: { id: string; name: string } | null;
    onClose: () => void;
}

// Scorciatoia dell'elenco articoli: aggiunge un nome alternativo (alias) senza aprire la scheda
export function QuickAliasDialog({ item, onClose }: QuickAliasDialogProps) {
    const [text, setText] = useState("");
    const [saving, setSaving] = useState(false);

    const close = () => { setText(""); onClose(); };

    const add = async () => {
        if (!item || !text.trim() || saving) return;
        setSaving(true);
        try {
            const { aliases, added } = await inventoryApi.addAlias(item.id, text);
            if (!added) {
                notify.info(aliases.length >= MAX_ALIASES ? `Massimo ${MAX_ALIASES} altri nomi per articolo` : "Questo nome c'è già");
                return;
            }
            notify.success("Nome aggiunto");
            close();
        } catch (e) {
            console.error(e);
            notify.error("Non sono riuscito a salvare il nome");
        } finally {
            setSaving(false);
        }
    };

    return (
        <Dialog open={!!item} onOpenChange={(o) => { if (!o) close(); }}>
            <DialogContent className="sm:max-w-md">
                <DialogHeader>
                    <DialogTitle>Aggiungi alias</DialogTitle>
                    <DialogDescription>
                        Un altro nome con cui viene chiamato «{item?.name}». Si cerca insieme al nome.
                    </DialogDescription>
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
                    <Button variant="outline" onClick={close}>Annulla</Button>
                    <Button onClick={add} disabled={saving || !text.trim()}>
                        {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}Aggiungi
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
