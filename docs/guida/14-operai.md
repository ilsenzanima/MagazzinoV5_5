---
title: Operai
summary: Anagrafica, corsi di formazione, visite mediche e collegamento a un utente
group: Persone
---

# Operai

Menu: **Operai** (titolo: «Gestione Operai»).

## A cosa serve

L'anagrafica di chi lavora, con le **scadenze** che contano (corsi e visite). È la base per le presenze, per i costi delle ore in commessa e per gli avvisi.

## Com'è fatta la pagina

Elenco con ricerca per nome, filtro per **stato** (attivo / inattivo) e ordinamento. Ogni operaio ha una scheda con **corsi di formazione** e **visite mediche**. La scheda dettagliata è per admin e operativi (chi ha ruolo user viene riportato all'elenco).

## I campi uno per uno

### Operaio
Dati anagrafici e **stato** (attivo / inattivo). Un operaio inattivo non compare nelle presenze del giorno né nei report.

### Corso
- **Nome corso**, **data di completamento**, **validità (anni)**. La scadenza si calcola da sola.

### Visita medica
- **Data visita**, **nome del medico** (facoltativo), **prossima visita**, **note**.

## Come si fa

### Aggiungere un operaio
**Nuovo operaio** → compila i dati → salva.

### Registrare un corso o una visita
Nella scheda dell'operaio, **aggiungi** il corso o la visita. Gli avvisi partono circa **60 giorni prima** della scadenza e continuano finché non registri la nuova data.

### Collegare l'operaio a un utente
Solo un admin, da *Strumenti admin → Utenti e operai*: un operaio per utente e un utente per operaio.

## Come si modifica

**Modifica operaio** cambia i dati. Per i corsi e le visite si modifica la riga. Quando un corso viene rinnovato, **aggiungi il nuovo** (così resta lo storico) con la data del rinnovo.

## Cosa succede se si elimina

L'operaio va nel **Cestino** per 30 giorni e si può ripristinare (solo admin). Nota: la finestra dice «rimosso definitivamente», ma la voce resta ripristinabile dal Cestino per 30 giorni. Se un operaio ha smesso di lavorare, **mettilo inattivo** invece di eliminarlo: le sue presenze passate restano.

## Perché è fatto così

- **Inattivo invece di eliminato**: le ore passate servono ancora per i costi delle commesse.
- **Scadenze calcolate**: così non si dimentica un corso; la campanella e l'Agenda lo ricordano.

## Problemi e soluzioni

- **Non vedo la scheda dettagliata**: il ruolo user non la vede.
- **Una scadenza non compare**: controlla che siano scritte la data di completamento e la validità (o la prossima visita).
- **Un operaio non compare nelle presenze**: controlla che sia **attivo**.

## In breve

- Corsi e visite scadono: guarda campanella e Agenda.
- Un operaio che non lavora più si mette inattivo.
