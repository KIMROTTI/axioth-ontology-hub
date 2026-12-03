// 투약 안전 모니터 시뮬레이션: 가상 병동의 이벤트를 시간 순서대로 RDF 저장소에 넣고, SPARQL로 적은 경고 규칙을 매번 다시 실행한다.
// 용어는 EBI OLS에서 받은 HPO·MONDO·ChEBI 발췌본(content/sim/medsafety-terms.json)을 그대로 쓴다. 환자와 이벤트는 모두 가상이다.
import termsFile from '../../content/sim/medsafety-terms.json';
import { makeStore, type Store } from './rdfrun';

export const OBO = 'http://purl.obolibrary.org/obo/';
export const EX = 'https://example.org/ward/';
const HAS_ROLE = OBO + 'RO_0000087';

export type SimTerm = { label: string; definition: string | null; ontology: string; parents: string[]; roles?: string[] };
export const TERMS = termsFile.terms as Record<string, SimTerm>;
export const SOURCE = { source: termsFile.source, retrieved: termsFile.retrieved, versions: termsFile.versions as Record<string, string> };
export const termOf = (id: string) => TERMS[OBO + id];
export const label = (iri: string) => TERMS[iri]?.label ?? iri.replace(/^.*[/#]/, '');

export type Patient = { id: string; bed: string; age: number; sex: 'M' | 'F' };
export type SimEvent =
  | { t: number; patient: string; kind: 'admit' }
  | { t: number; patient: string; kind: 'dx' | 'finding'; term: string }
  | { t: number; patient: string; kind: 'order'; order: string; term: string; dose: string }
  | { t: number; patient: string; kind: 'stop'; order: string };

export const PATIENTS: Patient[] = [
  { id: 'A-701', bed: '701', age: 68, sex: 'M' },
  { id: 'A-702', bed: '702', age: 74, sex: 'F' },
  { id: 'A-703', bed: '703', age: 55, sex: 'M' },
  { id: 'A-704', bed: '704', age: 61, sex: 'F' },
  { id: 'A-705', bed: '705', age: 80, sex: 'M' },
  { id: 'A-706', bed: '706', age: 47, sex: 'F' },
];

// t: 08:00부터 지난 분
export const EVENTS: SimEvent[] = ([
  { t: 0, patient: 'A-701', kind: 'admit' },
  { t: 0, patient: 'A-701', kind: 'dx', term: 'MONDO_0005300' },
  { t: 1, patient: 'A-701', kind: 'dx', term: 'MONDO_0005044' },
  { t: 5, patient: 'A-702', kind: 'admit' },
  { t: 5, patient: 'A-702', kind: 'dx', term: 'MONDO_0005044' },
  { t: 8, patient: 'A-703', kind: 'admit' },
  { t: 8, patient: 'A-703', kind: 'dx', term: 'MONDO_0005249' },
  { t: 10, patient: 'A-702', kind: 'order', order: 'RX-2001', term: 'CHEBI_10033', dose: '5 mg PO qd' },
  { t: 12, patient: 'A-704', kind: 'admit' },
  { t: 12, patient: 'A-704', kind: 'dx', term: 'MONDO_0005015' },
  { t: 14, patient: 'A-704', kind: 'order', order: 'RX-2002', term: 'CHEBI_6801', dose: '500 mg PO bid' },
  { t: 15, patient: 'A-705', kind: 'admit' },
  { t: 15, patient: 'A-705', kind: 'dx', term: 'MONDO_0005249' },
  { t: 16, patient: 'A-705', kind: 'finding', term: 'HP_0002094' },
  { t: 20, patient: 'A-703', kind: 'finding', term: 'HP_0001945' },
  { t: 20, patient: 'A-706', kind: 'admit' },
  { t: 21, patient: 'A-706', kind: 'finding', term: 'HP_0002013' },
  { t: 25, patient: 'A-706', kind: 'order', order: 'RX-2003', term: 'CHEBI_7772', dose: '20 mg IV qd' },
  { t: 30, patient: 'A-703', kind: 'order', order: 'RX-2004', term: 'CHEBI_2676', dose: '500 mg PO tid' },
  { t: 35, patient: 'A-701', kind: 'finding', term: 'HP_0002315' },
  { t: 40, patient: 'A-701', kind: 'order', order: 'RX-2005', term: 'CHEBI_5855', dose: '400 mg PO prn' },
  { t: 50, patient: 'A-703', kind: 'order', order: 'RX-2006', term: 'CHEBI_46195', dose: '500 mg PO q6h' },
  { t: 60, patient: 'A-704', kind: 'order', order: 'RX-2007', term: 'CHEBI_15365', dose: '100 mg PO qd' },
  { t: 62, patient: 'A-705', kind: 'order', order: 'RX-2008', term: 'CHEBI_7476', dose: '250 mg PO bid' },
  { t: 70, patient: 'A-704', kind: 'finding', term: 'HP_0002315' },
  { t: 90, patient: 'A-701', kind: 'stop', order: 'RX-2005' },
  { t: 105, patient: 'A-704', kind: 'order', order: 'RX-2009', term: 'CHEBI_5855', dose: '200 mg PO prn' },
  { t: 135, patient: 'A-702', kind: 'finding', term: 'HP_0002239' },
  { t: 160, patient: 'A-702', kind: 'stop', order: 'RX-2001' },
  { t: 180, patient: 'A-705', kind: 'finding', term: 'HP_0001919' },
  { t: 200, patient: 'A-703', kind: 'finding', term: 'HP_0001410' },
  { t: 215, patient: 'A-704', kind: 'stop', order: 'RX-2009' },
] as SimEvent[]).sort((a, b) => a.t - b.t);
export const END = 240;
export const clock = (t: number) => `${String(8 + Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`;

// 규칙: 약물의 역할(ChEBI has_role)과 환자의 소견·진단(HPO·MONDO)을 상위 클래스까지 따라가 맞춰 본다.
// 각 규칙은 ?patient ?order ?drug ?role 을 돌려주고, 소견을 쓰는 규칙은 ?finding ?fc, 중복 규칙은 ?order2 ?drug2 ?role2 도 돌려준다.
export type Rule = { id: string; severity: 'high' | 'medium'; role: string; target?: string[]; duplicate?: boolean; sparql: string };
const PFX = `PREFIX obo: <${OBO}>\nPREFIX ex: <${EX}>\nPREFIX rdfs: <http://www.w3.org/2000/01/rdf-schema#>\nPREFIX owl: <http://www.w3.org/2002/07/owl#>\n`;
const activeOrder = (o: string, d: string, r: string, role: string) => `  ${o} a ex:MedicationOrder ; ex:for ?patient ; ex:drug ${d} ; ex:status "active" .
  ${d} rdfs:subClassOf [ owl:onProperty obo:RO_0000087 ; owl:someValuesFrom ${r} ] .
  ${r} rdfs:subClassOf* obo:${role} .`;
const findingUnder = (targets: string[]) => targets.map((t) => `  { ?finding ex:of ?patient ; a ?fc . ?fc rdfs:subClassOf* obo:${t} . }`).join('\n  UNION\n');
const ruleQuery = (role: string, targets: string[]) => `${PFX}SELECT ?patient ?order ?drug ?role ?finding ?fc WHERE {
${activeOrder('?order', '?drug', '?role', role)}
${findingUnder(targets)}
}`;
export const RULES: Rule[] = [
  { id: 'nsaid-renal', severity: 'high', role: 'CHEBI_35475', target: ['HP_0012211', 'MONDO_0005240'], sparql: ruleQuery('CHEBI_35475', ['HP_0012211', 'MONDO_0005240']) },
  { id: 'anticoag-bleeding', severity: 'high', role: 'CHEBI_50249', target: ['HP_0001892'], sparql: ruleQuery('CHEBI_50249', ['HP_0001892']) },
  { id: 'hepatotoxic-liver', severity: 'medium', role: 'CHEBI_50908', target: ['HP_0025155'], sparql: ruleQuery('CHEBI_50908', ['HP_0025155']) },
  {
    id: 'nsaid-duplicate', severity: 'medium', role: 'CHEBI_35475', duplicate: true,
    sparql: `${PFX}SELECT ?patient ?order ?drug ?role ?order2 ?drug2 ?role2 WHERE {
${activeOrder('?order', '?drug', '?role', 'CHEBI_35475')}
${activeOrder('?order2', '?drug2', '?role2', 'CHEBI_35475')}
  FILTER(STR(?order) < STR(?order2) && ?drug != ?drug2)
}`,
  },
];

// 발췌본을 OWL로 옮긴다: 상위 클래스는 rdfs:subClassOf, 약물의 역할은 has_role 제약으로.
export function ontologyTurtle() {
  const lines = ['@prefix rdfs: <http://www.w3.org/2000/01/rdf-schema#> .', '@prefix owl: <http://www.w3.org/2002/07/owl#> .'];
  const lit = (s: string) => JSON.stringify(s);
  for (const [iri, t] of Object.entries(TERMS)) {
    const parts = [`a owl:Class`, `rdfs:label ${lit(t.label)}@en`, ...t.parents.map((p) => `rdfs:subClassOf <${p}>`), ...(t.roles || []).map((r) => `rdfs:subClassOf [ a owl:Restriction ; owl:onProperty <${HAS_ROLE}> ; owl:someValuesFrom <${r}> ]`)];
    lines.push(`<${iri}> ${parts.join(' ;\n  ')} .`);
  }
  return lines.join('\n');
}

let seq = 0;
// 이벤트 하나를 SPARQL 갱신으로 바꾼다.
export function eventUpdate(e: SimEvent) {
  const p = `<${EX}patient/${e.patient}>`;
  const at = `"${clock(e.t)}"`;
  switch (e.kind) {
    case 'admit': { const pt = PATIENTS.find((x) => x.id === e.patient)!; return `PREFIX ex: <${EX}> INSERT DATA { ${p} a ex:Patient ; ex:bed "${pt.bed}" ; ex:age ${pt.age} ; ex:admittedAt ${at} . }`; }
    case 'dx': case 'finding': return `PREFIX ex: <${EX}> INSERT DATA { <${EX}${e.kind}/${++seq}> a <${OBO}${e.term}> ; ex:of ${p} ; ex:kind "${e.kind}" ; ex:at ${at} . }`;
    case 'order': return `PREFIX ex: <${EX}> INSERT DATA { <${EX}order/${e.order}> a ex:MedicationOrder ; ex:for ${p} ; ex:drug <${OBO}${e.term}> ; ex:dose "${e.dose}" ; ex:status "active" ; ex:at ${at} . }`;
    case 'stop': return `PREFIX ex: <${EX}> DELETE { ?o ex:status "active" } INSERT { ?o ex:status "stopped" ; ex:stoppedAt ${at} } WHERE { BIND(<${EX}order/${e.order}> AS ?o) ?o ex:status "active" }`;
  }
}

export async function newStore(): Promise<Store> { seq = 0; return makeStore(ontologyTurtle()); }

export type Match = { rule: string; key: string; patient: string; order: string; drug: string; role: string; finding?: string; fc?: string; order2?: string; drug2?: string; role2?: string };
const local = (iri: string) => iri.replace(/^.*\//, '');
export function evaluate(store: Store, rules: Rule[]): { matches: Match[]; ms: number } {
  const t0 = performance.now();
  const out = new Map<string, Match>();
  for (const r of rules) {
    const rows = store.query(r.sparql) as Map<string, { value: string }>[];
    for (const row of rows) {
      const v = (k: string) => row.get(k)?.value;
      const m: Match = { rule: r.id, key: '', patient: local(v('patient')!), order: local(v('order')!), drug: v('drug')!, role: v('role')!, finding: v('finding'), fc: v('fc'), order2: v('order2') && local(v('order2')!), drug2: v('drug2'), role2: v('role2') };
      m.key = [r.id, m.patient, m.order, m.order2 || m.finding || ''].join('|');
      // 같은 경고에 여러 경로가 있으면 하나만 남긴다(설명은 가장 짧은 경로로 다시 만든다).
      if (!out.has(m.key)) out.set(m.key, m);
    }
  }
  return { matches: [...out.values()], ms: performance.now() - t0 };
}

// 설명용 경로: 시작 클래스에서 목표 클래스까지 상위 클래스를 따라가는 가장 짧은 길.
export function pathUp(from: string, to: string): string[] | null {
  const prev = new Map<string, string | null>([[from, null]]);
  const queue = [from];
  for (let i = 0; i < queue.length; i++) {
    const x = queue[i];
    if (x === to) { const path = [x]; let p = prev.get(x); while (p) { path.unshift(p); p = prev.get(p); } return path; }
    for (const p of TERMS[x]?.parents || []) if (!prev.has(p)) { prev.set(p, x); queue.push(p); }
  }
  return null;
}
// 약물에서 목표 역할까지: 약물이 직접 가진 역할 중 목표에 가장 가까운 것을 고른다.
export function rolePath(drug: string, role: string): string[] | null {
  let best: string[] | null = null;
  for (const r of TERMS[drug]?.roles || []) { const p = pathUp(r, role); if (p && (!best || p.length < best.length)) best = p; }
  return best;
}
