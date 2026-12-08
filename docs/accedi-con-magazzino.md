# "Accedi con Magazzino" (login per altre app, es. il Rilievo)

Il Magazzino fa da "Google" per altre app: l'utente preme **Accedi con Magazzino**, vede la nostra
pagina di consenso (`/oauth/consent`), preme **Autorizza** e torna nell'altra app già riconosciuto.
Usa il server OAuth 2.1 / OpenID Connect di Supabase (gratis in beta su tutti i piani).

## Cosa c'è nel codice

- `src/app/oauth/consent/page.tsx`: pagina di consenso in italiano (Autorizza / Annulla).
- `src/app/api/oauth/authorization/route.ts`: GET, legge i dettagli della richiesta (`supabase.auth.oauth.getAuthorizationDetails`).
- `src/app/api/oauth/decision/route.ts`: POST `{authorization_id, decision: "approve"|"deny"}` (`approveAuthorization` / `denyAuthorization`).
- Login e middleware: se non sei collegato, vieni mandato al login con `?next=` e dopo il login torni alla pagina di consenso. `next` accetta solo percorsi interni (`src/lib/safe-next.ts`).

Nulla cambia per chi usa già il Magazzino finché l'OAuth Server non viene acceso.

## Passi da fare nel pannello Supabase (li fa Alex, una volta)

1. **Authentication → URL Configuration**: controlla che **Site URL** sia l'indirizzo vero del sito (https://fire-block.org).
2. **Authentication → OAuth Server**: accendi l'interruttore e imposta **Authorization Path** = `/oauth/consent`.
3. **Authentication → JWT Signing Keys**: per avere l'ID token (scope `openid`) serve una chiave asimmetrica (RS256/ES256). Se il progetto usa ancora HS256, crea/migra a una chiave asimmetrica.
4. **Authentication → OAuth Apps → Add**: registra "Rilievo" con:
   - nome: Rilievo
   - **Redirect URI**: l'indirizzo di ritorno dell'app rilievo (es. `https://<indirizzo-rilievo>/auth/callback`), deve essere identico a quello usato dall'app
   - tipo: *Confidential* se il rilievo ha un server che custodisce il segreto, *Public* (solo PKCE) se è solo browser
5. Copia **Client ID** e **Client Secret** (il segreto si vede una volta sola) e daglieli al rilievo.

Indirizzi utili (progetto `qbnldeezzcinadkfzams`):

- Autorizzazione: `https://qbnldeezzcinadkfzams.supabase.co/auth/v1/oauth/authorize`
- Token: `https://qbnldeezzcinadkfzams.supabase.co/auth/v1/oauth/token`
- Chiavi: `https://qbnldeezzcinadkfzams.supabase.co/auth/v1/.well-known/jwks.json`
- Scoperta OIDC: `https://qbnldeezzcinadkfzams.supabase.co/auth/v1/.well-known/openid-configuration`

## Lato rilievo (prossimo passo)

Il pulsante manda l'utente all'indirizzo di autorizzazione con `response_type=code`, `client_id`,
`redirect_uri`, `scope=openid email profile`, `state`, `code_challenge` e `code_challenge_method=S256`.
Quando l'utente torna con `?code=...` il rilievo lo scambia con i token dall'indirizzo Token.

## Ruolo dell'utente (opzionale)

Il ruolo (admin / operativo / user) è nella tabella `profiles`. Due modi per darlo al rilievo:

- **Semplice**: il rilievo, con l'access token dell'utente, legge `profiles.role` dalle API Supabase (valgono le regole RLS già attive).
- **Dentro il token** (Custom Access Token Hook): esegui questo SQL nel SQL Editor, poi in
  *Authentication → Hooks* scegli `public.custom_access_token_hook`. Il token avrà il campo `user_role`.
  Non è applicato da questa PR. Da verificare con una prova che il campo compaia anche nei token OAuth.

```sql
create or replace function public.custom_access_token_hook(event jsonb)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  claims jsonb := event->'claims';
  r text;
begin
  select role into r from public.profiles where id = (event->>'user_id')::uuid;
  claims := jsonb_set(claims, '{user_role}', to_jsonb(coalesce(r, 'user')));
  return jsonb_set(event, '{claims}', claims);
end;
$$;

revoke execute on function public.custom_access_token_hook from public, anon, authenticated;
grant execute on function public.custom_access_token_hook to supabase_auth_admin;
```
