"use client"

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { inventoryApi } from "@/lib/api";
import type { SimilarItem } from "@/lib/services/inventory";

interface DuplicateItemsNoticeProps {
    name: string;
    model?: string;
    brand?: string;
    supplierCode?: string;
    excludeId?: string;   // articolo che si sta modificando: non va confrontato con sé stesso
    onUse?: (id: string) => void;   // se presente il pulsante diventa «Usa questo articolo»
}

// Avviso (non bloccante) mentre si scrive: esiste già qualcosa di uguale o di simile?
// Cerca per nome (anche scritto male o con un alias), per codice fornitore e per marca + variante.
export function DuplicateItemsNotice({ name, model = "", brand = "", supplierCode = "", excludeId, onUse }: DuplicateItemsNoticeProps) {
    const [similar, setSimilar] = useState<SimilarItem[]>([]);

    useEffect(() => {
        if (name.trim().length < 3 && supplierCode.trim().length < 3 && !(brand.trim() && model.trim())) { setSimilar([]); return; }
        let cancelled = false;
        const timer = setTimeout(() => {
            inventoryApi.findSimilar({ name, model, brand, supplierCode, excludeId })
                .then(list => { if (!cancelled) setSimilar(list); })
                .catch(() => { /* non bloccante */ });
        }, 400);
        return () => { cancelled = true; clearTimeout(timer); };
    }, [name, model, brand, supplierCode, excludeId]);

    if (similar.length === 0) return null;

    const hasExact = similar.some(s => s.exact);
    const strong = similar.some(s => s.score >= 50);

    return (
        <div className={`space-y-2 rounded-md border p-3 text-sm ${hasExact || strong
            ? "border-amber-300 bg-amber-50 dark:border-amber-700 dark:bg-amber-950/30"
            : "border-slate-200 bg-slate-50 dark:border-slate-700 dark:bg-slate-900/30"}`}>
            <p className="font-medium text-amber-900 dark:text-amber-200">
                {hasExact ? "Esiste già un articolo uguale" : "Esiste già qualcosa di simile: è uno di questi?"}
            </p>
            <p className="text-xs text-amber-800 dark:text-amber-300">
                Di solito conviene usare quello già creato. Se è un articolo diverso (per esempio un&apos;altra marca o misura) puoi proseguire.
            </p>
            <ul className="space-y-1">
                {similar.map(d => (
                    <li key={d.id} className="flex flex-wrap items-center justify-between gap-2 rounded bg-white/70 p-2 dark:bg-slate-900/40">
                        <span className="min-w-0">
                            <span className="font-mono text-xs">{d.code}</span> — {d.name}{d.model ? ` — ${d.model}` : ""}
                            <span className="text-xs text-slate-500">{d.brand ? ` · ${d.brand}` : ""} · giacenza {d.quantity}</span>
                            <span className="mt-0.5 block text-[11px] text-amber-700 dark:text-amber-300">{d.reasons.join(" · ")}</span>
                        </span>
                        {onUse ? (
                            <Button variant="default" size="sm" className="bg-blue-600 hover:bg-blue-700" onClick={() => onUse(d.id)}>
                                Usa questo articolo
                            </Button>
                        ) : (
                            <Button asChild variant="outline" size="sm">
                                <a href={`/inventory/${d.id}`} target="_blank" rel="noopener noreferrer">Apri questo articolo</a>
                            </Button>
                        )}
                    </li>
                ))}
            </ul>
        </div>
    );
}
