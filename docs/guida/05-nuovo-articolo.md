---
title: Nuovo articolo
summary: La procedura guidata per creare un articolo e la sua verifica
group: Magazzino
---

# Nuovo articolo

Menu: **Inventario → Aggiungi articolo** (admin e operativo).

## A cosa serve

Crea un articolo nuovo nel catalogo. Prima di farlo, **cerca**: spesso esiste già.

## Com'è fatta la pagina

È una **procedura guidata a passi**, con l'indicatore dei passaggi in alto. Si parte dal nome e dalla variante, poi il programma chiede, in ordine: descrizione, foto, codice del fornitore, marca, tipologia, unità di misura, scorta minima, coefficiente e quantità per confezione.

## I campi uno per uno

- **Parti da un articolo esistente** (facoltativo): serve a fare una variante, copiando i dati dell'originale. La variante deve essere **diversa** da quella dell'originale.
- **Nome** e **Variante** (modello): vedi sotto.
- **Scheda varianti**: per le tipologie che ne hanno una (ad esempio le porte) chiede i campi della variante (misure, scelte, testo); in alternativa puoi **scrivere la variante a mano**.
- **Foto** (facoltativa): puoi ritagliarla.
- **Codice fornitore** (facoltativo).
- **Marca**, **Tipologia**, **Unità di misura** (di solito PZ).
- **Scorta minima**: se la imposti, scattano gli avvisi di scorta bassa ed esaurito.
- **Coefficiente**: quante unità ci sono in un pezzo (1 se conti a pezzi). Per le tipologie con scheda il programma lo **propone dalle misure**, finché non lo cambi a mano.
- **Quantità per confezione**.

## Come si fa

1. Cerca l'articolo (anche con un altro nome). Se c'è, non crearlo.
2. **Aggiungi articolo**. Scegli se partire da zero o da un articolo esistente.
3. Compila i passaggi. Mentre scrivi, il programma controlla i **doppioni** e ti avvisa.
4. Conferma. L'articolo nasce **in attesa di verifica**.

## Come si modifica

Dopo la creazione si modifica dalla *Scheda articolo*. Il nome e la variante vanno scelti con cura fin dall'inizio.

## Cosa succede se si elimina

Vedi *Scheda articolo → Cosa succede se si elimina*. Un articolo appena creato e mai usato si può eliminare (solo admin).

## Perché è fatto così

- **Procedura a passi**: i campi sbagliati (soprattutto il coefficiente) fanno sballare prezzi e quantità, quindi il programma ti guida invece di darti un modulo lungo.
- **Avviso doppioni**: se lo stesso articolo esiste due volte, la merce si divide in due schede, i prezzi non tornano e le scorte sembrano finite quando non lo sono. Due articoli simili con **misure diverse** sono però articoli diversi, non doppioni.
- **In attesa di verifica**: un admin ricontrolla i dati (soprattutto il coefficiente) e spunta. Finché non è verificato l'articolo **non genera avvisi di «esaurito»**, perché non ha ancora storia.

## Problemi e soluzioni

- **Mi segnala un doppione ma l'articolo è diverso**: se le misure o la variante sono diverse puoi procedere; scrivi bene la variante.
- **Non trovo la tipologia o la marca giusta**: aggiungila dal pulsante **Elenchi** dell'Inventario.
- **Non so il coefficiente**: lascia 1 se conti a pezzi; altrimenti chiedi a un admin, che lo controlla comunque alla verifica.

## In breve

- Cerca prima di creare.
- Il coefficiente è il campo più importante: se non sei sicuro chiedi.
- Il nuovo articolo va verificato da un admin.
