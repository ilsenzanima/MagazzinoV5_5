# Piano B: far girare Magazzino fuori da Vercel (temporaneo)

Scritta il 27/12/2026. Il codice dell'app NON cambia: è un normale sito Next.js che parte con `npm start`.
Si può tornare su Vercel quando vuoi: basta riportare il dominio lì.

## Scelta consigliata
1. **Railway (prova gratuita)** - scelta principale: 5 dollari di credito per 30 giorni, senza carta, 1 GB di memoria, il sito non si addormenta.
   Poi serve il piano a pagamento (circa 5 $/mese): serve una carta, quindi per un mese è un "ponte".
2. **Render (piano gratuito)** - riserva se Railway non parte: gratis, ma 512 MB di memoria, si addormenta dopo 15 minuti senza visite (prima visita ~1 minuto di attesa) e la costruzione del sito può fallire per poca memoria.

Scartati: Fly.io (non ha più un piano gratuito per nuovi account), Cloudflare/Netlify (richiedono adattamenti: non è "senza toccare nulla").
Limiti verificati sulle pagine ufficiali il 27/12/2026: [Railway free trial](https://docs.railway.com/reference/pricing/free-trial), [Render free](https://render.com/docs/free).

## Cosa NON cambia / cosa serve cambiare
- Database, login e foto restano su **Supabase** (nessuno spostamento di dati). Google Drive resta com'è.
- Il codice non usa servizi specifici di Vercel (solo `maxDuration` dei percorsi lunghi, che altrove viene ignorato: nessun limite di tempo).
- I 2 lavori programmati di `vercel.json` (agenda-push 06:00 e feedback-cleanup 02:30) li rifa **GitHub Actions** (file `.github/workflows/cron-piano-b.yml`).
- Da aggiornare a mano: indirizzi di ritorno in Supabase Auth e in Google Cloud (passi 6 e 7).

## Variabili d'ambiente (solo i nomi: i valori non vanno mai scritti in chat, solo nelle pagine di Railway/Render)
Su Vercel ne vedi 12: sono quelle giuste. La prima versione della guida ne elencava una in più (`GUEST_LINK_SECRET`) che **non esiste** nel tuo Vercel e non serve: il sito, se manca, usa al suo posto la chiave `SUPABASE_SERVICE_ROLE_KEY`. Basta quindi copiare la stessa chiave e i link già dati agli ospiti continuano a funzionare.

| Variabile | Serve? | Dove trovi il valore |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Sì | Vercel (occhio, si rivela) oppure Supabase > Project Settings > API |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Sì | Vercel (occhio) oppure Supabase > Project Settings > API Keys, scheda "Legacy" (`anon`) |
| `SUPABASE_SERVICE_ROLE_KEY` | Sì | Vercel ha il lucchetto (non si rivela). Supabase > Project Settings > API Keys, scheda "Legacy" (`service_role`) > Reveal. Va copiata uguale |
| `GOOGLE_DRIVE_CLIENT_ID` | Sì (Drive) | Lucchetto su Vercel. Google Cloud Console > API e servizi > Credenziali > il client OAuth > ID client. Oppure il file `.env.local` sul PC |
| `GOOGLE_DRIVE_CLIENT_SECRET` | Sì (Drive) | Lucchetto. Stesso client OAuth su Google Cloud: se il segreto non si vede più, "Aggiungi segreto" ne crea uno nuovo (vale solo per Railway/Render, Vercel continua col vecchio) |
| `GOOGLE_DRIVE_REFRESH_TOKEN` | Sì (Drive) | Lucchetto. Cerca in `.env.local` sul PC. Se non lo trovi: vedi "Rigenerare il token di Drive" qui sotto |
| `GOOGLE_DRIVE_FOLDER_ID` | Sì (Drive) | Lucchetto. È il pezzo finale dell'indirizzo della cartella radice su Google Drive: `drive.google.com/drive/folders/QUESTO` |
| `CRON_SECRET` | Solo per i lavori programmati (riepilogo delle 6 e pulizia) | Vercel (occhio). Se non lo trovi inventane uno lungo e casuale: basta che sia uguale su Railway e nei Secrets di GitHub |
| `NEXT_PUBLIC_VAPID_PUBLIC_KEY` | Solo per le notifiche push | Vercel (occhio) |
| `VAPID_PRIVATE_KEY` | Solo per le notifiche push | Vercel (occhio) o `.env.local`. Se persa: `npx web-push generate-vapid-keys` crea la coppia nuova (pubblica e privata insieme) ma ognuno dovrà riattivare le notifiche |
| `VAPID_SUBJECT` | No | Vercel (occhio). Se manca usa un indirizzo di ripiego |
| `NEXT_PUBLIC_SENTRY_DSN` | No (solo segnalazione errori) | Vercel (occhio) |
| `PUBLIC_BASE_URL` | No (ripiego manuale) | Solo se i ritorni di login/Drive puntano all'indirizzo sbagliato: indirizzo pubblico del sito, es. `https://magazzinov55-production.up.railway.app`, senza `/` finale |
| `GUEST_LINK_SECRET` | No: non esiste da te | Non crearla (ripiego automatico sulla chiave service role) |

Se mancano le variabili Supabase o Drive il sito non funziona; se mancano push, cron e Sentry il sito funziona lo stesso, senza quelle funzioni.
Non servono: variabili `VERCEL_*`, `SENTRY_AUTH_TOKEN`, `GOOGLE_DRIVE_*_NEW` (solo per una migrazione Drive già conclusa o non necessaria).
Le variabili che iniziano con `NEXT_PUBLIC_` vanno messe PRIMA della costruzione del sito, altrimenti restano vuote.

**Lucchetto e occhio su Vercel:** con l'occhio puoi rivelare il valore. Il lucchetto (Sensitive) significa che dopo la creazione Vercel non lo mostra più: va recuperato dalla fonte originale (tabella sopra).
**"Needs Attention"** su `CRON_SECRET` e `VAPID_PRIVATE_KEY`: è un avviso di Vercel che dice che sono segrete ma non marcate come Sensitive. Non influisce sul funzionamento e non conta per il piano B. Non serve toccarle.

### Rigenerare il token di Drive (solo se non trovi `GOOGLE_DRIVE_REFRESH_TOKEN`)
Serve il sito acceso su un indirizzo con il passo A7 fatto (indirizzo di ritorno registrato su Google). Quindi prima metti su Railway tutte le altre variabili, **senza** il refresh token, e fai partire il sito.
1. Accedi al sito provvisorio come admin e apri `https://xxx.up.railway.app/api/admin/drive-oauth/start`.
2. Scegli l'account Google proprietario della cartella e accetta.
3. La pagina mostra il nuovo token: copialo in Railway come `GOOGLE_DRIVE_REFRESH_TOKEN` e riavvia.
4. Se dice "Nessun refresh_token", vai su myaccount.google.com/permissions, revoca l'accesso dell'app e riprova.
Il token vecchio su Vercel resta valido finché non lo revochi.

## Passi (in ordine)
### A. Prova su indirizzo provvisorio (il dominio fire-block.org NON si tocca)
1. Vai su https://railway.com e accedi con GitHub (nessuna carta richiesta per la prova).
2. **New Project > Deploy from GitHub repo >** scegli `MagazzinoV5_5` (branch `master`, oppure il ramo di questa PR se ancora non unita: serve `railway.json`).
3. Apri il servizio creato > **Variables** > incolla le variabili della tabella (tutte tranne, se non l'hai trovato, il refresh token) (c'è "Raw Editor" per incollarle in blocco).
4. **Settings > Networking > Generate Domain**: ottieni un indirizzo tipo `xxx.up.railway.app`. Aspetta che il deploy diventi verde (qualche minuto).
5. Apri quell'indirizzo: la pagina di login deve comparire. Il login però non funzionerà finché non fai il passo 6.
6. **Supabase** > Authentication > URL Configuration: in *Redirect URLs* AGGIUNGI `https://xxx.up.railway.app/**` (non togliere gli altri e non cambiare Site URL per ora). Ora prova login e recupero password.
7. **Google Cloud Console** > Credenziali > il client OAuth usato per Drive > *URI di reindirizzamento autorizzati*: AGGIUNGI `https://xxx.up.railway.app/api/admin/drive-oauth/callback`. Serve solo se devi rifare il collegamento a Drive; i caricamenti normali usano il refresh token già nelle variabili.
8. Prova: login, apri un articolo, una bolla, carica una foto, apri un cantiere ospite.

### B. Lavori programmati
9. GitHub > repo > Settings > Secrets and variables > Actions: **Secret** `CRON_SECRET` (stesso valore del sito); **Variable** `PIANO_B_ATTIVO` = `true`. L'indirizzo usato è `https://www.fire-block.org`; per provare su un altro indirizzo metti la Variable `APP_URL`. Quando si torna su Vercel: `PIANO_B_ATTIVO` = `false`, per non far partire i cron due volte.
10. Actions > "Cron piano B" > Run workflow: deve diventare verde.

### C. Dominio fire-block.org (solo quando la prova è ok)
11. Railway > Settings > Networking > Custom Domain > `fire-block.org`: ti mostra un record (CNAME) da impostare.
12. Dove gestisci il DNS del dominio (se è su Vercel: Vercel > Domains > fire-block.org): togli il collegamento al progetto Vercel e metti il record di Railway. Se Vercel è bloccato e non riesci, dimmelo: si può spostare il DNS dal registrar.
13. Dopo qualche minuto: Supabase Authentication > Site URL deve restare `https://fire-block.org`; aggiorna `APP_URL` in GitHub se vuoi usare il dominio.
14. Per tornare su Vercel: rimetti il record del dominio verso Vercel.

### Se Railway non parte: Render
Render > New > Blueprint > repo (legge `render.yaml`) > incolla le variabili > Deploy. Se la costruzione finisce con "out of memory" è il limite di 512 MB: serve il piano da 7 $/mese.

## Rischi da sapere
- Il database non si sposta, quindi i dati sono al sicuro. Vercel resta in pausa fino al 25/01/2027 (salvo supporto).
- Dopo 30 giorni Railway si ferma senza carta valida: pianifica il ritorno su Vercel o altra carta prima.
- I cron di GitHub possono ritardare di qualche minuto; l'orario è UTC (come su Vercel).
