---
title: Come è pensato il programma
summary: Il giro della merce e chi può fare cosa
---

# Come è pensato il programma

Il Magazzino serve a rispondere a tre domande: **cosa abbiamo, dove è finito, quanto è costato**.

## Il giro della merce

1. **Acquisti**: si registra ciò che si compra (ordine, bolla o fattura del fornitore). Ogni acquisto crea un **lotto**: un "mucchio" di merce con il suo prezzo e la sua data.
2. **Inventario**: l'elenco degli articoli con quanta merce c'è, in quale magazzino e quanto costa. La merce viene presa sempre dal lotto **più vecchio** (regola FIFO, "il primo che entra è il primo che esce").
3. **Movimentazione**: ogni volta che la merce si sposta si fa una **bolla**: uscita verso un cantiere, rientro, vendita, eccedenza, trasferimento tra magazzini.
4. **Commesse**: ogni bolla può essere legata a una commessa, così il programma sa quanto materiale (e quanto costo) è andato su quel cantiere.

Le **Note di carico** sono promemoria: chi sta in cantiere scrive cosa serve o cosa è tornato, e in ufficio si trasforma la nota in bolla.

## Perché si fa tutto con le bolle

Il numero di pezzi di un articolo non si modifica "a mano": cambia solo quando si registra un acquisto o una bolla. In questo modo, per ogni pezzo si può sempre ricostruire da dove è arrivato e dove è andato.

## I tre ruoli

Ogni persona ha un ruolo, deciso da un amministratore.

| Cosa | **user** | **operativo** | **admin** |
|---|---|---|---|
| Consultare articoli, commesse, movimenti | Sì | Sì | Sì |
| Creare articoli, acquisti, movimenti, commesse | No | Sì | Sì |
| Vedere i prezzi dei materiali in commessa | No (vede "Riservato") | Sì | Sì |
| Agenda, Conformità, Cantieri ospiti, Offerte, Analisi costi, Report | No | Sì | Sì |
| Scheda **Economico** della commessa (costi, SAL, fatturazione) | No | No | Sì |
| Strumenti admin (controllo articoli, utenti, cestino, backup) | No | No | Sì |
| Cambiare il ruolo di una persona | No | No | Sì |

Tutti possono scrivere una **Segnalazione** (errore, consiglio, proposta).

Le regole non sono solo "nascoste nei pulsanti": anche il database blocca le scritture a chi non è admin o operativo.

## Dove trovo le cose

Il menu a sinistra è diviso in gruppi: Dashboard · Inventario, Acquisti, Movimentazione, Note di carico · Operai, Presenze, Cronoprogramma · Agenda, Segnalazioni, Gestione conformità, Cantieri ospiti · Commesse, Committenti e fornitori, Offerte, Archivio analisi costi · Report. Impostazioni e Strumenti admin si aprono dal menu del tuo nome.

## In breve

- Acquisto crea lotti, bolla li consuma, il prezzo segue il lotto.
- La merce non si "corregge a mano": si registra un documento.
- Tre ruoli: user (consulta), operativo (lavora), admin (controlla tutto).
