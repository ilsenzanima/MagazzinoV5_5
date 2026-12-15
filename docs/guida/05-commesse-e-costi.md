---
title: Commesse e costi
summary: Le schede della commessa, prezzi e analisi costi
---

# Commesse e costi

Menu: **Commesse**. Una commessa è un cantiere o un lavoro: tutto ciò che si muove verso di lui (materiali, ore, documenti, costi) si lega qui.

## Le schede di una commessa

Dentro una commessa le schede sono raggruppate:

**Generale**
- **Dettagli**: dati del lavoro, committente e indirizzo (con mappa e meteo del cantiere). C'è anche la spunta **in cantiere** per le commesse con lavori in corso.
- **Cronoprogramma**: le fasi del lavoro (vedi sotto).
- **Materiali**: cosa è andato in commessa e cosa è rientrato; la quantità reale rimasta sul cantiere.
- **Ore**: le presenze degli operai su questa commessa.
- **Eccedenze**: gli scarti registrati.

**Documenti**
- **Conformità**, **Documenti Cantiere**, **Documenti Commessa**: caricamento di file per **tipo** (i tipi si decidono negli elenchi). Esistono anche raccolte di foto.
- **Ordini**.

**Economico** (admin e operativi)
- **Costi**: costi di materiali, mano d'opera e SAL; le bolle di vendita compaiono con l'etichetta *Vendita*.
- **Analisi costi**: il confronto tra quanto previsto e quanto speso.
- **Fatturazione**.

## Il cronoprogramma

- Barra scura: giorni di lavoro, dalla prima all'ultima presenza registrata. Si spezza dove la commessa è rimasta ferma più di una settimana.
- **↳** = fasi: si trascinano per spostarle, si cliccano per modificarle.
- Puntini verdi = quanti operai erano presenti quel giorno.
- La rotella cambia la scala del tempo; trascinando lo sfondo ti sposti.
- Esiste anche la vista di **tutte le commesse** insieme (menu Cronoprogramma), con filtro «In cantiere» o «Attive».

## Da dove vengono i prezzi

Il prezzo di un materiale in commessa viene deciso così:

1. se nell'**analisi costi** della commessa c'è un prezzo manuale, vale quello;
2. altrimenti vale il **prezzo massimo pagato negli ultimi 6 mesi** per quell'articolo;
3. se negli ultimi 6 mesi non ci sono acquisti, vale il **prezzo dell'ultimo acquisto**.

Contano **solo acquisti veri**, mai gli ordini (un ordine può avere un prezzo diverso da quello poi pagato). Se un articolo non ha ancora nessun acquisto, il prezzo manca e il programma lo segnala con un avviso.

I prezzi si vedono solo agli admin e agli operativi.

## Offerte e analisi costi

- **Offerte generali** (committenti → offerte): preventivi con il loro cronoprogramma in giorni lavorativi. Quando l'offerta diventa commessa, le date si calcolano da sole.
- **Archivio analisi costi**: l'elenco di tutte le analisi, esportabili in Excel.

## In breve

- La commessa raccoglie materiali, ore, documenti e costi.
- Prezzo = manuale, altrimenti massimo degli ultimi 6 mesi su acquisti veri.
- La scheda Economico è per admin e operativi.
