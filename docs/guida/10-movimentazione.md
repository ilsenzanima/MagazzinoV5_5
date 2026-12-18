---
title: Movimentazione (elenco bolle)
summary: L'elenco delle bolle, i filtri, la stampa, i cinque tipi di movimento
group: Magazzino
---

# Movimentazione (elenco bolle)

Menu: **Movimentazione** (titolo: «Movimentazione Merce»).

## A cosa serve

Ogni volta che la merce si sposta (esce verso un cantiere, rientra, si vende, si scarta, cambia magazzino) si fa una **bolla**. Qui trovi tutte le bolle. Le crea chi è **admin o operativo**; chi ha ruolo user può solo consultare.

## Com'è fatta la pagina

- Schede in alto per tipo: **Uscite**, **Entrate**, **Vendite**, **Eccedenze**, **Trasferimenti**, **Bozze**.
- **Cerca movimenti**: numero, commessa, materiale. Il filtro **Tutte le commesse** restringe a un cantiere.
- Le **bozze** (non ancora bolle) hanno lo sfondo giallo e l'etichetta Bozza.
- Menu **Azioni bolla** su ogni riga: **Stampa** e **Scarica PDF** senza aprire la bolla.
- Caselle a sinistra per **selezionare più bolle** (o «Seleziona tutte») e **stamparle** o **scaricarle** insieme.
- Pulsante **Nuova bolla**.

## I cinque tipi di movimento

1. **Uscita**: il materiale lascia il magazzino verso un cantiere o una destinazione esterna e la giacenza scende.
2. **Entrata / Reso**: ingressi e rientri da cantiere; la giacenza sale.
3. **Vendita**: come un'uscita, ma il materiale è ceduto a un cliente.
4. **Eccedenze**: materiale di scarto registrato **a peso (kg)**, sempre «fittizio», con la nota legale sul deposito temporaneo.
5. **Trasferimento**: sposta merce **tra due magazzini**; le righe sono fittizie e la giacenza totale non cambia.

## Come si fa

### Stampare o scaricare più bolle
Spunta le caselle, poi usa i pulsanti **Stampa** o **Scarica** in alto.

### Riprendere una bozza
Scheda **Bozze** → apri la bozza → completa → **Crea bolla**.

## Come si modifica

Apri la bolla (vedi *Scheda bolla*) e premi **Modifica**.

## Cosa succede se si elimina

Vedi *Scheda bolla → Cosa succede se si elimina*. Attenzione: le bolle si eliminano **in modo definitivo**.

## Perché è fatto così

- **Ogni spostamento è un documento**: la giacenza si può sempre ricostruire sommando i documenti. Per questo non esiste "cambia quantità": esiste «fai una bolla».
- **Cinque tipi**: ognuno ha effetti diversi sulla giacenza e sui costi della commessa; tenerli separati evita errori.
- **Le bozze non toccano il magazzino**: puoi preparare una bolla senza il rischio di spostare merce prima del tempo.

## Problemi e soluzioni

- **Non trovo una bolla**: guarda i filtri (tipo, commessa) e la scheda **Bozze**.
- **Non vedo «Nuova bolla»**: il ruolo user non può crearne.
- **Il PDF non si scarica**: riprova, o apri la bolla e usa **Scarica PDF** dalla scheda.

## In breve

- Ogni spostamento di merce è una bolla.
- Cinque tipi: uscita, entrata/reso, vendita, eccedenze, trasferimento.
- Le bozze non cambiano il magazzino.
