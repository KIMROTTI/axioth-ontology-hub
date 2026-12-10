// 검색 결과 미리보기 데모에 쓰는 Schema.org 발췌본을 공식 배포 파일에서 잘라 content/sim/schema-excerpt.json 으로 저장한다.
// 아래 유형과 그 상위 유형, 그리고 그 유형들을 정의역(domainIncludes)으로 가진 속성의 정의역과 치역을 그대로 옮긴다.
// 손으로 고치지 말고 이 스크립트를 다시 돌린다: node scripts/build/fetch-schema-excerpt.mjs
import { createHash } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const URL_ = 'https://schema.org/version/latest/schemaorg-current-https.jsonld';
const TYPES = ['Product', 'Offer', 'AggregateRating', 'Rating', 'Review', 'Event', 'EducationEvent', 'Recipe', 'Place', 'PostalAddress', 'Bakery', 'Organization', 'Person', 'Brand', 'NutritionInformation', 'ItemAvailability', 'EventStatusType', 'EventAttendanceModeEnumeration', 'OpeningHoursSpecification'];

const text = await (await fetch(URL_)).text();
const graph = JSON.parse(text)['@graph'];
const byId = new Map(graph.map((x) => [x['@id'], x]));
const ids = (v) => (v == null ? [] : Array.isArray(v) ? v : [v]).map((x) => x['@id']).filter((x) => x?.startsWith('schema:')).map((x) => x.slice(7));
const has = (x, t) => (Array.isArray(x['@type']) ? x['@type'] : [x['@type']]).includes(t);

const classes = {};
const add = (name) => { if (classes[name]) return; const x = byId.get('schema:' + name); if (!x) return; classes[name] = { parents: ids(x['rdfs:subClassOf']) }; classes[name].parents.forEach(add); };
TYPES.forEach(add);
// 자료형과 그 상위
for (const x of graph) if (has(x, 'schema:DataType') || ['Float', 'Integer', 'URL', 'CssSelectorType', 'XPathType', 'PronounceableText'].includes(x['@id'].slice(7))) classes[x['@id'].slice(7)] = { parents: ids(x['rdfs:subClassOf']), datatype: true };
const props = {};
for (const x of graph) {
  if (!has(x, 'rdf:Property') || x['schema:supersededBy']) continue;
  const domain = ids(x['schema:domainIncludes']);
  if (!domain.some((d) => classes[d])) continue;
  props[x['@id'].slice(7)] = { domain, range: ids(x['schema:rangeIncludes']) };
}
// 치역으로만 나오는 유형도 상위 관계를 알아야 한다.
for (const p of Object.values(props)) p.range.forEach(add);
const enums = {};
for (const x of graph) for (const t of Array.isArray(x['@type']) ? x['@type'] : [x['@type']]) if (t?.startsWith('schema:') && classes[t.slice(7)] && !has(x, 'rdfs:Class')) enums[x['@id'].slice(7)] = t.slice(7);

const out = { retrieved: new Date().toISOString().slice(0, 10), url: URL_, sha256: createHash('sha256').update(text).digest('hex'), fileTerms: graph.length, classes, props, enums };
writeFileSync(path.join(ROOT, 'content/sim/schema-excerpt.json'), JSON.stringify(out) + '\n');
console.log(`${Object.keys(classes).length} types, ${Object.keys(props).length} properties, ${Object.keys(enums).length} enumeration members of ${graph.length} terms`);
