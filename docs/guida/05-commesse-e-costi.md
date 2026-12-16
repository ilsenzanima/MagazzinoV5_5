---
title: Commesse, offerte e costi
summary: L'elenco, le schede di una commessa, il cronoprogramma, i costi, la fatturazione, le offerte
---

# Commesse, offerte e costi

## L'elenco delle commesse

Menu: **Commesse** (titolo: «Gestione Commesse»). Una commessa è un cantiere o un lavoro: tutto ciò che si muove verso di lui (materiali, ore, documenti, costi) si lega qui.

- **Cerca commessa** per codice, nome, committente. Si può filtrare per **stato**, per **tipo** e per **committente**, e ordinare le colonne.
- Lo **stato** è **Attiva**, **Sospesa** o **Completata**. Si cambia dall'elenco con **Cambia stato**. Quando completi una commessa il programma ti propone di creare (o aggiornare) il **portale ospiti**.
- L'**elmetto** giallo (**In cantiere**) segna le commesse con operai al lavoro: compaiono per prime nelle ricerche. Si accende e si spegne con un clic.
- Le commesse dello **stesso cantiere** (ad esempio una riaperta dopo mesi) sono collegate: cliccando il numero vedi la catena.
- **Nuova commessa** apre il modulo di creazione.

## Creare una commessa

**Nuova commessa**, con i campi:

- **Committente** (obbligatorio): si sceglie dall'elenco, oppure con **Nuovo committente** se non esiste.
- **Nome commessa** (obbligatorio) e **Tipologia commessa**.
- **Codice**: si genera da solo (con **Rigenera codice**).
- **Parti da una commessa esistente**: copia i dati (compreso l'indirizzo) da un'altra commessa. È anche la strada di **Nuovo inizio cantiere** dal menu della commessa.
- **Cantiere e tempi**: indirizzo (via, civico, CAP, città, provincia), **Data inizio** e **Fine prevista**, **Stato**.
- **Capocantiere / referente** (facoltativo), **CIG** e **CUP**, **Descrizione**.

## Il menu della commessa

Il menu **Azioni della commessa** (admin e operativi) contiene:

- **Modifica**;
- **Portale ospiti**: crea l'accesso per chi deve vedere i documenti (vedi *Cantieri ospiti*);
- **Nuovo inizio cantiere**: crea una nuova commessa collegata, partendo da questa;
- **Scarica documentazioni finali**: prepara un archivio con i documenti della commessa;
- **Elimina commessa**: va nel Cestino.

## Le schede di una commessa

Dentro una commessa le schede sono raggruppate in tre gruppi.

### Generale

- **Dettagli**: i dati della commessa (committente, indirizzo, CIG/CUP, descrizione lavori, date). Se la commessa viene da un'offerta, c'è il collegamento all'offerta.
- **Cronoprogramma**: le fasi del lavoro (vedi sotto).
- **Materiali**: tutto il materiale andato in commessa. Raggruppa per articolo e mostra, per ognuno, la **quantità ora in cantiere** (uscite meno rientri). Cliccando un articolo si aprono le singole bolle e i lotti. Ad admin e operativi mostra anche il **valore totale** e il valore di ogni articolo, con un avviso se il prezzo non è definito. I prezzi delle righe fittizie si possono impostare a mano. A chi ha ruolo user il valore appare come «Riservato».
- **Ore**: le ore lavorate dagli operai sulla commessa, mese per mese, con il **totale del mese**.
- **Eccedenze**: gli scarti registrati con le bolle di tipo eccedenza, con il numero di **trasporti** e il totale delle voci.

### Documenti

Tre schede per caricare file, ognuna con i propri **tipi di documento** (si decidono con il pulsante **Elenchi: tipi di documento**; il punto interrogativo della scheda mostra quali sono disponibili):

- **Conformità**: i documenti di conformità del cantiere.
- **Documenti cantiere**.
- **Documenti commessa**.

In tutte: **Carica documenti** (anche trascinando i file), per ogni tipo una **nota**, e le **raccolte di foto** per i tipi che le prevedono.

La scheda **Ordini** (admin e operativi) ha due parti: **Offerte fornitori** e **Conferme d'ordine**, con il pulsante **Nuovo ordine**: ordini ai fornitori legati a questa commessa.

### Economico (admin e operativi)

- **Costi**: vedi sotto.
- **Analisi costi**: vedi sotto.
- **Fatturazione**: vedi sotto.

## Il cronoprogramma

Barra scura = giorni di lavoro, dalla prima all'ultima presenza registrata. Si spezza dove la commessa è rimasta ferma più di una settimana, con un filo tratteggiato. Senza presenze mostra il periodo della commessa.

- **↳** = fasi della commessa: si **trascinano** per spostarle, si **cliccano** per modificarle.
- **Puntini verdi** = quanti operai erano presenti quel giorno (scale Settimane e Giorni).
- La **rotella** del mouse cambia la scala del tempo (anni, mesi, settimane, giorni); trascinando lo sfondo ti sposti nel tempo.
- Il menu **Cronoprogramma** (a sinistra) mostra **tutte le commesse** insieme, con filtro **In cantiere** (con la spunta) o **Attive** (comprese quelle ferme).

## Costi

Scheda **Economico → Costi**. Raccoglie quattro viste:

- **Materiali**: le righe di materiale con il prezzo di commessa (vedi sotto). Le bolle di **vendita** compaiono con l'etichetta *Vendita*.
- **Ore operai**: il costo delle ore di lavoro, che può essere calcolato dalle presenze (**Calcola ore operai**).
- **Altri costi**: costi che non vengono dal magazzino. Con **Aggiungi costo** inserisci descrizione, importo, date e allegati (anche trascinando i file).
- **Totali**.

I **TAG** servono a raggruppare le voci (ad esempio per stato avanzamento): puoi creare un TAG, aggiungere voci, cambiare TAG con un clic e filtrare i totali per TAG. Il pulsante **Esporta in Excel** salva la tabella.

### Da dove vengono i prezzi

Il prezzo di un materiale in commessa viene deciso così:

1. se nell'**analisi costi** della commessa c'è un prezzo manuale, vale quello;
2. altrimenti vale il **prezzo massimo pagato negli ultimi 6 mesi** per quell'articolo;
3. se negli ultimi 6 mesi non ci sono acquisti, vale il **prezzo dell'ultimo acquisto**;
4. se l'articolo non è mai stato acquistato, si usa il prezzo dell'offerta.

Contano **solo acquisti veri**, mai gli ordini (un ordine può avere un prezzo diverso da quello poi pagato). Se un articolo non ha un prezzo affidabile, il programma lo segnala e nella campanella compare **Prezzo da definire**.

## Analisi costi

Scheda **Economico → Analisi costi**. È il confronto tra quanto previsto e quanto speso.

- **Materiali da magazzino**: gli articoli dei movimenti vengono **importati in automatico** quando apri la scheda. Per ognuno puoi impostare a mano il **prezzo unitario**: un prezzo manuale non viene mai toccato dagli aggiornamenti automatici. Le righe senza prezzo sono «In attesa del prezzo».
- Puoi aggiungere altri articoli dal magazzino e **voci generiche**.
- Le voci di trasporto e posa copiate dall'offerta sono in sola consultazione (si modificano dall'analisi di origine).
- Dal menu puoi **salvare come modello**: una copia nell'area **Modelli**, mentre l'analisi originale resta dov'è.

### L'archivio analisi costi

Menu: **Archivio analisi costi** (admin e operativi). Due schede: **Analisi create** (quelle delle commesse e delle offerte) e **Modelli**. Si crea un **modello** vuoto per una specifica occasione (una parete, una porta) e, riunendo più modelli, si ottiene una base per le nuove analisi. Le analisi sono esportabili in **Excel**. Le **unità** usate nelle voci si gestiscono da **Elenchi: unità analisi costi**.

## Fatturazione

Scheda **Economico → Fatturazione**:

- **Costo presunto**: l'importo stimato della commessa; si modifica con un clic.
- **Nuovo SAL approvato**: registra uno stato avanzamento lavori con nome, data di emissione, importo, note e documento.
- **Nuova fattura committente**: registra la fattura emessa al cliente, con gli stessi campi.
- In testa: **SAL approvati** (totale e numero), **Fatturato** (totale e numero) e **Da fatturare** (SAL approvati meno fatturato).
- La tabella unica elenca SAL e fatture, filtrabile per tipo e ordinabile per data, nome o importo.

## Offerte generali

Menu: **Offerte generali** (admin e operativi), oppure dalla scheda di un committente. Un'offerta è un preventivo:

- **Nuova offerta**: committente, titolo, data, descrizione, **valore stimato**, stato, indirizzo del cantiere (con **Usa indirizzo committente**) e note.
- Si filtra per **anno**, **stato** e committente.
- L'offerta ha il suo **cronoprogramma** in giorni lavorativi, senza date fisse: le date si calcolano da sole quando l'offerta diventa commessa.
- Ha i suoi **documenti** e la sua **analisi costi**.
- Per aggiungere i tipi di documento: **Elenchi: tipi di documento**.

## In breve

- La commessa raccoglie materiali, ore, documenti e costi.
- Prezzo = manuale, altrimenti massimo degli ultimi 6 mesi su acquisti veri.
- Costi, analisi e fatturazione stanno nella scheda **Economico**.
- Il cronoprogramma si legge dalle presenze e dalle fasi.
