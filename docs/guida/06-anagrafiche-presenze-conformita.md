---
title: Committenti, fornitori, operai, presenze e conformità
summary: Anagrafiche, scheda operaio, calendario presenze, ferie, conformità e cantieri ospiti
---

# Committenti, fornitori, operai, presenze e conformità

## Committenti e fornitori

Menu: **Committenti e fornitori**. Due schede: **Committenti** e **Fornitori**.

### La scheda di un committente

- **Anagrafica**: dati, indirizzo, note. **Modifica** ed **Elimina**.
- **Rubrica contatti**: le persone da chiamare (nome e cognome, ruolo, telefono, email, note).
- **Offerte generali**: le offerte di questo committente, con **Nuova offerta**.
- **Nuova commessa**: crea una commessa già legata a questo committente.

### La scheda di un fornitore

- **Anagrafica** e **Contatti** (nome, ruolo, telefono, email).
- **Acquisti e fatture**: tutti gli acquisti, ordini e fatture del fornitore.
- **Statistiche**: **speso in totale**, **ultimo acquisto**, **spesa per anno** e gli **articoli acquistati**.
- Esiste un fornitore «di servizio» per inserire dati incompleti di fornitori vecchi.

## Operai

Menu: **Operai** (titolo «Gestione Operai»). Cerca per nome, filtra per **stato** (attivo / inattivo) e ordina.

- **Nuovo operaio** e **Modifica operaio**: dati anagrafici, stato attivo o no.
- La scheda dettagliata di un operaio è per admin e operativi.
- **Corsi di formazione**: per ognuno si registrano **nome del corso**, **data di completamento** e **validità in anni**. Il programma calcola la scadenza e avvisa circa 60 giorni prima.
- **Visite mediche**: **data della visita**, **nome del medico** (facoltativo), **prossima visita**, note.
- Un operaio può essere **collegato a un utente** del programma (lo fa un admin da *Strumenti admin → Utenti e operai*): un operaio per utente e un utente per operaio.

## Presenze

Menu: **Presenze**. È il calendario del lavoro: righe = operai, colonne = giorni.

### Cosa si può registrare

Per ogni operaio e giorno si assegna uno **stato**:

- **Presenza**, con le **ore** e il **cantiere o magazzino** dove ha lavorato (commesse attive e magazzini);
- **Trasferta**;
- **Assenza ingiustificata**;
- **Malattia**;
- **Ferie** e **Permesso** (nella funzione di gruppo: **Ferie/Permesso**);
- **Infortunio** (funzione di gruppo);
- **Corso** (funzione di gruppo, con la scelta di **quale corso**).

### Come si inserisce

- Clic su una cella: scegli stato, ore, cantiere, note. Con **Ripeti assegnazione** e **Fino al giorno** la stessa assegnazione si estende a più giorni.
- **Assegnazione di squadra** (dal pulsante **Inserisci presenze**): scegli più **operai**, un periodo (**Dal giorno / Al giorno**), il cantiere, le ore e lo stato, e la applichi a tutti insieme.
- Nel dettaglio di una giornata puoi **modificare** o **eliminare** quanto registrato; **svuota giornata** cancella tutte le assegnazioni del giorno.
- Il **riepilogo del periodo** si legge sempre mensile; su telefono la griglia mostra la settimana, quindi il mese si guarda a parte.

Le ore registrate alimentano la scheda **Ore** della commessa, il costo delle ore e il cronoprogramma.

### Giorni da segnare

Il programma ricorda i **giorni con presenze da segnare**: compaiono nel riepilogo del mattino sul telefono.

## Ferie e permessi

Dal pulsante **Richiedi permesso** (o dalla pagina di richiesta) si inserisce una **richiesta di ferie o permesso** per un dipendente. L'elenco delle **ultime richieste** si può **scaricare in PDF** o eliminare. I permessi compaiono automaticamente nell'**Agenda**.

## Gestione conformità

Menu: **Gestione conformità** (admin e operativi). È l'archivio dei documenti che servono per essere in regola, collegati agli acquisti.

- **Carica documento**: scegli il **tipo** (si gestisce da **Elenchi: documenti conformità**), il nome, il file e, se vuoi, l'**acquisto** a cui è associato.
- Ricerca, filtro per **fornitore** e per **tipo**, ordinamento.
- Ogni documento ha un menu **Azioni documento**: **Modifica**, sostituisci il file, apri l'acquisto collegato, elimina.
- La spunta **Da sistemare** mostra i documenti da completare o correggere.
- Si possono selezionare più documenti insieme.

## Cantieri ospiti

Menu: **Cantieri ospiti** (admin e operativi). Un **portale** è un accesso ad hoc per chi deve vedere i documenti di un cantiere senza avere un utente (ad esempio un committente).

- **Nuovo portale**: nome del cantiere o cliente e indirizzo. Il portale ha un **codice di accesso** (passcode).
- Dalla scheda puoi **copiare il codice**, **copiare il link** o il **testo d'invito**, e **aprire il portale**. Il **QR** contiene già il codice: l'accesso è immediato; se invece lo scrivi a mano, il visitatore deve digitarlo.
- **Collega commessa al portale**: scegli le commesse visibili; per ognuna puoi scrivere **note ad hoc**. Il collegamento si può rimuovere.
- Il portale si crea anche dal menu della commessa (**Portale ospiti**) o quando la completi.
- **Modifica info** ed **Elimina portale**.

I file restano **privati**: si aprono da link che **scadono dopo 2 ore**, e senza codice (o QR) non si entra.

## In breve

- Corsi e visite scadono: guarda la campanella e l'Agenda.
- Le ore delle presenze alimentano costi e cronoprogramma.
- Ferie e permessi si registrano con la richiesta e finiscono in Agenda.
- Il portale ospiti usa un codice e link a tempo.
