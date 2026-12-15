---
title: Movimentazione e bolle
summary: Uscite, rientri, vendite, eccedenze, trasferimenti e bozze
---

# Movimentazione e bolle

Menu: **Movimentazione**. Ogni movimento di merce è una **bolla**. Può crearla chi è admin o operativo; chi ha ruolo user può solo consultare.

## I cinque tipi di movimento

Nel modulo "Nuovo movimento" ci sono cinque schede:

1. **Uscita**: il materiale lascia il magazzino verso un cantiere o una destinazione esterna e la giacenza scende.
2. **Entrata / Reso**: ingressi e rientri da cantiere; la giacenza sale.
3. **Vendita**: come un'uscita, ma il materiale è ceduto a un cliente.
4. **Eccedenze**: materiale di scarto registrato **a peso (kg)**, sempre "fittizio", con la nota legale sul deposito temporaneo.
5. **Trasferimento**: allinea uno spostamento tra magazzini; le righe sono fittizie e la giacenza totale non cambia.

## Fare una bolla

1. Scegli il tipo (scheda in alto).
2. Scegli la commessa, se c'è (e il magazzino).
3. Aggiungi il materiale. Per cercarlo hai più strade: **Magazzino** (tutti gli articoli), **Note di carico** (da una nota), **Da acquisto** (righe di una bolla di acquisto) e, per un rientro da cantiere, **In cantiere** (cosa è già stato portato lì).
4. Per ogni riga scegli quantità e lotto. Di solito il programma propone i lotti più vecchi (FIFO) e ti dice se mancano pezzi.
5. Salva.

Il programma suggerisce anche l'**ultimo numero** di bolla usato, per non sbagliare la numerazione.

## Cosa vuol dire «Fittizio»

Una riga **fittizia** non sposta merce vera da un lotto: serve a registrare una bolla per far tornare i conti. Esempio: in un'uscita, se non c'è nessun lotto disponibile ma il materiale è davvero uscito, si usa «Fittizio (non scalare da magazzino)». Nelle eccedenze e nei trasferimenti è sempre così. Si usa con cautela: nello storico dell'articolo le righe fittizie sono segnate.

## Bozze

Se la bolla non è pronta, **Salva come bozza**: non è ancora una bolla e il magazzino **non cambia**. Quando è pronta, riapri la bozza e premi **Crea bolla**. Una bozza si può anche eliminare.

## Modificare o annullare

Una bolla si apre dall'elenco e si può **modificare**. Gli elementi eliminati vanno nel **Cestino** (30 giorni, vedi la pagina "Strumenti admin") e solo un admin li può ripristinare.

## In breve

- Cinque tipi: uscita, entrata/reso, vendita, eccedenze, trasferimento.
- Bozza = non cambia il magazzino.
- Fittizio = quadra i conti senza spostare merce vera.
