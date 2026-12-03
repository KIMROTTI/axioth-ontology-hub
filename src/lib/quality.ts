// 실험실의 품질 점검. OOPS!와 FOOPS!가 보는 항목 가운데 파일만 보고 확실히 말할 수 있는 것을 브라우저에서 확인한다.
// 추론은 하지 않는다. 각 항목은 걸린 용어의 수와 예시를 돌려준다.

type Q = { subject: { termType: string; value: string }; predicate: { value: string }; object: { termType: string; value: string } };
type T = { iri: string; own?: boolean; label: string; labels: Record<string, string>; comment: string | null; deprecated?: boolean; parents: string[]; kind?: string; domain?: string[]; range?: string[]; rel?: ([string, string] | [string, string, string])[] };
type H = { ontologyIri?: string | null; title?: string | null; versionInfo?: string | null; versionIri?: string | null; license?: string | null } | null;

export type QualityId = 'labels' | 'definitions' | 'domainRange' | 'undeclared' | 'isolated' | 'cycles' | 'naming' | 'header';
export type QualityCheck = { id: QualityId; count: number; total: number; examples: string[] };

const RDF_TYPE = 'http://www.w3.org/1999/02/22-rdf-syntax-ns#type';
const THING = new Set(['http://www.w3.org/2002/07/owl#Thing', 'http://www.w3.org/2000/01/rdf-schema#Resource']);
const local = (iri: string) => iri.replace(/^.*[#/]/, '');
// OBO처럼 번호로 된 이름은 이름 규칙을 따지지 않는다.
const isId = (name: string) => /^[A-Za-z]+_\d+$/.test(name) || !/[A-Za-z]/.test(name);

export function checkQuality(classes: T[], properties: T[], header: H, quads: Q[], ownNs: string): QualityCheck[] {
  const own = <X extends T>(xs: X[]) => xs.filter((x) => x.iri.startsWith(ownNs) && !x.deprecated);
  const cls = own(classes), props = own(properties), terms = [...cls, ...props];
  const name = (iri: string) => local(iri) || iri;
  const pick = (xs: T[]) => xs.slice(0, 12).map((x) => name(x.iri));
  const out: QualityCheck[] = [];

  const noLabel = terms.filter((x) => !Object.keys(x.labels).length);
  out.push({ id: 'labels', count: noLabel.length, total: terms.length, examples: pick(noLabel) });
  const noDef = terms.filter((x) => !x.comment);
  out.push({ id: 'definitions', count: noDef.length, total: terms.length, examples: pick(noDef) });
  const typed = props.filter((p) => p.kind === 'object' || p.kind === 'datatype');
  const noDR = typed.filter((p) => !p.domain?.length || !p.range?.length);
  out.push({ id: 'domainRange', count: noDR.length, total: typed.length, examples: noDR.slice(0, 12).map((p) => `${name(p.iri)} (${[!p.domain?.length && 'domain', !p.range?.length && 'range'].filter(Boolean).join(', ')})`) });

  // 자기 네임스페이스에서 쓰였는데 선언되지 않은 용어: 상위 클래스·정의역·치역·제약·타입·술어 자리에 나온 것만 본다(개체는 빼고).
  const declared = new Set([...classes, ...properties].map((x) => x.iri));
  const usedAsTerm = new Set<string>();
  for (const x of [...classes, ...properties]) for (const v of [...x.parents, ...(x.domain || []), ...(x.range || []), ...(x.rel || []).flatMap(([p, o]) => [p, o])]) usedAsTerm.add(v);
  for (const q of quads) {
    usedAsTerm.add(q.predicate.value);
    if (q.predicate.value === RDF_TYPE && q.object.termType === 'NamedNode') usedAsTerm.add(q.object.value);
  }
  const undeclared = [...usedAsTerm].filter((i) => i.startsWith(ownNs) && i !== ownNs && !declared.has(i)).sort();
  out.push({ id: 'undeclared', count: undeclared.length, total: usedAsTerm.size, examples: undeclared.slice(0, 12).map(name) });

  // 고립된 클래스: 상위도 하위도 없고, 어떤 속성·제약도 가리키지 않으며, 어떤 개체의 타입도 아닌 것.
  const linked = new Set<string>();
  for (const c of classes) {
    if (c.parents.some((p) => !THING.has(p))) linked.add(c.iri);
    for (const p of c.parents) linked.add(p);
    if (c.rel?.length) { linked.add(c.iri); for (const [, o] of c.rel) linked.add(o); }
  }
  for (const p of properties) for (const v of [...(p.domain || []), ...(p.range || [])]) linked.add(v);
  for (const q of quads) if (q.predicate.value === RDF_TYPE && !declared.has(q.subject.value)) linked.add(q.object.value);
  const isolated = cls.filter((c) => !linked.has(c.iri));
  out.push({ id: 'isolated', count: cls.length > 1 ? isolated.length : 0, total: cls.length, examples: cls.length > 1 ? pick(isolated) : [] });

  // 상속 순환: 깊이 우선 탐색으로 되돌아오는 간선을 찾는다.
  const parentsOf = new Map(classes.map((c) => [c.iri, c.parents]));
  const state = new Map<string, 1 | 2>();
  const inCycle = new Set<string>();
  const visit = (n: string, path: string[]) => {
    state.set(n, 1);
    for (const p of parentsOf.get(n) || []) {
      if (state.get(p) === 1) path.slice(path.indexOf(p)).concat(n).forEach((x) => inCycle.add(x));
      else if (!state.has(p) && parentsOf.has(p)) visit(p, [...path, n]);
    }
    state.set(n, 2);
  };
  for (const c of classes) if (!state.has(c.iri)) visit(c.iri, []);
  const cyc = [...inCycle].filter((i) => i !== undefined);
  out.push({ id: 'cycles', count: cyc.length, total: classes.length, examples: cyc.slice(0, 12).map(name) });

  const badName = [...cls.filter((c) => !isId(local(c.iri)) && /^[a-z]/.test(local(c.iri))), ...props.filter((p) => !isId(local(p.iri)) && /^[A-Z]/.test(local(p.iri)))];
  out.push({ id: 'naming', count: badName.length, total: terms.length, examples: pick(badName) });

  const missing = [
    !header?.ontologyIri && 'owl:Ontology',
    !header?.title && 'dcterms:title',
    !header?.versionInfo && !header?.versionIri && 'owl:versionInfo',
    !header?.license && 'dcterms:license',
  ].filter(Boolean) as string[];
  out.push({ id: 'header', count: missing.length, total: 4, examples: missing });
  return out;
}
