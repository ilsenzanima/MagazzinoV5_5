# Magazzino V5.5

Gestionale interno per **OPI Fire Safe** — magazzino, acquisti, movimentazione merce, commesse e presenze.

## Stack

- **Frontend**: Next.js 16 (App Router, Turbopack) + React 19 + TypeScript
- **UI**: Tailwind CSS v4 + shadcn/ui + Radix UI
- **Backend / DB**: Supabase (PostgreSQL 17, Auth, Storage, Realtime)
- **Deploy**: Vercel → [fire-block.org](https://www.fire-block.org)

## Funzionalità principali

| Modulo | Descrizione |
|---|---|
| **Acquisti** | Gestione bolle di acquisto con FIFO automatico |
| **Movimentazione** | Bolle di entrata / uscita / vendita / eccedenze |
| **Magazzino** | Inventario articoli con lotti e disponibilità |
| **Commesse** | Gestione cantieri con associazione movimenti e acquisti |
| **Fornitori / Clienti** | Anagrafica con storico acquisti |
| **Presenze** | Registro presenze operai con richieste ferie/permessi |
| **Corsi e visite mediche** | Scadenzari con alert dashboard |
| **Report** | Export PDF bolle, inventario, presenze |
| **PWA** | Installabile su mobile/desktop |

## Guida per gli utenti

I testi della guida (come e' pensato il programma e come si usa ogni funzione) sono in `docs/guida/*.md`, un file per argomento, in italiano semplice. Nel sito si leggono alla pagina **Guida** (menu del tuo nome). Per aggiornarla basta modificare il file giusto: l'ordine segue il numero all'inizio del nome. Niente nomi di clienti o fornitori, chiavi o ID: la repo e' pubblica.

## Setup locale

### Prerequisiti

- Node.js 20+
- Account Supabase con progetto attivo

### Installazione

```bash
git clone https://github.com/ilsenzanima/MagazzinoV5_5.git
cd MagazzinoV5_5
npm install
```

### Variabili d'ambiente

Crea un file `.env.local` nella root. Qui ci sono solo i **nomi**: i valori restano in Vercel (Settings → Environment Variables) e non vanno mai committati.

| Variabile | A cosa serve | Obbligatoria |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Collegamento a Supabase dal browser e dal server | Si |
| `SUPABASE_SERVICE_ROLE_KEY` | Operazioni server con permessi elevati (mai nel browser) | Si |
| `GOOGLE_DRIVE_CLIENT_ID`, `GOOGLE_DRIVE_CLIENT_SECRET`, `GOOGLE_DRIVE_REFRESH_TOKEN`, `GOOGLE_DRIVE_FOLDER_ID` | Archivio documenti su Google Drive (cartella radice) | Si |
| `GUEST_LINK_SECRET` | Firma dei link a scadenza del portale ospiti; se manca si usa `SUPABASE_SERVICE_ROLE_KEY` | Consigliata |
| `NEXT_PUBLIC_SENTRY_DSN` | Segnalazione errori a Sentry (senza, Sentry e' spento) | Consigliata |
| `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` | Notifiche push | Per le notifiche |
| `CRON_SECRET` | Protegge la chiamata giornaliera `/api/cron/agenda-push` | Si in produzione |

### Avvio

```bash
npm run dev
```

Apri [http://localhost:3000](http://localhost:3000).

## Test

```bash
npm test                  # unit test (tutti verdi su master)
npm run test:integration  # integration test
npm run test:coverage     # coverage
```

## Sicurezza e permessi

- **Ruoli** (tabella `profiles`): `admin`, `operativo`, `user`. Solo un admin puo' cambiare un ruolo (trigger `protect_profile_role`).
- **Scrittura** su documenti, fatture, presenze, SAL e assegnazioni: solo `admin` e `operativo` (regole RLS del database e `requireStaff()` nelle API). Le **fatture** sono leggibili solo dallo staff.
- **Portale ospiti** (`/cantiere-ospite`): accesso con codice; i file di Google Drive restano privati e arrivano dal nostro proxy `/api/guest/drive-image` con link firmati che scadono dopo 2 ore (`src/lib/guest-drive-link.ts`).
- **Manutenzione Drive**: `/api/admin/drive-unshare` (solo admin) elenca (`GET`) o toglie (`POST`) la condivisione "chiunque abbia il link" dai file dell'app.
- **Password**: minimo 10 caratteri (`src/lib/password-policy.ts`, da tenere uguale a *Authentication → Sign In / Providers → Email* su Supabase).
- **Collegamento Google Drive** (`/api/admin/drive-oauth/start`): solo admin, con parametro OAuth `state`.
- **Migrazioni SQL**: il merge non cambia il database di produzione; il SQL si esegue a mano nel SQL Editor di Supabase.

## Deploy

Il deploy avviene automaticamente su Vercel ad ogni push su `master`.

### Configurazione Supabase (obbligatoria per produzione)

In **Authentication → URL Configuration** del dashboard Supabase:
- **Site URL**: `https://www.fire-block.org`
- **Redirect URLs**: `https://www.fire-block.org/auth/callback`

## Struttura progetto

```
src/
├── app/              # Route Next.js (App Router)
│   ├── auth/         # Callback, reset password, forgot password
│   ├── purchases/    # Acquisti
│   ├── movements/    # Movimentazione
│   ├── inventory/    # Magazzino
│   ├── jobs/         # Commesse
│   ├── workers/      # Operai
│   ├── attendance/   # Presenze
│   └── settings/     # Impostazioni (admin, profilo, backup)
├── components/       # Componenti React riutilizzabili
├── lib/
│   ├── api.ts        # Re-export API pubbliche
│   ├── services/     # Logica accesso dati (Supabase)
│   ├── supabase/     # Client/server/middleware Supabase
│   └── pdf/          # Generatori PDF (jsPDF)
└── hooks/            # Custom React hooks
supabase/
└── migrations/       # Migrazioni SQL
```
