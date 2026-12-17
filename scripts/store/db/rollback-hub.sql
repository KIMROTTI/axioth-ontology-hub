-- Pause new writers and switch readers to the old release before rollback.
BEGIN;
SET LOCAL lock_timeout = '5s';
DROP VIEW hub.ontology, hub.term, hub.edge, hub.prop_ref;
DROP SCHEMA hub;
ALTER SCHEMA axioth_hub RENAME TO hub;
COMMIT;
