// 표현형 매칭 데모(Phenomatch)가 처음 화면에 쓰는 HPO 발췌본을 허브의 데이터베이스에서 만들어 content/sim/hpo-excerpt.json 으로 저장한다.
// 시나리오(content/demos/pheno.ts)에 나오는 용어와 그 모든 상위 용어, 그리고 그 상위 용어들의 바로 아래 용어를 담는다.
// 화면에서 이보다 넓게 찾거나 내려가면 /api/terms/hp/tree 로 데이터베이스를 직접 읽는다.
// 수집을 새로 했거나 시나리오를 바꾸면 다시 돌린다: node scripts/build/hpo-excerpt.mjs (읽기 전용 DATABASE_URL 을 쓴다)
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { hubSchema } from '../../src/lib/hub-schema.mjs';
import postgres from 'postgres';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
try { process.loadEnvFile(path.join(ROOT, '.env.local')); } catch {}
if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is missing');
const sql = postgres(process.env.DATABASE_URL, { ssl: 'require', max: 1, prepare: false, onnotice: () => {} });

const OBO = 'http://purl.obolibrary.org/obo/';
const iri = (curie) => OBO + curie.replace(':', '_');
const curie = (x) => x.slice(OBO.length).replace('_', ':');
const scenario = [...new Set([...readFileSync(path.join(ROOT, 'content/demos/pheno.ts'), 'utf8').matchAll(/HP:\d{7}/g)].map((m) => m[0]))];

const schema = sql(await hubSchema(sql));
const [onto] = await sql`select id, classes, (outline->>'classes')::int as live from ${schema}.ontology where slug = 'hp'`;
if (!onto) throw new Error('hp is not in the database');
// 시나리오 용어와 모든 상위 용어
const up = await sql`
  with recursive up(id) as (
    select id from ${schema}.term where onto = ${onto.id} and iri in ${sql(scenario.map(iri))}
    union
    select e.parent from ${schema}.edge e join up on e.child = up.id join ${schema}.term pt on pt.id = e.parent where pt.onto = ${onto.id} and pt.flags & 1 = 1 and pt.kind = 0
  ) select id from up`;
const ids = up.map((r) => r.id);
// 그 상위 용어들의 바로 아래 용어(둘러보기와 찾기에 쓴다)
const kids = await sql`select distinct e.child as id from ${schema}.edge e join ${schema}.term c on c.id = e.child where e.parent in ${sql(ids)} and c.onto = ${onto.id} and c.flags & 1 = 1 and c.kind = 0`;
const all = [...new Set([...ids, ...kids.map((r) => r.id)])];
const rows = await sql`
  select t.iri, t.label, t.kids,
    coalesce(array(select p.iri from ${schema}.edge e join ${schema}.term p on p.id = e.parent where e.child = t.id and p.onto = ${onto.id} and p.flags & 1 = 1 and p.kind = 0 order by p.iri), '{}') as parents
  from ${schema}.term t where t.id in ${sql(all)} order by t.iri`;
await sql.end();

const terms = {};
for (const r of rows) if (r.iri.startsWith(OBO + 'HP_')) terms[curie(r.iri)] = { l: r.label || curie(r.iri), p: r.parents.filter((p) => p.startsWith(OBO + 'HP_')).map(curie), k: r.kids };
const missing = scenario.filter((t) => !terms[t]);
if (missing.length) throw new Error(`scenario terms not in the database: ${missing.join(', ')}`);
const out = { source: 'Human Phenotype Ontology (hp.owl), from this hub\'s database: the scenario\'s terms, all their broader terms, and the terms directly under those', total: onto.live ?? onto.classes, terms };
writeFileSync(path.join(ROOT, 'content/sim/hpo-excerpt.json'), JSON.stringify(out) + '\n');
console.log(`hpo-excerpt: ${Object.keys(terms).length} of ${out.total} classes (${scenario.length} scenario terms)`);
