---
title: Scheda bolla
summary: Stampa, modifica, sposta articoli, eliminazione definitiva e regole
group: Magazzino
---

# Scheda bolla

Si apre cliccando una bolla nell'elenco Movimentazione (titolo: «DDT» più il numero).

## A cosa serve

È il documento finito: ciò che è stato spostato, da quali lotti, a che prezzo. Da qui si stampa, si corregge, si sposta una riga su un'altra bolla.

## Com'è fatta la pagina

- Intestazione: numero, data, tipo, causale, magazzino, commessa, luoghi di ritiro e destinazione.
- **Righe raggruppate** per articolo, con i **lotti** da cui sono state prese e, ad admin e operativi, i **prezzi** (calcolati come in commessa).
- Dati di trasporto (mittente, destinatario, vettore, colli...).
- Pulsanti: **Stampa**, **Scarica PDF**, **Modifica**, **Sposta articoli**, **Elimina**.

## I campi uno per uno

Sono gli stessi di *Nuova bolla*. Ricorda i tre che cambiano i conti: **tipo**, **commessa** e **righe** (quantità e lotto). Gli altri (causale, luoghi, trasporto) sono solo testo del documento.

## Come si fa

### Stampare o scaricare
**Stampa** apre la finestra di stampa senza scaricare il file; **Scarica PDF** salva il documento.

### Spostare alcune righe su un'altra bolla
**Sposta articoli**: spunta le righe, scegli la **bolla di destinazione** (della **stessa commessa** e dello **stesso tipo di movimento**) e conferma. Utile quando un articolo è finito sulla bolla sbagliata. Se la bolla non ha commessa, lo spostamento non è disponibile.

### Cambiare una bolla
**Modifica**: riapre il modulo con i dati (vedi sotto).

## Come si modifica

Con **Modifica** puoi cambiare testi, righe, quantità e lotti. Il programma **ricalcola la giacenza** e ti blocca se la modifica la farebbe andare sotto zero:

| Cosa vuoi fare | Quando viene bloccato |
|---|---|
| **Aumentare** la quantità di un'uscita | Se non c'è abbastanza merce: *«Quantità insufficiente per aumentare uscita. Disponibile: X, Richiesto aggiuntivo: Y»*. |
| **Ridurre** la quantità di un'entrata | Se la merce entrata è già stata usata: *«Impossibile ridurre entrata: la quantità risultante sarebbe negativa.»* |
| Rendere **reale** un'uscita fittizia | Se non c'è abbastanza merce: *«Quantità insufficiente per rendere reale questa uscita.»* |
| Rendere **fittizia** un'entrata | Se la giacenza ne risulterebbe negativa: *«Impossibile rendere fittizia questa entrata: la quantità risultante sarebbe negativa.»* |

Regola pratica: **ridurre un'uscita** o aumentare un'entrata va quasi sempre bene; il contrario può essere bloccato.

## Cosa succede se si elimina

**Elimina** è **definitivo**: la bolla **non** va nel Cestino. Il programma lo dice nella conferma: *«Questa azione è irreversibile. Il movimento verrà eliminato definitivamente e le quantità in magazzino verranno ripristinate automaticamente.»*

Cosa succede ai conti:

- eliminando un'**uscita** o una **vendita**, la merce **torna in magazzino** (e nella commessa il materiale scende di conseguenza);
- eliminando un'**entrata**, la merce rientrata viene tolta: se nel frattempo è già stata usata, il programma **blocca**: *«Impossibile eliminare entrata: la quantità risultante sarebbe negativa. Attuale: X, Da rimuovere: Y»*;
- le righe **fittizie** non cambiano la giacenza.

Se una bolla è sbagliata, **meglio modificarla** che eliminarla e rifarla: così non si perde nulla.

## Perché è fatto così

- **L'eliminazione è definitiva** perché la bolla è un documento che ha già mosso la giacenza: tenerla "a metà" nel Cestino lascerebbe i conti incerti. Al suo posto il programma **ricalcola** le quantità subito e con regole precise.
- **Il blocco sotto zero**: una giacenza negativa non esiste nel mondo reale; se succede, c'è un documento mancante da trovare.
- **Sposta articoli solo nella stessa commessa e tipo**: spostare una riga da un'uscita a un'entrata, o da un cantiere a un altro, cambierebbe i costi e la giacenza; per quello si fa una nuova bolla.

## Problemi e soluzioni

- **«Impossibile eliminare entrata...»**: la merce entrata è già stata usata. Prima correggi (o elimina) le bolle che l'hanno usata.
- **«Quantità insufficiente per aumentare uscita»**: non c'è altra merce; aumentare non è possibile. Fai un'altra bolla dopo aver caricato la merce.
- **Una riga è nella bolla sbagliata**: **Sposta articoli**, se le due bolle hanno stessa commessa e stesso tipo.
- **Ho eliminato una bolla per sbaglio**: non si ripristina. Rifai la bolla (stessa data e numero) e controlla la giacenza.

## In breve

- Stampa e PDF dalla scheda; Modifica ricalcola la giacenza.
- Eliminare una bolla è definitivo, ma rimette a posto le quantità.
- Il programma blocca ciò che porterebbe la giacenza sotto zero.
