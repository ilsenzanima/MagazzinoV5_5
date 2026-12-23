-- Completa le correzioni della PR 65: le funzioni nuove dell'inventario collaborativo
-- non devono essere richiamabili da chi non è loggato (anon).
-- Le funzioni dati controllano già il ruolo (admin/operativo) dentro, quindi non cambia nulla per l'app.
-- Le funzioni "trigger" scattano da sole: nessuno deve poterle chiamare a mano.
-- Rilanciabile; salta le funzioni che non esistono.
DO $$
DECLARE r record;
BEGIN
  FOR r IN
    SELECT p.oid::regprocedure AS sig, p.proname
    FROM pg_proc p
    WHERE p.pronamespace = 'public'::regnamespace
      AND p.proname IN ('inventory_item_discrepancies','inventory_item_discrepancy_state',
                        'inventory_items_discrepancy_residual','ensure_inventory_count_line',
                        'delivery_item_discrepancy_check','inventory_counts_block_delete',
                        'inventory_entry_item_photo')
  LOOP
    EXECUTE format('REVOKE EXECUTE ON FUNCTION %s FROM PUBLIC, anon', r.sig);
    IF r.proname IN ('delivery_item_discrepancy_check','inventory_counts_block_delete','inventory_entry_item_photo') THEN
      EXECUTE format('REVOKE EXECUTE ON FUNCTION %s FROM authenticated', r.sig);  -- trigger
    ELSE
      EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO authenticated', r.sig);
    END IF;
  END LOOP;
END $$;
