// Novita' del sito, mostrate nella scheda "Novita'" della dashboard.
// COME SI AGGIORNA: a ogni modifica visibile agli utenti si aggiunge una voce IN CIMA a CHANGELOG e si alza
// il numero "version" in package.json (stesso numero della voce piu' recente: lo controlla un test).
// Numero: 5.5.x per correzioni, 5.6.0 per funzioni nuove. La scheda riappare agli utenti solo quando il numero cambia.

export interface ChangelogEntry {
  version: string; // es. "5.5.1"
  date: string; // AAAA-MM-GG
  title: string;
  intro?: string; // frase prima dell'elenco puntato
  items: string[]; // frasi corte, in italiano semplice
}

export const CHANGELOG: ChangelogEntry[] = [
  {
    version: "5.10.3",
    date: "2027-01-02",
    title: "Prima di eliminare una riga il sito chiede conferma",
    items: [
      "Un tocco sulla X o sul cestino non cancella più subito: ora compare la domanda di conferma. Vale per le righe di «Lavorazioni ed economie», per i costi, i documenti dei costi e le voci dei TAG (SAL) in Analisi costi commessa, per le conte dell'inventario e per le presenze.",
      "Anche togliere un articolo da una bolla o da un acquisto chiede conferma, ma solo se la riga ha già un articolo: le righe vuote si tolgono come prima.",
    ],
  },
  {
    version: "5.10.2",
    date: "2026-12-30",
    title: "Lavorazioni ed economie: righe dal pulsante blu",
    items: [
      "Nella scheda «Lavorazioni ed economie» le righe si aggiungono dal pulsante blu + in basso a destra: scegli se è una riga di lavorazione (a corpo) o di economia (a ore). Una tabella senza righe resta nascosta.",
      "Anche nel PDF e nell'Excel (un documento o tutti insieme) le tabelle senza righe non vengono incluse, così i file restano più compatti.",
      "La data del documento si può cambiare (dalla colonna Data o dal tasto destro, «Cambia data»): di default è il giorno di creazione. Compare nel PDF e nell'Excel.",
      "Nell'elenco dei documenti c'è la colonna «Note»: ci scrivi direttamente dalla tabella e si salva da sola.",
      "Il pulsante per tornare indietro è ora «Torna ai documenti», uguale a quello delle altre pagine.",
    ],
  },
  {
    version: "5.10.1",
    date: "2026-12-30",
    title: "Conta inventario: contano anche le uscite e i rientri durante la conta",
    items: [
      "Se mentre si conta escono dei pezzi per un cantiere (o ne rientrano), la differenza ora tiene conto di questi movimenti: se alla data c'erano 100 pezzi, ne escono 50 e ne conti 50, la differenza è 0.",
      "Vale per le bolle di uscita, vendita ed entrata e per gli acquisti, registrate dopo la fotografia e prima del momento in cui hai contato quell'articolo. Quelle registrate dopo la conta restano solo un avviso.",
      "Serve eseguire il file SQL 20261231 (lo lancia l'Admin).",
    ],
  },
  {
    version: "5.10.0",
    date: "2026-12-30",
    title: "Nuova scheda: Lavorazioni ed economie",
    intro: "Nell'Analisi costi di una commessa (solo Admin e operativi) c'è la nuova scheda «Lavorazioni ed economie».",
    items: [
      "Crei un documento con il pulsante «Nuovo documento» e gli dai un titolo: serve per fare il resoconto di certe lavorazioni.",
      "Lavorazioni a corpo: descrizione libera, base, altezza, mq, quantità, costo unitario e costo totale. Se scrivi base e altezza i mq si calcolano; se scrivi solo i mq restano quelli. Del costo scrivi uno solo (unitario o totale) e l'altro si calcola.",
      "Lavorazioni in economia: descrizione libera, ore per persona, persone, ore totali (persone × ore), costo orario e costo totale.",
      "In fondo a ogni documento ci sono i totali. Puoi scaricare il PDF o l'Excel, oppure stamparlo: un documento solo o tutti i documenti insieme in un unico file.",
    ],
  },
  {
    version: "5.9.3",
    date: "2026-12-28",
    title: "Avviso: abbiamo cambiato hosting",
    items: [
      "Per problemi tecnici siamo stati costretti a cambiare hosting, cioè il servizio che tiene online il sito. Per voi cambia poco o niente: il programma si usa come sempre.",
      "Se noti qualcosa che non va (una pagina che non si apre, dati che non tornano, errori o lentezze), avvisa subito un Admin.",
    ],
  },
  {
    version: "5.9.2",
    date: "2026-12-25",
    title: "Foto articolo: trascina, incolla o scegli",
    items: [
      "Una sola finestra per la foto articolo: trascini una foto, la incolli (Ctrl+V) oppure clicchi per scegliere il file (su telefono anche «Scatta foto»). Poi si ritaglia e si salva. La trovi nella scheda articolo (Cambia), nella modifica, nella creazione guidata, dal tasto destro in Inventario e nella conta inventario (qui senza ritaglio).",
      "Anche fuori dalla finestra, nella scheda articolo, nella modifica e nella creazione guidata puoi incollare una foto copiata (Ctrl+V): si apre direttamente il ritaglio.",
      "Nell'elenco Inventario il tasto destro (o la pressione lunga) su un articolo ha la voce «Aggiungi/aggiorna foto»: scegli il file (o scatti la foto), la ritagli e si salva senza aprire la scheda. Solo per admin e operativo.",
      "Nell'elenco Inventario, accanto al codice di ogni articolo c'è il pulsante «Visualizza codici» (c'è anche nel tasto destro): si apre una finestra con il nostro codice, il codice produttore e gli altri codici, ognuno con l'icona per copiarlo.",
    ],
  },
  {
    version: "5.9.1",
    date: "2026-12-24",
    title: "Operai: stato solo con il tasto destro",
    items: [
      "«Azioni della pagina» è stato tolto dal tasto destro nelle pagine con una tabella di righe (dettaglio bolla di Movimentazione, fatture, scheda articolo, commessa): le azioni restano nel pulsante «Azioni» in alto. Acquisti, dettaglio bolla: nel tasto destro su una riga ci sono le voci della riga, cioè Modifica, Registra o modifica reso ed Elimina.",
      "Nell'elenco degli operai (tabella e schede del telefono) lo stato è un semplice banner: Attivo o Inattivo si cambia con il tasto destro (o la pressione lunga) sulla riga.",
    ],
  },
  {
    version: "5.9.0",
    date: "2026-12-23",
    title: "Il tasto destro del Magazzino",
    intro: "Il tasto destro (e la pressione lunga su telefono) ora apre un menu fatto per il sito:",
    items: [
      "Su link e righe cliccabili (articoli, commesse, acquisti, bolle...) trovi «Apri in nuova scheda» e «Copia indirizzo».",
      "Su un materiale (nelle bolle, nelle analisi costi e nell'elenco articoli) trovi Alias, Aggiungi codice produttore, Scorta minima, Pezzi per scatola, «Apri scheda articolo in nuova scheda» e Copia codice/nome. Alias e i due numeri solo per admin e operativo.",
      "Nelle pagine di dettaglio (articolo, acquisto, fattura, bolla, commessa...) il tasto destro ha il sottomenu «Azioni della pagina» con le stesse voci del pulsante Azioni.",
      "Negli elenchi (articoli, movimentazione, analisi costi, cestino) il tasto destro su una riga ha le stesse voci del pulsante Azioni; nell'elenco articoli e nelle bolle c'è anche «Modifica», che apre la modifica in una nuova scheda.",
      "In Gestione conformità (generale, commessa, offerta) il tasto destro su un documento ha le stesse voci del pulsante Azioni: Apri, Stampa, Scarica, Modifica, Elimina.",
      "Anche nei documenti di commessa e cantiere, DDT, offerte, analisi costi e offerte fornitore il tasto destro su una riga ha le stesse voci del pulsante Azioni (Apri, Stampa, Scarica, Modifica, Elimina).",
      "Su telefono (anche con il sito installato come app) non c'è «Apri in nuova scheda»: le voci aprono la pagina nella stessa scheda, tranne mentre si crea o modifica qualcosa. Le schede degli articoli hanno le voci dedicate (Alias, Scorta minima, Modifica...) anche con la pressione lunga.",
      "In Presenze il tasto destro (o la pressione lunga) su una cella apre un menu rapido per scegliere una sola voce per quel giorno (Ferie, Malattia, Infortunio, Corso, Visita medica, Sciopero, Assenza), aprire i dettagli o svuotare la giornata.",
      "Nei corsi e nelle visite mediche degli operai il tasto destro su una riga offre Modifica ed Elimina; in Utenti e operai le stesse voci del pulsante Azioni.",
      "Su ogni articolo il tasto destro ha «Crea variante / modello»: apre la creazione partendo da quell'articolo (si salta il primo passo della procedura guidata).",
      "Nella scheda articolo, cliccando su un lotto (Storico lotti) o su un movimento (Storico movimenti) si sceglie se aprire la bolla di riferimento qui o in una nuova scheda; su telefono si apre direttamente.",
      "In Acquisti e ordini il tasto destro su una riga ha: Apri documento caricato (DDT), Materiali in bolla (elenco in una finestra), Converti in Acquisto (solo ordini) e Modifica (si apre già in modifica). Le stesse voci, tranne Converti, si trovano sui risultati «Acquisti» della ricerca in Panoramica; sulle fatture ci sono Apri documento e Modifica.",
      "In Movimentazione il tasto destro su una bolla aggiunge «Materiali in bolla» (elenco in una finestra) e «Sposta articoli» (la bolla si apre già in selezione). Nelle Note di carico il tasto destro su una nota ha Modifica, Archivia/Riapri ed Elimina (con conferma).",
      "Su un operaio (elenco Operai e nomi in Presenze) il tasto destro ha: Apri, Apri in nuova scheda (solo PC), Corsi e visite mediche (corsi con il giorno in cui sono stati fatti e ultima visita), Info annuali (le statistiche dell'anno in un elenco) e, solo in Operai, Segna come attivo/inattivo.",
      "Nel Cronoprogramma un clic sulla riga di una commessa non la apre più da solo: con il tasto destro su una barra trovi Apri e Apri in nuova scheda (solo PC).",
      "Cantieri ospiti: tasto destro su un cantiere con Modifica info, Copia il link del portale, Apri il portale ed Elimina portale. Archivio analisi costi: Apri e Apri in nuova scheda (solo PC). Conta inventario: sugli articoli ci sono ora le voci dell'articolo (Alias, Scorta minima, ecc.). Conta inventario: l'elenco delle conte chiuse ha ora il pulsante Elimina (con conferma). Nelle note di carico e nei furgoni il sottomenu «Azioni della pagina» non c'è più.",
      "Commesse: l'elmetto «in cantiere» è ora solo un'icona; si cambia con il tasto destro sulla commessa, nell'elenco e in tutte le finestre «Seleziona Commessa». Gestione commesse: nell'elenco lo stato è un semplice banner e si cambia con il tasto destro (o pressione lunga) sulla riga > Stato commessa. Commessa: lo stato in alto è ora un semplice banner; per cambiarlo si usa il tasto destro > Stato commessa (Attiva, Sospesa, Completata). Documenti di commessa e di offerta: «Nuova cartella» si trova nel tasto destro. Cestino: Ripristina ed Elimina definitivamente si usano con il tasto destro sulla riga. Dashboard: nella ricerca, tasto destro anche su operai, fatture e acquisti trovati con «Tutto».",
      "«Segnala questo elemento»: con il tasto destro su un pulsante, una riga o una cella la segnalazione dice proprio quale elemento è, lo evidenzia e aggiunge in automatico schermo e browser.",
      "Sempre disponibili: Copia, Seleziona tutto, Indietro, Avanti, Ricarica e Segnala.",
      "Nei campi di testo resta il menu normale del browser, e con Maiusc + tasto destro lo riavete ovunque.",
    ],
  },
  {
    version: "5.8.0",
    date: "2026-12-22",
    title: "Conta inventario insieme",
    intro: "Ora l'inventario si fa tutti insieme, da PC e da telefono:",
    items: [
      "Nuova voce «Conta inventario» nel menu: l'admin avvia la conta con una data (es. 31/12) e tutti inseriscono le quantità: è possibile annotare le quantità nelle confezioni e fare una foto agli articoli mancanti.",
      "Schede «Da contare (più usati)» e «Da contare (tutti)»; l'admin rivede le differenze, chiude l'inventario e scarica il PDF con le firme.",
      "Nella scheda articolo il riquadro «Discrepanze inventario» mostra l'ultima conta (sommando le conte attive e mostrando da quali deriva) e dice se la merce è in «Eccesso a sistema» (a sistema ce n'è più di quella trovata) o in «Difetto a sistema» (ce n'è di più di quella a sistema): serve a chi fa le bolle per compensare. Le foto scattate durante la conta restano sull'articolo.",
      "Nelle bolle di uscita, vendita ed entrata c'è la spunta «Sistemo discrepanza»: la riga muove davvero la giacenza e porta a zero la discrepanza dell'articolo; nella ricerca un'etichetta avvisa se l'articolo ha una discrepanza. Una conta con rettifiche non si può eliminare.",
    ],
  },
  {
    version: "5.7.1",
    date: "2026-12-16",
    title: "Gli articoli più usati salgono in cima",
    items: [
      "Quando cerchi un articolo, a parità di risultato compaiono per primi quelli che negli ultimi 12 mesi sono usciti più spesso (commesse e vendite).",
      "Gli articoli più usati hanno l'etichetta «Più usato» accanto al nome.",
    ],
  },
  {
    version: "5.7.0",
    date: "2026-12-16",
    title: "Uno per tutti e tutti per uno",
    intro: "Se lo stesso materiale è stato creato con nomi diversi, ora si può collegare in una sola voce:",
    items: [
      "Negli Strumenti admin c'è la nuova pagina «Collegamenti articoli»: si sceglie l'articolo da tenere e quelli da inglobare.",
      "Sul sito resta una sola voce, con giacenze, lotti, storico e costi sommati. I nomi degli altri articoli diventano alias, che si cercano come sempre.",
      "Si può scollegare in qualsiasi momento: gli articoli tornano separati, con il loro storico.",
    ],
  },
  {
    version: "5.6.6",
    date: "2026-12-16",
    title: "Avviso più forte contro gli articoli doppi",
    intro: "Mentre scrivi un nuovo articolo il sito ti dice se esiste già qualcosa di uguale o di simile:",
    items: [
      "Cerca anche con il nome scritto in modo diverso, con gli alias, con lo stesso codice fornitore e con la stessa marca e variante, e dice perché te lo propone.",
      "Se l'articolo è identico a uno già presente (nome, marca, tipologia e variante) non ti blocca più: ti chiede una conferma in più prima di crearlo.",
    ],
  },
  {
    version: "5.6.5",
    date: "2026-12-16",
    title: "Alias dall'elenco articoli",
    items: ["Nell'elenco degli articoli c'è una nuova colonna con il pulsante Azioni: da lì puoi aggiungere un alias (altro nome) a un articolo senza aprire la sua scheda."],
  },
  {
    version: "5.6.4",
    date: "2026-12-16",
    title: "Ricerca articoli più semplice e altri nomi",
    intro: "Trovare un articolo è più facile, così non se ne creano di doppi:",
    items: [
      "Ricerca più tollerante in tutti gli elenchi di articoli (inventario, selettori, movimenti, acquisti e altri): le parole possono stare in qualsiasi ordine, gli accenti non contano e un piccolo errore di battitura non blocca più la ricerca (es. «catongeso» trova «cartongesso»).",
      "Da PC puoi usare il carattere * al posto di «qualsiasi testo» (es. «vite*cartong*» trova tutte le viti da cartongesso) e il ? al posto di una sola lettera.",
      "Nella dashboard la ricerca ora cerca in tutto insieme (articoli, commesse, operai, committenti, fornitori, acquisti, fatture). Se vuoi cercare solo in un elenco, scegli «Cerca in».",
      "Nuova scheda «Altri nomi» nell'articolo: per aggiungerne uno usa il pulsante + in basso e scegli «Aggiungi alias» (es. «viti nere»). Si salva subito, senza premere Modifica, e si cerca insieme al nome in tutte le ricerche di articoli.",
    ],
  },
  {
    version: "5.6.3",
    date: "2026-12-15",
    title: "Bolle di vendita nei costi della commessa",
    items: ["Nella scheda Costi di una commessa ora compaiono anche le bolle di vendita, con l'etichetta Vendita e lo stesso prezzo delle uscite."],
  },
  {
    version: "5.6.2",
    date: "2026-12-03",
    title: "Piccoli miglioramenti",
    items: ["Correzioni grafiche e bug minori, soprattutto da telefono."],
  },
  {
    version: "5.6.1",
    date: "2026-12-01",
    title: "Spostamento Elenchi e Impostazioni pagine",
    intro: "Gli elenchi e le impostazioni preimpostate che prima stavano in Impostazioni → Dati sono stati spostati nelle rispettive pagine per una gestione migliore di queste ultime:",
    items: [
      "Marche, Tipologie, Unità di misura e Magazzini ora li ritrovi in Inventario (pulsante Elenchi)",
      "Fatturazione condivisa ora la ritrovi in Acquisti (Fatture)",
      "I tipi di documento ora li ritrovi in Commesse e Offerte",
      "I documenti di conformità ora li ritrovi in Gestione conformità",
      "Le unità dell'analisi costi ora le ritrovi in Archivio analisi costi",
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
