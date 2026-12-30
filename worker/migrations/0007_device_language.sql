-- Per-phone notification language ('es' | 'en'). Existing rows default to Spanish.
ALTER TABLE devices ADD COLUMN language TEXT DEFAULT 'es';
ALTER TABLE live_activities ADD COLUMN language TEXT DEFAULT 'es';
