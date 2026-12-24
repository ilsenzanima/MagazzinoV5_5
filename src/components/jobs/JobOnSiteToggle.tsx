"use client";

import { HardHat } from "lucide-react";
import { RowActionsMenu } from "@/components/ui/row-actions";
import { jobsApi } from "@/lib/services/jobs";
import { notify } from "@/lib/notify";

interface JobOnSiteToggleProps {
    onSite: boolean;
    canEdit: boolean;
}

// Elmetto (solo indicatore): acceso = commessa «in cantiere» (operai al lavoro), mostrata per prima nelle ricerche.
// Si cambia con il tasto destro sulla commessa (vedi JobOnSiteActions).
export function JobOnSiteToggle({ onSite, canEdit }: JobOnSiteToggleProps) {
    if (onSite) {
        return (
            <span title="In cantiere: appare per prima nelle ricerche" className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full border bg-amber-400 text-amber-950 border-amber-500">
                <HardHat className="h-4 w-4" />
            </span>
        );
    }
    if (!canEdit) return null;
    return (
        <span title="Non in cantiere (tasto destro per cambiare)" className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-slate-200 text-slate-300 dark:border-slate-700">
            <HardHat className="h-4 w-4" />
        </span>
    );
}

// Voce del tasto destro «Segna come in cantiere / Togli da in cantiere» (nessun pulsante). Salva subito e avvisa con onChanged.
export function JobOnSiteActions({ jobId, onSite, canEdit, onChanged }: { jobId: string; onSite: boolean; canEdit: boolean; onChanged: (next: boolean) => void }) {
    const toggle = async () => {
        const next = !onSite;
        try {
            await jobsApi.update(jobId, { onSite: next });
            onChanged(next);
            notify.success(next ? "Commessa segnata in cantiere" : "Commessa tolta da in cantiere");
        } catch (err) {
            notify.error(err instanceof Error ? err.message : "Errore durante l'aggiornamento della commessa");
        }
    };
    return (
        <RowActionsMenu items={[
            { label: onSite ? "Togli da «in cantiere»" : "Segna come «in cantiere»", icon: <HardHat />, onClick: () => { void toggle(); }, contextOnly: true, hidden: !canEdit },
        ]} />
    );
}
