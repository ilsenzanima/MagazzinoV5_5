---
title: Scheda articolo
summary: Dati, lotti, storico, alias, verifica, modifica ed eliminazione
group: Magazzino
---

# Scheda articolo

Si apre cliccando una riga dell'Inventario (titolo: «Dettaglio articolo»).

## A cosa serve

Racconta la storia di un articolo: cos'è, quanto ne abbiamo, da quali acquisti arriva, dove è andato, quanto è costato.

## Com'è fatta la pagina

### I dati dell'articolo
Nome, variante, marca, tipologia, unità di misura, codice, descrizione, **scorta minima**, **coefficiente**, **quantità per confezione**, **foto** e **codici del fornitore**. In alto lo stato: **Disponibile**, **Basse scorte** o **Esaurito**.

### Verifica Inventario (reale)
Un riquadro per admin e operativi: scrivi la **quantità fisica** che hai contato a scaffale e salvala. **Resetta verifica** la cancella.

### Altri nomi (alias)
L'elenco dei nomi con cui l'articolo è conosciuto.

### Le tre schede in basso
- **Lotti**: da quali acquisti arriva la merce rimasta.
- **Storico movimenti**: ogni bolla in cui l'articolo compare.
- **Statistiche**: andamento e consumi.

## I campi uno per uno

- **Nome** e **Variante**: insieme identificano l'articolo. Due articoli con lo stesso nome e la stessa variante sono un **doppione**: il programma te lo segnala mentre scrivi.
- **Unità di misura**: in cosa si conta l'articolo (pezzi, metri, chili).
- **Coefficiente**: quante unità di misura ci sono in **un pezzo**. Se l'articolo si conta a pezzi vale 1. Per un rotolo da 25 metri gestito in metri vale 25. Il programma calcola la quantità così: *pezzi × coefficiente*.
- **Quantità per confezione**: quanti pezzi, metri o chili ci sono di solito in una confezione. Nei movimenti permette di scrivere «2 scatole + 3 pezzi».
- **Scorta minima**: sotto questa soglia l'articolo è «da riordinare».
- **Codice fornitore**: puoi aggiungerne più d'uno (**Aggiungi codice fornitore**).
- **Foto**: si carica e si ritaglia (**Ritaglia foto articolo**).
- **QR**: genera il codice da stampare per scansionare l'articolo.

## Come si fa

### Aggiungere un altro nome (alias)
Pulsante **+** in basso → **Aggiungi alias**, scrivi il nome (es. «viti nere») e salva. Si salva subito, **senza** premere Modifica. Massimo 30 alias; li aggiungono admin e operativi. La ricerca li trova.

### Fare una variante
**Crea variante da questo articolo** copia l'articolo e chiede solo ciò che cambia (misura, colore...).

### Contare la merce a scaffale
Il riquadro **Discrepanze inventario** (admin e operativi) mostra l'esito dell'**ultima conta inventario** in revisione o chiusa: **Contati** e **Sistema**, e la discrepanza espressa **rispetto al magazzino**. **Eccesso a sistema: N** = a sistema c'è più merce di quella trovata (da scaricare in bolla). **Difetto a sistema: N** = la merce trovata è più di quella a sistema (da caricare). Se l'articolo è in più conte, le discrepanze si **sommano** e il riquadro elenca da quali conte derivano; eliminando una conta la sua parte sparisce. Sotto compaiono anche le **foto** scattate durante le conte: restano sull'articolo anche se la conta viene eliminata. Non si scrive niente a mano e la giacenza non cambia: il valore servirà a compensare le bolle.

### Capire da dove arriva la merce
Scheda **Lotti**: per ogni lotto vedi acquisto, fornitore, quantità, prezzo e quanto ne resta. Se una quantità non è agganciata a nessun lotto la puoi **riassegnare** da qui. Un lotto con **reso al fornitore** è segnato.

### Capire dove è andata
Scheda **Storico movimenti**: **Carico** ed **Entrata** aumentano lo stock; **Scarico**, **Uscita**, **Vendita** e **Reso al fornitore** lo diminuiscono. Un movimento **Fittizio** pareggia i conti senza spostare merce vera.

## Come si modifica

Premi **Modifica** (admin e operativo), cambia i dati e salva. Attenzione ai due campi delicati:

- **Coefficiente**: cambiarlo cambia come si leggono pezzi e quantità. Se un articolo ha già acquisti e bolle, **chiedi a un admin** prima di toccarlo.
- **Nome e variante**: cambiarli cambia l'identità dell'articolo anche nelle bolle già fatte, perché le righe puntano all'articolo, non al nome. Non usarli per "creare un altro articolo": per quello c'è **Crea variante**.

La quantità in giacenza **non si modifica da qui**: cambia solo con acquisti e bolle.

## Cosa succede se si elimina

Il pulsante **Elimina** è solo per gli admin. L'articolo non si cancella: va nel **Cestino** per 30 giorni e si può ripristinare.

Il programma **blocca** l'eliminazione in questi casi:

- l'articolo ha ancora merce in magazzino: *«Impossibile eliminare: l'articolo ha ancora X unità in magazzino. Azzerare prima lo stock.»*;
- ha lotti con quantità residua: *«Impossibile eliminare: l'articolo ha lotti con quantità residua. Movimentare o eliminare prima gli acquisti collegati.»*

In pratica: **un articolo si elimina solo quando è finito**. Se è un doppione, non si elimina: lo sistema un admin.

## Perché è fatto così

- **Lotti e FIFO**: servono a sapere quanto costa ogni pezzo che esce.
- **Storico**: ogni movimento è registrato, così non serve mai "correggere" il numero.
- **Verifica reale separata**: ciò che conti a scaffale e ciò che dice il programma sono due cose diverse; tenerle separate ti fa **vedere** la differenza invece di nasconderla.

## Problemi e soluzioni

- **«Impossibile eliminare...»**: vedi sopra. Prima porta la giacenza a zero con le bolle giuste.
- **La quantità non torna con il conteggio**: guarda lo **Storico movimenti** e i **Lotti**. Se manca un documento, registra quello (una bolla, un acquisto). Un admin può vedere i casi strani in *Strumenti admin → Controllo articoli* (fuori lotto, lotti negativi).
- **Dati costo incompleti (valore parziale)**: alcuni lotti non hanno il prezzo; completa gli acquisti.
- **Ho creato un doppione**: non eliminare; segnalalo con **Segnala**.

## In breve

- La scheda racconta la storia dell'articolo: lotti, storico, statistiche.
- La giacenza cambia solo con i documenti, mai a mano.
- Un articolo si elimina (solo admin) solo quando è finito.
- Gli alias si aggiungono senza premere Modifica.
