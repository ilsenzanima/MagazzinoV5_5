import { Flame } from "lucide-react";

// Da quante uscite (commesse e vendite) negli ultimi 12 mesi un articolo è «Più usato» (circa il 10% di quelli movimentati)
export const MOST_USED_MIN = 8;

// Etichetta accanto al nome degli articoli più usati
export function MostUsedBadge({ usageCount }: { usageCount?: number | null }) {
    if ((usageCount ?? 0) < MOST_USED_MIN) return null;
    return (
        <span
            title={`Usato ${usageCount} volte negli ultimi 12 mesi`}
            className="ml-2 inline-flex items-center gap-0.5 rounded-full bg-amber-100 px-1.5 py-0.5 align-middle text-[10px] font-medium text-amber-800 dark:bg-amber-900/40 dark:text-amber-300"
        >
            <Flame className="h-3 w-3" />Più usato
        </span>
    );
}
