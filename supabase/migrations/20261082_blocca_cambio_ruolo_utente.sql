-- Un utente poteva cambiare il proprio ruolo (anche in "admin"): la policy di UPDATE su profiles
-- permette a ciascuno di modificare la propria riga, colonna role compresa.
-- Da ora il ruolo lo cambia solo un admin, oppure il server (service role, trigger di sistema).
-- Il resto del profilo (nome, ecc.) resta modificabile dall'utente come prima.
-- Undo: DROP TRIGGER IF EXISTS protect_profile_role ON public.profiles;
--       DROP FUNCTION IF EXISTS public.protect_profile_role();

CREATE OR REPLACE FUNCTION public.protect_profile_role()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO 'public'
AS $$
BEGIN
    -- Nessun cambio di ruolo: niente da controllare
    IF TG_OP = 'UPDATE' AND NEW.role IS NOT DISTINCT FROM OLD.role THEN
        RETURN NEW;
    END IF;
    -- Un nuovo profilo creato dall'utente stesso parte sempre come "user"
    IF TG_OP = 'INSERT' AND COALESCE(NEW.role, 'user') = 'user' THEN
        RETURN NEW;
    END IF;

    -- Il server (service role) e le funzioni di sistema (es. handle_new_user) possono sempre
    IF current_user NOT IN ('authenticated', 'anon') THEN
        RETURN NEW;
    END IF;

    -- Un admin puo' cambiare i ruoli (auth_role legge il ruolo attuale da profiles)
    IF public.auth_role() = 'admin' THEN
        RETURN NEW;
    END IF;

    RAISE EXCEPTION 'Solo un amministratore puo'' cambiare il ruolo di un utente'
        USING ERRCODE = '42501';
END;
$$;

DROP TRIGGER IF EXISTS protect_profile_role ON public.profiles;
CREATE TRIGGER protect_profile_role
    BEFORE INSERT OR UPDATE ON public.profiles
    FOR EACH ROW EXECUTE FUNCTION public.protect_profile_role();
