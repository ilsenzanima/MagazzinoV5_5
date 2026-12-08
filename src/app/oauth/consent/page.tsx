"use client";

// Pagina di consenso "Accedi con Magazzino".
// Un'altra app (es. il Rilievo) manda qui l'utente: lui vede chi chiede l'accesso
// e decide se autorizzare o annullare. Il login lo fa già il resto del sito
// (se non sei collegato, il middleware ti manda al login e poi ti riporta qui).

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { AlertCircle, Check, Loader2, ShieldCheck } from "lucide-react";

type Details = {
  authorization_id: string;
  client_name: string;
  scopes: string[];
  user_email: string;
};

// Cosa significano i permessi, in italiano semplice
const SCOPE_LABELS: Record<string, string> = {
  openid: "Riconoscerti come utente del Magazzino",
  email: "Vedere il tuo indirizzo email",
  profile: "Vedere il tuo nome e profilo",
  phone: "Vedere il tuo numero di telefono",
};

function ConsentContent() {
  const router = useRouter();
  const authorizationId = useSearchParams().get("authorization_id");
  const [details, setDetails] = useState<Details | null>(null);
  const [error, setError] = useState<string | null>(
    authorizationId ? null : "Richiesta non valida: manca il codice di autorizzazione."
  );
  const [busy, setBusy] = useState<"approve" | "deny" | null>(null);

  useEffect(() => {
    if (!authorizationId) return;
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(`/api/oauth/authorization?authorization_id=${encodeURIComponent(authorizationId)}`);
        const data = await res.json();
        if (cancelled) return;
        if (res.status === 401) {
          // Sessione scaduta: torna al login e poi qui
          router.replace(`/login?next=${encodeURIComponent(`/oauth/consent?authorization_id=${authorizationId}`)}`);
          return;
        }
        if (!res.ok) throw new Error(data.error || "Errore");
        if (data.redirect_url) {
          // Aveva già autorizzato questa app: si torna subito indietro
          window.location.href = data.redirect_url;
          return;
        }
        setDetails(data);
      } catch (e) {
        if (!cancelled) setError(e instanceof Error ? e.message : "Errore nel caricamento della richiesta");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [authorizationId, router]);

  const decide = async (decision: "approve" | "deny") => {
    if (!authorizationId) return;
    setBusy(decision);
    setError(null);
    try {
      const res = await fetch("/api/oauth/decision", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ authorization_id: authorizationId, decision }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Errore");
      window.location.href = data.redirect_url;
    } catch (e) {
      setError(e instanceof Error ? e.message : "Errore, riprova");
      setBusy(null);
    }
  };

  return (
    <div className="page-texture min-h-screen flex items-center justify-center bg-slate-50 dark:bg-background p-4">
      <Card className="w-full max-w-md">
        <CardHeader className="space-y-1">
          <div className="flex justify-center pb-2">
            <ShieldCheck className="h-10 w-10 text-blue-600" />
          </div>
          <CardTitle className="text-2xl font-bold text-center">Accedi con Magazzino</CardTitle>
          <CardDescription className="text-center">
            {details
              ? `${details.client_name} chiede di usare il tuo account del Magazzino`
              : "Controllo la richiesta di accesso..."}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {error && (
            <Alert variant="destructive">
              <AlertCircle className="h-4 w-4" />
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}
          {!details && !error && (
            <div className="flex justify-center py-6">
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
          )}
          {details && (
            <>
              <p className="text-sm">
                Stai accedendo come <strong>{details.user_email}</strong>.
              </p>
              <div className="rounded-md border p-3 text-sm space-y-2">
                <p className="font-medium">Se autorizzi, {details.client_name} potrà:</p>
                <ul className="space-y-1">
                  {details.scopes.map((s) => (
                    <li key={s} className="flex items-start gap-2">
                      <Check className="h-4 w-4 mt-0.5 text-green-600 shrink-0" />
                      <span>{SCOPE_LABELS[s] ?? s}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <p className="text-xs text-muted-foreground">
                La tua password non viene condivisa. Puoi annullare quando vuoi.
              </p>
            </>
          )}
        </CardContent>
        {details && (
          <CardFooter className="flex gap-2">
            <Button variant="outline" className="flex-1" disabled={busy !== null} onClick={() => decide("deny")}>
              {busy === "deny" ? <Loader2 className="h-4 w-4 animate-spin" /> : "Annulla"}
            </Button>
            <Button
              className="flex-1 bg-blue-600 hover:bg-blue-700"
              disabled={busy !== null}
              onClick={() => decide("approve")}
            >
              {busy === "approve" ? <Loader2 className="h-4 w-4 animate-spin" /> : "Autorizza"}
            </Button>
          </CardFooter>
        )}
      </Card>
    </div>
  );
}

export default function ConsentPage() {
  return (
    <Suspense fallback={null}>
      <ConsentContent />
    </Suspense>
  );
}
