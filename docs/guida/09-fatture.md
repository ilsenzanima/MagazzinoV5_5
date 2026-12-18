---
title: Fatture del fornitore
summary: Registrare una fattura, collegare le bolle, trasporto, note di credito
group: Magazzino
---

# Fatture del fornitore

Menu: **Acquisti → scheda Fatture → Nuova fattura**. Le fatture sono visibili solo ad admin e operativi (chi ha ruolo user vede «Accesso negato»).

## A cosa serve

La fattura è il documento con cui il fornitore ci fa pagare. Si collega alle **bolle d'acquisto** a cui si riferisce, così si controlla che il totale fatturato corrisponda alla merce arrivata.

## Com'è fatta la pagina

- **Dati fattura**: fornitore, numero, data, importo riportato in fattura.
- **Bolle collegate**: le bolle d'acquisto incluse nella fattura (con l'icona di avviso se hanno avuto un reso).
- **Documento fattura** e **Documenti Nota di Credito** (separati dalla fattura).
- Pulsanti: **Modifica**, **Elimina**, **Carica documento fattura**, **Carica nota di credito**.

## I campi uno per uno

- **Fornitore** (obbligatorio): chi ha emesso la fattura. Le bolle da collegare sono quelle di questo fornitore.
- **Numero fattura** (obbligatorio) e **Data fattura** (obbligatoria): quelli scritti sul documento.
- **Importo riportato in fattura**: il totale scritto dal fornitore sul documento.
- **Bolle da collegare**: spunta le bolle d'acquisto comprese nella fattura.
- **Copia documento** (PDF o immagine): l'allegato.
- **Costo trasporto**, con **prezzo unitario** e **totale riga**: se il fornitore addebita il trasporto in fattura.

## Come si fa

### Registrare una fattura
1. **Nuova fattura**.
2. Scegli il fornitore, scrivi numero e data.
3. Spunta le **bolle da collegare**.
4. Scrivi l'importo riportato e, se serve, applica il **trasporto**.
5. Allega la copia e salva («Fattura salvata con successo»).

### Cambiare le bolle collegate
Nella scheda, in modifica, aggiungi o **rimuovi il collegamento** di una bolla («Bolle aggiornate»).

### Correggere un prezzo
Dalla riga: **Modifica prezzo**. Per un reso: **Modifica prezzo del reso** («Prezzo aggiornato», «Prezzo del reso aggiornato»).

### Applicare il trasporto
Il costo viene distribuito sulle righe collegate («Trasporto applicato»).

### Caricare una nota di credito
Quando un reso al fornitore avviene **dopo** l'emissione, la fattura mostra un avviso: **Carica nota di credito** per allegare il documento del fornitore.

## Come si modifica

**Modifica** cambia numero e data, e le bolle collegate. Se il dato sbagliato è il fornitore, controlla che le bolle collegate siano le sue.

## Cosa succede se si elimina

**Elimina fattura** (con conferma): va nel **Cestino** per 30 giorni. Il programma la **blocca** se ci sono ancora bolle collegate:

> *«Impossibile eliminare la fattura: N bolle collegate. Scollegarle prima dalla fattura.»*

Rimuovi il collegamento di ogni bolla e riprova. Le bolle **non** vengono eliminate: restano come acquisti.

## Perché è fatto così

- **Fattura e bolla sono due cose**: la merce entra con la **bolla**; la fattura arriva dopo e serve a pagare. Collegarle ti fa vedere **quali bolle sono già state fatturate**.
- **Nota di credito separata**: se un reso avviene dopo la fattura, la fattura originale non cambia; la nota di credito la compensa. Così lo storico resta vero.
- **Bloccare l'eliminazione**: se si cancellasse una fattura con bolle collegate, quelle bolle risulterebbero "non fatturate" senza una ragione.

## Problemi e soluzioni

- **«Impossibile eliminare la fattura...»**: scollega le bolle.
- **Non trovo una bolla da collegare**: controlla di aver scelto il **fornitore** giusto; e che la bolla sia un **acquisto**, non un ordine.
- **L'importo della fattura non torna con le bolle**: guarda se c'è un reso (icona di avviso), un trasporto da applicare o una bolla non collegata.

## In breve

- La bolla fa entrare la merce, la fattura la fa pagare.
- Una fattura con bolle collegate non si elimina: si scollegano prima.
- I resi dopo la fattura si compensano con la nota di credito.
