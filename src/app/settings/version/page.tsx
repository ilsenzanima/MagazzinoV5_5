"use client";

import { Separator } from "@/components/ui/separator";
import { Card } from "@/components/ui/card";
import { useAuth } from "@/components/auth-provider";
import { APP_VERSION, BUILD_SHA, CHANGELOG, compareVersions } from "@/lib/changelog";

const fmtDate = (d: string) =>
  new Date(`${d}T12:00:00`).toLocaleDateString("it-IT", { day: "numeric", month: "short", year: "numeric" });

// Impostazioni → Versione: versione attuale del sito e tutte le novita' (visibile a tutti gli utenti).
// Layout compatto: intestazione su una riga e un'unica scheda con una riga per versione, cosi' si legge in una schermata.
export default function VersionPage() {
  const { realRole } = useAuth();
  const entries = [...CHANGELOG].sort((a, b) => compareVersions(b.version, a.version));
  const latest = entries[0];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <div className="flex items-baseline gap-3">
          <h3 className="text-lg font-medium">Versione</h3>
          <span className="rounded-full bg-blue-100 px-2.5 py-0.5 text-sm font-semibold text-blue-800">v{APP_VERSION}</span>
        </div>
        <p className="text-xs text-muted-foreground">
          {latest && <>Ultimo aggiornamento: {fmtDate(latest.date)}</>}
          {realRole === "admin" && BUILD_SHA && <> · codice di controllo <span className="font-mono">{BUILD_SHA}</span></>}
        </p>
      </div>
      <Separator />

      <Card className="gap-0 overflow-hidden py-0">
        {entries.map((n) => (
          <section key={n.version} className="grid gap-x-4 gap-y-1 border-b px-4 py-3 last:border-b-0 sm:grid-cols-[7.5rem_1fr]">
            <div className="flex items-baseline gap-2 sm:block">
              <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">v{n.version}</p>
              <p className="text-xs text-slate-400">{fmtDate(n.date)}</p>
            </div>
            <div className="min-w-0">
              <h4 className="text-sm font-medium text-slate-800 dark:text-slate-100">{n.title}</h4>
              {n.intro && <p className="mt-1 text-[13px] leading-snug text-slate-600 dark:text-slate-300">{n.intro}</p>}
              <ul className="mt-1 list-disc space-y-0.5 pl-4 text-[13px] leading-snug text-slate-600 dark:text-slate-300">
                {n.items.map((it) => <li key={it}>{it}</li>)}
              </ul>
            </div>
          </section>
        ))}
      </Card>
    </div>
  );
}
