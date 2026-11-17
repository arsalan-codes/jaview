-- Optional hand-drawn property footprint, stored as a ring of
-- [longitude, latitude] pairs. Null for listings that only have a pin.
ALTER TABLE "Property" ADD COLUMN "boundary" JSONB;
