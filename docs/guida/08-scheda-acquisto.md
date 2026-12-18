---
title: Scheda acquisto
summary: Modifica, righe, trasporto, documenti, reso, eliminazione e perché
group: Magazzino
---

# Scheda acquisto

Si apre cliccando un documento nell'elenco Acquisti (titolo: «Dettaglio Acquisto» o «Dettaglio Ordine»).

## A cosa serve

È il documento completo: intestazione, righe, lotti, documenti allegati. Da qui si corregge ciò che è stato scritto male e si segue la vita della merce.

## Com'è fatta la pagina

- **Informazioni generali**: fornitore, data, numero, chi lo ha registrato, dove è arrivata la merce.
- **Righe**: pezzi, quantità, prezzo e totale riga; il menu **Azioni riga** permette di modificare, eliminare e registrare il reso.
- **Tracciabilità lotti**: per ogni riga, dove è finita la merce (quali bolle, quali commesse).
- **Costo trasporto** e **Applica trasporto a tutte le righe**.
- **Documenti**: l'allegato della bolla e la **conformità DDT**.
- Un riquadro di **collegamento**, se l'acquisto viene da un ordine o è legato a una fattura.
- Pulsanti: **Aggiungi articoli**, **Modifica**, **Elimina**, **Carica documento**, **Scansiona documento**, **Carica / Scansiona conformità DDT**.

## I campi uno per uno

- **Fornitore, numero, data**: come in creazione (vedi *Nuovo acquisto*).
- **Magazzino**: dove è arrivata la merce. È **solo informativo**: cambiarlo non sposta la giacenza, vale come nuovo default per le righe che lo seguono.
- **Commessa**: se l'acquisto è arrivato in cantiere. Con la X (o l'interruttore) la rimuovi, dopo conferma.
- **Costo trasporto**: l'importo del trasporto. Negli **ordini** è solo indicativo.
- **Pezzi / Quantità / Prezzo / Totale riga**: i dati del lotto.

## Come si fa

### Correggere l'intestazione
**Modifica** → cambia fornitore, numero, data (tutti e tre obbligatori) → salva. Mentre sei in modifica puoi anche annullare l'associazione con un ordine o un acquisto collegato.

### Aggiungere una riga
**Aggiungi articoli** → scegli l'articolo → pezzi, quantità, prezzo → conferma. Se alcune righe avevano già il trasporto applicato, il programma lo **toglie da solo** prima di aggiungere (lo riapplichi dopo).

### Correggere una riga
Menu **Azioni riga → Modifica**: cambia pezzi, quantità o prezzo. Una riga che ha il **trasporto applicato** non si modifica: prima premi **Rimuovi trasporto** sopra la tabella.

### Applicare il trasporto
Scrivi il **costo trasporto** e premi **Applica trasporto a tutte le righe**: l'importo viene **distribuito** e sommato al prezzo unitario di ogni riga. Per cambiarlo, prima va revocato da tutte le righe con **Modifica**.

### Allegare i documenti
- **Carica documento** (o **Scansiona documento** con la fotocamera): la bolla del fornitore.
- **Carica conformità DDT** / **Scansiona conformità DDT**: i documenti di conformità collegati alla bolla; si aprono anche in *Gestione conformità*.

### Registrare un reso al fornitore
Dalla riga: **Registra reso al fornitore**.
- Il programma ti dice quanto è **disponibile per il reso**: si può rendere solo ciò che è **fisicamente in magazzino** (non quello già in commessa o altrove).
- Indichi i **pezzi resi** (la quantità si calcola) e il **prezzo unitario del reso** (modificabile, per esempio per il trasporto).
- La riga originale **non cambia**: resta uguale alla bolla del fornitore. Il reso è registrato a parte e compare come riga aggiunta.
- Un reso si può **modificare** o **eliminare**.
- Sulla fattura collegata compare un avviso e si possono caricare i documenti di **nota di credito**.

> Sta arrivando un modo nuovo di fare il reso dalla **Movimentazione**, come bolla. Quando sarà attivo questa pagina verrà aggiornata.

## Come si modifica

| Cosa | Si può? | Note |
|---|---|---|
| Fornitore, numero, data | Sì | Con **Modifica**; tutti e tre obbligatori. |
| Magazzino | Sì | Solo informativo: non sposta la giacenza. |
| Commessa | Sì | Si può aggiungere o togliere. |
| Pezzi, quantità, prezzo di una riga | Sì | Non se la riga ha il trasporto applicato. |
| Una riga già usata in bolle | Con cautela | Cambiare la quantità cambia ciò che resta nel lotto: nel dubbio chiedi a un admin. |
| Un ordine già convertito | Solo la lettura | È storico. |

Dopo ogni modifica i totali della scheda si aggiornano.

## Cosa succede se si elimina

### Eliminare una riga
**Azioni riga → Elimina riga**. Se il trasporto era applicato, viene revocato prima. La riga **non si elimina** se il suo lotto è già stato usato in una bolla di uscita o vendita:

> *«Impossibile eliminare questa riga di acquisto: è già stata utilizzata in movimenti di uscita/vendita.»*

Per eliminarla, prima va eliminata o corretta la bolla che ha usato quella merce.

### Eliminare l'intero acquisto
**Elimina** (con conferma). L'acquisto va nel **Cestino** per 30 giorni. Il programma lo **blocca** in questi casi:

| Messaggio | Cosa significa | Cosa fare |
|---|---|---|
| *«...è collegato alla fattura N.»* | L'acquisto è nella lista bolle di una fattura. | Apri la fattura e **rimuovi il collegamento** della bolla, poi riprova. |
| *«...è collegato alla commessa X.»* | L'acquisto è legato a una commessa. | Nella scheda, rimuovi la commessa dall'intestazione, poi riprova. |
| *«...alcuni articoli sono già stati movimentati in bolle di uscita/vendita. Eliminare prima le bolle collegate.»* | Della merce di questo acquisto è già uscita. | Elimina (o correggi) le bolle che l'hanno usata, poi riprova. |
| *«Impossibile eliminare l'ordine: è già stato convertito...»* | È un ordine già trasformato. | Non si elimina: resta come storico. |

Se vai avanti, per gli **ordini sorgente** che puntavano a quell'acquisto il collegamento viene tolto: tornano «non convertiti» e li puoi riconvertire.

## Perché è fatto così

- **Fattura, commessa e bolle bloccano l'eliminazione** perché sono documenti che **dipendono** dall'acquisto: se l'acquisto sparisse, la fattura non saprebbe a cosa si riferisce, la commessa perderebbe un costo e le bolle non avrebbero un lotto da cui prendere il prezzo. Il programma ti chiede di **sciogliere prima i collegamenti**.
- **La riga resta uguale in caso di reso**: la bolla del fornitore è un documento esterno; il reso è un fatto nostro e va registrato a parte.
- **Il trasporto si distribuisce sul prezzo**: così ogni lotto costa ciò che è costato davvero, trasporto compreso. Per questo, finché è applicato, le righe sono bloccate: cambiare una riga cambierebbe il riparto.
- **Il magazzino in intestazione è informativo**: lo spostamento reale della merce si fa solo con una bolla, mai cambiando un campo.

## Problemi e soluzioni

- **«Questa riga ha il trasporto applicato...»**: premi **Rimuovi trasporto**, correggi la riga, riapplica il trasporto.
- **Non riesco a eliminare l'acquisto**: leggi il messaggio, è uno dei quattro casi sopra.
- **«Quantità resa superiore al disponibile a magazzino»**: la merce non è tutta in magazzino. Se è già uscita (ad esempio in commessa), va prima fatto il **rientro**, poi il reso.
- **L'acquisto risulta «esaurito» ma voglio renderne una parte**: si può rendere solo ciò che è rimasto a magazzino.
- **Ho caricato il documento sbagliato**: aprilo dall'elenco documenti e sostituiscilo, oppure caricane uno nuovo.

## In breve

- Si modifica con **Modifica** (intestazione) e **Azioni riga** (righe).
- Il trasporto applicato blocca la modifica delle righe finché non lo togli.
- L'eliminazione è bloccata da fattura, commessa o merce già uscita: sciogli prima i collegamenti.
- Il reso non tocca la bolla originale.
