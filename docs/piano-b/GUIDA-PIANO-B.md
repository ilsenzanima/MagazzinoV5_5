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

## Variabili d'ambiente (solo i nomi: i valori li copi da Vercel > Settings > Environment Variables, ambiente Production)
Obbligatorie:
- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY`
- `GUEST_LINK_SECRET` (identico a quello di prima, altrimenti i link già dati agli ospiti smettono di funzionare)
- `CRON_SECRET`
- `GOOGLE_DRIVE_CLIENT_ID`, `GOOGLE_DRIVE_CLIENT_SECRET`, `GOOGLE_DRIVE_REFRESH_TOKEN`, `GOOGLE_DRIVE_FOLDER_ID`
- `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` (notifiche push)
- `NEXT_PUBLIC_SENTRY_DSN` (segnalazione errori)
Facoltative (solo per la migrazione Drive, non servono lunedì): `GOOGLE_DRIVE_REFRESH_TOKEN_NEW`, `GOOGLE_DRIVE_FOLDER_ID_NEW`.
Non servono: `VERCEL_*`, `SENTRY_AUTH_TOKEN` (solo per le mappe del codice).
Importante: le variabili che iniziano con `NEXT_PUBLIC_` vanno messe PRIMA della costruzione del sito (altrimenti restano vuote).
Non incollarle mai in chat: solo nelle pagine di Railway/Render.

## Passi (in ordine)
### A. Prova su indirizzo provvisorio (il dominio fire-block.org NON si tocca)
1. Vai su https://railway.com e accedi con GitHub (nessuna carta richiesta per la prova).
2. **New Project > Deploy from GitHub repo >** scegli `MagazzinoV5_5` (branch `master`, oppure il ramo di questa PR se ancora non unita: serve `railway.json`).
3. Apri il servizio creato > **Variables** > incolla le variabili qui sopra (c'è "Raw Editor" per incollarle in blocco).
4. **Settings > Networking > Generate Domain**: ottieni un indirizzo tipo `xxx.up.railway.app`. Aspetta che il deploy diventi verde (qualche minuto).
5. Apri quell'indirizzo: la pagina di login deve comparire. Il login però non funzionerà finché non fai il passo 6.
6. **Supabase** > Authentication > URL Configuration: in *Redirect URLs* AGGIUNGI `https://xxx.up.railway.app/**` (non togliere gli altri e non cambiare Site URL per ora). Ora prova login e recupero password.
7. **Google Cloud Console** > Credenziali > il client OAuth usato per Drive > *URI di reindirizzamento autorizzati*: AGGIUNGI `https://xxx.up.railway.app/api/admin/drive-oauth/callback`. Serve solo se devi rifare il collegamento a Drive; i caricamenti normali usano il refresh token già nelle variabili.
8. Prova: login, apri un articolo, una bolla, carica una foto, apri un cantiere ospite.

### B. Lavori programmati
9. GitHub > repo > Settings > Secrets and variables > Actions: **Secrets** `APP_URL` (indirizzo provvisorio, senza `/` finale) e `CRON_SECRET` (stesso valore); **Variables** `PIANO_B_ATTIVO` = `true`.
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
