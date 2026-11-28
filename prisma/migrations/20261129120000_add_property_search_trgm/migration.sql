-- Accelerate the existing case-insensitive substring search (ILIKE '%term%').
-- pg_trgm supports GIN indexes for LIKE/ILIKE without changing API semantics.
CREATE EXTENSION IF NOT EXISTS pg_trgm WITH SCHEMA public;

CREATE INDEX IF NOT EXISTS "Property_title_trgm_idx"
  ON "Property" USING GIN ("title" gin_trgm_ops);

CREATE INDEX IF NOT EXISTS "Property_description_trgm_idx"
  ON "Property" USING GIN ("description" gin_trgm_ops);

CREATE INDEX IF NOT EXISTS "Property_address_trgm_idx"
  ON "Property" USING GIN ("address" gin_trgm_ops);

CREATE INDEX IF NOT EXISTS "City_name_trgm_idx"
  ON "City" USING GIN ("name" gin_trgm_ops);

CREATE INDEX IF NOT EXISTS "District_name_trgm_idx"
  ON "District" USING GIN ("name" gin_trgm_ops);

CREATE INDEX IF NOT EXISTS "Neighborhood_name_trgm_idx"
  ON "Neighborhood" USING GIN ("name" gin_trgm_ops);
