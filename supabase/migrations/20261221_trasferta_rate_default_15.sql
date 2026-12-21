-- Trasferta: importo per giorno di trasferta a 15 € (prima 50 €)
ALTER TABLE workers ALTER COLUMN trasferta_rate SET DEFAULT 15.00;
COMMENT ON COLUMN workers.trasferta_rate IS 'Importo per ogni giorno di trasferta in euro, default 15.00';
UPDATE workers SET trasferta_rate = 15.00 WHERE trasferta_rate = 50.00;
