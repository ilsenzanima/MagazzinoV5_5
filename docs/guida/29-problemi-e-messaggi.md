---
title: Problemi e messaggi del programma
summary: I messaggi di errore più comuni, cosa significano e dove trovare la risposta
group: Aiuto
---

# Problemi e messaggi del programma

## A cosa serve

Quando il programma ti dice «no», quasi sempre c'è un motivo che protegge i conti del magazzino. Qui trovi i messaggi più comuni e **in quale pagina della guida** leggere il dettaglio. Ogni pagina ha anche una sezione **Problemi e soluzioni** con i casi suoi.

## Prima di tutto: tre domande

1. **Che pagina stavo usando?** Apri la stessa pagina nella guida: ha la sezione «Cosa succede se si elimina» e «Problemi e soluzioni».
2. **Il messaggio dice un numero o un nome?** Di solito indica cosa è collegato (ad esempio «ha 3 movimenti collegati»).
3. **Ho il ruolo giusto?** Molte cose sono solo per admin e operativi (la scheda Economico, le Offerte, la Gestione conformità, gli Strumenti admin).

## Messaggi di eliminazione

Quando tocchi la **X** o il **cestino** di una riga già salvata (righe di Lavorazioni ed economie, costi e TAG dell'Analisi costi, conte dell'inventario, presenze) il programma chiede sempre **conferma** prima di cancellare: se è stato un tocco involontario, premi **Annulla**. Nelle righe ancora in compilazione (nuovo acquisto, nuova bolla, nota di carico) la conferma compare solo se la riga ha già un articolo.

| Messaggio (in sintesi) | Cosa significa | Dove approfondire |
|---|---|---|
| «Impossibile eliminare la commessa: ha N movimenti / acquisti collegati» | La commessa ha ancora bolle o acquisti dentro | *Commesse* |
| «Il fornitore ha acquisti, ordini o fatture collegati: non si può eliminare» | Il fornitore ha una storia | *Committenti e fornitori* |
| «Impossibile eliminare la fattura...» | La fattura ha acquisti collegati | *Fatture* |
| «Impossibile eliminare entrata...» | La merce entrata è già stata usata | *Scheda bolla* |
| Acquisto non eliminabile | Ordine convertito, fattura collegata, commessa collegata o merce già usata in bolle | *Scheda acquisto* |
| Articolo non eliminabile | Ha giacenza o lotti con merce | *Scheda articolo* |
| Furgone non eliminabile | Ha ancora materiale: svuotalo o archivialo | *Note di carico* |

## Messaggi sulle quantità

| Messaggio (in sintesi) | Cosa significa | Cosa fare |
|---|---|---|
| «Quantità insufficiente in magazzino. Richiesto: X, Disponibile: Y» | Stai facendo uscire più merce di quella che c'è | Controlla il magazzino scelto; riduci la quantità |
| «Nessun lotto disponibile» | Non ci sono lotti con merce | Vedi *Nuova bolla* |
| «Quantità resa superiore al disponibile a magazzino» | La merce non è più tutta a magazzino | Fai prima il **rientro**, poi il reso (*Scheda acquisto*) |
| «Quantità insufficiente per aumentare uscita» | Non c'è altra merce | Fai un'altra bolla dopo aver caricato la merce |
| «Cannot return X items. Only Y items are currently at this job site.» | Il messaggio può comparire in inglese: stai facendo rientrare più merce di quella presente in commessa | Riduci la quantità del rientro |
| «Inserisci una quantità maggiore di zero» | Una riga ha quantità vuota o zero | Correggi la riga |
| «La scorta minima deve essere un numero maggiore o uguale a zero» | Numero negativo o testo | Correggi il campo |

## Altre situazioni

- **«Questa riga ha il trasporto applicato...»**: premi **Rimuovi trasporto**, correggi la riga, riapplica il trasporto (*Scheda acquisto*).
- **Non trovo un articolo**: cerca con un altro nome o con `*` (*Inventario*); se manca davvero, crealo (*Nuovo articolo*).
- **La quantità non torna con il conteggio**: guarda lo **Storico movimenti** e i **Lotti** dell'articolo. Se manca un documento, registra quello. Un admin controlla *Strumenti admin → Controllo articoli*.
- **Ho eliminato una bolla per sbaglio**: le bolle non vanno nel Cestino e non si ripristinano. Rifai la bolla e controlla la giacenza (*Scheda bolla*).
- **Ho eliminato un'altra cosa per sbaglio**: cerca nel Cestino entro 30 giorni e chiedi a un admin di ripristinarla (*Strumenti admin*).
- **Non mi arrivano le notifiche**: *Notifiche e campanella*.
- **Non vedo una funzione**: probabilmente il tuo ruolo non la prevede (tabella dei ruoli in *Come è fatto il magazzino*).
- **«Errore durante il salvataggio»**: riprova; se persiste usa **Segnala** (*Segnalazioni*), scrivendo cosa volevi fare, cosa è successo e cosa ti aspettavi.

## Come scrivere una buona segnalazione

1. La **pagina** in cui eri.
2. Cosa **volevi fare**.
3. Il **messaggio** esatto che hai visto (o una foto).
4. Cosa ti **aspettavi**.

## In breve

- Un «no» del programma protegge i conti: leggi il messaggio, di solito dice cosa è collegato.
- Ogni pagina della guida ha le sue sezioni «Cosa succede se si elimina» e «Problemi e soluzioni».
- Le bolle non si ripristinano; le altre cose eliminate stanno 30 giorni nel Cestino.
- Se non basta, usa **Segnala** con i quattro punti sopra.
