"use client";

import { Sparkles } from "lucide-react";
import { Separator } from "@/components/ui/separator";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useAuth } from "@/components/auth-provider";
import { APP_VERSION, BUILD_SHA, CHANGELOG, compareVersions } from "@/lib/changelog";

const fmtDate = (d: string) =>
  new Date(`${d}T12:00:00`).toLocaleDateString("it-IT", { day: "numeric", month: "long", year: "numeric" });

// Impostazioni → Versione: versione attuale del sito e elenco di tutte le novita' (visibile a tutti gli utenti)
export default function VersionPage() {
  const { realRole } = useAuth();
  const entries = [...CHANGELOG].sort((a, b) => compareVersions(b.version, a.version));
  const latest = entries[0];

  return (
    <div className="space-y-6">
      <div>
        <h3 className="text-lg font-medium">Versione</h3>
        <p className="text-sm text-muted-foreground">La versione del sito che stai usando e tutte le novità, dalla più recente.</p>
      </div>
      <Separator />

      <Card>
        <CardHeader>
          <CardTitle>Versione attuale</CardTitle>
          <CardDescription>Si aggiorna da sola a ogni rilascio.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-1 text-sm">
          <p className="text-2xl font-semibold text-slate-800 dark:text-slate-100">v{APP_VERSION}</p>
          {latest && <p className="text-muted-foreground">Ultimo aggiornamento: {fmtDate(latest.date)}</p>}
          {realRole === "admin" && BUILD_SHA && (
            <p className="text-muted-foreground">Codice di controllo: <span className="font-mono">{BUILD_SHA}</span></p>
          )}
        </CardContent>
      </Card>

      <div className="space-y-4">
        {entries.map((n) => (
          <Card key={n.version}>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Sparkles className="h-4 w-4 shrink-0 text-amber-500" />
                <span className="min-w-0 flex-1">{n.title}</span>
                <span className="rounded-full bg-blue-100 px-2 py-0.5 text-xs font-semibold text-blue-800">v{n.version}</span>
              </CardTitle>
              <CardDescription>{fmtDate(n.date)}</CardDescription>
            </CardHeader>
            <CardContent>
              <ul className="list-disc space-y-1 pl-5 text-sm text-slate-600 dark:text-slate-300">
                {n.items.map((it) => <li key={it}>{it}</li>)}
              </ul>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
