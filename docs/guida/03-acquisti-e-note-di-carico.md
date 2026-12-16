---
title: Acquisti, fatture e note di carico
summary: Ordini, bolle e fatture del fornitore, resi al fornitore, promemoria dal cantiere
---

# Acquisti, fatture e note di carico

## L'elenco degli acquisti

Menu: **Acquisti**. In questa pagina convivono tre tipi di documento. Si distinguono dall'etichetta e dalle schede in alto: **Tutti**, **Acquisti**, **Ordini**, **Fatture**.

- **Ordine**: quello che abbiamo ordinato. La merce non è ancora arrivata e **non entra in magazzino**.
- **Acquisto**: la bolla del fornitore. Ogni riga crea un **lotto** e aumenta la giacenza.
- **Fattura**: il documento di fatturazione, collegato alle bolle a cui si riferisce.

I pulsanti per creare sono **Nuovo acquisto**, **Nuovo ordine** e **Nuova fattura**. Con la ricerca e il filtro **Tutti i fornitori** restringi l'elenco; le colonne si possono ordinare (ad esempio per fornitore).

### Le icone nelle righe

- **Materiale disponibile**: la merce di questa bolla è ancora a magazzino.
- **Materiale esaurito**: è stata tutta usata.
- **Materiale reso al fornitore**.
- **Prezzo mancante**: almeno una riga non ha il prezzo.
- **Documento allegato** e **Fattura collegata**.
- **Converti in Acquisto** (sugli ordini).

## Registrare un acquisto (o un ordine)

1. **Nuovo acquisto** (oppure **Nuovo ordine**).
2. Scegli il **Fornitore**, il **numero** della bolla (o dell'ordine) e la **data**.
3. Decidi **dove arriva il materiale**, una volta sola per tutto l'acquisto: in un **Magazzino** (di solito il principale) oppure in una **Commessa**. Per spostare una sola riga altrove si fa poi una bolla di movimento.
4. Se vuoi, allega il **documento** del fornitore (PDF o foto).
5. Aggiungi le **righe** con il pulsante dedicato: per ognuna scegli l'articolo (la ricerca è tollerante), pezzi, quantità e prezzo. Il totale della riga e il totale generale si calcolano da soli. Con **Aggiungi e continua** la finestra si riapre subito per la riga successiva.
6. **Salva**: nel caso di un acquisto si creano i lotti e la merce entra in magazzino.

## La scheda di un acquisto

Si apre cliccando una riga dell'elenco.

- **Informazioni generali**: fornitore, data, numero, chi lo ha registrato, dove è arrivata la merce.
- **Righe**: pezzi, quantità, prezzo e totale riga. Il menu **Azioni riga** permette di modificare o eliminare la riga e di registrare il reso.
- **Tracciabilità lotti**: per ogni riga si vede dove è finita la merce (in quale bolla e commessa).
- **Aggiungi articoli**, **Modifica**, **Elimina**.
- **Carica documento** o **Scansiona documento** (con la fotocamera): per allegare la bolla del fornitore.
- **Carica conformità DDT** o **Scansiona conformità DDT**: per allegare i documenti di conformità collegati alla bolla.
- Se l'acquisto è legato a un ordine o a una fattura, c'è un riquadro di collegamento con la possibilità di **annullare l'associazione**.

## Dall'ordine all'acquisto

Quando la merce arriva, un ordine si trasforma con **Converti ordini in acquisto**:

- puoi convertire **più ordini insieme**, oppure aggiungerli a un acquisto già esistente;
- l'ordine resta come storico, ma segnato come convertito. **Un ordine già convertito non si può più eliminare**;
- il costo di trasporto dell'ordine viene portato nell'acquisto, quando l'ordine di partenza è uno solo.

## Il reso al fornitore

Se rimandi materiale al fornitore, dalla riga dell'acquisto scegli **Registra reso al fornitore**.

- Il programma ti dice quanto è **disponibile per il reso**. Si può rendere solo ciò che è **fisicamente in magazzino**: non quello già andato in commessa o altrove.
- Indichi i **pezzi resi** (la quantità si calcola con il coefficiente) e il **prezzo unitario del reso**, che puoi cambiare (ad esempio per il trasporto).
- La riga originale **non cambia**: resta uguale alla bolla del fornitore. Il reso è registrato a parte e compare come riga aggiunta.
- Un reso si può **modificare** o **eliminare**.
- Sulla fattura collegata compare un avviso: il reso è avvenuto dopo l'emissione e si possono caricare i documenti di **nota di credito**.

> Sta arrivando un modo nuovo di fare il reso dalla **Movimentazione**, come bolla. Quando sarà attivo questa pagina verrà aggiornata.

## Le fatture

Menu: **Acquisti** → scheda **Fatture** → **Nuova fattura**.

1. Scegli il **fornitore**, il **numero** e la **data** della fattura.
2. Indica l'**importo riportato in fattura**.
3. Nell'elenco **Bolle da collegare** spunta le bolle d'acquisto a cui la fattura si riferisce.
4. Puoi allegare la **copia del documento** (PDF o foto) e applicare il **costo di trasporto**, con prezzo unitario e totale riga.
5. Salva.

Nella scheda della fattura puoi poi:

- **Modificare** i dati e le **bolle collegate** (il collegamento si può rimuovere);
- **Modificare il prezzo** delle righe, o il prezzo di un reso;
- **Caricare il documento della fattura** e la **nota di credito**;
- aprire una bolla collegata (l'icona avvisa se ha avuto un reso);
- **Eliminare** la fattura.

### Fatturazione condivisa

Se più fornitori sono fatturati da un fornitore terzo, si crea un **gruppo di fatturazione condivisa** (pulsante **Elenchi: fatturazione condivisa** nella pagina Acquisti).

## Controllo acquisti (admin)

Dagli **Strumenti admin**. Per ogni articolo confronta i prezzi dei lotti (solo acquisti veri, non ordini). Un lotto è **anomalo** se il prezzo si discosta dalla mediana degli altri oltre la soglia scelta. Puoi filtrare per **prezzi anomali**, **quantità per confezione** o **autori diversi**. Se le differenze sono accettabili, spunta **Controllato**: verranno segnalati di nuovo solo i lotti inseriti dopo.

## Le note di carico

Menu: **Note di carico**. Sono **promemoria** scritti da chi lavora, pensati per chi poi fa la bolla. In alto due schede: **Note** e **Furgoni**.

### L'elenco delle note

- Ogni nota ha un **tipo**: **Uscita** (materiale da portare in cantiere) oppure **Reso** (materiale tornato).
- E uno **stato**: **Da processare** oppure **Completata**.
- Si può cercare per commessa, note, materiale o autore (la virgola vale **OR**), filtrare per stato e per commessa, e ordinare le colonne.

### Creare una nota

**Nuova nota di carico**: **Dettagli generali** (tipo, data, commessa), **Lista materiali** (gli articoli e le quantità) e **Note / Appunti** a testo libero.

### La scheda di una nota

- Il materiale è in un elenco dove **spunti le righe già processate**, per non perderne traccia.
- **Archivia** quando la nota è stata trasformata in bolla; **Riapri** per rimetterla in lavorazione; **Modifica** ed **Elimina**.
- Si possono **spostare** righe da una nota a un'altra.

### Dalla nota alla bolla

Quando fai una bolla, nella scelta del materiale c'è la scheda **Note di carico**: importa direttamente le righe di una nota (vedi *Movimentazione*).

### I furgoni

La scheda **Furgoni** elenca i furgoni (nome ed eventuale targa) e il materiale caricato su ciascuno. Se un furgone non serve più si **archivia**. Nell'inventario, l'icona 🚚 accanto a un articolo mostra quanto ce n'è sui furgoni.

## In breve

- Ordine ≠ Acquisto: solo l'acquisto entra in magazzino.
- Il reso al fornitore non modifica la bolla originale.
- La fattura si collega alle bolle; il trasporto si applica in fattura.
- La nota di carico è un promemoria, la bolla è il documento vero.
