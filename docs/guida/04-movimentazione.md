---
title: Movimentazione e bolle
summary: Uscite, rientri, vendite, eccedenze, trasferimenti, bozze, stampa
---

# Movimentazione e bolle

Menu: **Movimentazione** (titolo: «Movimentazione Merce»). Ogni movimento di merce è una **bolla** (un DDT, documento di trasporto). Le bolle le crea chi è **admin o operativo**: chi ha ruolo user può solo consultare.

## L'elenco delle bolle

- Le schede in alto filtrano per tipo: **Uscite**, **Entrate**, **Vendite**, **Eccedenze**, **Trasferimenti**, **Bozze**.
- **Cerca movimenti** guarda numero, commessa, materiale; il filtro **Tutte le commesse** restringe a un cantiere.
- Le **bozze** (non ancora bolle) hanno lo sfondo giallo e l'etichetta Bozza.
- Il menu **Azioni bolla** su ogni riga permette di **Stampare** o **Scaricare il PDF** senza aprire la bolla.
- Con le caselle a sinistra puoi **selezionare più bolle** (o «Seleziona tutte») e **stamparle** o **scaricarle** insieme.
- Il pulsante **Nuova bolla** apre il modulo.

## I cinque tipi di movimento

Nel modulo «Nuovo movimento» ci sono cinque schede in alto. Il punto interrogativo accanto al titolo (**Tipi di movimento**) riassume le differenze.

1. **Uscita**: il materiale lascia il magazzino verso un cantiere o una destinazione esterna e la giacenza scende.
2. **Entrata / Reso**: ingressi e rientri da cantiere; la giacenza sale.
3. **Vendita**: come un'uscita, ma il materiale è ceduto a un cliente.
4. **Eccedenze**: materiale di scarto registrato **a peso (kg)**, sempre «fittizio», con la nota legale sul deposito temporaneo.
5. **Trasferimento**: sposta merce **tra due magazzini**; le righe sono fittizie e la giacenza totale non cambia. I due magazzini devono essere diversi.

## Fare una bolla, passo passo

### 1. L'intestazione

- **Numero** e **Data**. Il programma suggerisce l'**ultimo numero usato**, per non sbagliare la numerazione.
- **Causale**: a cosa serve il movimento (es. «Rifornimento cantiere», «Reso», «Vendita»).
- **Magazzino**: da quale magazzino parte la merce (nei trasferimenti: partenza e destinazione).
- **Luogo di ritiro** e **Destinazione**: testo libero per il documento.

### 2. La commessa

**Commessa di riferimento**: a quale cantiere va il movimento. È ciò che permette di calcolare i costi della commessa e di vedere i materiali nella sua scheda.

### 3. Il materiale

Si aggiungono le righe in due modi: dalla tabella, con il pulsante di aggiunta, oppure dalla finestra **Dove cercare il materiale**, che ha più schede:

- **Magazzino**: cerca tra tutti gli articoli.
- **In cantiere** (nei rientri da cantiere): mostra solo ciò che è già stato portato in quella commessa e può rientrare.
- **Note di carico**: importa le righe di una nota già registrata. Prima dell'importazione il programma controlla che il totale di ogni riga coincida con la quantità della nota.
- **Da acquisto** (quando disponibile): importa le righe di una bolla d'acquisto già registrata.

Per ogni riga si indicano:

- **quantità**: a pezzi, in unità, oppure in **confezioni + pezzi** («2 scatole + 3 pezzi») se l'articolo ha la quantità per confezione;
- **lotto**: di norma il programma propone i lotti **più vecchi** (FIFO) e mostra quanti pezzi restano in ognuno. Se un lotto non basta, la riga può essere **divisa** tra più lotti con **Dividi riga**. Se anche sommando tutti i lotti mancano dei pezzi, te lo dice;
- **Fittizio**: vedi sotto.

### 4. Dati di trasporto (piede della bolla)

**Mittente**, **Destinatario**, **Vettore**, **mezzo**, **N. colli**, **Aspetto beni**, **Ora trasporto** e **Note aggiuntive**. Si usano per stampare il DDT completo.

### 5. Salvare

**Salva**. Se è una bozza, il pulsante diventa **Crea bolla**.

## Cosa vuol dire «Fittizio»

Una riga **fittizia** non sposta merce vera da un lotto: serve a registrare una bolla per far tornare i conti.

- In un'**uscita** o **vendita**, se non c'è nessun lotto disponibile ma il materiale è davvero uscito, si spunta «Fittizio (non scalare da magazzino)».
- In un'**entrata**, «Fittizio (solo in bolla, non in giacenza)» registra il rientro sulla bolla senza aumentare la giacenza.
- Nelle **eccedenze** e nei **trasferimenti** è sempre così.

Nello storico dell'articolo e nella scheda commessa le righe fittizie sono segnate. Si usano con cautela e, nel dubbio, si chiede a un admin.

## Bozze

Se la bolla non è pronta, **Salva come bozza**: non è ancora una bolla e il magazzino **non cambia**. Quando è pronta, la riapri dall'elenco (scheda **Bozze**) e premi **Crea bolla**. Una bozza si può anche **eliminare**.

## La scheda di una bolla

Si apre cliccando una riga.

- Mostra le righe raggruppate, con i lotti da cui sono state prese e, a admin e operativi, i **prezzi** (calcolati come in commessa).
- **Stampa**: apre la finestra di stampa senza scaricare il file. **Scarica PDF**: salva il documento.
- **Modifica**: riapre il modulo con i dati.
- **Elimina**: la bolla va nel Cestino.
- **Sposta articoli**: sposta alcune righe su un'altra bolla della **stessa commessa e dello stesso tipo**. Utile se un articolo è finito sulla bolla sbagliata.

## Reso al fornitore

Il reso al fornitore oggi si fa dalla riga dell'acquisto (vedi *Acquisti, fatture e note di carico*). Un nuovo modo, come bolla in Movimentazione, è in preparazione.

## In breve

- Cinque tipi: uscita, entrata/reso, vendita, eccedenze, trasferimento.
- La commessa decide dove si contano i costi.
- Bozza = non cambia il magazzino.
- Fittizio = quadra i conti senza spostare merce vera.
- Selezione multipla per stampare o scaricare più bolle.
