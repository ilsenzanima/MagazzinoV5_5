---
title: Articoli e inventario
summary: Scheda articolo, giacenze, ricerca, alias e doppioni
---

# Articoli e inventario

Menu: **Inventario**.

## La scheda articolo

Ogni articolo ha nome, **variante** (il "modello": misura, colore, tipo), marca, tipologia, unità di misura, codice del fornitore, foto e **scorta minima**. Dalla scheda vedi:

- **Lotti**: da quali acquisti arriva la merce rimasta, con quantità e prezzo. Se una quantità non è agganciata a nessun lotto, da qui puoi riassegnarla.
- **Storico movimenti**: tutte le bolle in cui compare. Carico ed entrata aumentano la merce; scarico, uscita, vendita e reso al fornitore la diminuiscono. Un movimento **fittizio** serve a far tornare i conti senza spostare merce vera.
- **Statistiche**: andamento e consumi.
- **Altri nomi** (alias).

## Giacenze per magazzino

L'azienda ha più magazzini/sedi. La merce è sempre in un magazzino preciso e l'elenco si può filtrare per sede. Anche la sede legale può avere merce in giacenza.

## Creare un articolo nuovo

Prima di creare, **cerca**: spesso esiste già. Il programma avvisa se trova articoli simili. La creazione è una procedura guidata a passi; per le tipologie con scheda (ad esempio le porte) chiede i campi della variante, come misure o scelte. Puoi anche partire da un articolo esistente per fare una variante.

Un articolo appena creato resta **in attesa di verifica**: un admin lo controlla (soprattutto il **coefficiente**, cioè quanti metri, chili o pezzi corrispondono a un pezzo di acquisto) e poi lo spunta. Finché non è verificato non genera avvisi di "esaurito".

## Cercare bene

La ricerca è tollerante:

- le parole possono stare in qualsiasi ordine;
- gli accenti non contano;
- un piccolo errore di battitura non blocca la ricerca (es. "catongeso" trova "cartongesso");
- da PC, `*` vale "qualsiasi testo" (`vite*cartong*`) e `?` vale una sola lettera.

Vale per tutti gli elenchi di articoli (inventario, scelta materiale nei movimenti e negli acquisti). Nella dashboard la ricerca cerca in tutto (articoli, commesse, operai, committenti, fornitori, acquisti, fatture); con «Cerca in» puoi limitarla.

## Alias (altri nomi)

Se un articolo è noto con un altro nome ("viti nere"), aggiungilo come **alias**: nella scheda, scheda «Altri nomi», oppure dal pulsante **Azioni** nell'elenco. Si salva subito e la ricerca lo trova. Gli alias li aggiungono admin e operativo.

## Perché tanta attenzione ai doppioni

Se lo stesso articolo esiste due volte, la merce si divide in due schede, i prezzi non tornano e le scorte sembrano finite quando non lo sono. Per questo c'è l'avviso nella creazione e la ricerca tollerante. Attenzione però: due articoli simili con **misure diverse** sono articoli diversi, non doppioni.

## In breve

- Cerca prima di creare; usa gli alias.
- Il nuovo articolo va verificato da un admin.
- Lotti e storico dicono da dove arriva e dove è andata la merce.
