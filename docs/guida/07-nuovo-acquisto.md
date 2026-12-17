---
title: Nuovo acquisto (o ordine)
summary: Come registrare l'arrivo della merce, campo per campo
group: Magazzino
---

# Nuovo acquisto (o ordine)

Menu: **Acquisti → Nuovo acquisto** (oppure **Nuovo ordine**). Per admin e operativi.

## A cosa serve

Registra ciò che si compra. Se è un **acquisto**, a salvataggio la merce entra in magazzino; se è un **ordine**, no: resta in attesa di arrivare.

## Com'è fatta la pagina

In alto l'intestazione (fornitore, numero, data, dove arriva la merce, documento), sotto la tabella delle **righe** con il totale.

## I campi uno per uno

### Fornitore (obbligatorio)
Chi ha emesso la bolla o a chi hai fatto l'ordine. Serve per lo storico del fornitore, per le statistiche e per il **Controllo acquisti**.

### Numero bolla / numero ordine (obbligatorio)
Il numero scritto sul documento del fornitore. Scrivilo **uguale** al documento: è ciò che userai per ritrovarlo e per collegare la fattura.

### Data bolla / data ordine (obbligatoria)
La data del documento (non quella di oggi, se la bolla è di prima). Conta per il prezzo: il programma usa la data per scegliere il prezzo massimo degli ultimi 6 mesi.

### Magazzino o Commessa (generale)
Dove arriva il materiale: lo decidi **una volta sola** per tutto l'acquisto con l'interruttore **Magazzino / Commessa**.
- **Magazzino**: la merce va a scaffale in quel magazzino (di solito il principale).
- **Commessa**: la merce arriva direttamente in cantiere; scegli la commessa.

Per spostare una sola riga altrove si fa poi una bolla di movimento: nell'acquisto non si decide riga per riga.

### Documento allegato (PDF, immagine)
La foto o il PDF della bolla del fornitore. È facoltativo ma consigliato: finisce nell'archivio dell'azienda, sotto il fornitore. Puoi caricarlo anche dopo, dalla scheda.

### Le righe
Per ogni riga:
- **Articolo**: si sceglie dall'elenco (la ricerca è tollerante e guarda anche gli alias). Se non esiste, va creato prima (vedi *Nuovo articolo*).
- **Pezzi** e **Quantità**: se l'articolo ha un coefficiente, scrivi i **pezzi** e la quantità si calcola (pezzi × coefficiente). Deve essere **maggiore di zero**.
- **Prezzo**: il prezzo unitario. Non può essere negativo. Se lo lasci a zero la riga risulta «prezzo mancante».
- **Totale riga** e **Totale** si calcolano da soli.

## Come si fa

1. **Nuovo acquisto**.
2. Scegli fornitore, numero e data.
3. Scegli dove arriva la merce (magazzino o commessa).
4. Allega il documento (se ce l'hai).
5. Aggiungi le righe. Con **Aggiungi e continua** la finestra si riapre subito per la riga successiva.
6. **Salva**.

Per un **ordine** i passaggi sono gli stessi; il costo di trasporto è solo indicativo.

## Come si modifica

Dopo il salvataggio, tutto si modifica dalla *Scheda acquisto*.

## Cosa succede se si elimina

Vedi *Scheda acquisto → Cosa succede se si elimina*.

## Perché è fatto così

- **Una bolla = un acquisto**: ogni riga diventa un **lotto** con il suo prezzo. Il lotto è ciò che permette di sapere quanto costa la merce che esce.
- **Dove arriva si decide una volta**: evita di sbagliare riga per riga e mantiene la bolla uguale al documento del fornitore.
- **Pezzi × coefficiente**: il fornitore vende "a pezzi" ma il magazzino può contare in metri o chili; il coefficiente fa il collegamento.

## Problemi e soluzioni

- **«Inserisci una quantità maggiore di zero»**: la riga ha quantità vuota o zero.
- **«Errore durante il salvataggio»**: riprova; se persiste, segnalalo con **Segnala** indicando fornitore e numero.
- **Non trovo l'articolo**: cerca con un altro nome o con `*`; se manca davvero, crealo (*Nuovo articolo*) e poi torna.
- **Ho scelto il fornitore sbagliato**: dopo il salvataggio si cambia con **Modifica** nella scheda.

## In breve

- Fornitore, numero e data sono obbligatori e vanno uguali alla bolla.
- Dove arriva la merce si sceglie una volta sola.
- Ogni riga crea un lotto.
