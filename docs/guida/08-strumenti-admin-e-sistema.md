---
title: Strumenti admin, report e sistema
summary: Controlli, utenti, cestino, backup, report, impostazioni, novità e versione
---

# Strumenti admin, report e sistema

## Strumenti admin (solo admin)

Si aprono dal menu del tuo nome in alto a destra → **Strumenti admin**. Un pallino rosso indica che c'è qualcosa da guardare. Sei sezioni:

### Controllo articoli

Il punto interrogativo riassume i quattro controlli:

- **Nuovo articolo**: appena creato, in attesa di verifica. Controlla i dati (soprattutto il **coefficiente**) e spunta quando è tutto corretto. Un articolo non verificato non genera avvisi di «esaurito».
- **Fuori lotto**: la giacenza a magazzino non è tutta coperta da lotti d'acquisto residui. Di solito c'è un movimento agganciato al lotto sbagliato.
- **Lotto negativo**: una riga di bolla è collegata a un lotto la cui quantità residua è scesa sotto zero. Apri la bolla e correggi il lotto.
- **Materiali orfani di commesse**: un acquisto o una bolla è ancora collegato a una commessa finita nel cestino. Da controllare prima di eliminarla per sempre.

Si può cercare e filtrare per tipo.

### Varianti

Per ogni **tipologia** si decide quali campi compongono la variante degli articoli (misure, scelte, testo). I **sottotipi** non sono nuove tipologie: servono solo a scegliere quali campi chiedere (ad esempio nelle porte: porta, telaio, maniglione).

### Controllo acquisti

Confronta i prezzi dei lotti (vedi *Acquisti, fatture e note di carico*).

### Utenti e operai

- **Nuovo utente**: crea l'accesso per una persona.
- **Modifica nome, ruolo e operaio**: i ruoli sono **Admin** (controllo completo), **Utente operativo** (lettura e scrittura limitata) e **User standard** (sola lettura).
- **Collega a un utente**: se la persona è anche un operaio, si collega (un operaio per utente e un utente per operaio).
- Solo un admin può cambiare un ruolo.

### Cestino

Gli elementi eliminati (acquisti, fatture, note di carico, clienti, fornitori, articoli, commesse, operai, proposte, cantieri ospiti) restano **30 giorni**, poi spariscono per sempre. Puoi filtrare per tipo. **Solo gli admin possono ripristinarli.** Un pallino segnala gli elementi già scaduti.

### Backup

- Ogni **domenica notte** il programma fa una copia automatica di tutte le tabelle e conserva le ultime 12.
- **Scarica backup completo**: ne fa uno a mano, con la verifica dei conteggi, e lo scarica.
- Dal pulsante **Azioni** puoi **scaricare** un backup precedente o **ripristinarlo**. Attenzione: il ripristino **sostituisce** i dati attuali. Si usa solo in caso di emergenza e con cautela.
- **Aggiorna elenco backup** ricarica la lista.

## Report

Menu **Report** (admin e operativi). Cinque schede, ognuna con il suo pulsante per stampare o scaricare il PDF:

- **Articoli**: elenco degli articoli, con ricerca (codice, articolo, marca, lotto), filtro per tipologia e per magazzino (compresa la sede legale), anche per vedere quelli **fermi da oltre un anno**.
- **Presenze**: il **prospetto ore** di un dipendente per mese (giorno per giorno: presenze, trasferte, ferie, malattie...) e le **ore per cantiere**. Si sceglie mese e anno (anno corrente e quattro precedenti).
- **Inventario**: il **foglio di conta** da stampare per contare la merce a scaffale. Segue i filtri attivi (categoria, magazzino): si può stampare solo una categoria o solo gli articoli movimentati.
- **QR / Codici**: stampa di **etichette** con QR o codice a barre per gli articoli scelti dalla lista, in quattro misure: **Piccolo**, **Medio**, **Grande**, **Piena pagina**.
- **Spostamenti**: **analisi degli spostamenti** per commessa. Scegli una o più commesse (fino a 6 per il confronto): vedi quali materiali sono andati e quali sono rientrati, la quantità reale rimasta in commessa e come cambia nel tempo.

## Impostazioni

Dal menu del tuo nome → **Impostazioni**:

- **Profilo**: nome, email, ruolo, **cambio password** (almeno 10 caratteri; serve la password attuale).
- **Notifiche**: vedi *Agenda, notifiche e segnalazioni*.
- **Versione**: la versione attuale del sito e tutte le novità, dalla più recente.

Gli elenchi (marche, tipologie, unità, magazzini) sono nell'**Inventario → Elenchi**; i tipi di documento nelle pagine **Commesse**, **Offerte generali** e **Gestione conformità**.

## Novità e versione

Quando il programma cambia, nella dashboard compare la scheda **Novità**, e riappare a ogni nuova versione. L'elenco completo è in **Impostazioni → Versione**.

## Accesso e password dimenticata

Si entra dalla pagina di accesso con email e password. Se la dimentichi, usa **Password dimenticata**: arriva una email con il link per sceglierne una nuova.

## Installare il programma sul telefono

Il sito si può **installare come app** (PWA): da Chrome (Android) o da Safari (iPhone: Condividi → «Aggiungi a Home»). Così si apre a schermo intero e, su iPhone, funzionano le notifiche.

## In breve

- Pallino rosso su Strumenti admin = c'è qualcosa da controllare.
- Cestino: 30 giorni, solo admin ripristina.
- Backup settimanale automatico; il ripristino è un'operazione delicata.
- Report: cinque schede, con l'analisi degli spostamenti per commessa.
