---
title: Acquisti e note di carico
summary: Ordini, bolle e fatture del fornitore; promemoria dal cantiere
---

# Acquisti e note di carico

## Acquisti

Menu: **Acquisti**. In questo elenco convivono tre tipi di documento, riconoscibili dall'etichetta:

- **Ordine**: quello che abbiamo ordinato; la merce non è ancora arrivata e **non entra in magazzino**.
- **Acquisto**: la bolla del fornitore; ogni riga crea un **lotto** e aumenta la giacenza.
- **Fattura**: il documento di fatturazione, collegato alle bolle a cui si riferisce.

Quando la merce arriva, un ordine si trasforma con **Converti ordini in acquisto**: puoi convertirne anche più di uno insieme, oppure aggiungerli a un acquisto già esistente. L'ordine resta come storico, ma segnato come convertito.

### Registrare un acquisto

1. Premi il pulsante per aggiungere un nuovo acquisto.
2. Scegli fornitore, data e numero della bolla; se serve, la commessa.
3. Aggiungi le righe: articolo, quantità, prezzo.
4. Salva. Le righe entrano nel magazzino e i lotti sono creati.

Puoi caricare i documenti (PDF o foto) del fornitore: finiscono nell'archivio dell'azienda.

### Reso al fornitore

Se rimandi materiale al fornitore, dalla riga dell'acquisto scegli **Registra reso al fornitore**.

- Si può rendere solo ciò che è **fisicamente in magazzino**, non quello già andato in commessa.
- La riga originale **non cambia** (resta uguale alla bolla del fornitore): il reso è registrato a parte e compare come riga aggiunta.
- Il prezzo del reso si può modificare (ad esempio per il trasporto).
- Sulla fattura collegata compare un avviso e il documento di **nota di credito**.

> È in preparazione un modo nuovo di fare il reso dalla Movimentazione, come bolla. Quando sarà attivo questa pagina verrà aggiornata.

### Controllo acquisti (admin)

Per ogni articolo il programma confronta i prezzi dei lotti (solo acquisti veri, non ordini). Se un prezzo si discosta troppo dagli altri viene segnalato; se è giusto, si spunta «Controllato» e si segnala di nuovo solo per i lotti futuri. Serve anche la **quantità per confezione**, per capire se prezzo e quantità tornano.

## Note di carico

Menu: **Note di carico**. Sono promemoria scritti da chi lavora, pensati per chi poi fa la bolla.

- Una nota è di tipo **Uscita** (materiale da portare in cantiere) o **Reso** (materiale tornato).
- Ha uno stato: **Da processare** oppure **Completata**. Quando la nota è stata trasformata in bolla si archivia.
- Dentro la nota puoi spuntare gli articoli già processati per non perderne traccia.
- La scheda **Furgoni** elenca i furgoni (nome e targa) e ciò che c'è sopra.

Nel momento di fare una bolla, nella scelta del materiale c'è il tab **Note di carico**: importa direttamente le righe di una nota.

## In breve

- Ordine ≠ Acquisto: solo l'acquisto entra in magazzino.
- Il reso al fornitore non modifica la bolla originale.
- La nota di carico è un promemoria, la bolla è il documento vero.
