-- Archivia le vecchie tabelle di log/backup delle pulizie dati (ott-dic 2026).
-- NON cancella nessun dato: sposta le tabelle in uno schema privato "archivio_log",
-- che l'API del sito non vede. Così spariscono gli avvisi di Supabase
-- (RLS senza regole, tabelle senza chiave primaria) e si può sempre tornare indietro con:
--   ALTER TABLE archivio_log.<nome> SET SCHEMA public;
-- Quando si è sicuri che non servono più:  DROP SCHEMA archivio_log CASCADE;
-- La tabella guest_login_attempts (portale ospiti) NON viene toccata.
-- Rilanciabile: salta le tabelle già spostate.

CREATE SCHEMA IF NOT EXISTS archivio_log;
REVOKE ALL ON SCHEMA archivio_log FROM PUBLIC, anon, authenticated;

DO $$
DECLARE t text;
BEGIN
  FOR t IN
    SELECT c.relname
    FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public' AND c.relkind = 'r'
      AND c.relname = ANY (ARRAY[
        'job_price_recalc_log_20261014','legacy_chi_backup_20261116','legacy_import_log_20261114',
        'merge_log_ferramenta_20261031','merge_log_silicone_20261034','unit_change_log_20261045',
        'variant_cleanup_log_attrezzatura_20261036','variant_cleanup_log_uniformita2_20261042',
        'variant_cleanup_log_uniformita_20261041','variant_cleanup_log_varie_20261037',
        'variant_normalization_log_20261020','variant_normalization_log_attrezzatura_20261039',
        'variant_normalization_log_botole_sacchetti_stucchi_20261033',
        'variant_normalization_log_collare_coppella_pannelli_silicone_20',
        'variant_normalization_log_ferramenta_20261031','variant_normalization_log_lana2_20261044',
        'variant_normalization_log_lana_20261024','variant_normalization_log_nastri_20261025',
        'variant_normalization_log_pittura_20261026','variant_normalization_log_porte2_20261029',
        'variant_normalization_log_porte3_20261029','variant_normalization_log_porte_20261028',
        'variant_normalization_log_profilati_20261027','variant_normalization_log_tasselli_20261023',
        'variant_normalization_log_varie_schede_20261040','variant_normalization_log_viti2_20261043',
        'variant_normalization_log_viti_20261022','variant_normalization_log_viti_cartongesso_20261211'
      ])
  LOOP
    EXECUTE format('ALTER TABLE public.%I SET SCHEMA archivio_log', t);
  END LOOP;
END $$;
