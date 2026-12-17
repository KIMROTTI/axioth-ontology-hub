// Resolve the physical table, never a compatibility view. Fresh installs use axioth_hub.
export async function hubSchema(sql) {
  const tables = await sql`
    select n.nspname from pg_catalog.pg_class c
    join pg_catalog.pg_namespace n on n.oid = c.relnamespace
    where n.nspname in ('hub','axioth_hub') and c.relname = 'ontology'
      and c.relkind in ('r','p')`;
  if (tables.length > 1) throw new Error('Ambiguous Hub ontology tables');
  return tables[0]?.nspname === 'hub' ? 'hub' : 'axioth_hub';
}
