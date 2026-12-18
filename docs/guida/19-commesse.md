---
title: Commesse
summary: L'elenco delle commesse, come si creano, gli stati, il menu azioni e l'eliminazione
group: Lavori
---

# Commesse

Menu: **Commesse** (titolo: «Gestione Commesse»).

## A cosa serve

Una commessa è un **cantiere o un lavoro**. Tutto ciò che si muove verso di lui (materiali, ore degli operai, documenti, costi, fatture) si lega a lei. È il «contenitore» che permette di sapere quanto è costato un lavoro.

## Com'è fatta la pagina

- **Cerca commessa**: per codice, nome o committente.
- **Filtri**: per **stato**, per **tipo** e per **committente**. Le colonne si possono ordinare.
- **Elmetto giallo (In cantiere)**: segna le commesse con operai al lavoro; compaiono per prime nelle ricerche. Si accende e si spegne con un clic.
- **Numero collegato**: le commesse dello stesso cantiere (ad esempio una riaperta dopo mesi) sono collegate; cliccando il numero vedi la catena.
- **Nuova commessa**: apre il modulo di creazione.

## I campi uno per uno

- **Committente** (obbligatorio): chi commissiona il lavoro. Si sceglie dall'elenco, oppure con **Nuovo committente** se non esiste.
- **Nome commessa** (obbligatorio) e **Tipologia commessa**.
- **Codice**: si genera da solo; **Rigenera codice** ne crea un altro.
- **Cantiere e tempi**: indirizzo (via, civico, CAP, città, provincia), **Data inizio**, **Fine prevista**, **Stato**.
- **Capocantiere / referente** (facoltativo), **CIG** e **CUP** (codici delle gare pubbliche), **Descrizione**.
- **Stato**: **Attiva**, **Sospesa** o **Completata**.

## Come si fa

### Creare una commessa
1. **Nuova commessa**.
2. Scegli il **committente** e scrivi il **nome**.
3. Compila indirizzo e date (puoi farlo anche dopo).
4. Salva.

Per partire da una commessa già esistente usa **Parti da una commessa esistente**: copia i dati (compreso l'indirizzo). È la stessa strada del **Nuovo inizio cantiere**.

### Cambiare lo stato
Dall'elenco, **Cambia stato**. Quando porti una commessa a **Completata**:
- la **data di fine** si imposta a oggi;
- il programma ti propone di creare (o aggiornare) il **portale ospiti**, l'accesso per chi deve consultare i documenti finali.

### Il menu «Azioni della commessa» (admin e operativi)
- **Modifica**;
- **Portale ospiti**: vedi *Cantieri ospiti*;
- **Nuovo inizio cantiere**: crea una nuova commessa collegata, partendo da questa;
- **Scarica documentazioni finali**: prepara un archivio con i documenti della commessa;
- **Elimina commessa**.

## Come si modifica

**Modifica** nel menu azioni. Lo **stato** si cambia anche dall'elenco. Il **codice** meglio non cambiarlo a lavoro avviato: serve a riconoscere la commessa nei documenti.

## Cosa succede se si elimina

La commessa va nel **Cestino** per 30 giorni (la ripristina un admin). **Non si può eliminare** se ha ancora cose collegate:

| Cosa la blocca | Messaggio | Cosa fare |
|---|---|---|
| Movimenti (bolle) collegati | «Impossibile eliminare la commessa: ha N movimenti collegati. Eliminare prima i movimenti.» | Vai in Movimentazione, elimina o sposta i movimenti. |
| Acquisti collegati | «Impossibile eliminare la commessa: ha N acquisti collegati. Eliminare prima gli acquisti.» | Elimina o scollega gli acquisti. |

Se la commessa era nata da un'**offerta**, eliminandola l'offerta torna **In attesa**.

Se un lavoro è finito, **non eliminarlo**: mettilo **Completata**.

## Perché è fatto così

- **Una sola commessa raccoglie tutto**: così il costo vero di un lavoro si legge in un posto solo.
- **Non si elimina con movimenti dentro**: eliminando la commessa si perderebbe il legame tra il materiale uscito e il lavoro, e i conti non tornerebbero più.
- **Completata invece di eliminata**: la commessa resta consultabile (documenti, costi) anche anni dopo.

## Problemi e soluzioni

- **Non riesco a eliminare la commessa**: guarda la tabella sopra; il messaggio dice quante cose sono collegate.
- **Errore durante la creazione**: il programma mostra «Errore durante la creazione della commessa»; controlla che committente e nome siano scritti e riprova.
- **Non trovo una commessa**: l'elenco potrebbe avere un filtro attivo (stato, tipo, committente); toglilo.
- **Non vedo il menu azioni**: è solo per admin e operativi.

## In breve

- La commessa è il contenitore di materiali, ore, documenti e costi di un lavoro.
- Stati: Attiva, Sospesa, Completata; l'elmetto segna chi è in cantiere.
- Con movimenti o acquisti collegati non si elimina.
- A lavoro finito: **Completata**, non eliminata.
