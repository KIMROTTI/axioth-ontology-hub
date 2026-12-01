// 설계 결정 질문: 남긴 역량 질문이 기대는 개념과 관계의 성질을 정하는 질문.
// 데이터를 조회해 답하는 질문이 아니라 설계자나 전문가가 답하는 질문이며, 답은 OWL 공리가 된다.
// 유형은 Keet & Khan, "Discerning and Characterising Types of Competency Questions for Ontologies" (arXiv:2412.13688)의
// 상위 정렬(foundational), 메타속성(metaproperty), 관계(relationship) 질문을 따랐고, 서로소는 제약 확인으로 따로 묶었다.
// 언어 모델을 쓰지 않고 틀로 만든다.

export type DesignKind = 'occurrent' | 'rigid' | 'disjoint' | 'valueKind' | 'domainRange' | 'symmetry' | 'transitive' | 'functional' | 'arity';
export type DesignGroup = 'foundational' | 'metaproperty' | 'relationship' | 'constraint';
export type DesignQ = { id: string; kind: DesignKind; group: DesignGroup; a: string; b?: string; d?: string; r?: string; answers: string[] };
type Concept = { id: string; kind: 'class' | 'property'; label: string; signature: string | null };

export const GROUP_OF: Record<DesignKind, DesignGroup> = {
  occurrent: 'foundational', rigid: 'metaproperty', disjoint: 'constraint',
  valueKind: 'relationship', domainRange: 'relationship', symmetry: 'relationship', transitive: 'relationship', functional: 'relationship', arity: 'relationship',
};
const ANSWERS: Record<DesignKind, string[]> = {
  occurrent: ['yes', 'no', 'unsure'], rigid: ['yes', 'no', 'unsure'], disjoint: ['no', 'yes', 'unsure'],
  valueKind: ['thing', 'value'], domainRange: ['yes', 'no'], symmetry: ['always', 'never', 'sometimes'], transitive: ['yes', 'no'], functional: ['yes', 'no'], arity: ['no', 'yes'],
};
const MAX_CLASSES = 8, MAX_PROPERTIES = 8, MAX_PAIRS = 6;

/**
 * 질문들이 기대는 개념 가운데 자주 쓰인 것부터, 개념마다 정해야 할 질문을 만든다.
 * 대칭·이행성은 다른 개체를 가리키는 관계에만 뜻이 있으므로, 정의역·치역이 알려져 있거나 "개체를 가리킨다"고 답한 속성에만 묻는다.
 */
export function designQuestions(used: Concept[][], answers: Record<string, string> = {}): DesignQ[] {
  const freq = new Map<string, { c: Concept; n: number }>();
  for (const cs of used) for (const c of cs) { const e = freq.get(c.id) || { c, n: 0 }; e.n++; freq.set(c.id, e); }
  const ranked = [...freq.values()].sort((x, y) => y.n - x.n || x.c.label.localeCompare(y.c.label)).map((e) => e.c);
  const classes = ranked.filter((c) => c.kind === 'class').slice(0, MAX_CLASSES);
  const props = ranked.filter((c) => c.kind === 'property').slice(0, MAX_PROPERTIES);
  const out: DesignQ[] = [];
  const add = (kind: DesignKind, id: string, q: Omit<DesignQ, 'id' | 'kind' | 'group' | 'answers'>) => out.push({ id: `${kind}:${id}`, kind, group: GROUP_OF[kind], answers: ANSWERS[kind], ...q });
  for (const c of classes) add('occurrent', c.id, { a: c.label });
  for (const c of classes) add('rigid', c.id, { a: c.label });
  // 서로소는 가장 자주 쓰인 클래스끼리만 묻는다. 이름이 사실상 같은 쌍은 건너뛴다.
  const top = classes.slice(0, 5);
  let pairs = 0;
  for (let i = 0; i < top.length && pairs < MAX_PAIRS; i++) for (let j = i + 1; j < top.length && pairs < MAX_PAIRS; j++) {
    if (top[i].label.toLowerCase() === top[j].label.toLowerCase()) continue;
    add('disjoint', `${top[i].id}|${top[j].id}`, { a: top[i].label, b: top[j].label });
    pairs++;
  }
  for (const p of props) {
    const [d, r] = (p.signature || '').split(' → ');
    if (d && r) add('domainRange', p.id, { a: p.label, d, r });
    else add('valueKind', p.id, { a: p.label });
    if ((d && r) || answers[`valueKind:${p.id}`] === 'thing') {
      add('symmetry', p.id, { a: p.label });
      add('transitive', p.id, { a: p.label });
    }
    add('functional', p.id, { a: p.label });
    add('arity', p.id, { a: p.label });
  }
  return out;
}

/** 답이 무엇이 되는지 짧게. 화면에서 답 옆에 보여 준다. */
export function consequence(kind: DesignKind, answer: string): string | null {
  const m: Record<string, string> = {
    'occurrent:yes': 'BFO occurrent', 'occurrent:no': 'BFO continuant', 'rigid:yes': 'rigid (type)', 'rigid:no': 'anti-rigid (role or phase)',
    'disjoint:no': 'owl:disjointWith', 'valueKind:thing': 'owl:ObjectProperty', 'valueKind:value': 'owl:DatatypeProperty', 'domainRange:yes': 'rdfs:domain, rdfs:range', 'symmetry:always': 'owl:SymmetricProperty', 'symmetry:never': 'owl:AsymmetricProperty',
    'transitive:yes': 'owl:TransitiveProperty', 'functional:no': 'owl:FunctionalProperty', 'arity:yes': 'n-ary relation pattern',
  };
  return m[`${kind}:${answer}`] ?? null;
}

/** 클래스는 대문자로 시작하는 낙타 표기, 속성은 소문자로 시작하는 낙타 표기. */
export function localName(label: string, kind: 'class' | 'property'): string {
  const name = label.replace(/([a-z0-9])([A-Z])/g, '$1 $2').split(/[^A-Za-z0-9]+/).filter(Boolean).map((x) => x[0].toUpperCase() + x.slice(1)).join('') || 'Thing';
  return kind === 'class' ? name : name[0].toLowerCase() + name.slice(1);
}

/** 답에서 나온 공리. 개념 id별 추가 줄과, 따로 적을 문장(서로소, 새로 필요한 클래스)을 돌려준다. */
export function axioms(qs: DesignQ[], answers: Record<string, string>, nameOf: (id: string) => string | undefined, declared: Set<string>) {
  const lines = new Map<string, string[]>();
  const types = new Map<string, string[]>();
  const extra: string[] = [];
  const needClass = new Set<string>();
  const push = (m: Map<string, string[]>, id: string, v: string) => m.set(id, [...(m.get(id) || []), v]);
  let usesBfo = false;
  for (const q of qs) {
    const ans = answers[q.id];
    if (!ans) continue;
    const id = q.id.slice(q.id.indexOf(':') + 1);
    switch (`${q.kind}:${ans}`) {
      case 'occurrent:yes': push(lines, id, 'rdfs:subClassOf obo:BFO_0000003'); usesBfo = true; break;
      case 'occurrent:no': push(lines, id, 'rdfs:subClassOf obo:BFO_0000002'); usesBfo = true; break;
      case 'rigid:yes': push(lines, id, 'rdfs:comment "OntoClean: rigid. Every instance is necessarily an instance for as long as it exists."'); break;
      case 'rigid:no': push(lines, id, 'rdfs:comment "OntoClean: anti-rigid. Consider modelling it as a role or phase of a rigid class."'); break;
      case 'disjoint:no': { const [a, b] = id.split('|').map(nameOf); if (a && b) extra.push(`:${a} owl:disjointWith :${b} .`); break; }
      case 'valueKind:thing': push(types, id, 'owl:ObjectProperty'); break;
      case 'valueKind:value': push(types, id, 'owl:DatatypeProperty'); break;
      case 'domainRange:yes': {
        const d = localName(q.d!, 'class'), r = localName(q.r!, 'class');
        push(lines, id, `rdfs:domain :${d}`); push(lines, id, `rdfs:range :${r}`); push(types, id, 'owl:ObjectProperty');
        for (const [label, n] of [[q.d!, d], [q.r!, r]]) if (!declared.has(n)) needClass.add(`${n}\t${label}`);
        break;
      }
      case 'symmetry:always': push(types, id, 'owl:SymmetricProperty'); push(types, id, 'owl:ObjectProperty'); break;
      case 'symmetry:never': push(types, id, 'owl:AsymmetricProperty'); push(types, id, 'owl:ObjectProperty'); break;
      case 'transitive:yes': push(types, id, 'owl:TransitiveProperty'); push(types, id, 'owl:ObjectProperty'); break;
      case 'functional:no': push(types, id, 'owl:FunctionalProperty'); break;
      case 'arity:yes': push(lines, id, 'rdfs:comment "Needs more than two participants. Consider the n-ary relation pattern (https://www.w3.org/TR/swbp-n-aryRelations/)."'); break;
    }
  }
  return { lines, types, extra, needClass: [...needClass].map((x) => x.split('\t') as [string, string]), usesBfo };
}

/**
 * 답에서 SHACL 형태를 만든다. SHACL Core로 적을 수 있는 것만 만든다:
 * 정의역·치역은 sh:class, 하나 대 여럿이 아니면 sh:maxCount 1, 개체·값 구분은 sh:nodeKind, 겹칠 수 없으면 sh:not.
 * 대칭·비대칭·이행성은 추론기가 다룰 일이므로 형태로 만들지 않고 주석으로 남긴다.
 */
export function shaclShapes(qs: DesignQ[], answers: Record<string, string>, nameOf: (id: string) => string | undefined, header: string[] = [], iriFor?: (label: string, kind: 'class' | 'property') => string | undefined): { turtle: string; count: number } {
  // 내 초안에 같은 이름의 용어가 있으면 그 IRI를 쓰고, 없으면 뼈대의 이름(:Work 등)을 쓴다.
  const ref = (label: string, kind: 'class' | 'property', local: string) => { const iri = iriFor?.(label, kind); return iri ? `<${iri}>` : `:${local}`; };
  type Prop = { name: string; ref: string; label: string; domain?: string; range?: string; max?: number; kind?: string; from: string[] };
  const props = new Map<string, Prop>();
  const disjoint: { a: string; b: string; ra: string; rb: string; la: string; lb: string }[] = [];
  const skipped: string[] = [];
  const prop = (id: string, label: string) => { const name = nameOf(id); if (!name) return null; const p = props.get(id) || { name, ref: ref(label, 'property', name), label, from: [] }; props.set(id, p); return p; };
  for (const q of qs) {
    const ans = answers[q.id];
    if (!ans) continue;
    const id = q.id.slice(q.id.indexOf(':') + 1);
    const key = `${q.kind}:${ans}`;
    if (key === 'domainRange:yes') { const p = prop(id, q.a); if (p) { p.domain = ref(q.d!, 'class', localName(q.d!, 'class')); p.range = ref(q.r!, 'class', localName(q.r!, 'class')); p.from.push(`${q.a}: ${q.d} -> ${q.r}`); } }
    else if (key === 'functional:no') { const p = prop(id, q.a); if (p) { p.max = 1; p.from.push(`${q.a}: at most one`); } }
    else if (key === 'valueKind:thing' || key === 'valueKind:value') { const p = prop(id, q.a); if (p) { p.kind = ans === 'thing' ? 'sh:BlankNodeOrIRI' : 'sh:Literal'; p.from.push(`${q.a}: points to ${ans === 'thing' ? 'a thing' : 'a value'}`); } }
    else if (key === 'disjoint:no') { const [a, b] = id.split('|').map(nameOf); if (a && b) disjoint.push({ a, b, ra: ref(q.a, 'class', a), rb: ref(q.b!, 'class', b), la: q.a, lb: q.b! }); }
    else if (['symmetry:always', 'symmetry:never', 'transitive:yes'].includes(key)) skipped.push(`${q.a}: ${key.replace(':', ' ')}`);
  }
  const lit = (v: string) => `"${v.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`;
  const blocks: string[] = [];
  for (const p of props.values()) {
    if (!p.domain && !p.range && !p.max && !p.kind) continue;
    const short = (r: string) => r.replace(/^<.*[#/]([^#/>]+)>$/, '$1').replace(/^:/, '');
    const inner = [`sh:path ${p.ref}`, ...(p.max ? ['sh:maxCount 1'] : []), ...(p.kind ? [`sh:nodeKind ${p.kind}`] : []), ...(p.range && p.kind !== 'sh:Literal' ? [`sh:class ${p.range}`] : []),
      `sh:message ${lit(`"${p.label}": ${[p.max ? 'at most one value' : '', p.kind ? (p.kind === 'sh:Literal' ? 'the value must be a literal' : 'the value must be a resource') : '', p.range && p.kind !== 'sh:Literal' ? `the value must be a ${short(p.range)}` : ''].filter(Boolean).join('; ')}`)}`];
    blocks.push([
      ...p.from.map((f) => `# ${f}`),
      `:${p.name}Shape a sh:NodeShape ;`,
      `  sh:targetSubjectsOf ${p.ref} ;`,
      ...(p.domain ? [`  sh:class ${p.domain} ;`, `  sh:message ${lit(`Only a ${short(p.domain)} can have "${p.label}"`)} ;`] : []),
      `  sh:property [ ${inner.join(' ; ')} ] .`,
    ].join('\n'));
  }
  for (const d of disjoint) blocks.push([`# Nothing is both a ${d.la} and a ${d.lb}`, `:${d.a}Not${d.b}Shape a sh:NodeShape ;`, `  sh:targetClass ${d.ra} ;`, `  sh:not [ sh:class ${d.rb} ] ;`, `  sh:message ${lit(`A ${d.la} cannot also be a ${d.lb}`)} .`].join('\n'));
  const turtle = [
    ...header.map((h) => `# ${h}`),
    '@prefix : <https://example.org/my-ontology#> .', '@prefix sh: <http://www.w3.org/ns/shacl#> .', '',
    ...blocks.flatMap((b) => [b, '']),
    ...(skipped.length ? ['# Not expressed as shapes (left to a reasoner, see the Turtle skeleton):', ...skipped.map((s) => `#   ${s}`), ''] : []),
  ].join('\n');
  return { turtle, count: blocks.length };
}
