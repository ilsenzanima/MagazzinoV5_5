-- Le fatture (importi, fornitori, documenti) erano leggibili da qualsiasi utente collegato, anche con ruolo "user".
-- Da ora le legge solo lo staff (admin e operativo), come per la scrittura (migrazione 20261083).
-- Resta la regola del cestino: le fatture eliminate (deleted_at valorizzato) le vede solo un admin.
-- Effetto: chi ha ruolo "user" non vede piu' le fatture, ne' quelle nell'elenco acquisti (vista purchase_documents,
-- che usa i permessi di chi legge).
-- Undo: DROP POLICY invoices_select ON public.invoices;
--       CREATE POLICY invoices_select ON public.invoices FOR SELECT TO authenticated
--         USING ((deleted_at IS NULL) OR (get_my_role() = 'admin'::text));

DROP POLICY IF EXISTS invoices_select ON public.invoices;

CREATE POLICY invoices_select ON public.invoices
    FOR SELECT TO authenticated
    USING (
        (SELECT public.get_my_role()) IN ('admin', 'operativo')
        AND (deleted_at IS NULL OR (SELECT public.get_my_role()) = 'admin')
    );
