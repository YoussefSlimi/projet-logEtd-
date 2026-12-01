-- Coordonnées optionnelles des annonces. Hibernate (ddl-auto=update) crée déjà les colonnes
-- avant Flyway : ADD COLUMN IF NOT EXISTS rend la migration idempotente dans les deux ordres.
ALTER TABLE listings ADD COLUMN IF NOT EXISTS latitude DOUBLE PRECISION;
ALTER TABLE listings ADD COLUMN IF NOT EXISTS longitude DOUBLE PRECISION;
CREATE INDEX IF NOT EXISTS idx_listings_coordinates ON listings (latitude, longitude);
