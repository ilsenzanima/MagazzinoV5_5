---
title: Conta inventario
summary: Contare la merce insieme (PC e telefono), rivedere le differenze, chiudere e scaricare il PDF
group: Controllo
---

# Conta inventario

Menu: **Conta inventario** (prima di Report). Gli admin lo vedono sempre; operativi e utenti **solo quando c'è una conta aperta**.

## A cosa serve

Contare la merce **tutti insieme**, da PC o da telefono, su un elenco condiviso. Alla fine l'admin controlla le differenze, chiude l'inventario e scarica il **PDF**. La conta **non cambia le giacenze** del programma.

## Come si fa

### Avviare (solo admin)
1. Apri **Conta inventario** (o il riquadro verde in **Report → Inventario**).
2. Scegli **nome** e **data di riferimento** (es. 31/12): il programma fotografa la giacenza a quella data.
3. Premi **Avvia inventario**. Per una nuova conta (es. a giugno) si chiude o annulla la precedente e se ne avvia un'altra. La pagina ha due colonne: a sinistra l'avvio della nuova conta, a destra gli **inventari precedenti**. Gli inventari **chiusi** restano nello storico; un inventario **annullato** viene **eliminato** con le sue quantità (non resta traccia).

### Contare
- La conta è **alla cieca**: non vedi la giacenza del sistema.
- Schede: **Da contare (più usati)**, **Da contare (tutti)** (anche gli articoli mai mossi), **Contati**. I più usati sono in cima.
- Apri un articolo, scrivi i **pezzi**, oppure **confezioni × pezzi per confezione** + pezzi sfusi. Il pulsante **Stima** segna che il valore è approssimato (es. pacco aperto).
- Puoi aggiungere una **foto** e una nota. Con **Salva e prossimo** vai al successivo; sul telefono c'è anche la **scansione del QR**.
- Se i pezzi per confezione mancano, puoi scriverli e salvarli sull'articolo (operativi e admin).
- Più persone possono contare lo stesso articolo: se i valori non coincidono l'admin lo vede in revisione.

### Uscite e rientri durante la conta
- Il «Sistema» in revisione è la giacenza alla data di riferimento **più i movimenti fatti dopo, fino a quando hai contato quell'articolo**: uscite per cantiere (meno), entrate e rientri (più), acquisti consegnati.
- Esempio: 100 pezzi alla data, escono 50 per un cantiere, tu conti 50 → differenza **0**. Se invece ne rientrano 30 e conti 130 → differenza 0.
- Conta l'ora dell'ultimo inserimento dell'articolo. I movimenti registrati **dopo** la conta non cambiano il sistema: compaiono solo come avviso («Registrati dopo la conta»).

### Rivedere e chiudere (admin)
1. **Passa alla revisione**: nessuno può più inserire quantità.
2. Controlla le schede **Da rivedere**, **Non contati**, **Coincidono**, **Confermati**. Per ogni riga: **Conferma**, **Imposta valore**, **Riconteggio**.
3. **Riapri la conta** se serve un riconteggio.
4. **Chiudi inventario**: da qui non si modifica più.

### Il PDF
Con il pulsante **Scarica PDF** (in revisione e a inventario chiuso) ottieni il **verbale**: riepilogo, discrepanze per categoria e per articolo, articoli più usati non contati, spazio per le **firme**. In revisione il PDF è una bozza.

### Inventari precedenti
A destra nella pagina (admin): gli inventari **chiusi** si riaprono in **sola lettura** con **Apri**. Eventuali inventari annullati rimasti da prima hanno il pulsante **Elimina**.

### Eliminare un inventario (admin)
Aprendo la scheda di un inventario (in revisione o chiuso) c'è il pulsante rosso **Elimina inventario**. Il programma chiede conferma con un avviso chiaro: vengono cancellati **per sempre** le quantità contate e le note della conta, e **non si può tornare indietro**. Le **foto** scattate durante la conta **restano sull'articolo** e i **pezzi per confezione** salvati restano. Le giacenze del magazzino non cambiano. Per una conta ancora in corso il pulsante è **Annulla inventario**, che elimina allo stesso modo.

### Sistemare una discrepanza in bolla (admin e operativi)
Se un articolo ha una discrepanza (in una conta in revisione o chiusa), nelle bolle di **uscita**, **vendita** ed **entrata** compare la colonna **Sistemo discrepanza**: spunta la riga e scrivi i pezzi.
- La riga **muove davvero la giacenza**, come una normale uscita o entrata: scarica (o carica) i lotti e porta la discrepanza a zero. Esempio: 600 pezzi a sistema, 100 contati → «Eccesso a sistema: 500»; con l'uscita da 500 spuntata la giacenza passa da 600 a 100, anche se fisicamente non è uscito nulla. Se serve puoi spuntare anche **Fittizio** (allora la giacenza non si muove).
- La spunta compare nel secondo passaggio dell'inserimento riga («Lotto e quantità») e nella tabella; nella ricerca del materiale un'etichetta avvisa che l'articolo ha una discrepanza.
- **Direzione obbligata:** «Eccesso a sistema» si sistema solo con **uscita o vendita**; «Difetto a sistema» solo con **entrata**.
- **Quantità massima:** i pezzi della discrepanza residua (la colonna mostra «max N pz»). Il controllo è anche nel database.
- Una riga per volta: se in una bolla ci sono più righe dello stesso articolo, il massimo vale per la somma.
- Per annullare una rettifica **si elimina la riga di quella bolla**: la discrepanza torna com'era.
- Una rettifica vale per le conte **create prima** della rettifica. Nella scheda articolo, riquadro **Discrepanze inventario**, compare l'elenco delle rettifiche già fatte.
- Per i costi di commessa la riga segue le regole di una normale uscita o entrata.
- **Protezione:** se per un articolo di una conta esiste una rettifica fatta dopo la creazione della conta, quella conta **non si può eliminare** (il programma lo spiega).

## Cose da sapere
- Le differenze **non diventano ancora rettifiche**: come compensarle (in bolla) si decide dopo.
- Se un articolo è in **più conte attive** (in revisione o chiuse), le discrepanze si **sommano**: conta A = −1 e conta B = −10 → «Eccesso a sistema: 11». Eliminando la conta B resta 1.
- Le differenze si dicono **rispetto al magazzino**: **Eccesso a sistema** (a sistema c'è più merce di quella trovata) e **Difetto a sistema** (la merce trovata è più di quella a sistema). Lo stesso testo compare in revisione, nel PDF e nella scheda articolo (riquadro **Discrepanze inventario**).
