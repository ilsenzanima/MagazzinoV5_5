---
title: Strumenti admin
summary: Controllo articoli, varianti, controllo acquisti, utenti e operai, Cestino, backup
group: Controllo
---

# Strumenti admin

Si aprono dal menu del tuo nome in alto a destra → **Strumenti admin** (solo admin). Un **pallino rosso** indica che c'è qualcosa da guardare.

## A cosa serve

Tenere in ordine il magazzino e il programma: controlli sui dati, utenti, recupero di cose eliminate, copie di sicurezza.

## Com'è fatta la pagina

Sei sezioni: Controllo articoli, Varianti, Controllo acquisti, Utenti e operai, Cestino, Backup.

## I campi uno per uno

### Controllo articoli
Il punto interrogativo riassume i quattro controlli:
- **Nuovo articolo**: appena creato, in attesa di verifica. Controlla i dati (soprattutto il **coefficiente**) e spunta quando è tutto corretto. Un articolo non verificato non genera avvisi di «esaurito».
- **Fuori lotto**: la giacenza non è tutta coperta da lotti d'acquisto residui. Di solito un movimento è agganciato al lotto sbagliato.
- **Lotto negativo**: una riga di bolla è collegata a un lotto la cui quantità residua è scesa sotto zero. Apri la bolla e correggi il lotto.
- **Materiali orfani di commesse**: un acquisto o una bolla è ancora collegato a una commessa finita nel Cestino. Da controllare prima di eliminarla per sempre.

Si può cercare e filtrare per tipo.

### Varianti
Per ogni **tipologia** si decide quali campi compongono la variante degli articoli (misure, scelte, testo). I **sottotipi** non sono nuove tipologie: servono solo a scegliere quali campi chiedere (ad esempio nelle porte: porta, telaio, maniglione).

### Controllo acquisti
Confronta i prezzi dei lotti (vedi *Scheda acquisto*).

### Utenti e operai
- **Nuovo utente**: crea l'accesso per una persona.
- **Modifica nome, ruolo e operaio**: i ruoli sono **Admin** (controllo completo), **Utente operativo** (lettura e scrittura limitata) e **User standard** (sola lettura).
- **Collega a un utente**: se la persona è anche un operaio, si collega (un operaio per utente e un utente per operaio).
- Solo un admin può cambiare un ruolo.

### Cestino
Gli elementi eliminati (acquisti, fatture, note di carico, clienti, fornitori, articoli, commesse, operai, proposte, cantieri ospiti) restano **30 giorni**, poi spariscono per sempre. Puoi filtrare per tipo. **Solo gli admin possono ripristinarli.** Un pallino segnala gli elementi già scaduti. Le **bolle** non passano di qui: sono eliminate in modo definitivo.

### Backup
- Ogni **domenica notte** il programma copia tutte le tabelle e conserva le ultime 12.
- **Scarica backup completo**: ne fa uno a mano, con verifica dei conteggi, e lo scarica.
- **Azioni**: **scarica** un backup precedente o **ripristinalo**.
- **Aggiorna elenco backup** ricarica la lista.

## Come si fa

- **Ripristinare un elemento**: Cestino → filtra per tipo → ripristina.
- **Creare un utente**: Utenti e operai → **Nuovo utente** → nome, ruolo.
- **Risolvere un avviso**: Controllo articoli → apri la voce → correggi → spunta.

## Come si modifica

Ruoli e collegamenti utente-operaio si cambiano dalla riga dell'utente. Le varianti si modificano per tipologia.

## Cosa succede se si elimina

Dal Cestino, **eliminare per sempre** non si può annullare. Il **ripristino di un backup sostituisce i dati attuali**.

## Perché è fatto così

- **Solo admin**: sono operazioni che cambiano molto o recuperano dati.
- **Controlli sui lotti**: la contabilità del magazzino si regge sui lotti; se non tornano, i costi sono sbagliati.
- **Backup settimanale**: una rete di sicurezza se qualcosa va storto.

## Problemi e soluzioni

- **Pallino rosso**: apri Controllo articoli e guarda la voce.
- **Un elemento sparito**: cerca nel Cestino, entro 30 giorni.
- **Ripristino backup**: usalo solo in emergenza e con cautela.

## In breve

- Pallino rosso = c'è da controllare.
- Cestino: 30 giorni, solo admin ripristina; le bolle non ci passano.
- Backup settimanale automatico; il ripristino sostituisce i dati.
