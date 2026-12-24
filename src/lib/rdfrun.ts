// 브라우저에서 SPARQL 질의와 SHACL 검증을 실행한다. 두 라이브러리는 무거우므로 처음 쓸 때 내려받는다.
//   SPARQL: Oxigraph (WebAssembly). wasm 파일은 빌드할 때 public/vendor 로 복사한다 (scripts/build/copy-wasm.mjs).
//   SHACL: rdf-validate-shacl. SHACL Core만 지원하며 SHACL-SPARQL 제약은 검사하지 않는다.
// 입력한 RDF는 브라우저 밖으로 나가지 않는다.
import type { Store as OxStore } from 'oxigraph/web.js';

type Ox = typeof import('oxigraph/web.js');
let oxigraph: Promise<Ox> | null = null;
function loadOxigraph(): Promise<Ox> {
  return (oxigraph ??= import('oxigraph/web.js').then(async (m) => {
    await m.default({ module_or_path: '/vendor/oxigraph_bg.wasm' });
    return m;
  }).catch((e) => { oxigraph = null; throw e; }));
}

export const BASE = 'https://example.org/upload/';
export type Store = OxStore;

/** RDF 텍스트를 담은 저장소. format은 Oxigraph의 미디어 형식(text/turtle, application/n-quads 등). */
export async function makeStore(text: string, format = 'text/turtle'): Promise<Store> {
  const ox = await loadOxigraph();
  const store = new ox.Store();
  if (text.trim()) store.load(text, { format, base_iri: BASE });
  return store;
}

// 가벼운 추론: RDFS와 OWL RL 일부 규칙을 SPARQL 갱신으로 반복 적용해, 새로 생기는 트리플이 없을 때까지 저장소에 더한다.
// 상위 클래스·상위 속성 상속, 정의역·치역으로 정해지는 타입, 역관계, 대칭, 이행, 같은 클래스·속성. 모순 검사나 개체 동일성(sameAs)은 하지 않는다.
const P = 'PREFIX rdf: <http://www.w3.org/1999/02/22-rdf-syntax-ns#> PREFIX rdfs: <http://www.w3.org/2000/01/rdf-schema#> PREFIX owl: <http://www.w3.org/2002/07/owl#> ';
const RULES = [
  'INSERT { ?a rdfs:subClassOf ?b . ?b rdfs:subClassOf ?a } WHERE { ?a owl:equivalentClass ?b FILTER(isIRI(?a) && isIRI(?b)) }',
  'INSERT { ?a rdfs:subPropertyOf ?b . ?b rdfs:subPropertyOf ?a } WHERE { ?a owl:equivalentProperty ?b }',
  'INSERT { ?a rdfs:subClassOf ?c } WHERE { ?a rdfs:subClassOf ?b . ?b rdfs:subClassOf ?c FILTER(isIRI(?c) && ?a != ?c) }',
  'INSERT { ?a rdfs:subPropertyOf ?c } WHERE { ?a rdfs:subPropertyOf ?b . ?b rdfs:subPropertyOf ?c FILTER(?a != ?c) }',
  'INSERT { ?x a ?c } WHERE { ?x a ?d . ?d rdfs:subClassOf ?c FILTER(isIRI(?c)) }',
  'INSERT { ?s ?q ?o } WHERE { ?p rdfs:subPropertyOf ?q . ?s ?p ?o FILTER(isIRI(?q)) }',
  'INSERT { ?s a ?c } WHERE { ?p rdfs:domain ?c . ?s ?p ?o FILTER(isIRI(?c)) }',
  'INSERT { ?o a ?c } WHERE { ?p rdfs:range ?c . ?s ?p ?o FILTER(isIRI(?c) && !isLiteral(?o)) }',
  // 역관계는 한 번 선언하면 양쪽으로 따른다(OWL 2 RL의 prp-inv1, prp-inv2): p의 사실에서 q의 사실을, q의 사실에서 p의 사실을.
  'INSERT { ?o ?q ?s } WHERE { ?p owl:inverseOf ?q . ?s ?p ?o FILTER(!isLiteral(?o)) }',
  'INSERT { ?o ?p ?s } WHERE { ?p owl:inverseOf ?q . ?s ?q ?o FILTER(!isLiteral(?o)) }',
  'INSERT { ?o ?p ?s } WHERE { ?p a owl:SymmetricProperty . ?s ?p ?o FILTER(!isLiteral(?o)) }',
];
export const MAX_INFERRED = 300_000;

/** 저장소에 추론한 트리플을 더하고, 더한 수를 돌려준다. 너무 많이 늘어나면 멈춘다. */
export function infer(store: Store): number {
  const start = store.size;
  for (let round = 0; round < 8; round++) {
    const before = store.size;
    for (const r of RULES) store.update(P + r);
    // 이행 속성은 속성마다 경로식으로 펼친다(SPARQL은 경로에 변수를 받지 않는다).
    const trans = store.query(P + 'SELECT DISTINCT ?p WHERE { ?p a owl:TransitiveProperty FILTER(isIRI(?p)) }') as Map<string, { value: string }>[];
    for (const row of trans) { const p = row.get('p')!.value; store.update(`${P}INSERT { ?s <${p}> ?o } WHERE { ?s <${p}>+ ?o FILTER(?s != ?o) }`); }
    if (store.size === before || store.size - start > MAX_INFERRED) break;
  }
  return store.size - start;
}

export type Outcome =
  | { kind: 'ask'; value: boolean; ms: number }
  | { kind: 'select'; vars: string[]; rows: Record<string, string>[]; total: number; ms: number }
  | { kind: 'graph'; total: number; ntriples: string; ms: number }
  | { kind: 'error'; message: string };

// 수와 참·거짓은 따옴표 없이 값만 보여 준다.
const PLAIN = /#(integer|decimal|double|float|boolean|int|long|nonNegativeInteger|positiveInteger)$/;
const show = (t: { termType: string; value: string; language?: string; datatype?: { value: string } }) =>
  t.termType === 'Literal'
    ? t.datatype && PLAIN.test(t.datatype.value) ? t.value : `"${t.value}"${t.language ? `@${t.language}` : t.datatype && !t.datatype.value.endsWith('#string') ? `^^<${t.datatype.value}>` : ''}`
    : t.termType === 'BlankNode' ? `_:${t.value}` : t.value;

/** 질의 하나를 실행한다. 갱신(INSERT, DELETE 등)은 하지 않는다. 결과 행은 limit 개까지만 돌려준다. */
export function runQuery(store: Store, query: string, limit = 200): Outcome {
  const t0 = performance.now();
  try {
    if (/^\s*(?:PREFIX[^\n]*\n|BASE[^\n]*\n|#[^\n]*\n|\s)*(INSERT|DELETE|LOAD|CLEAR|DROP|CREATE|ADD|MOVE|COPY|WITH)\b/i.test(query)) return { kind: 'error', message: 'Only queries are run here, not updates.' };
    const r = store.query(query, { base_iri: BASE });
    const ms = Math.round(performance.now() - t0);
    if (typeof r === 'boolean') return { kind: 'ask', value: r, ms };
    if (typeof r === 'string') return { kind: 'graph', total: 0, ntriples: r, ms };
    if (!r.length) return { kind: 'select', vars: [], rows: [], total: 0, ms };
    const first = r[0] as unknown;
    if (first instanceof Map) {
      const rows = r as Map<string, { termType: string; value: string }>[];
      const vars = [...new Set(rows.flatMap((b) => [...b.keys()]))];
      return { kind: 'select', vars, total: rows.length, ms, rows: rows.slice(0, limit).map((b) => Object.fromEntries([...b].map(([k, v]) => [k, show(v)]))) };
    }
    const quads = r as { subject: { termType: string; value: string }; predicate: { value: string }; object: { termType: string; value: string } }[];
    const ntriples = quads.slice(0, limit).map((q) => `${q.subject.termType === 'BlankNode' ? `_:${q.subject.value}` : `<${q.subject.value}>`} <${q.predicate.value}> ${q.object.termType === 'Literal' ? show(q.object) : q.object.termType === 'BlankNode' ? `_:${q.object.value}` : `<${q.object.value}>`} .`).join('\n');
    return { kind: 'graph', total: quads.length, ntriples, ms };
  } catch (e) {
    return { kind: 'error', message: String(e instanceof Error ? e.message : e).replace(/^Error:\s*/, '').slice(0, 300) };
  }
}

/** 통과 여부: ASK는 참이면, SELECT와 CONSTRUCT는 결과가 하나라도 있으면 통과. */
export const passed = (o: Outcome) => (o.kind === 'ask' ? o.value : o.kind === 'select' || o.kind === 'graph' ? o.total > 0 : null);

export type Violation = { focus: string; path: string | null; component: string; message: string; value: string | null; severity: string };
/** applied: 데이터에 대상이 하나라도 있는 형태 수. 형태의 이름과 데이터의 이름이 다르면 검사되지 않으므로 함께 알려 준다. */
export type ShaclReport = { conforms: boolean; results: Violation[]; shapes: number; applied: number; unmatched: string[] } | { error: string };

/** 데이터(Turtle)를 SHACL 형태(Turtle)로 검증한다. */
export async function validateShacl(dataTurtle: string, shapesTurtle: string): Promise<ShaclReport> {
  try {
    const [{ Parser, Store: N3Store }, { default: SHACLValidator }] = await Promise.all([import('n3'), import('rdf-validate-shacl')]);
    const parse = (t: string) => new Parser({ baseIRI: BASE }).parse(t);
    // N3 저장소는 RDF/JS DatasetCore를 따른다.
    const shapeQuads = parse(shapesTurtle), dataQuads = parse(dataTurtle);
    const validator = new SHACLValidator(new N3Store(shapeQuads) as unknown as ConstructorParameters<typeof SHACLValidator>[0]);
    const report = await validator.validate(validator.factory.dataset(dataQuads));
    const SH = 'http://www.w3.org/ns/shacl#', TYPE = 'http://www.w3.org/1999/02/22-rdf-syntax-ns#type';
    const predicates = new Set(dataQuads.map((q) => q.predicate.value));
    const typed = new Set(dataQuads.filter((q) => q.predicate.value === TYPE).map((q) => q.object.value));
    const targets = shapeQuads.filter((q) => q.predicate.value === SH + 'targetSubjectsOf' || q.predicate.value === SH + 'targetClass');
    const hit = (q: (typeof targets)[number]) => (q.predicate.value === SH + 'targetClass' ? typed.has(q.object.value) : predicates.has(q.object.value));
    const shapeIds = [...new Set(targets.map((q) => q.subject.value))];
    const applied = shapeIds.filter((id) => targets.some((q) => q.subject.value === id && hit(q))).length;
    const unmatched = [...new Set(targets.filter((q) => !hit(q)).map((q) => q.object.value))];
    const tail = (iri: string) => iri.replace(/^.*[#/]/, '');
    return {
      shapes: shapeIds.length, applied, unmatched,
      conforms: report.conforms,
      results: report.results.slice(0, 200).map((r) => ({
        focus: r.focusNode?.value ?? '',
        path: r.path?.value ?? null,
        component: tail(r.sourceConstraintComponent?.value ?? '').replace(/ConstraintComponent$/, ''),
        message: r.message.map((m) => m.value).join(' ') || '',
        value: r.value ? show(r.value as { termType: string; value: string }) : null,
        severity: tail(r.severity?.value ?? 'Violation'),
      })),
    };
  } catch (e) {
    return { error: String(e instanceof Error ? e.message : e).slice(0, 300) };
  }
}
