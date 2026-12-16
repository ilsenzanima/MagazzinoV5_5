-- Collegamento articoli ("Uno per tutti e tutti per uno").
-- Un articolo "principale" assorbe uno o più "cloni" (stesso materiale con un altro nome):
--  * le righe dei cloni (acquisti, bolle, movimenti, note di carico, furgoni, commesse, codici fornitore, analisi costi,
--    conformità...) passano all'id del principale; nulla viene cancellato e ogni spostamento è nel registro item_links_log
--  * giacenza e pezzi del clone si sommano al principale; il clone resta nella tabella, nascosto (deleted_at + linked_to)
--  * il nome del clone (e i suoi alias) diventano alias del principale, così la ricerca lo trova
--  * scollega_articolo riporta tutto com'era (righe nel registro) e il clone torna visibile
-- Solo admin. Le due funzioni fanno tutto in una volta sola: o va a buon fine tutto o niente.

ALTER TABLE public.inventory
  ADD COLUMN IF NOT EXISTS linked_to uuid REFERENCES public.inventory(id),
  ADD COLUMN IF NOT EXISTS linked_aliases text[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS linked_at timestamptz,
  ADD COLUMN IF NOT EXISTS linked_by_name text;

CREATE INDEX IF NOT EXISTS inventory_linked_to_idx ON public.inventory (linked_to) WHERE linked_to IS NOT NULL;

CREATE TABLE IF NOT EXISTS public.item_links_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  clone_id uuid NOT NULL,
  principal_id uuid NOT NULL,
  tabella text NOT NULL,
  row_id uuid,
  dettaglio jsonb,
  moved_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS item_links_log_clone_idx ON public.item_links_log (clone_id);
ALTER TABLE public.item_links_log ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS item_links_log_select_staff ON public.item_links_log;
CREATE POLICY item_links_log_select_staff ON public.item_links_log FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','operativo')));

-- Collega i cloni al principale
CREATE OR REPLACE FUNCTION public.collega_articoli(p_principal uuid, p_clones uuid[])
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $$
DECLARE
  v_name text;
  c uuid;
  g uuid;
  cl public.inventory%ROWTYPE;
  pr public.inventory%ROWTYPE;
  r record;
  t record;
  v_label text;
  v_added text[];
  v_all text[];
  v_count int := 0;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin') THEN
    RAISE EXCEPTION 'Solo gli amministratori possono collegare gli articoli';
  END IF;
  SELECT COALESCE(full_name, email) INTO v_name FROM profiles WHERE id = auth.uid();

  SELECT * INTO pr FROM inventory WHERE id = p_principal FOR UPDATE;
  IF NOT FOUND OR pr.deleted_at IS NOT NULL OR pr.linked_to IS NOT NULL THEN
    RAISE EXCEPTION 'L''articolo principale non è valido (eliminato o già collegato a un altro)';
  END IF;
  IF p_clones IS NULL OR cardinality(p_clones) = 0 THEN RAISE EXCEPTION 'Scegli almeno un articolo da collegare'; END IF;

  FOREACH c IN ARRAY p_clones LOOP
    IF c = p_principal THEN RAISE EXCEPTION 'Un articolo non può essere collegato a sé stesso'; END IF;
    SELECT * INTO cl FROM inventory WHERE id = c FOR UPDATE;
    IF NOT FOUND OR cl.deleted_at IS NOT NULL OR cl.linked_to IS NOT NULL THEN
      RAISE EXCEPTION 'Articolo non collegabile (eliminato o già collegato): %', c;
    END IF;

    -- Se il clone ha già dei suoi cloni, passano sotto il nuovo principale (un solo livello)
    FOR g IN SELECT id FROM inventory WHERE linked_to = c LOOP
      UPDATE inventory SET linked_to = p_principal WHERE id = g;
      UPDATE item_links_log SET principal_id = p_principal WHERE principal_id = c AND clone_id = g;
    END LOOP;

    -- Tabelle semplici: si sposta la riga, salvo i conflitti di unicità (quelle righe restano sul clone)
    FOR t IN SELECT * FROM (VALUES
      ('purchase_items','item_id'), ('delivery_note_items','inventory_id'), ('movements','item_id'),
      ('load_note_items','inventory_id'), ('inventory_supplier_codes','inventory_id'),
      ('job_cost_analysis_rows','item_id'), ('proposal_cost_analysis_rows','item_id')
    ) AS x(tab, col) LOOP
      EXECUTE format('INSERT INTO item_links_log (clone_id, principal_id, tabella, row_id) SELECT %L, %L, %L, id FROM %I WHERE %I = %L',
                     c, p_principal, t.tab, t.tab, t.col, c);
      EXECUTE format('UPDATE %I SET %I = %L WHERE %I = %L', t.tab, t.col, p_principal, t.col, c);
    END LOOP;

    -- Tabelle con vincolo di unicità: si sposta solo se il principale non ha già una riga uguale
    INSERT INTO item_links_log (clone_id, principal_id, tabella, row_id)
      SELECT c, p_principal, 'fictitious_item_prices', f.id FROM fictitious_item_prices f
      WHERE f.item_id = c AND NOT EXISTS (SELECT 1 FROM fictitious_item_prices o WHERE o.job_id = f.job_id AND o.item_id = p_principal);
    UPDATE fictitious_item_prices f SET item_id = p_principal
      WHERE f.item_id = c AND NOT EXISTS (SELECT 1 FROM fictitious_item_prices o WHERE o.job_id = f.job_id AND o.item_id = p_principal);

    INSERT INTO item_links_log (clone_id, principal_id, tabella, row_id)
      SELECT c, p_principal, 'item_compliance_associations', a.id FROM item_compliance_associations a
      WHERE a.item_id = c AND (a.deleted_at IS NOT NULL OR NOT EXISTS (
        SELECT 1 FROM item_compliance_associations o WHERE o.item_id = p_principal AND o.compliance_document_id = a.compliance_document_id AND o.deleted_at IS NULL));
    UPDATE item_compliance_associations a SET item_id = p_principal
      WHERE a.item_id = c AND (a.deleted_at IS NOT NULL OR NOT EXISTS (
        SELECT 1 FROM item_compliance_associations o WHERE o.item_id = p_principal AND o.compliance_document_id = a.compliance_document_id AND o.deleted_at IS NULL));

    INSERT INTO item_links_log (clone_id, principal_id, tabella, row_id)
      SELECT c, p_principal, 'job_sal_items', s.id FROM job_sal_items s
      WHERE s.item_id = c AND NOT EXISTS (SELECT 1 FROM job_sal_items o WHERE o.job_id = s.job_id AND o.sal_name = s.sal_name AND o.item_type = s.item_type AND o.item_id = p_principal);
    UPDATE job_sal_items s SET item_id = p_principal
      WHERE s.item_id = c AND NOT EXISTS (SELECT 1 FROM job_sal_items o WHERE o.job_id = s.job_id AND o.sal_name = s.sal_name AND o.item_type = s.item_type AND o.item_id = p_principal);

    -- Commesse: se la commessa ha già il principale le quantità si sommano (la riga completa è nel registro)
    FOR r IN SELECT * FROM job_inventory WHERE item_id = c LOOP
      INSERT INTO item_links_log (clone_id, principal_id, tabella, row_id, dettaglio) VALUES (c, p_principal, 'job_inventory', r.id, to_jsonb(r));
      IF EXISTS (SELECT 1 FROM job_inventory WHERE job_id = r.job_id AND item_id = p_principal) THEN
        UPDATE job_inventory SET quantity = quantity + r.quantity, pieces = pieces + COALESCE(r.pieces,0), updated_at = now()
          WHERE job_id = r.job_id AND item_id = p_principal;
        DELETE FROM job_inventory WHERE id = r.id;
      ELSE
        UPDATE job_inventory SET item_id = p_principal WHERE id = r.id;
      END IF;
    END LOOP;

    -- Le bolle spostate fanno creare ai trigger righe commessa a zero sul principale: si tolgono
    DELETE FROM job_inventory WHERE item_id = p_principal AND quantity = 0 AND COALESCE(pieces,0) = 0 AND created_at >= now();

    -- Furgoni: stessa logica
    FOR r IN SELECT * FROM van_items WHERE inventory_id = c LOOP
      INSERT INTO item_links_log (clone_id, principal_id, tabella, row_id, dettaglio) VALUES (c, p_principal, 'van_items', r.id, to_jsonb(r));
      IF EXISTS (SELECT 1 FROM van_items WHERE van_id = r.van_id AND inventory_id = p_principal) THEN
        UPDATE van_items SET quantity = quantity + r.quantity, pieces = COALESCE(pieces,0) + COALESCE(r.pieces,0)
          WHERE van_id = r.van_id AND inventory_id = p_principal;
        DELETE FROM van_items WHERE id = r.id;
      ELSE
        UPDATE van_items SET inventory_id = p_principal WHERE id = r.id;
      END IF;
    END LOOP;

    -- Giacenza: si somma (le quantità del clone sono nel registro per poterle riportare indietro)
    INSERT INTO item_links_log (clone_id, principal_id, tabella, row_id, dettaglio)
      VALUES (c, p_principal, 'inventory', c, jsonb_build_object('quantity', cl.quantity, 'pieces', cl.pieces, 'real_quantity', cl.real_quantity));
    UPDATE inventory SET quantity = quantity + cl.quantity, pieces = pieces + COALESCE(cl.pieces,0) WHERE id = p_principal;

    -- Alias: nome del clone (con variante) e suoi alias diventano alias del principale
    v_label := btrim(cl.name || ' ' || COALESCE(cl.model, ''));
    v_added := ARRAY[]::text[];
    FOR r IN SELECT DISTINCT a AS al FROM unnest(ARRAY[v_label] || COALESCE(cl.aliases, '{}')) a WHERE btrim(a) <> '' LOOP
      IF NOT EXISTS (SELECT 1 FROM inventory i, unnest(i.aliases) x WHERE i.id = p_principal AND lower(x) = lower(r.al))
         AND lower(r.al) <> lower(btrim(pr.name || ' ' || COALESCE(pr.model, ''))) THEN
        v_added := v_added || r.al;
      END IF;
    END LOOP;
    SELECT aliases INTO v_all FROM inventory WHERE id = p_principal;
    v_all := COALESCE(v_all, '{}') || v_added;
    IF cardinality(v_all) > 30 THEN RAISE EXCEPTION 'Troppi alias sul principale (massimo 30): toglierne qualcuno prima di collegare'; END IF;
    UPDATE inventory SET aliases = v_all WHERE id = p_principal;

    -- Il clone resta ma nascosto e a zero
    UPDATE inventory SET quantity = 0, pieces = 0, linked_to = p_principal, linked_aliases = v_added,
           linked_at = now(), linked_by_name = v_name,
           deleted_at = now(), deleted_by = auth.uid(), deleted_by_name = 'Collegato a ' || pr.code
      WHERE id = c;
    v_count := v_count + 1;
  END LOOP;

  RETURN jsonb_build_object('collegati', v_count, 'principale', p_principal);
END $$;

-- Scollega un clone: riporta al suo posto tutte le righe registrate
CREATE OR REPLACE FUNCTION public.scollega_articolo(p_clone uuid)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $$
DECLARE
  cl public.inventory%ROWTYPE;
  v_principal uuid;
  l record;
  t record;
  v_inv jsonb;
  v_back int := 0;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin') THEN
    RAISE EXCEPTION 'Solo gli amministratori possono scollegare gli articoli';
  END IF;
  SELECT * INTO cl FROM inventory WHERE id = p_clone FOR UPDATE;
  IF NOT FOUND OR cl.linked_to IS NULL THEN RAISE EXCEPTION 'Questo articolo non è collegato'; END IF;
  v_principal := cl.linked_to;
  PERFORM 1 FROM inventory WHERE id = v_principal FOR UPDATE;

  FOR t IN SELECT * FROM (VALUES
    ('purchase_items','item_id'), ('delivery_note_items','inventory_id'), ('movements','item_id'),
    ('load_note_items','inventory_id'), ('inventory_supplier_codes','inventory_id'),
    ('job_cost_analysis_rows','item_id'), ('proposal_cost_analysis_rows','item_id'),
    ('fictitious_item_prices','item_id'), ('item_compliance_associations','item_id'), ('job_sal_items','item_id')
  ) AS x(tab, col) LOOP
    EXECUTE format('UPDATE %I SET %I = %L WHERE id IN (SELECT row_id FROM item_links_log WHERE clone_id = %L AND tabella = %L)',
                   t.tab, t.col, p_clone, p_clone, t.tab);
  END LOOP;

  -- I trigger delle bolle hanno creato righe commessa a zero sul clone appena spostate le righe: si tolgono
  DELETE FROM job_inventory WHERE item_id = p_clone AND quantity = 0 AND COALESCE(pieces,0) = 0 AND created_at >= now();

  -- Commesse e furgoni: la riga esiste ancora (spostata) oppure era stata sommata (si ricrea e si sottrae)
  FOR l IN SELECT * FROM item_links_log WHERE clone_id = p_clone AND tabella = 'job_inventory' LOOP
    IF EXISTS (SELECT 1 FROM job_inventory WHERE id = l.row_id) THEN
      UPDATE job_inventory SET item_id = p_clone WHERE id = l.row_id;
    ELSE
      UPDATE job_inventory SET quantity = quantity - (l.dettaglio->>'quantity')::numeric,
             pieces = pieces - COALESCE((l.dettaglio->>'pieces')::numeric, 0), updated_at = now()
        WHERE job_id = (l.dettaglio->>'job_id')::uuid AND item_id = v_principal;
      INSERT INTO job_inventory (id, job_id, item_id, quantity, pieces)
        VALUES (l.row_id, (l.dettaglio->>'job_id')::uuid, p_clone, (l.dettaglio->>'quantity')::numeric, COALESCE((l.dettaglio->>'pieces')::numeric, 0));
    END IF;
  END LOOP;
  FOR l IN SELECT * FROM item_links_log WHERE clone_id = p_clone AND tabella = 'van_items' LOOP
    IF EXISTS (SELECT 1 FROM van_items WHERE id = l.row_id) THEN
      UPDATE van_items SET inventory_id = p_clone WHERE id = l.row_id;
    ELSE
      UPDATE van_items SET quantity = quantity - (l.dettaglio->>'quantity')::numeric,
             pieces = COALESCE(pieces,0) - COALESCE((l.dettaglio->>'pieces')::numeric, 0)
        WHERE van_id = (l.dettaglio->>'van_id')::uuid AND inventory_id = v_principal;
      INSERT INTO van_items (id, van_id, inventory_id, quantity, pieces, coefficient)
        VALUES (l.row_id, (l.dettaglio->>'van_id')::uuid, p_clone, (l.dettaglio->>'quantity')::numeric,
                (l.dettaglio->>'pieces')::numeric, (l.dettaglio->>'coefficient')::numeric);
    END IF;
  END LOOP;

  DELETE FROM job_inventory WHERE item_id = v_principal AND quantity = 0 AND COALESCE(pieces,0) = 0 AND created_at >= now();

  -- Giacenza: si riporta al clone quanto gli era stato tolto
  SELECT dettaglio INTO v_inv FROM item_links_log WHERE clone_id = p_clone AND tabella = 'inventory' ORDER BY moved_at DESC LIMIT 1;
  IF v_inv IS NOT NULL THEN
    UPDATE inventory SET quantity = quantity - COALESCE((v_inv->>'quantity')::numeric, 0),
           pieces = pieces - COALESCE((v_inv->>'pieces')::numeric, 0) WHERE id = v_principal;
    UPDATE inventory SET quantity = COALESCE((v_inv->>'quantity')::numeric, 0), pieces = COALESCE((v_inv->>'pieces')::numeric, 0) WHERE id = p_clone;
  END IF;

  -- Alias aggiunti al principale: si tolgono
  UPDATE inventory SET aliases = ARRAY(SELECT a FROM unnest(aliases) a WHERE a <> ALL (cl.linked_aliases)) WHERE id = v_principal;

  -- Il clone torna visibile
  UPDATE inventory SET linked_to = NULL, linked_aliases = '{}', linked_at = NULL, linked_by_name = NULL,
         deleted_at = NULL, deleted_by = NULL, deleted_by_name = NULL WHERE id = p_clone;

  SELECT count(*) INTO v_back FROM item_links_log WHERE clone_id = p_clone;
  DELETE FROM item_links_log WHERE clone_id = p_clone;
  RETURN jsonb_build_object('scollegato', p_clone, 'righe_ripristinate', v_back);
END $$;

REVOKE ALL ON FUNCTION public.collega_articoli(uuid, uuid[]) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.scollega_articolo(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.collega_articoli(uuid, uuid[]) TO authenticated;
GRANT EXECUTE ON FUNCTION public.scollega_articolo(uuid) TO authenticated;
