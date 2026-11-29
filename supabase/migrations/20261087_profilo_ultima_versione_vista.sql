-- Scheda "Novita'" della dashboard: ricorda per ogni utente l'ultima versione del sito che ha chiuso/letto,
-- cosi' la scheda riappare da sola solo quando esce una versione nuova (e vale su PC e telefono).
-- Solo una colonna di testo, vuota di partenza: non cambia dati ne' permessi. La policy esistente sulla tabella
-- profiles (ognuno modifica solo la propria riga) e il trigger protect_profile_role (blocca solo il ruolo) bastano.
-- Ripetibile senza danni.
-- Undo: ALTER TABLE public.profiles DROP COLUMN IF EXISTS last_seen_version;

ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS last_seen_version text;
