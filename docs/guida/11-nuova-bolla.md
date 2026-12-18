---
title: Nuova bolla (nuovo movimento)
summary: Come fare una bolla, campo per campo, con lotti, fittizio e bozze
group: Magazzino
---

# Nuova bolla (nuovo movimento)

Menu: **Movimentazione → Nuova bolla** (admin e operativo; chi ha ruolo user vede «Accesso negato»).

## A cosa serve

Registra uno spostamento di merce e lo lega, se serve, a una commessa. A salvataggio la giacenza cambia.

## Com'è fatta la pagina

Cinque schede in alto per il tipo (Uscita, Entrata / Reso, Vendita, Eccedenze, Trasferimento; il punto interrogativo **Tipi di movimento** le riassume), poi: intestazione, commessa, tabella del materiale, dati di trasporto.

## I campi uno per uno

### Numero e Data
Il **numero** si propone da solo: sotto il campo c'è l'**ultimo numero usato**, per non sbagliare la numerazione. La **data** è quella del movimento.

### Causale
A cosa serve il movimento (es. «Rifornimento cantiere», «Reso», «Vendita»). Compare sul documento.

### Magazzino
Da quale magazzino parte la merce. Nel **trasferimento** si scelgono partenza e destinazione, che devono essere **diversi** («Il magazzino di partenza e di destinazione coincidono»).

### Luogo di ritiro e Destinazione
Testo libero per il documento.

### Commessa di riferimento
A quale cantiere va il movimento. È ciò che permette di calcolare i costi della commessa e di vedere i materiali nella sua scheda.

### Il materiale (le righe)
Si aggiungono dalla tabella o dalla finestra **Dove cercare il materiale**, che ha più schede:
- **Magazzino**: cerca tra tutti gli articoli.
- **In cantiere** (nei rientri): mostra solo ciò che è già stato portato in quella commessa e può tornare.
- **Note di carico**: importa le righe di una nota già registrata (il programma controlla che il totale di ogni riga coincida con la quantità della nota).
- **Da acquisto** (quando disponibile): importa le righe di una bolla d'acquisto.

Per ogni riga:
- **Quantità**: a pezzi, in unità, o in **confezioni + pezzi** («2 scatole + 3 pezzi») se l'articolo ha la quantità per confezione.
- **Lotto**: di norma il programma propone i lotti **più vecchi** (FIFO) e mostra quanti pezzi restano in ognuno. Se un lotto non basta, la riga si **divide** tra più lotti con **Dividi riga**.
- **Fittizio**: vedi sotto.

### Dati di trasporto (piede della bolla)
**Mittente**, **Destinatario**, **Vettore**, **mezzo**, **N. colli**, **Aspetto beni**, **Ora trasporto**, **Note aggiuntive**. Servono per stampare il DDT completo.

## Come si fa

1. **Nuova bolla** e scegli il **tipo**.
2. Controlla numero e data; scrivi la causale.
3. Scegli il magazzino e la commessa.
4. Aggiungi il materiale; per ogni riga controlla quantità e lotto.
5. Compila i dati di trasporto.
6. **Salva** (oppure **Salva come bozza**).

## Cosa vuol dire «Fittizio»

Una riga **fittizia** non sposta merce vera da un lotto: serve a far tornare i conti.

- In un'**uscita** o **vendita**, se non c'è nessun lotto disponibile ma il materiale è davvero uscito: «Fittizio (non scalare da magazzino)».
- In un'**entrata**: «Fittizio (solo in bolla, non in giacenza)» registra il rientro sulla bolla senza aumentare la giacenza.
- Nelle **eccedenze** e nei **trasferimenti** è sempre così.

Le righe fittizie sono segnate nello storico dell'articolo e nella scheda commessa. Si usano con cautela e, nel dubbio, si chiede a un admin.

## Bozze

Se la bolla non è pronta, **Salva come bozza**: non è una bolla e il magazzino **non cambia**. Quando è pronta, riapri la bozza e premi **Crea bolla**. Una bozza si può **eliminare** («Eliminare questa bozza? Non è ancora una bolla e il magazzino non cambia.»).

## Come si modifica

Dopo il salvataggio, vedi *Scheda bolla → Come si modifica*.

## Cosa succede se si elimina

Vedi *Scheda bolla*. Una **bozza** si elimina liberamente.

## Perché è fatto così

- **Lotti proposti dal più vecchio**: la merce più vecchia esce per prima; così il costo che finisce in commessa è quello giusto.
- **Fittizio**: capita che la merce sia uscita "prima" che l'acquisto fosse registrato; la riga fittizia permette di fare la bolla senza inventare un lotto.
- **Controllo della giacenza**: il programma non ti lascia far uscire più merce di quella che c'è, perché la giacenza non può andare sotto zero.
- **Rientro solo di ciò che è in cantiere**: non puoi far rientrare più di quanto hai portato in quella commessa.

## Problemi e soluzioni

- **«Quantità insufficiente in magazzino. Richiesto: X, Disponibile: Y»**: stai facendo uscire più merce di quella disponibile. Controlla il magazzino scelto; se la merce è davvero uscita, chiedi a un admin se usare **Fittizio**.
- **«Nessun lotto disponibile»** (con «usa Fittizio» per uscite e vendite): non ci sono lotti con merce; vedi sopra.
- **«Anche sommando tutti i lotti mancano X»**: riduci la quantità.
- **«Cannot return X items. Only Y items are currently at this job site.»** (rientro, il messaggio può comparire in inglese): stai facendo rientrare più merce di quella presente in quella commessa; riduci la quantità del reso.
- **Non trovo l'articolo da far rientrare**: nelle entrate con commessa usa la scheda **In cantiere**: mostra solo ciò che è già in quel cantiere.
- **L'importazione da una nota non parte**: il totale di ogni riga deve coincidere con la quantità della nota.

## In breve

- Scegli prima il tipo, poi commessa, materiale e lotti.
- Fittizio = quadra i conti senza spostare merce vera.
- La bozza non cambia il magazzino.
- Non si può far uscire più di ciò che c'è, né far rientrare più di ciò che è in cantiere.
