---
title: Articoli e inventario
summary: L'elenco, la scheda articolo, la creazione, la ricerca e i controlli
---

# Articoli e inventario

Menu: **Inventario** (titolo della pagina: «Gestione Inventario»).

## L'elenco degli articoli

In alto ci sono due schede: **Materiali** e **Attrezzature**. Le attrezzature (trapani, scale, ecc.) hanno colonne diverse dai materiali e non generano avvisi di scorta.

### Le colonne dei materiali

- **Codice**, **Nome**, **Modello / variante**, **Marca**, **Tipologia**.
- **Magazzino**: se esiste più di un magazzino, qui scegli di quale vedere la giacenza.
- **Giacenza**: la quantità. Il filtro in testata permette di vedere **Da riordinare** (sotto la scorta minima) o **Esauriti**.
- **Scorta minima**: si modifica con un clic sul numero. Sotto questa soglia l'articolo risulta "da riordinare" e compare tra gli avvisi.
- L'icona 🚚 con un numero indica quanta merce di quell'articolo è caricata sui **furgoni** ma non ancora su una nota.
- Un avviso compare se **non c'è nessuna quantità registrata negli acquisti** per l'articolo.

Cliccando sulle intestazioni si **ordina** l'elenco. Le colonne Marca e Tipologia hanno un filtro con ricerca a scrittura.

### Le colonne delle attrezzature

**Acquistate**, **Disponibili**, **Posizione** (dove si trova) e **Prossima verifica** (data del prossimo controllo). Questi campi si modificano direttamente nella cella, se hai i permessi.

### I pulsanti

- **Aggiungi articolo** (admin e operativo): apre la creazione guidata.
- **Elenchi: marche, tipologie, unità, magazzini**: per gestire queste liste (vedi sotto).
- **Scansiona Barcode/QR**: usa la fotocamera per cercare un articolo dal suo codice.
- **Azzera filtri** quando ne hai attivi.
- Menu **Azioni** su ogni riga: **Aggiungi alias** (vedi più avanti).

## Cercare bene

La ricerca è tollerante:

- le parole possono stare in **qualsiasi ordine**;
- gli **accenti** non contano;
- un **piccolo errore di battitura** non blocca la ricerca (es. «catongeso» trova «cartongesso»);
- `*` vale «qualsiasi testo» (es. `vite*cartong*`) e `?` vale una sola lettera.

Vale in tutti gli elenchi di articoli: inventario, scelta del materiale nei movimenti e negli acquisti, ecc. Il campo di ricerca guarda nome, codice, marca, variante **e gli alias**.

## La scheda articolo

Si apre cliccando una riga.

### Dati e foto

- Nome, variante, marca, tipologia, unità di misura, codice, descrizione, **scorta minima**, **coefficiente**, **quantità per confezione**.
- **Foto**: si carica e si ritaglia (**Ritaglia foto articolo**).
- **Aggiungi codice fornitore**: puoi associare uno o più codici che il fornitore usa per quell'articolo.
- **QR**: genera il codice da stampare per scansionare l'articolo.
- Stato: **Disponibile**, **Basse scorte**, **Esaurito**.

### Modificare, copiare, eliminare

- **Modifica**: cambia i dati.
- **Crea variante da questo articolo**: copia l'articolo e ti chiede solo ciò che cambia (misura, colore...). Utile per non ricompilare tutto.
- **Elimina** (solo admin): l'articolo va nel Cestino.
- Se mentre scrivi nome e variante ne esiste uno simile, compare l'**avviso doppioni**.

### Verifica Inventario (reale)

Per admin e operativi: inserisci la **quantità fisica** contata a scaffale e salvala. **Resetta verifica** la cancella. Non cambia la giacenza del programma: serve a confrontare ciò che c'è con ciò che il programma dice.

### Altri nomi (alias)

Elenco dei nomi alternativi con cui l'articolo è conosciuto («viti nere»). Si aggiungono dal pulsante **+** in basso → **Aggiungi alias**, oppure da **Azioni** nell'elenco. Si salvano subito (senza premere Modifica) e la ricerca li trova. Massimo 30 per articolo; solo admin e operativi.

### Lotti, storico, statistiche

Tre schede:

- **Lotti**: da quali acquisti arriva la merce rimasta, con quantità, prezzo e fornitore. Lo stock segue il **FIFO**. Se una quantità non è agganciata a nessun lotto la puoi riassegnare da qui. Un lotto con reso al fornitore è segnato.
- **Storico movimenti**: ogni riga è una bolla in cui l'articolo compare. **Carico** ed **Entrata** aumentano lo stock; **Scarico**, **Uscita**, **Vendita** e **Reso al fornitore** lo diminuiscono. Un movimento **Fittizio** pareggia i conti senza spostare merce vera.
- **Statistiche**: andamento e consumi nel tempo.

## Creare un articolo nuovo

Prima di creare, **cerca**: spesso esiste già.

La creazione è una **procedura guidata a passi** (Stepper). Si parte dal nome e dalla variante: puoi **partire da un articolo esistente** (per fare una variante) oppure da zero. Poi chiede, in ordine, descrizione, foto, codice del fornitore, marca, tipologia, unità di misura, scorta minima, coefficiente e quantità per confezione. Per le tipologie che hanno una **scheda varianti** (ad esempio le porte) chiede i campi della variante: misure, scelte e testo. In alternativa puoi scrivere la variante a mano.

Durante la creazione il programma controlla i **doppioni** e te lo segnala.

Un articolo appena creato resta **in attesa di verifica**: un admin lo controlla e lo spunta (vedi *Strumenti admin*). Finché non è verificato non genera avvisi di «esaurito».

### Coefficiente e quantità per confezione

- Il **coefficiente** dice quante unità di misura (metri, chili, ...) ci sono in **un pezzo** dell'articolo. Se l'articolo si conta a pezzi vale 1. Per le tipologie con scheda varianti il programma lo propone dalle misure, finché non lo cambi a mano.
- La **quantità per confezione** dice quanti pezzi, metri o chili ci sono di solito in una confezione, nell'unità dell'articolo. Nei movimenti permette di scrivere «2 scatole + 3 pezzi».

Se il coefficiente è sbagliato, prezzi e quantità dei lotti non tornano: per questo l'admin lo controlla alla verifica.

## Elenchi: marche, tipologie, unità, magazzini

Dal pulsante **Elenchi** (admin e operativo):

- **Marche**, **Tipologie**, **Unità di misura**: elenchi semplici con nome; si aggiunge, si rinomina, si elimina.
- **Magazzini**: i magazzini/sedi dove si tiene la merce.
- **Quantità confezioni** (solo admin): per ogni articolo quanti pezzi, metri o chili ci sono di norma in una confezione. Si salva uscendo dal campo o premendo Invio. Serve al *Controllo acquisti* per segnalare prezzi o quantità che non tornano.

## Giacenze per magazzino

La merce è sempre in un magazzino preciso. L'elenco si può filtrare per magazzino. Anche la sede legale può avere merce in giacenza.

## Perché tanta attenzione ai doppioni

Se lo stesso articolo esiste due volte, la merce si divide in due schede, i prezzi non tornano e le scorte sembrano finite quando non lo sono. Per questo ci sono l'avviso in creazione, gli alias e la ricerca tollerante. Due articoli simili con **misure diverse** sono però articoli diversi.

## In breve

- Cerca prima di creare; usa gli alias.
- La scheda ha lotti, storico e statistiche.
- Il nuovo articolo va verificato da un admin.
- Quantità e prezzi cambiano solo con documenti.
