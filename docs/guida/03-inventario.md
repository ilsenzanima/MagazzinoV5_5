---
title: Inventario (elenco articoli)
summary: L'elenco, i filtri, la ricerca, gli elenchi di marche e tipologie
group: Magazzino
---

# Inventario (elenco articoli)

Menu: **Inventario** (titolo: «Gestione Inventario»).

## A cosa serve

È il catalogo di tutto ciò che c'è a magazzino: cosa, quanto, dove e a che punto della scorta. Da qui si trova un articolo, si vede se sta finendo e si apre la sua scheda.

## Com'è fatta la pagina

In alto due schede: **Materiali** e **Attrezzature**. Le attrezzature (trapani, scale...) hanno colonne diverse e non generano avvisi di scorta.

### Colonne dei materiali
- **Codice**, **Nome**, **Modello / variante**, **Marca**, **Tipologia**.
- **Magazzino**: se c'è più di un magazzino, scegli di quale vedere la giacenza.
- **Giacenza**: la quantità. Il filtro in testata mostra **Da riordinare** (sotto la scorta minima) o **Esauriti**.
- **Scorta minima**: si modifica con un clic sul numero.
- L'icona 🚚 con un numero: quanta merce di quell'articolo è caricata sui furgoni ma non ancora su una nota.
- Un avviso se **non c'è nessuna quantità registrata negli acquisti**.

Cliccando le intestazioni si **ordina**. Marca e Tipologia hanno un filtro con ricerca a scrittura.

### Colonne delle attrezzature
**Acquistate**, **Disponibili**, **Posizione** (dove si trova) e **Prossima verifica**. Questi campi si modificano direttamente nella cella (se hai i permessi).

### Pulsanti
- **Aggiungi articolo** (admin e operativo): apre la creazione guidata (vedi *Nuovo articolo*).
- **Elenchi: marche, tipologie, unità, magazzini**.
- **Scansiona Barcode/QR**: usa la fotocamera per cercare un articolo dal suo codice.
- **Azzera filtri**.
- Menu **Azioni** su ogni riga: **Aggiungi alias**.

## Cercare bene

La ricerca è tollerante:

- le parole possono stare in **qualsiasi ordine**;
- gli **accenti** non contano;
- un **piccolo errore di battitura** non blocca la ricerca (es. «catongeso» trova «cartongesso»);
- `*` vale «qualsiasi testo» (es. `vite*cartong*`) e `?` vale una sola lettera.

Il campo cerca in nome, codice, marca, variante **e alias**. Vale in tutti gli elenchi di articoli (movimenti, acquisti, ecc.).

## Come si fa

### Cambiare la scorta minima
Clicca sul numero nella colonna, scrivi il nuovo valore, esci dal campo o premi Invio. Deve essere zero o più.

### Aggiungere un alias da qui
**Azioni → Aggiungi alias** sulla riga dell'articolo, scrivi l'altro nome e salva (vedi *Scheda articolo → Altri nomi*).

### Gestire marche, tipologie, unità e magazzini
Dal pulsante **Elenchi** (admin e operativo):
- **Marche**, **Tipologie**, **Unità di misura**: elenchi semplici; si aggiunge, si rinomina, si elimina.
- **Magazzini**: le sedi dove si tiene la merce.
- **Quantità confezioni** (solo admin): per ogni articolo quanti pezzi, metri o chili ci sono di norma in una confezione. Si salva uscendo dal campo o con Invio. Serve al *Controllo acquisti* per segnalare prezzi o quantità che non tornano.

## Come si modifica

Gli articoli si modificano dalla loro scheda. Dall'elenco si cambiano solo la scorta minima, e (per le attrezzature) acquistate, disponibili, posizione e prossima verifica.

## Cosa succede se si elimina

L'eliminazione si fa dalla scheda dell'articolo (solo admin): vedi *Scheda articolo → Cosa succede se si elimina*.

## Perché è fatto così

- **Giacenza per magazzino**: la merce è sempre in un magazzino preciso; anche la sede legale può averne. Così, quando fai un'uscita, il programma sa da dove prendere.
- **Scorta minima per articolo**: serve a far scattare gli avvisi di «scorta bassa» ed «esaurito». Un articolo senza scorta minima **non** genera avvisi.
- **Attrezzature separate**: un trapano non si consuma come una vite; per questo ha "disponibili" e "prossima verifica" al posto della scorta.

## Problemi e soluzioni

- **L'articolo non compare**: guarda i filtri attivi (marca, tipologia, magazzino, giacenza) e premi «Azzera filtri». Controlla di essere nella scheda giusta (Materiali / Attrezzature).
- **La giacenza mostrata è zero ma so che c'è merce**: controlla il filtro del **Magazzino**: potrebbe essere in un'altra sede.
- **«La scorta minima deve essere un numero maggiore o uguale a zero»**: hai scritto un numero negativo o del testo.
- **La fotocamera dello scanner non parte**: il browser non ha il permesso di usarla; riattivalo dalle impostazioni del sito o del telefono.

## In breve

- L'elenco serve a trovare e controllare le scorte.
- Cerca con parole libere, `*` e alias.
- La scorta minima si cambia con un clic.
