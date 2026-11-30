// Novita' del sito, mostrate nella scheda "Novita'" della dashboard.
// COME SI AGGIORNA: a ogni modifica visibile agli utenti si aggiunge una voce IN CIMA a CHANGELOG e si alza
// il numero "version" in package.json (stesso numero della voce piu' recente: lo controlla un test).
// Numero: 5.5.x per correzioni, 5.6.0 per funzioni nuove. La scheda riappare agli utenti solo quando il numero cambia.

export interface ChangelogEntry {
  version: string; // es. "5.5.1"
  date: string; // AAAA-MM-GG
  title: string;
  items: string[]; // frasi corte, in italiano semplice
}

export const CHANGELOG: ChangelogEntry[] = [
  {
    version: "5.5.1",
    date: "2026-11-29",
    title: "Portale ospiti e documentazione delle commesse",
    items: [
      "Portale ospiti e pagina della commessa: scaricando la documentazione completa vedi l'avanzamento (analisi dei documenti, poi file per file) e ricevi un avviso se qualche file è stato saltato.",
      "Portale ospiti: i file di Google Drive si aprono solo con link protetti, che scadono dopo 2 ore.",
    ],
  },
];

// Versione del sito in uso (da package.json, impostata in next.config.ts)
export const APP_VERSION: string = process.env.NEXT_PUBLIC_APP_VERSION ?? CHANGELOG[0].version;
// Codice di controllo del deploy su Vercel (primi 7 caratteri del commit); vuoto in locale
export const BUILD_SHA: string = process.env.NEXT_PUBLIC_BUILD_SHA ?? "";

function parts(v: string): number[] {
  return v.split(".").map((n) => parseInt(n, 10) || 0);
}

// Confronto tra numeri di versione: negativo se a < b, 0 se uguali, positivo se a > b
export function compareVersions(a: string, b: string): number {
  const pa = parts(a);
  const pb = parts(b);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const d = (pa[i] ?? 0) - (pb[i] ?? 0);
    if (d !== 0) return d;
  }
  return 0;
}

// Novita' uscite dopo l'ultima versione vista dall'utente (la piu' recente per prima).
// Se l'utente non ha mai visto nulla (valore vuoto) restano tutte.
export function getNewsSince(lastSeen: string | null | undefined, entries: ChangelogEntry[] = CHANGELOG): ChangelogEntry[] {
  const list = lastSeen ? entries.filter((e) => compareVersions(e.version, lastSeen) > 0) : [...entries];
  return list.sort((a, b) => compareVersions(b.version, a.version));
}

// La scheda va mostrata se c'e' almeno una novita' non vista
export function hasUnseenNews(lastSeen: string | null | undefined, entries: ChangelogEntry[] = CHANGELOG): boolean {
  return getNewsSince(lastSeen, entries).length > 0;
}
