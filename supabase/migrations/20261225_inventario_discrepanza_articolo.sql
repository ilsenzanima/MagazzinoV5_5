-- Conta inventario, passo 6: discrepanza dell'articolo visibile anche agli operativi.
--
-- inventory_item_discrepancy(articolo): ultima conta NON annullata che e' gia in revisione o chiusa, con
--   - la giacenza del sistema alla data della conta (tabella "teoria", normalmente solo admin)
--   - il valore contato (scelta dell'admin; altrimenti l'ultima conta inserita)
-- Solo admin e operativi. Durante la conta alla cieca (in_corso) non restituisce nulla, cosi' la giacenza resta nascosta.
-- Sola lettura: non modifica nulla.
--
-- Undo: DROP FUNCTION public.inventory_item_discrepancy(uuid);

CREATE OR REPLACE FUNCTION public.inventory_item_discrepancy(p_item_id uuid)
RETURNS TABLE (count_name text, reference_date date, status text, system_pieces numeric, counted_pieces numeric)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $$
    SELECT c.name, c.reference_date, c.status::text, t.system_pieces,
           COALESCE(l.final_pieces, (
               SELECT e.counted_pieces FROM public.inventory_count_entries e
               WHERE e.line_id = l.id ORDER BY e.created_at DESC LIMIT 1))
    FROM public.inventory_count_lines l
    JOIN public.inventory_counts c ON c.id = l.count_id
    LEFT JOIN public.inventory_count_theory t ON t.line_id = l.id
    WHERE l.item_id = p_item_id
      AND c.status IN ('in_revisione', 'chiusa')
      AND (SELECT public.get_my_role()) IN ('admin', 'operativo')
    ORDER BY c.created_at DESC
    LIMIT 1;
$$;

REVOKE ALL ON FUNCTION public.inventory_item_discrepancy(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.inventory_item_discrepancy(uuid) TO authenticated;
