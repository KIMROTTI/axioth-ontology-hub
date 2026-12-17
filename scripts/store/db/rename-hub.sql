-- One-time administrative migration, PostgreSQL 15+. Pause old writers first.
BEGIN;
SET LOCAL lock_timeout = '5s';
ALTER SCHEMA hub RENAME TO axioth_hub;
CREATE SCHEMA hub;
REVOKE ALL ON SCHEMA hub FROM PUBLIC;
GRANT USAGE ON SCHEMA hub TO hub_reader;
DO $$
DECLARE name text;
BEGIN
  FOREACH name IN ARRAY ARRAY['ontology','term','edge','prop_ref'] LOOP
    EXECUTE format('CREATE VIEW hub.%I WITH (security_invoker=true) AS SELECT * FROM axioth_hub.%I', name, name);
    EXECUTE format('GRANT SELECT ON hub.%I TO hub_reader', name);
  END LOOP;
END $$;
COMMIT;
