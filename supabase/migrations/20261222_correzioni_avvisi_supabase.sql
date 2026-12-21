-- Correzioni agli avvisi del controllo Supabase (21/12/2026).
-- Nessuna logica dell'app cambia: restringe chi può chiamare alcune funzioni
-- e rende più veloci alcune regole di accesso (RLS).
-- Sicura da rilanciare più volte. I blocchi con to_regclass/to_regprocedure
-- saltano da soli gli oggetti che non esistono ancora (es. inventario collaborativo, PR 64).

-- 1) Funzioni "SECURITY DEFINER": non richiamabili da chi non è loggato.
--    collega/scollega e start_inventory_count controllano già dentro che l'utente sia admin.
DO $$
BEGIN
  IF to_regprocedure('public.collega_articoli(uuid, uuid[])') IS NOT NULL THEN
    REVOKE EXECUTE ON FUNCTION public.collega_articoli(uuid, uuid[]) FROM PUBLIC, anon;
    GRANT EXECUTE ON FUNCTION public.collega_articoli(uuid, uuid[]) TO authenticated;
  END IF;
  IF to_regprocedure('public.scollega_articolo(uuid)') IS NOT NULL THEN
    REVOKE EXECUTE ON FUNCTION public.scollega_articolo(uuid) FROM PUBLIC, anon;
    GRANT EXECUTE ON FUNCTION public.scollega_articolo(uuid) TO authenticated;
  END IF;
  IF to_regprocedure('public.start_inventory_count(text, date, text)') IS NOT NULL THEN
    REVOKE EXECUTE ON FUNCTION public.start_inventory_count(text, date, text) FROM PUBLIC, anon;
    GRANT EXECUTE ON FUNCTION public.start_inventory_count(text, date, text) TO authenticated;
  END IF;
  -- Funzioni "trigger": scattano da sole, nessuno deve poterle chiamare a mano.
  IF to_regprocedure('public.inventory_entry_prepare()') IS NOT NULL THEN
    REVOKE EXECUTE ON FUNCTION public.inventory_entry_prepare() FROM PUBLIC, anon, authenticated;
  END IF;
  IF to_regprocedure('public.inventory_entry_mark_line()') IS NOT NULL THEN
    REVOKE EXECUTE ON FUNCTION public.inventory_entry_mark_line() FROM PUBLIC, anon, authenticated;
  END IF;
END $$;

-- 2) item_links_log: auth.uid() calcolato una volta sola invece che per ogni riga.
DO $$
BEGIN
  IF to_regclass('public.item_links_log') IS NOT NULL THEN
    DROP POLICY IF EXISTS item_links_log_select_staff ON public.item_links_log;
    CREATE POLICY item_links_log_select_staff ON public.item_links_log FOR SELECT TO authenticated
      USING (EXISTS (
        SELECT 1 FROM public.profiles p
        WHERE p.id = (SELECT auth.uid()) AND p.role = ANY (ARRAY['admin','operativo'])
      ));
  END IF;
END $$;

-- 3) Inventario: la regola "admin scrive" (ALL) si sovrapponeva a "tutti leggono" in SELECT.
--    Si divide in INSERT / UPDATE / DELETE: stessi permessi di prima, una regola in meno da valutare.
DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['inventory_counts', 'inventory_count_lines'] LOOP
    IF to_regclass('public.' || t) IS NOT NULL THEN
      EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', t || '_admin_write', t);
      EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', t || '_admin_insert', t);
      EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', t || '_admin_update', t);
      EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', t || '_admin_delete', t);
      EXECUTE format('CREATE POLICY %I ON public.%I FOR INSERT TO authenticated WITH CHECK ((SELECT public.get_my_role()) = ''admin'')', t || '_admin_insert', t);
      EXECUTE format('CREATE POLICY %I ON public.%I FOR UPDATE TO authenticated USING ((SELECT public.get_my_role()) = ''admin'') WITH CHECK ((SELECT public.get_my_role()) = ''admin'')', t || '_admin_update', t);
      EXECUTE format('CREATE POLICY %I ON public.%I FOR DELETE TO authenticated USING ((SELECT public.get_my_role()) = ''admin'')', t || '_admin_delete', t);
    END IF;
  END LOOP;
END $$;

-- 4) feedback_notes: le due regole di UPDATE (admin / autore) diventano una sola con "oppure".
DO $$
BEGIN
  IF to_regclass('public.feedback_notes') IS NOT NULL THEN
    DROP POLICY IF EXISTS feedback_notes_update_admin ON public.feedback_notes;
    DROP POLICY IF EXISTS feedback_notes_update_author ON public.feedback_notes;
    DROP POLICY IF EXISTS feedback_notes_update ON public.feedback_notes;
    CREATE POLICY feedback_notes_update ON public.feedback_notes FOR UPDATE TO authenticated
      USING (
        (SELECT public.get_my_role()) = 'admin'
        OR (author_id = (SELECT auth.uid()) AND status = 'nuova')
      )
      WITH CHECK (
        (SELECT public.get_my_role()) = 'admin'
        OR (author_id = (SELECT auth.uid()) AND status = 'nuova')
      );
  END IF;
END $$;
