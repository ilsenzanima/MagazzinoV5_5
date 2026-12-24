---
title: Come è fatto il magazzino
summary: Il giro della merce, le regole di base, le parole da conoscere e i tre ruoli
group: Per cominciare
---

# Come è fatto il magazzino

## A cosa serve

Il Magazzino risponde a tre domande: **cosa abbiamo, dove è finito, quanto è costato**. Tutto il resto del programma (acquisti, bolle, commesse, presenze) esiste per tenere queste tre risposte sempre giuste.

Questa guida è un manuale: ogni pagina del programma ha la sua voce, e dentro trovi sempre le stesse sottovoci (a cosa serve, com'è fatta, come si fa, come si modifica, cosa succede se si elimina, perché è fatto così, problemi e soluzioni). Se hai un problema con una pagina, cerca quella pagina nell'indice a sinistra.

## Il giro della merce

1. **Acquisti**: si registra ciò che si compra (ordine, bolla o fattura del fornitore). Ogni riga di un acquisto crea un **lotto**: un "mucchio" di merce con il suo prezzo, la sua data e il suo fornitore.
2. **Inventario**: l'elenco degli articoli, con quanta merce c'è, in quale magazzino e a che prezzo. Quando la merce esce, viene presa dal lotto **più vecchio** (regola **FIFO**: il primo che entra è il primo che esce).
3. **Movimentazione**: ogni volta che la merce si sposta si fa una **bolla**: uscita verso un cantiere, rientro, vendita, eccedenza, trasferimento tra magazzini.
4. **Commesse**: ogni bolla può essere legata a una commessa. Così il programma sa quanto materiale, e quanto costo, è andato su quel cantiere.
5. **Note di carico**: sono promemoria. Chi è in cantiere scrive cosa serve o cosa è tornato; in ufficio la nota si trasforma in bolla.

## Perché è fatto così

### Niente "correzioni a mano"
Il numero di pezzi di un articolo **non si cambia a mano**. Cambia solo quando si registra un acquisto o una bolla. In questo modo, per ogni pezzo si può sempre ricostruire da dove è arrivato, dove è andato e quanto è costato.

Per questo, se qualcosa non torna, la soluzione è quasi sempre **un documento in più** (una bolla, un reso, una riga fittizia), non una modifica al numero.

### I lotti e il FIFO
Ogni acquisto ha il suo prezzo. Per sapere quanto costa il materiale che esce, il programma deve sapere **da quale acquisto viene**. Per questo la merce si tiene "a lotti" e si consuma dal più vecchio.

### La storicità
I documenti già usati non si cancellano a cuor leggero: un acquisto da cui è già uscita merce non si elimina, un ordine già trasformato in acquisto resta come storico. Il programma preferisce **bloccarti con un messaggio** piuttosto che lasciare i conti in disordine.

### Il Cestino
Quasi tutto ciò che elimini non sparisce subito: va nel **Cestino** per 30 giorni e un admin può ripristinarlo (vedi *Strumenti admin*). Fanno eccezione le bolle di movimentazione, che si eliminano definitivamente.

## Le parole da conoscere

- **Articolo**: un prodotto del catalogo (nome + variante). Esiste una sola volta, anche se è comprato più volte.
- **Variante** (o "modello"): ciò che distingue due articoli con lo stesso nome (misura, colore, tipo).
- **Lotto**: la parte di un articolo che arriva con un acquisto, con il suo prezzo.
- **Bolla** (o DDT): il documento di un movimento di merce.
- **Commessa**: un cantiere o un lavoro.
- **Fittizio**: una riga che serve a far quadrare i conti senza spostare merce vera.
- **Coefficiente**: quante unità di misura (metri, chili...) ci sono in un pezzo.
- **Alias**: un altro nome con cui un articolo è conosciuto.

## I tre ruoli

Ogni persona ha un ruolo, deciso da un amministratore.

| Cosa | **user** | **operativo** | **admin** |
|---|---|---|---|
| Consultare articoli, commesse, movimenti | Sì | Sì | Sì |
| Scrivere una Segnalazione | Sì | Sì | Sì |
| Creare articoli, acquisti, movimenti, commesse | No | Sì | Sì |
| Vedere i prezzi dei materiali in commessa | No (vede "Riservato") | Sì | Sì |
| Agenda, Conformità, Cantieri ospiti, Offerte, Analisi costi, Report | No | Sì | Sì |
| Scheda **Economico** della commessa (costi, SAL, fatturazione) | No | Sì | Sì |
| Strumenti admin (controllo articoli, utenti, cestino, backup) | No | No | Sì |
| Cambiare il ruolo di una persona | No | No | Sì |

Le regole non sono solo "nascoste nei pulsanti": anche il database blocca le scritture a chi non è admin o operativo.

## Dove trovo le cose

Il menu a sinistra è diviso in gruppi:

- **Dashboard**
- **Inventario, Acquisti, Movimentazione, Note di carico**
- **Operai, Presenze, Cronoprogramma**
- **Agenda, Segnalazioni, Gestione conformità, Cantieri ospiti**
- **Commesse, Committenti e fornitori, Offerte generali, Archivio analisi costi**
- **Report**

**Impostazioni**, **Guida** e (per gli admin) **Strumenti admin** si aprono dal menu che compare toccando il tuo nome in alto a destra. Da telefono il menu è quello in basso, con la lente per la ricerca. Questa guida segue lo stesso ordine.

## Il tasto destro (o la pressione lunga)

Su quasi tutto il sito il tasto destro del mouse apre il menu del Magazzino, non quello del browser.

- Su un **link o una riga cliccabile** trovi «Apri», «Apri in nuova scheda» e «Copia indirizzo».
- Su un **materiale** (righe delle bolle, delle analisi costi e dell'elenco articoli) trovi «Alias», «Aggiungi codice produttore», «Scorta minima», «Pezzi per scatola» (solo admin e operativo), «Apri scheda articolo in nuova scheda» e «Copia codice» / «Copia nome». Si apre in una nuova scheda per non perdere la bolla o l'analisi che stai compilando.
- Ovunque trovi «Copia» (se hai selezionato del testo), «Seleziona tutto», «Indietro», «Avanti», «Ricarica» e «Segnala».
- Mentre **crei o modifichi** qualcosa (nuova bolla, acquisto, fattura, commessa...) il menu non apre mai nulla nella stessa pagina, così non perdi il lavoro: restano solo le voci che aprono una nuova scheda, più Copia, Seleziona tutto e Segnala.
- Nei **documenti** di commessa e cantiere, nei DDT, nelle offerte, nelle analisi costi e nelle offerte fornitore il tasto destro su una riga offre le stesse voci del pulsante «Azioni».
- In **Presenze** il tasto destro su una cella del calendario apre un menu rapido: scegli una sola voce per quel giorno (Ferie/Permesso, Malattia, Infortunio, Corso, Visita medica, Sciopero, Assenza), apri i dettagli della giornata o svuotala. Solo per chi può modificare le presenze.
- Nei **corsi** e nelle **visite mediche** di un operaio il tasto destro su una riga offre Modifica ed Elimina; in **Utenti e operai** le stesse voci del pulsante «Azioni».
- Su ogni **articolo** trovi anche «**Crea variante / modello**»: apre la creazione di un nuovo articolo partendo da quello, saltando il primo passo della procedura guidata.
- Nella scheda articolo, un clic su un **lotto** o su un **movimento** apre un piccolo menu: «Apri» (stessa scheda) o «Apri in nuova scheda» per la bolla di riferimento. Su telefono si apre direttamente.
- In **Acquisti e ordini** il tasto destro su una riga offre: «Apri documento caricato» (il DDT, se presente), «Materiali in bolla» (l'elenco dei materiali in una finestra, utile quando in tabella non c'è spazio), «Converti in Acquisto» (solo ordini) e «Modifica». Le stesse voci (senza Converti) ci sono sui risultati «Acquisti» della ricerca in Panoramica.
- In **Movimentazione** il tasto destro su una bolla offre anche «Materiali in bolla» (elenco in una finestra) e «Sposta articoli» (apre la bolla già in modalità di selezione, per le bolle con commessa). Nelle **Note di carico** trovi Modifica, Archivia (o Riapri) ed Elimina, che chiede conferma.
- Su un **operaio** (elenco Operai, e nome in Presenze) il tasto destro offre: Apri, Apri in nuova scheda (solo PC), «Corsi e visite mediche» (i corsi con il giorno in cui sono stati fatti e la data dell'ultima visita medica), «Info annuali» (le statistiche dell'anno in un elenco) e, solo nell'elenco Operai, «Segna come attivo / inattivo».
- Nel **Cronoprogramma** un clic sulla riga di una commessa non la apre più da solo: usa il tasto destro sulla barra (Apri, Apri in nuova scheda su PC).
- Nella pagina di una **commessa** il tasto destro ha «Stato commessa» (Attiva, Sospesa, Completata); nei **documenti** (commesse e offerte) c'è «Nuova cartella»; nel **Cestino** Ripristina ed Elimina definitivamente stanno nel tasto destro sulla riga.
- Nelle **pagine di dettaglio** le azioni della pagina (Modifica, Elimina, Stampa...) si usano dal pulsante «Azioni» in alto: nel tasto destro non ci sono, per non confonderle con quelle della riga. Sulle righe delle tabelle (es. i materiali di una bolla) il tasto destro mostra invece le voci della riga: Modifica, Reso, Elimina. Le voci del pulsante blu flottante (es. «Aggiungi articolo») non ci sono: per quelle si usa solo il pulsante blu.
- Negli **elenchi** (articoli, movimentazione, archivio analisi costi, cestino) il tasto destro su una riga offre le stesse voci del pulsante «Azioni» di fine riga. Negli articoli e nelle bolle c'è anche «**Modifica**»: apre la modifica direttamente, in una nuova scheda (solo per chi può modificare).
- «**Segnala questo elemento**»: tasto destro su un pulsante, una riga o una cella. La segnalazione indica proprio quell'elemento (lo evidenzia nella pagina) e aggiunge in automatico le misure dello schermo e il browser, così chi la legge capisce cosa non va. Quello che scrivi nei campi non viene mai registrato.
- Dentro i **campi di testo** resta il menu normale del browser (Taglia, Copia, Incolla...).
- Tenendo premuto **Maiusc** mentre clicchi, si apre sempre il menu del browser.
- Su **telefono e tablet** si usa la pressione lunga (circa mezzo secondo) su un link o una riga.

## In breve

- Acquisto crea lotti, bolla li consuma, il prezzo segue il lotto.
- La merce non si "corregge a mano": si registra un documento.
- Il programma ti blocca con un messaggio quando una cosa romperebbe i conti.
- Tre ruoli: user (consulta), operativo (lavora), admin (controlla tutto).
