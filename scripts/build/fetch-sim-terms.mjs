// 투약 안전 시뮬레이션에 쓰는 HPO·ChEBI·MONDO 용어 발췌본을 EBI OLS에서 받아 content/sim/medsafety-terms.json 으로 저장한다.
// 시나리오에 나오는 용어에서 출발해 상위 클래스(is_a)와 ChEBI 역할(has_role)을 따라 올라간다. 손으로 고치지 말고 이 스크립트를 다시 돌린다.
import { writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const OBO = 'http://purl.obolibrary.org/obo/';
const HAS_ROLE = OBO + 'RO_0000087';
// 시나리오의 데이터와 규칙에 직접 나오는 용어
const SEEDS = {
  hp: ['HP_0001919', 'HP_0012622', 'HP_0002239', 'HP_0000407', 'HP_0001945', 'HP_0002094', 'HP_0002315', 'HP_0012211', 'HP_0001892', 'HP_0000365', 'HP_0001903', 'HP_0002013', 'HP_0002910', 'HP_0001410', 'HP_0006554', 'HP_0001399', 'HP_0025155'],
  mondo: ['MONDO_0005300', 'MONDO_0005240', 'MONDO_0005015', 'MONDO_0005044', 'MONDO_0005249', 'MONDO_0004992'],
  chebi: ['CHEBI_5855', 'CHEBI_7476', 'CHEBI_10033', 'CHEBI_15365', 'CHEBI_46195', 'CHEBI_7772', 'CHEBI_2676', 'CHEBI_6801', 'CHEBI_35475', 'CHEBI_50249', 'CHEBI_50908', 'CHEBI_50427'],
};
// 이 클래스에 닿으면 더 올라가지 않는다(각 온톨로지의 큰 뿌리).
const STOP = new Set(['HP_0000118', 'HP_0000001', 'MONDO_0000001', 'MONDO_0700096', 'CHEBI_50906', 'CHEBI_23888', 'CHEBI_52217', 'CHEBI_24432', 'BFO_0000001']);

const enc = (iri) => encodeURIComponent(encodeURIComponent(iri));
async function entity(onto, iri) {
  for (let i = 0; i < 3; i++) {
    const r = await fetch(`https://www.ebi.ac.uk/ols4/api/v2/ontologies/${onto}/entities/${enc(iri)}`);
    if (r.ok) return r.json();
    await new Promise((res) => setTimeout(res, 1000 * (i + 1)));
  }
  throw new Error(`OLS ${onto} ${iri}`);
}
const first = (v) => (Array.isArray(v) ? v[0] : v);
const text = (v) => { const x = first(v); return typeof x === 'string' ? x : x?.value ?? null; };

const terms = {};
async function visit(onto, id, { chemical = false } = {}) {
  const iri = OBO + id;
  if (terms[iri]) return;
  const d = await entity(onto, iri);
  const sub = [].concat(d['http://www.w3.org/2000/01/rdf-schema#subClassOf'] || []);
  const parents = sub.filter((x) => typeof x === 'string' && x.startsWith(OBO + id.split('_')[0] + '_'));
  const roles = sub.filter((x) => typeof x === 'object' && x['http://www.w3.org/2002/07/owl#onProperty'] === HAS_ROLE).map((x) => x['http://www.w3.org/2002/07/owl#someValuesFrom']).filter((x) => typeof x === 'string');
  terms[iri] = { label: text(d.label), definition: text(d.definition), ontology: onto, parents: chemical ? [] : parents, ...(roles.length ? { roles } : {}) };
  // 화학 물질 자체의 구조 분류는 따라가지 않고, 역할(role)의 계층만 따라간다.
  if (!chemical) for (const p of parents) { const pid = p.slice(OBO.length); if (!STOP.has(pid)) await visit(onto, pid); else if (!terms[p]) await visit(onto, pid, { chemical: true }); }
  for (const r of roles) await visit(onto, r.slice(OBO.length));
}

for (const id of SEEDS.hp) await visit('hp', id);
for (const id of SEEDS.mondo) await visit('mondo', id);
const drugs = ['CHEBI_5855', 'CHEBI_7476', 'CHEBI_10033', 'CHEBI_15365', 'CHEBI_46195', 'CHEBI_7772', 'CHEBI_2676', 'CHEBI_6801'];
for (const id of SEEDS.chebi) await visit('chebi', id, { chemical: drugs.includes(id) });

const versions = {};
for (const o of ['hp', 'mondo', 'chebi']) { const r = await fetch(`https://www.ebi.ac.uk/ols4/api/ontologies/${o}`); const c = (await r.json()).config; versions[o] = c.version || c.versionIri || null; }
const out = { source: 'EBI Ontology Lookup Service (OLS4), https://www.ebi.ac.uk/ols4', retrieved: new Date().toISOString().slice(0, 10), versions, terms };
writeFileSync(path.join(ROOT, 'content/sim/medsafety-terms.json'), JSON.stringify(out, null, 1) + '\n');
console.log(`${Object.keys(terms).length} terms`);
