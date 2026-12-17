// 수집한 용어 전체를 Supabase(Postgres)에서 읽는다. 표: axioth_hub.ontology, axioth_hub.term, axioth_hub.edge, axioth_hub.prop_ref (scripts/store/db/schema.sql).
// 사이트는 읽기 전용 역할(hub_reader)로 트랜잭션 풀러에 붙는다. 트랜잭션 풀러는 연결을 나눠 쓰므로 준비된 문장(prepared statement)을 끈다.
import { hubSchema } from './hub-schema.mjs';
import postgres from 'postgres';
import { DEPRECATED, type Neighbour, type Ontology, type Outline, type Relations, type TreeItem } from './fullterms';

let client: postgres.Sql | null = null;
const db = () => (client ??= postgres(process.env.DATABASE_URL!, { ssl: 'require', prepare: false, max: 3, idle_timeout: 20, connect_timeout: 10 }));
/** DATABASE_URL 이 Postgres 연결 문자열이면 데이터베이스를 쓴다. */
export const hasDb = () => /^postgres(ql)?:\/\//.test(process.env.DATABASE_URL || '');

type OntoRow = { id: number; classes: number; properties: number; total: number; partial: boolean };
const ontos = new Map<string, { at: number; hit: Promise<OntoRow | null> }>();
const KEEP_MS = 10 * 60 * 1000;
/** 온톨로지 하나의 번호와 수. 10분 동안 기억한다(다시 넣으면 수가 바뀔 수 있다). */
export function dbOntology(slug: string): Promise<OntoRow | null> {
  const c = ontos.get(slug);
  let hit = c && Date.now() - c.at < KEEP_MS ? c.hit : undefined;
  if (!hit) {
    hit = hubSchema(db()).then(name => db()`select id, classes, properties, total, partial from ${db()(name)}.ontology where slug = ${slug}`).then((r) => (r[0] as unknown as OntoRow) ?? null);
    ontos.set(slug, { at: Date.now(), hit });
    hit.catch(() => ontos.delete(slug));
  }
  return hit;
}

const outlines = new Map<string, { at: number; hit: Promise<Outline | null> }>();
/** 온톨로지의 뼈대. 10분 동안 기억한다. 데이터베이스가 없거나 아직 계산하지 않았으면 null. */
export function dbOutline(slug: string): Promise<Outline | null> {
  if (!hasDb()) return Promise.resolve(null);
  const c = outlines.get(slug);
  let hit = c && Date.now() - c.at < KEEP_MS ? c.hit : undefined;
  if (!hit) {
    hit = hubSchema(db()).then(name => db()`select outline from ${db()(name)}.ontology where slug = ${slug}`).then((r) => {
      const o = r[0]?.outline as Outline | string | null | undefined;
      const v = typeof o === 'string' ? (JSON.parse(o) as Outline) : o;
      return v && Array.isArray(v.nodes) ? v : null;
    });
    outlines.set(slug, { at: Date.now(), hit });
    if (outlines.size > 500) outlines.delete(outlines.keys().next().value!);
    hit.catch(() => outlines.delete(slug));
  }
  return hit.catch(() => null);
}

type Row = { iri: string; label: string | null; kids: number; flags: number; kind: number; total?: string };
const toItem = (r: Row): TreeItem => ({ iri: r.iri, label: r.label, kids: Number(r.kids), deprecated: (r.flags & 2) === 2, kind: r.kind ? 'property' : 'class' });
const ORDER = 'coalesce(t.label, t.iri)';
const ORDER_KIDS = 't.kids desc, coalesce(t.label, t.iri)';

/** 이름으로 찾기를 허락하는 크기(자체 클래스+속성). 넘으면 번호·주소로만 찾는다. */
export const NAME_SEARCH_MAX = 50000;
/** 입력을 IRI 후보로 바꾼다: 주소 전체, OBO 번호(GO:0008150, GO_0008150). */
function idCandidates(q: string): string[] {
  const out = new Set<string>();
  if (/^https?:\/\//.test(q)) out.add(q);
  const m = q.match(/^([A-Za-z][A-Za-z0-9.-]*)[:_]([A-Za-z0-9_.-]+)$/);
  if (m) { out.add(`http://purl.obolibrary.org/obo/${m[1]}_${m[2]}`); out.add(`http://purl.obolibrary.org/obo/${m[1].toUpperCase()}_${m[2]}`); }
  return [...out];
}

export async function openDbOntology(slug: string): Promise<Ontology | null> {
  const o = await dbOntology(slug);
  if (!o) return null;
  const sql = db();
  const schema = sql(await hubSchema(sql));
  const idOf = async (iri: string) => (await sql`select id, kind from ${schema}.term where onto = ${o.id} and iri = ${iri}`)[0] as { id: string; kind: number } | undefined;

  const pathTo = async (iri: string): Promise<string[]> => {
    const me = await sql`select id, kind, top from ${schema}.term where onto = ${o.id} and iri = ${iri}`;
    if (!me.length) return [];
    if (me[0].top === 2) return [DEPRECATED];
    // 자체 상위 하나를 따라 맨 위까지 올라간다(갈래가 있으면 번호가 작은 쪽).
    const rows = await sql`
      with recursive up(id, depth) as (
        select ${me[0].id}::bigint, 0
        union all
        select p.parent, up.depth + 1 from up
        cross join lateral (
          select e.parent from ${schema}.edge e join ${schema}.term pt on pt.id = e.parent
          where e.child = up.id and pt.flags & 1 = 1 and pt.kind = ${me[0].kind}
          order by e.parent limit 1
        ) p
        where up.depth < 60
      )
      select t.iri from up join ${schema}.term t on t.id = up.id where up.depth > 0 order by up.depth desc`;
    return rows.map((r) => r.iri as string);
  };

  const lineage = async (iri: string) => {
    const rows = await sql`
      with recursive up(id) as (
        select id from ${schema}.term where onto = ${o.id} and iri = ${iri}
        union
        select e.parent from ${schema}.edge e join up on e.child = up.id join ${schema}.term pt on pt.id = e.parent where pt.flags & 1 = 1 and pt.kind = 0
      )
      select t.iri, t.label, coalesce(array(select p.iri from ${schema}.edge e join ${schema}.term p on p.id = e.parent where e.child = t.id and p.flags & 1 = 1 and p.kind = 0), '{}') as parents
      from up join ${schema}.term t on t.id = up.id limit 2000`;
    return rows.map((r) => ({ iri: r.iri as string, label: r.label as string | null, parents: r.parents as string[] }));
  };

  return {
    lineage,
    counts: { classes: o.classes, properties: o.properties, of: o.total, partial: o.partial },
    level: async (kind, parent, offset = 0, limit = 200, order = 'name') => {
      const k = kind === 'property' ? 1 : 0;
      const by = sql.unsafe(order === 'kids' ? ORDER_KIDS : ORDER);
      let rows: Row[];
      if (!parent || parent === DEPRECATED) {
        const top = parent === DEPRECATED ? 2 : 1;
        rows = (await sql`select t.iri, t.label, t.kids, t.flags, t.kind, count(*) over () as total from ${schema}.term t
          where t.onto = ${o.id} and t.kind = ${k} and t.top = ${top} order by ${by} offset ${offset} limit ${limit}`) as unknown as Row[];
      } else {
        const p = await idOf(parent);
        if (!p) return { total: 0, items: [] };
        rows = (await sql`select t.iri, t.label, t.kids, t.flags, t.kind, count(*) over () as total from ${schema}.edge e join ${schema}.term t on t.id = e.child
          where e.parent = ${p.id} and t.kind = ${k} and t.flags & 1 = 1 order by ${by} offset ${offset} limit ${limit}`) as unknown as Row[];
      }
      const items = rows.map(toItem);
      let total = rows.length ? Number(rows[0].total) : 0;
      // 상위가 없는 폐기 용어는 맨 위에 한 가지로 묶어 보인다.
      if (!parent && k === 0) {
        const [{ n }] = await sql`select count(*)::int as n from ${schema}.term where onto = ${o.id} and kind = 0 and top = 2`;
        if (n > 0) { items.push({ iri: DEPRECATED, label: null, kids: n, deprecated: true, kind: 'class' }); total += 1; }
      }
      return { total, items };
    },
    search: async (q, limit = 50) => {
      const raw = q.trim().slice(0, 200);
      if (raw.length < 2) return { total: 0, items: [] };
      // 번호나 주소로 찾기(NCBITaxon:9606, NCBITaxon_9606, 주소 전체, 주소 끝). (온톨로지, IRI) 색인을 쓴다.
      const candidates = idCandidates(raw);
      if (candidates.length) {
        const rows = (await sql`select t.iri, t.label, t.kids, t.flags, t.kind from ${schema}.term t where t.onto = ${o.id} and t.iri in ${sql(candidates)} and t.flags & 1 = 1`) as unknown as Row[];
        if (rows.length) return { total: rows.length, items: rows.map(toItem) };
      }
      // 이름으로 찾기는 작은 온톨로지에서만 한다. 부분 일치 색인을 두지 않았으므로 그 온톨로지의 줄을 훑는다(5만 개까지).
      if (o.classes + o.properties > NAME_SEARCH_MAX) return { total: 0, items: [], byIdOnly: true } as { total: number; items: TreeItem[] };
      const needle = raw.toLowerCase();
      const esc = needle.replace(/[\\%_]/g, (c) => '\\' + c);
      const rows = (await sql`select t.iri, t.label, t.kids, t.flags, t.kind from ${schema}.term t
        where t.onto = ${o.id} and t.flags & 1 = 1 and t.label is not null and lower(t.label) like ${'%' + esc + '%'}
        order by (lower(t.label) like ${esc + '%'}) desc, length(t.label), t.label limit ${limit}`) as unknown as Row[];
      const [{ n }] = await sql`select count(*)::int as n from (select 1 from ${schema}.term t where t.onto = ${o.id} and t.flags & 1 = 1 and t.label is not null and lower(t.label) like ${'%' + esc + '%'} limit 1000) x`;
      return { total: n, items: rows.map(toItem) };
    },
    pathTo,
    relations: async (iri): Promise<Relations | null> => {
      const t = (await sql`select id, label, kind, flags from ${schema}.term where onto = ${o.id} and iri = ${iri}`)[0];
      if (!t) return null;
      const parents = (await sql`select p.iri, p.label from ${schema}.edge e join ${schema}.term p on p.id = e.parent where e.child = ${t.id} order by p.label`) as unknown as Neighbour[];
      const kids = (await sql`select c.iri, c.label, count(*) over () as total from ${schema}.edge e join ${schema}.term c on c.id = e.child
        where e.parent = ${t.id} and c.flags & 1 = 1 and c.kind = ${t.kind} order by coalesce(c.label, c.iri) limit 40`) as unknown as (Neighbour & { total: string })[];
      const up = await pathTo(iri);
      const names = up.length ? ((await sql`select iri, label from ${schema}.term where onto = ${o.id} and iri in ${sql(up)}`) as unknown as Neighbour[]) : [];
      const byIri = new Map(names.map((x) => [x.iri, x.label]));
      let domain: Neighbour[] | undefined, range: Neighbour[] | undefined;
      if (t.kind === 1) {
        const refs = await sql`select r.role, r.target as iri, x.label from ${schema}.prop_ref r left join ${schema}.term x on x.onto = ${o.id} and x.iri = r.target where r.term = ${t.id}`;
        domain = refs.filter((r) => r.role === 'd').map((r) => ({ iri: r.iri, label: r.label }));
        range = refs.filter((r) => r.role === 'r').map((r) => ({ iri: r.iri, label: r.label }));
      }
      return {
        kind: t.kind ? 'property' : 'class', label: t.label, deprecated: (t.flags & 2) === 2,
        parents: parents.map((p) => ({ iri: p.iri, label: p.label })), children: kids.map((k) => ({ iri: k.iri, label: k.label })), childCount: kids.length ? Number(kids[0].total) : 0,
        ancestors: up.length ? [[...up].reverse().map((x) => ({ iri: x, label: byIri.get(x) ?? null }))] : [],
        ...(domain ? { domain, range } : {}),
        partial: o.partial,
      };
    },
  };
}
