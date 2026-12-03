// 공장 설비 모니터 시뮬레이션에 쓰는 온톨로지 발췌본을 공식 배포 파일에서 잘라 content/sim/factory-ontology.json 으로 저장한다.
// 필요한 용어(그리고 SAREF·SAREF4INMA 안의 상위 클래스)를 주어로 하는 원본 트리플을 그대로 옮긴다. 빈 노드는 이름만 바꾼다.
// 손으로 고치지 말고 이 스크립트를 다시 돌린다.
import { createHash } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import N3 from 'n3';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const S = 'https://saref.etsi.org/core/', I = 'https://saref.etsi.org/saref4inma/', U = 'http://qudt.org/vocab/unit/', QK = 'http://qudt.org/vocab/quantitykind/';
const RDF = 'http://www.w3.org/1999/02/22-rdf-syntax-ns#', RDFS = 'http://www.w3.org/2000/01/rdf-schema#', OWL = 'http://www.w3.org/2002/07/owl#', QUDT = 'http://qudt.org/schema/qudt/', SKOS = 'http://www.w3.org/2004/02/skos/core#';

const SOURCES = [
  { id: 'saref', name: 'SAREF core', url: 'https://saref.etsi.org/core/v3.2.1/saref.ttl', hub: 'saref',
    terms: ['Device', 'Sensor', 'TemperatureSensor', 'Property', 'Temperature', 'Pressure', 'Power', 'Measurement', 'UnitOfMeasure', 'State', 'StartStopState', 'StartState', 'StopState', 'FeatureOfInterest',
      'hasValue', 'isMeasuredIn', 'relatesToProperty', 'measurementMadeBy', 'hasTimestamp', 'measuresProperty', 'isPropertyOf', 'hasProperty', 'hasState'].map((x) => S + x), closure: true },
  { id: 's4inma', name: 'SAREF4INMA', url: 'https://saref.etsi.org/saref4inma/v1.1.2/saref4inma.ttl', hub: 's4inma',
    terms: ['Factory', 'Area', 'WorkCenter', 'ProductionEquipment', 'ItemBatch', 'Batch', 'Measurement', 'ActualMeasurement', 'ExpectedMeasurement', 'hasFeatureOfInterest'].map((x) => I + x), closure: true },
  { id: 'qudt-unit', name: 'QUDT units', url: 'https://qudt.org/vocab/unit/', hub: 'qudt-unit',
    terms: ['DEG_C', 'DEG_F', 'K', 'PSI', 'BAR', 'PA', 'KiloPA', 'KiloW', 'HP', 'W', 'MilliM-PER-SEC', 'IN-PER-SEC'].map((x) => U + x),
    predicates: [RDF + 'type', RDFS + 'label', QUDT + 'conversionMultiplier', QUDT + 'conversionOffset', QUDT + 'hasQuantityKind', QUDT + 'symbol', QUDT + 'ucumCode'] },
  { id: 'qudt-quantitykind', name: 'QUDT quantity kinds', url: 'https://qudt.org/vocab/quantitykind/', hub: 'qudt-quantitykind',
    // 단위가 가리키는 양의 종류 전부와, 그 위로 skos:broader를 따라 올라가는 것. 단위 쪽을 읽은 뒤 채운다.
    terms: ['Temperature', 'Pressure', 'Power', 'Velocity'].map((x) => QK + x), fromUnits: true, broader: true,
    predicates: [RDF + 'type', RDFS + 'label', SKOS + 'broader', QUDT + 'symbol'] },
];

const keepLiteral = (o) => o.termType !== 'Literal' || !o.language || o.language === 'en';
let bn = 0;
const out = [];
const meta = [];
for (const src of SOURCES) {
  const res = await fetch(src.url, { headers: { accept: 'text/turtle' } });
  if (!res.ok) throw new Error(`${src.url}: ${res.status}`);
  const text = await res.text();
  const quads = new N3.Parser({ baseIRI: src.url }).parse(text);
  const bySubj = new Map();
  for (const q of quads) { const k = q.subject.value; if (!bySubj.has(k)) bySubj.set(k, []); bySubj.get(k).push(q); }
  // 버전: owl:versionInfo가 없으면(QUDT) 온톨로지 머리의 이름표에 적힌 릴리스 번호, 그것도 없으면 dcterms:modified를 쓴다.
  const head = quads.find((q) => q.predicate.value === RDF + 'type' && q.object.value === OWL + 'Ontology')?.subject.value;
  const version = quads.find((q) => q.predicate.value === OWL + 'versionInfo')?.object.value
    || quads.find((q) => q.subject.value === head && q.predicate.value === RDFS + 'label')?.object.value.match(/(?:Release|Version) ([\d.]+)/)?.[1]
    || quads.find((q) => q.subject.value === head && q.predicate.value === 'http://purl.org/dc/terms/modified')?.object.value.slice(0, 10) || null;
  // 필요한 용어에서 시작해, SAREF 계열은 같은 파일 안의 상위 클래스·상위 속성도 함께 담는다.
  if (src.fromUnits) for (const l of out) { const m = l.match(/<http:\/\/qudt\.org\/schema\/qudt\/hasQuantityKind> <([^>]+)>/); if (m && !src.terms.includes(m[1])) src.terms.push(m[1]); }
  if (src.broader) for (let i = 0; i < src.terms.length; i++) for (const q of bySubj.get(src.terms[i]) || []) if (q.predicate.value === SKOS + 'broader' && !src.terms.includes(q.object.value) && bySubj.has(q.object.value)) src.terms.push(q.object.value);
  const want = new Set(src.terms);
  if (src.closure) for (const iri of [...want]) for (const q of bySubj.get(iri) || []) if ((q.predicate.value === RDFS + 'subClassOf' || q.predicate.value === RDFS + 'subPropertyOf') && q.object.termType === 'NamedNode' && bySubj.has(q.object.value) && (q.object.value.startsWith(S) || q.object.value.startsWith(I))) { if (!want.has(q.object.value)) { want.add(q.object.value); src.terms.push(q.object.value); } }
  const missing = src.terms.filter((t) => !bySubj.has(t));
  if (missing.length) throw new Error(`${src.id}: not in the file: ${missing.join(', ')}`);
  const names = new Map();
  const term = (t) => {
    if (t.termType === 'BlankNode') { if (!names.has(t.value)) names.set(t.value, `_:b${bn++}`); return names.get(t.value); }
    if (t.termType === 'NamedNode') return `<${t.value}>`;
    const lit = JSON.stringify(t.value);
    return t.language ? `${lit}@${t.language}` : t.datatype && t.datatype.value !== 'http://www.w3.org/2001/XMLSchema#string' ? `${lit}^^<${t.datatype.value}>` : lit;
  };
  let count = 0;
  const seen = new Set();
  const emit = (subject, filter) => {
    if (seen.has(subject)) return;
    seen.add(subject);
    for (const q of bySubj.get(subject) || []) {
      if (filter && !filter.includes(q.predicate.value)) continue;
      if (!keepLiteral(q.object)) continue;
      out.push(`${term(q.subject)} ${term(q.predicate)} ${term(q.object)} .`); count++;
      if (q.object.termType === 'BlankNode') emit(q.object.value); // 제약·목록 같은 빈 노드는 통째로 옮긴다
    }
  };
  for (const t of src.terms) emit(t, src.predicates);
  meta.push({ id: src.id, name: src.name, url: src.url, hub: src.hub, version, sha256: createHash('sha256').update(text).digest('hex'), fileTriples: quads.length, triples: count, terms: src.terms.length });
  console.log(`${src.id}: ${count} of ${quads.length} triples, ${src.terms.length} terms, version ${version}`);
}
writeFileSync(path.join(ROOT, 'content/sim/factory-ontology.json'), JSON.stringify({ retrieved: new Date().toISOString().slice(0, 10), sources: meta, ntriples: out.join('\n') + '\n' }, null, 1) + '\n');
console.log(`${out.length} triples written`);
