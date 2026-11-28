-- Fatture, correzioni presenze, righe SAL e assegnazioni delle fasi si potevano creare, modificare
-- e cancellare da qualunque utente collegato (anche con ruolo "user"): le policy chiedevano solo
-- "auth.uid() IS NOT NULL". Ora la scrittura e' riservata ad admin e operativo, come per
-- job_sal_costs e i documenti. La lettura resta com'era.
-- Undo: ricreare le policy qui sotto con USING / WITH CHECK ((SELECT auth.uid()) IS NOT NULL).

-- invoices
DROP POLICY IF EXISTS invoices_insert ON public.invoices;
DROP POLICY IF EXISTS invoices_update ON public.invoices;
DROP POLICY IF EXISTS invoices_delete ON public.invoices;
CREATE POLICY invoices_insert ON public.invoices FOR INSERT TO authenticated
    WITH CHECK ((SELECT public.get_my_role()) IN ('admin', 'operativo'));
CREATE POLICY invoices_update ON public.invoices FOR UPDATE TO authenticated
    USING ((SELECT public.get_my_role()) IN ('admin', 'operativo'))
    WITH CHECK ((SELECT public.get_my_role()) IN ('admin', 'operativo'));
CREATE POLICY invoices_delete ON public.invoices FOR DELETE TO authenticated
    USING ((SELECT public.get_my_role()) IN ('admin', 'operativo'));

-- attendance_corrections
DROP POLICY IF EXISTS attendance_corrections_insert ON public.attendance_corrections;
DROP POLICY IF EXISTS attendance_corrections_update ON public.attendance_corrections;
DROP POLICY IF EXISTS attendance_corrections_delete ON public.attendance_corrections;
CREATE POLICY attendance_corrections_insert ON public.attendance_corrections FOR INSERT TO authenticated
    WITH CHECK ((SELECT public.get_my_role()) IN ('admin', 'operativo'));
CREATE POLICY attendance_corrections_update ON public.attendance_corrections FOR UPDATE TO authenticated
    USING ((SELECT public.get_my_role()) IN ('admin', 'operativo'))
    WITH CHECK ((SELECT public.get_my_role()) IN ('admin', 'operativo'));
CREATE POLICY attendance_corrections_delete ON public.attendance_corrections FOR DELETE TO authenticated
    USING ((SELECT public.get_my_role()) IN ('admin', 'operativo'));

-- job_sal_items
DROP POLICY IF EXISTS job_sal_items_insert ON public.job_sal_items;
DROP POLICY IF EXISTS job_sal_items_update ON public.job_sal_items;
DROP POLICY IF EXISTS job_sal_items_delete ON public.job_sal_items;
CREATE POLICY job_sal_items_insert ON public.job_sal_items FOR INSERT TO authenticated
    WITH CHECK ((SELECT public.get_my_role()) IN ('admin', 'operativo'));
CREATE POLICY job_sal_items_update ON public.job_sal_items FOR UPDATE TO authenticated
    USING ((SELECT public.get_my_role()) IN ('admin', 'operativo'))
    WITH CHECK ((SELECT public.get_my_role()) IN ('admin', 'operativo'));
CREATE POLICY job_sal_items_delete ON public.job_sal_items FOR DELETE TO authenticated
    USING ((SELECT public.get_my_role()) IN ('admin', 'operativo'));

-- job_task_assignments
DROP POLICY IF EXISTS "Authenticated users can insert job task assignments" ON public.job_task_assignments;
DROP POLICY IF EXISTS "Authenticated users can update job task assignments" ON public.job_task_assignments;
DROP POLICY IF EXISTS "Authenticated users can delete job task assignments" ON public.job_task_assignments;
DROP POLICY IF EXISTS "Staff can insert job task assignments" ON public.job_task_assignments;
DROP POLICY IF EXISTS "Staff can update job task assignments" ON public.job_task_assignments;
DROP POLICY IF EXISTS "Staff can delete job task assignments" ON public.job_task_assignments;
CREATE POLICY "Staff can insert job task assignments" ON public.job_task_assignments FOR INSERT TO authenticated
    WITH CHECK ((SELECT public.get_my_role()) IN ('admin', 'operativo'));
CREATE POLICY "Staff can update job task assignments" ON public.job_task_assignments FOR UPDATE TO authenticated
    USING ((SELECT public.get_my_role()) IN ('admin', 'operativo'))
    WITH CHECK ((SELECT public.get_my_role()) IN ('admin', 'operativo'));
CREATE POLICY "Staff can delete job task assignments" ON public.job_task_assignments FOR DELETE TO authenticated
    USING ((SELECT public.get_my_role()) IN ('admin', 'operativo'));
