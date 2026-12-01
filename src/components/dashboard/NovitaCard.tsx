"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { X, Sparkles } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/components/auth-provider";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { APP_VERSION, BUILD_SHA, getNewsSince } from "@/lib/changelog";

// Scheda "Novita'" della dashboard. Mostra le novita' uscite dopo l'ultima versione che l'utente ha chiuso
// (salvata nel suo profilo, colonna last_seen_version). Si chiude con la X o con "Ho letto" e riappare da sola
// solo quando esce una versione nuova. Se non si riesce a leggere il profilo, la scheda resta nascosta.
// "hidden": il genitore la nasconde (es. durante la ricerca) senza perdere lo stato.
export function NovitaCard({ hidden = false }: { hidden?: boolean }) {
  const { user, realRole } = useAuth();
  const userId = user?.id;
  // undefined = non ancora letto; null = mai visto nulla
  const [lastSeen, setLastSeen] = useState<string | null | undefined>(undefined);
  const [closed, setClosed] = useState(false);

  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    supabase
      .from("profiles")
      .select("last_seen_version")
      .eq("id", userId)
      .maybeSingle()
      .then(({ data, error }) => {
        if (cancelled || error) return;
        setLastSeen((data?.last_seen_version as string | null | undefined) ?? null);
      });
    return () => { cancelled = true; };
  }, [userId]);

  const close = async () => {
    setClosed(true);
    if (!userId) return;
    const { error } = await supabase.from("profiles").update({ last_seen_version: APP_VERSION }).eq("id", userId);
    if (error) console.error("Salvataggio versione novita' non riuscito:", error.message);
  };

  if (hidden || closed || lastSeen === undefined) return null;
  const news = getNewsSince(lastSeen);
  if (news.length === 0) return null;

  return (
    <Card className="gap-0 overflow-hidden py-0" role="region" aria-label="Novità del sito">
      <div className="flex items-center gap-2 border-b px-4 py-3">
        <Sparkles className="h-4 w-4 shrink-0 text-amber-500" />
        <h2 className="min-w-0 flex-1 text-sm font-semibold text-slate-800 dark:text-slate-100">Novità</h2>
        <span className="rounded-full bg-blue-100 px-2 py-0.5 text-xs font-semibold text-blue-800">v{APP_VERSION}</span>
        <button
          type="button"
          onClick={close}
          aria-label="Chiudi le novità"
          className="grid h-7 w-7 place-items-center rounded-md text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
      <div className="max-h-80 space-y-4 overflow-y-auto px-4 py-3">
        {news.map((n) => (
          <section key={n.version}>
            <div className="flex items-baseline justify-between gap-2">
              <h3 className="text-sm font-medium text-slate-800 dark:text-slate-100">{n.title}</h3>
              <span className="shrink-0 text-xs text-slate-400">
                v{n.version} · {new Date(`${n.date}T12:00:00`).toLocaleDateString("it-IT", { day: "numeric", month: "short", year: "numeric" })}
              </span>
            </div>
            {n.intro && <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-300">{n.intro}</p>}
            <ul className="mt-1.5 list-disc space-y-1 pl-5 text-sm text-slate-600 dark:text-slate-300">
              {n.items.map((it) => <li key={it}>{it}</li>)}
            </ul>
          </section>
        ))}
      </div>
      <div className="flex items-center justify-between gap-2 border-t px-4 py-2.5">
        <span className="flex items-center gap-3 text-xs text-slate-400">
          <Link href="/settings/version" className="font-medium text-blue-600 hover:underline">Vedi tutte</Link>
          {realRole === "admin" && BUILD_SHA ? `codice ${BUILD_SHA}` : ""}
        </span>
        <Button size="sm" variant="outline" onClick={close}>Ho letto</Button>
      </div>
    </Card>
  );
}
