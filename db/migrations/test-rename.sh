#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
cid=$(docker run --rm -d --network none -e POSTGRES_HOST_AUTH_METHOD=trust postgres:17)
trap 'docker rm -f "$cid" >/dev/null' EXIT
for _ in {1..60}; do
  docker exec "$cid" pg_isready -h 127.0.0.1 -U postgres >/dev/null && break
  sleep 1
done
{
  echo "CREATE SCHEMA extensions; CREATE ROLE hub_reader;"
  cat schema.sql
  cat <<'SQL'
ALTER SCHEMA axioth_hub RENAME TO hub;
INSERT INTO hub.ontology(id,slug,classes,properties,total,partial) VALUES (1,'sample',1,0,1,false);
GRANT USAGE ON SCHEMA hub TO hub_reader;
GRANT SELECT ON ALL TABLES IN SCHEMA hub TO hub_reader;
CREATE POLICY read_all ON hub.ontology FOR SELECT TO hub_reader USING (true);
SQL
  cat rename-hub.sql
  cat <<'SQL'
SET ROLE hub_reader;
SELECT 1/(count(*)::int) FROM hub.ontology JOIN axioth_hub.ontology USING(id);
SELECT 1/(count(*)::int) FROM hub.ontology WHERE slug='sample';
SELECT 1/(1-count(*)::int) FROM hub.term;
RESET ROLE;
SQL
  cat rollback-hub.sql
  echo "SET ROLE hub_reader; SELECT 1/count(*) FROM hub.ontology WHERE slug='sample';"
} | docker exec -i "$cid" psql -U postgres -X -v ON_ERROR_STOP=1
