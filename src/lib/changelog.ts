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
    version: "5.6.1",
    date: "2026-12-01",
    title: "Gli elenchi sono nelle pagine giuste",
    items: [
      "Gli elenchi che prima stavano in Impostazioni → Dati si trovano ora nelle pagine a cui servono, con il pulsante Elenchi in alto: Marche, Tipologie, Unità di misura e Magazzini in Inventario; Fatturazione condivisa in Acquisti; i tipi di documento in Commesse e Offerte; i documenti di conformità in Gestione conformità; le unità dell'analisi costi in Analisi costi.",
      "Nella dashboard la scheda «Da fare» è più completa, e le pagine di Impostazioni usano tutta la larghezza.",
    ],
  },
  {
    version: "5.6.0",
    date: "2026-11-30",
    title: "Segnalazioni, Novità e pagina Versione",
    items: [
      "Nuova pagina Segnalazioni (la trovi nel menu): scrivi qui un errore, un consiglio o una proposta. In più, su ogni pagina c'è il pulsante Segnala: la segnalazione nasce collegata alla pagina in cui ti trovi. L'amministratore la legge e la segna come letta o risolta, e tu vedi a che punto è.",
      "Nuova scheda Novità nella dashboard: ti dice cosa è cambiato nel sito. La chiudi e riappare da sola solo quando esce una versione nuova.",
      "Nuova pagina Impostazioni → Versione, con la versione attuale e l'elenco di tutte le novità.",
    ],
  },
  {
    version: "5.5.1",
    date: "2026-11-29",
    title: "Portale ospiti e documentazione finale delle commesse",
    items: [
      "Documentazione finale delle commesse (portale ospiti e pagina della commessa): scaricandola in un unico file (zip) vedi l'avanzamento e ricevi un avviso se qualche file è stato saltato.",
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
