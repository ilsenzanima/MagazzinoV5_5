---
title: Come è fatto il magazzino
summary: Il giro della merce, le regole di base e i tre ruoli
---

# Come è fatto il magazzino

Il Magazzino serve a rispondere a tre domande: **cosa abbiamo, dove è finito, quanto è costato**. Tutto il resto del programma (acquisti, bolle, commesse, presenze) esiste per tenere queste tre risposte sempre giuste.

## Il giro della merce

1. **Acquisti**: si registra ciò che si compra (ordine, bolla o fattura del fornitore). Ogni riga di un acquisto crea un **lotto**: un "mucchio" di merce con il suo prezzo, la sua data e il suo fornitore.
2. **Inventario**: l'elenco degli articoli, con quanta merce c'è, in quale magazzino e a che prezzo. Quando la merce esce, viene presa dal lotto **più vecchio** (regola **FIFO**, "il primo che entra è il primo che esce").
3. **Movimentazione**: ogni volta che la merce si sposta si fa una **bolla**: uscita verso un cantiere, rientro, vendita, eccedenza, trasferimento tra magazzini.
4. **Commesse**: ogni bolla può essere legata a una commessa. Così il programma sa quanto materiale, e quanto costo, è andato su quel cantiere.
5. **Note di carico**: sono promemoria. Chi è in cantiere scrive cosa serve o cosa è tornato; in ufficio la nota si trasforma in bolla.

## La regola d'oro: niente "correzioni a mano"

Il numero di pezzi di un articolo **non si cambia a mano**. Cambia solo quando si registra un acquisto o una bolla. In questo modo, per ogni pezzo si può sempre ricostruire da dove è arrivato e dove è andato, e quanto è costato.

Per questo, se qualcosa non torna, la soluzione è quasi sempre **un documento in più** (una bolla, un reso, una riga fittizia), non una modifica al numero.

## Le parole da conoscere

- **Articolo**: un prodotto del catalogo (nome + variante). Esiste una sola volta, anche se è comprato più volte.
- **Variante** (o "modello"): ciò che distingue due articoli con lo stesso nome (misura, colore, tipo).
- **Lotto**: la parte di un articolo che arriva con un acquisto, con il suo prezzo.
- **Bolla**: il documento di un movimento di merce.
- **Commessa**: un cantiere o un lavoro.
- **Fittizio**: una riga che serve a far quadrare i conti senza spostare merce vera (vedi *Movimentazione*).
- **Coefficiente**: quante unità di misura (metri, chili...) ci sono in un pezzo (vedi *Articoli*).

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

**Impostazioni**, **Guida** e (per gli admin) **Strumenti admin** si aprono dal menu che compare toccando il tuo nome in alto a destra. Da telefono il menu è quello in basso, con la lente per la ricerca.

## La Dashboard

È la pagina iniziale. Mostra:

- la **Panoramica** con i numeri principali;
- **Commesse attive**;
- il **«Da fare»** con le voci dell'Agenda in scadenza;
- il calendario e il grafico delle presenze;
- le scadenze di **corsi** e **visite mediche**;
- la scheda **Novità**, quando il programma cambia;
- la **Ricerca rapida**, che cerca in tutto (articoli, commesse, committenti, fornitori, acquisti, offerte). Con «Cerca in» puoi restringerla a un solo elenco;
- i pulsanti rapidi **Nuovo DDT**, **Nuovo acquisto**, **Nuova commessa**, **Nuova offerta**.

## In breve

- Acquisto crea lotti, bolla li consuma, il prezzo segue il lotto.
- La merce non si "corregge a mano": si registra un documento.
- Tre ruoli: user (consulta), operativo (lavora), admin (controlla tutto).
