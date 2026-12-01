-- Collegamento tra utente (profilo) e operaio: un operaio per utente e un utente per operaio.
-- Serve solo dove la persona e' sia utente del sito sia operaio; i due elenchi restano separati.
-- Se l'operaio viene eliminato, il collegamento si scioglie da solo (ON DELETE SET NULL).
-- Undo: DROP TRIGGER IF EXISTS protect_profile_worker ON public.profiles;
--       DROP FUNCTION IF EXISTS public.protect_profile_worker();
--       ALTER TABLE public.profiles DROP COLUMN IF EXISTS worker_id;

ALTER TABLE public.profiles
    ADD COLUMN IF NOT EXISTS worker_id uuid UNIQUE REFERENCES public.workers(id) ON DELETE SET NULL;

-- Il collegamento lo cambia solo un admin (o il server): ogni utente puo' modificare la propria riga,
-- ma non deve potersi collegare a un operaio a piacere.
CREATE OR REPLACE FUNCTION public.protect_profile_worker()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO 'public'
AS $$
BEGIN
    IF TG_OP = 'UPDATE' AND NEW.worker_id IS NOT DISTINCT FROM OLD.worker_id THEN
        RETURN NEW;
    END IF;
    IF TG_OP = 'INSERT' AND NEW.worker_id IS NULL THEN
        RETURN NEW;
    END IF;
    IF current_user NOT IN ('authenticated', 'anon') THEN
        RETURN NEW;
    END IF;
    IF public.auth_role() = 'admin' THEN
        RETURN NEW;
    END IF;
    RAISE EXCEPTION 'Solo un amministratore puo'' collegare un utente a un operaio'
        USING ERRCODE = '42501';
END;
$$;

DROP TRIGGER IF EXISTS protect_profile_worker ON public.profiles;
CREATE TRIGGER protect_profile_worker
    BEFORE INSERT OR UPDATE ON public.profiles
    FOR EACH ROW EXECUTE FUNCTION public.protect_profile_worker();
