---
title: Scheda commessa
summary: Le schede dentro una commessa, i costi, da dove vengono i prezzi, analisi costi e fatturazione
group: Lavori
---

# Scheda commessa

Si apre cliccando una commessa dall'elenco.

## A cosa serve

È la «cartella» di un lavoro. Dentro trovi tutto quello che lo riguarda, diviso in **tre gruppi di schede**: Generale, Documenti, Economico.

## Com'è fatta la pagina

### Generale
- **Dettagli**: dati della commessa (committente, indirizzo, CIG/CUP, descrizione, date). Se viene da un'offerta c'è il collegamento all'offerta.
- **Cronoprogramma**: le fasi del lavoro (vedi pagina *Cronoprogramma*).
- **Materiali**: tutto il materiale andato in commessa.
- **Ore**: le ore lavorate dagli operai, mese per mese, con il totale del mese.
- **Eccedenze**: gli scarti registrati con le bolle di tipo eccedenza, con numero di **trasporti** e totale delle voci.

### Documenti
- **Conformità**, **Documenti cantiere**, **Documenti commessa**: tre schede per caricare file, ognuna con i propri **tipi di documento**.
- **Ordini** (admin e operativi): **Offerte fornitori** e **Conferme d'ordine**, con **Nuovo ordine**.

### Economico (admin e operativi)
- **Costi**, **Analisi costi** (con la scheda **Lavorazioni ed economie**), **Fatturazione**.

## I campi uno per uno

### Scheda Materiali
Raggruppa per articolo e mostra la **quantità ora in cantiere** (uscite meno rientri). Cliccando un articolo si aprono le singole bolle e i lotti. Ad admin e operativi mostra anche il **valore** di ogni articolo e il totale, con un avviso se il prezzo non è definito. A chi ha ruolo user il valore appare come «Riservato».

### Schede documenti
Per ogni **tipo di documento** puoi caricare file (anche trascinandoli), scrivere una **nota** e, per i tipi che le prevedono, creare **raccolte di foto**. I tipi si decidono con **Elenchi: tipi di documento**; il punto interrogativo della scheda mostra quali sono disponibili.

## Come si fa

### Caricare un documento
Scheda del gruppo Documenti → scegli il tipo → **Carica documenti** (o trascina i file).

### Calcolare i costi delle ore
Scheda **Economico → Costi → Ore operai → Calcola ore operai**: prende le ore dalle presenze.

### Aggiungere un costo che non viene dal magazzino
**Costi → Altri costi → Aggiungi costo**: descrizione, importo, date e allegati.

### Raggruppare le voci con i TAG
I **TAG** servono a raggruppare le voci (ad esempio per stato avanzamento). Puoi creare un TAG, aggiungere voci, cambiarlo con un clic e filtrare i totali per TAG. **Esporta in Excel** salva la tabella.

### Registrare un SAL o una fattura al committente
**Economico → Fatturazione**:
- **Costo presunto**: l'importo stimato; si modifica con un clic.
- **Nuovo SAL approvato**: stato avanzamento lavori (nome, data, importo, note, documento).
- **Nuova fattura committente**: la fattura emessa al cliente, con gli stessi campi.
- In testa: **SAL approvati**, **Fatturato** e **Da fatturare** (SAL approvati meno fatturato).

## Come si modifica

- Dati della commessa: **Modifica** dal menu azioni.
- Righe di costo, SAL e fatture: si modificano dalla loro riga.
- **Materiali**: non si correggono qui. Per cambiare un materiale si agisce sulla **bolla** (vedi *Scheda bolla*); le righe fittizie hanno il prezzo impostabile a mano.

## Cosa succede se si elimina

- Un **documento** caricato si elimina dalla sua riga.
- Una **voce di costo, un SAL, una fattura** si eliminano dalla riga.
- Per eliminare la commessa intera vedi la pagina *Commesse*.

## Da dove vengono i prezzi

Il prezzo di un materiale in commessa viene deciso così:

1. se nell'**analisi costi** c'è un prezzo manuale, vale quello;
2. altrimenti vale il **prezzo massimo pagato negli ultimi 6 mesi** per quell'articolo;
3. se negli ultimi 6 mesi non ci sono acquisti, vale il **prezzo dell'ultimo acquisto**;
4. se l'articolo non è mai stato acquistato, si usa il prezzo dell'offerta.

Contano **solo acquisti veri**, mai gli ordini (un ordine può avere un prezzo diverso da quello poi pagato). Se un articolo non ha un prezzo affidabile, il programma lo segnala e nella campanella compare **Prezzo da definire**.

## Analisi costi

Scheda **Economico → Analisi costi**: il confronto tra quanto previsto e quanto speso.

- **Materiali da magazzino**: gli articoli dei movimenti vengono **importati in automatico** quando apri la scheda. Per ognuno puoi impostare a mano il **prezzo unitario**: un prezzo manuale non viene mai toccato dagli aggiornamenti automatici. Le righe senza prezzo sono «In attesa del prezzo».
- Puoi aggiungere altri articoli dal magazzino e **voci generiche**.
- Le voci di trasporto e posa copiate dall'offerta sono in sola consultazione (si modificano dall'analisi di origine).
- Dal menu puoi **salvare come modello**: una copia nell'area **Modelli**; l'analisi originale resta dov'è.

### Lavorazioni ed economie
Ultima scheda dentro Analisi costi (admin e operativi): serve a fare il **resoconto di certe lavorazioni**.

1. Nell'elenco clicca **Nuovo documento** e scrivi il titolo. Ogni documento si apre, si rinomina, si elimina dal menu della riga.
2. Dentro il documento le righe si aggiungono dal **pulsante blu +** in basso a destra: scegli **riga lavorazione (a corpo)** o **riga economia (a ore)**. Una tabella senza righe resta nascosta, e non compare nemmeno nel PDF e nell'Excel. Per uscire c'è **Torna ai documenti**. La **data** del documento (colonna Data dell'elenco, o «Cambia data» dal menu della riga) di default è il giorno di creazione e si può cambiare; compare nel PDF e nell'Excel. La colonna **Note** dell'elenco si scrive direttamente dalla tabella e si salva da sola.
3. **Lavorazioni a corpo** (es. una parete): descrizione libera, base, altezza, mq, quantità, costo unitario, costo totale.
   - Con **base e altezza** i **mq** si calcolano da soli; se scrivi solo i **mq** restano quelli.
   - Del costo scrivi **uno solo** (unitario o totale): l'altro si calcola. Totale = quantità × unitario; unitario = totale ÷ quantità. Se la quantità è vuota vale 1.
4. **Lavorazioni in economia** (a ore): descrizione libera, ore per persona, persone, **ore totali** (persone × ore), costo orario, **costo totale** (ore totali × costo orario).
5. In fondo al documento ci sono i **totali** (a corpo, in economia, documento).
6. **PDF**, **Excel** e **Stampa**: per un documento solo (dentro il documento o dal menu della riga) oppure per **tutti i documenti insieme** (pulsanti sopra l'elenco: un unico PDF/foglio Excel con il riepilogo finale).

## Perché è fatto così

- **Prezzo massimo degli ultimi 6 mesi**: è una scelta prudente, per non sottostimare il costo quando i prezzi salgono.
- **Solo acquisti veri**: un ordine è una promessa, il prezzo pagato è quello della fattura.
- **Prezzo manuale mai toccato**: se hai deciso tu un prezzo, il programma non lo cambia per conto suo.
- **Ruolo user senza valori**: i prezzi sono riservati a chi gestisce i conti.

## Problemi e soluzioni

- **Non vedo la scheda Economico**: è per admin e operativi.
- **Un articolo ha «Prezzo da definire»**: non ha acquisti affidabili; imposta il prezzo a mano nell'analisi costi o registra l'acquisto.
- **Le ore non compaiono**: controlla che le presenze siano segnate su questa commessa.
- **Il totale dei materiali sembra sbagliato**: guarda le bolle di uscita e di rientro della commessa (Materiali → clic sull'articolo).

## In breve

- Tre gruppi: Generale, Documenti, Economico.
- Prezzo = manuale, altrimenti massimo degli ultimi 6 mesi su acquisti veri.
- Costi, analisi e fatturazione stanno solo per admin e operativi.
- I materiali si correggono dalle bolle, non dalla scheda.
