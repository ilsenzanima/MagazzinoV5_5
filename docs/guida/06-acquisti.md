---
title: Acquisti (elenco)
summary: Ordini, acquisti e fatture: l'elenco, le icone, la conversione degli ordini
group: Magazzino
---

# Acquisti (elenco)

Menu: **Acquisti**.

## A cosa serve

Raccoglie tutti i documenti del fornitore: ciò che abbiamo **ordinato**, ciò che è **arrivato** e le **fatture**. È da qui che la merce entra in magazzino.

## Com'è fatta la pagina

In alto le schede **Tutti**, **Acquisti**, **Ordini**, **Fatture**. In ogni riga c'è un'etichetta che dice di che documento si tratta:

- **Ordine**: quello che abbiamo ordinato. La merce non è ancora arrivata e **non entra in magazzino**. (Chi ha ruolo user non vede gli ordini.)
- **Acquisto**: la bolla del fornitore. Ogni riga crea un **lotto** e aumenta la giacenza.
- **Fattura**: il documento di fatturazione, collegato alle bolle a cui si riferisce.

Pulsanti: **Nuovo acquisto**, **Nuovo ordine**, **Nuova fattura**, e **Elenchi: fatturazione condivisa**. Con la ricerca e il filtro **Tutti i fornitori** restringi l'elenco; le colonne si ordinano (anche per fornitore).

### Le icone nelle righe
- **Materiale disponibile**: la merce di questa bolla è ancora a magazzino.
- **Materiale esaurito**: è stata tutta usata.
- **Materiale reso al fornitore**.
- **Prezzo mancante**: almeno una riga non ha il prezzo.
- **Documento allegato** e **Fattura collegata**.
- **Converti in Acquisto** (sugli ordini).

## Come si fa

### Trovare un documento
Scrivi nel campo di ricerca (numero, fornitore, articolo...) e/o scegli il fornitore. Per vedere solo le fatture, apri la scheda **Fatture**.

### Trasformare un ordine in acquisto (quando la merce arriva)
1. Apri l'ordine, oppure usa l'icona **Converti in Acquisto** nella riga.
2. Si apre **Converti ordini in acquisto**: puoi scegliere **più ordini insieme**, oppure aggiungerli a un acquisto già esistente.
3. Conferma: l'acquisto nasce con le righe degli ordini e il magazzino si aggiorna.

## Come si modifica

Per cambiare un documento aprilo (vedi *Scheda acquisto*). Dall'elenco non si modifica nulla.

## Cosa succede se si elimina

- Un **ordine già convertito** in acquisto **non si può eliminare**: resta come storico. Messaggio: *«Impossibile eliminare l'ordine: è già stato convertito in un acquisto. La storicità deve essere preservata.»*
- Un acquisto ha altre regole di blocco: vedi *Scheda acquisto → Cosa succede se si elimina*.

## Perché è fatto così

- **L'ordine non è merce**: finché la merce non è arrivata, non deve comparire in giacenza né contare nei prezzi. Per questo gli ordini sono tenuti separati e **non entrano mai** nel calcolo dei prezzi di commessa.
- **La conversione, non la copia**: trasformare l'ordine in acquisto (invece di riscrivere la bolla) mantiene il legame tra ciò che hai ordinato e ciò che è arrivato.
- **L'ordine resta**: serve come storia (cosa avevamo ordinato, a che prezzo).

## Problemi e soluzioni

- **Non vedo gli ordini**: il ruolo user non li vede. Chiedi a un admin se ti serve.
- **Non riesco a eliminare un ordine**: è già stato convertito; lascialo com'è.
- **Un acquisto ha l'icona «Prezzo mancante»**: aprilo e completa il prezzo delle righe a zero.
- **Un ordine convertito per errore**: vedi *Scheda acquisto*, riquadro di collegamento, per annullare l'associazione.

## In breve

- Ordine ≠ Acquisto: solo l'acquisto entra in magazzino.
- Gli ordini convertiti restano come storico.
- Le icone nella riga dicono a colpo d'occhio lo stato della merce.
