// "한 흐름으로 만들기"(/make/flow)의 계산. 화면 없이 도는 순수 함수만 둔다 (ADR 0020).
//   프로젝트   질문, 의미계층(클래스·속성), 개체, 질의를 한 파일(axioth.project.json)에 담는다. kmeta 같은 다른 도구가 이 파일을 읽고 쓴다.
//   점검       질문 글 검사(질문 보드와 같은 lint)와 질문마다 필요한 개념.
//   제작       질문이 요구하는 개념에서 클래스·속성을 만들고, Turtle·SHACL로 적는다.
//   질의       질문마다 SPARQL을 만들고, 브라우저의 Oxigraph로 돌린 결과로 질문의 상태를 정한다.
// 언어 모델을 부르지 않고 서버에 아무것도 보내지 않는다. 공개 용어 찾기만 이름을 보낸다(화면이 알린다).
import { lint as lintQuestions } from '../../packages/axioth/src/cq/scope.mjs';

export type Priority = 'must' | 'should' | 'could';
export const PRIORITIES: Priority[] = ['must', 'should', 'could'];
/** 질문의 전제: from 클래스가 via 속성으로 to(클래스 또는 값의 종류)에 이어진다. 하나만 적어도 된다. */
export type Ask = { from?: string; via?: string; to?: string };
export type Question = {
  id: string; text: string; priority: Priority; asks: Ask[];
  held?: boolean; reason?: string;
  /** 손으로 고친 질의. 없으면 전제에서 만든다. */
  sparql?: string;
  /** 2단계에서 점검을 마쳤다. */
  ok?: boolean;
};
export type Cls = { name: string; label: string; parent?: string; comment?: string; reuse?: string };
export type Prop = { name: string; label: string; kind: 'object' | 'data'; domain?: string; range?: string; required?: boolean; single?: boolean; inverse?: string; reuse?: string };
/** 개체. values는 속성 이름 → 값(개체 속성이면 다른 개체의 id). */
export type Thing = { id: string; cls: string; label?: string; values: Record<string, string> };
export type Project = {
  format: 'axioth.project'; version: 1;
  title: string; purpose: string; lang: 'ko' | 'en'; ns: string;
  questions: Question[]; classes: Cls[]; props: Prop[]; things: Thing[];
  /** 개체 표 밖에서 붙여 넣은 데이터(Turtle). */
  extraData?: string;
  updated?: string;
};

export const FORMAT = 'axioth.project';
export const DATATYPES = ['string', 'integer', 'decimal', 'date', 'dateTime', 'boolean'] as const;
export const isDatatype = (s?: string) => !!s && (DATATYPES as readonly string[]).includes(s.replace(/^xsd:/, ''));

export function emptyProject(lang: 'ko' | 'en', title = ''): Project {
  return { format: FORMAT, version: 1, title, purpose: '', lang, ns: 'https://example.org/my-ontology/', questions: [], classes: [], props: [], things: [] };
}

// ---- 이름 ----
// 이름은 그대로 IRI의 끝이 된다. 띄어쓰기와 기호는 지우고, 로마자면 낙타 꼴로 잇는다. 한글 이름도 그대로 둔다(Turtle과 SPARQL이 받는다).
const words = (s: string) => s.normalize('NFC').split(/[^\p{L}\p{N}_]+/u).filter(Boolean);
const cap = (w: string) => w.charAt(0).toUpperCase() + w.slice(1);
export function className(s: string): string {
  const w = words(s);
  if (!w.length) return '';
  const name = w.map((x, i) => (/^[a-z]/.test(x) || i > 0 ? cap(x) : x)).join('');
  return /^\p{N}/u.test(name) ? `C${name}` : name;
}
export function propName(s: string): string {
  const w = words(s);
  if (!w.length) return '';
  const name = w.map((x, i) => (i === 0 ? x.charAt(0).toLowerCase() + x.slice(1) : cap(x))).join('');
  return /^\p{N}/u.test(name) ? `p${name}` : name;
}
export const thingId = (s: string) => words(s).join('_') || 'x';

export function nextId(questions: Question[]): string {
  const n = Math.max(0, ...questions.map((q) => Number(/^Q(\d+)$/.exec(q.id)?.[1] ?? 0)));
  return `Q${n + 1}`;
}

// ---- 질문이 요구하는 개념 ----
export type Need = { name: string; kind: 'class' | 'object' | 'data'; questions: string[]; top: Priority; domain?: string; range?: string };
const better = (a: Priority, b: Priority) => (PRIORITIES.indexOf(a) <= PRIORITIES.indexOf(b) ? a : b);

/** 남긴(보류하지 않은) 질문들의 전제에서 필요한 클래스와 속성을 모은다. 속성의 정의역·치역은 처음 나온 전제를 따른다. */
export function needs(questions: Question[]): Need[] {
  const by = new Map<string, Need>();
  const add = (name: string, kind: Need['kind'], q: Question, extra: Partial<Need> = {}) => {
    if (!name) return;
    const key = `${kind === 'class' ? 'c' : 'p'}:${name}`;
    const cur = by.get(key);
    if (cur) {
      if (!cur.questions.includes(q.id)) cur.questions.push(q.id);
      cur.top = better(cur.top, q.priority);
      cur.domain ??= extra.domain; cur.range ??= extra.range;
    } else by.set(key, { name, kind, questions: [q.id], top: q.priority, ...extra });
  };
  for (const q of questions.filter((x) => !x.held)) for (const a of q.asks) {
    if (a.from) add(a.from, 'class', q);
    if (a.to && !isDatatype(a.to)) add(a.to, 'class', q);
    if (a.via) add(a.via, isDatatype(a.to) ? 'data' : 'object', q, { domain: a.from, range: a.to ? (isDatatype(a.to) ? `xsd:${a.to.replace(/^xsd:/, '')}` : a.to) : undefined });
  }
  return [...by.values()].sort((a, b) => b.questions.length - a.questions.length || a.name.localeCompare(b.name));
}

/** 클래스와 그 상위 클래스들. */
export function ancestors(name: string, classes: Cls[]): string[] {
  const parent = new Map(classes.map((c) => [c.name, c.parent]));
  const out: string[] = [];
  let cur = parent.get(name);
  while (cur && !out.includes(cur) && cur !== name) { out.push(cur); cur = parent.get(cur); }
  return out;
}
const kin = (a: string, b: string, classes: Cls[]) => a === b || ancestors(a, classes).includes(b) || ancestors(b, classes).includes(a);

export type Gap =
  | { code: 'missingClass'; name: string }
  | { code: 'missingProp'; name: string; domain?: string; range?: string; kind: 'object' | 'data' }
  | { code: 'domain'; name: string; asked: string; declared: string }
  | { code: 'range'; name: string; asked: string; declared: string };

/** 질문 하나가 의미계층에서 아직 갖추지 못한 것. 없는 개념과, 속성이 질문과 다른 클래스를 잇는 경우. */
export function gaps(q: Question, p: Pick<Project, 'classes' | 'props'>): Gap[] {
  const cls = new Set(p.classes.map((c) => c.name));
  const props = new Map(p.props.map((x) => [x.name, x]));
  const out: Gap[] = [];
  const seen = new Set<string>();
  const push = (g: Gap) => { const k = `${g.code}:${g.name}`; if (!seen.has(k)) { seen.add(k); out.push(g); } };
  for (const a of q.asks) {
    if (a.from && !cls.has(a.from)) push({ code: 'missingClass', name: a.from });
    if (a.to && !isDatatype(a.to) && !cls.has(a.to)) push({ code: 'missingClass', name: a.to });
    if (!a.via) continue;
    const d = props.get(a.via);
    if (!d) { push({ code: 'missingProp', name: a.via, domain: a.from, range: a.to && (isDatatype(a.to) ? `xsd:${a.to.replace(/^xsd:/, '')}` : a.to), kind: isDatatype(a.to) ? 'data' : 'object' }); continue; }
    if (a.from && d.domain && cls.has(a.from) && !kin(a.from, d.domain, p.classes)) push({ code: 'domain', name: a.via, asked: a.from, declared: d.domain });
    if (a.to && d.range && !isDatatype(a.to) && cls.has(a.to) && !d.range.startsWith('xsd:') && !kin(a.to, d.range, p.classes)) push({ code: 'range', name: a.via, asked: a.to, declared: d.range });
  }
  return out;
}

/** 빠진 개념을 만든다. 질문의 전제에서 정의역과 치역을 가져온다. */
export function fillGaps(p: Project, list: Gap[]): Project {
  const classes = [...p.classes], props = [...p.props];
  for (const g of list) {
    if (g.code === 'missingClass' && !classes.some((c) => c.name === g.name)) classes.push({ name: g.name, label: g.name });
    if (g.code === 'missingProp' && !props.some((x) => x.name === g.name)) {
      props.push({ name: g.name, label: g.name, kind: g.kind, domain: g.domain, range: g.range });
      for (const c of [g.domain, g.kind === 'object' ? g.range : undefined]) if (c && !classes.some((x) => x.name === c)) classes.push({ name: c, label: c });
    }
  }
  return { ...p, classes, props };
}

/** 어떤 질문도 쓰지 않는 클래스와 속성. 쓰이는 클래스의 상위 클래스(계층을 이룬다)와 하위 클래스(상위를 묻는 질문의 답이 된다)는 뺀다. */
export function unused(p: Project): { classes: string[]; props: string[] } {
  const active = p.questions.filter((q) => !q.held);
  const usedC = new Set<string>(), usedP = new Set<string>();
  for (const q of active) for (const a of q.asks) { if (a.from) usedC.add(a.from); if (a.to) usedC.add(a.to); if (a.via) usedP.add(a.via); }
  for (const q of active) if (q.sparql) for (const n of namesInSparql(q.sparql, p.ns)) { usedC.add(n); usedP.add(n); }
  const direct = [...usedC];
  for (const c of direct) for (const a of ancestors(c, p.classes)) usedC.add(a);
  for (const c of p.classes) if (ancestors(c.name, p.classes).some((a) => direct.includes(a))) usedC.add(c.name);
  for (const x of p.props) if (x.inverse && usedP.has(x.inverse)) usedP.add(x.name);
  return { classes: p.classes.filter((c) => !usedC.has(c.name)).map((c) => c.name), props: p.props.filter((x) => !usedP.has(x.name)).map((x) => x.name) };
}

// ---- 점검 ----
export type Issue = { id: string; code: string; detail?: string };
/** 질문 보드와 같은 글 검사에, 이 화면의 검사를 더한다: 필요한 개념이 없는 질문, 클래스가 빠진 속성. */
export function check(p: Project): Issue[] {
  const names = new Set([...p.classes.flatMap((c) => [c.name, c.label]), ...p.props.flatMap((x) => [x.name, x.label])].map((s) => s.toLowerCase()));
  const active = p.questions.filter((q) => !q.held);
  const out: Issue[] = (lintQuestions(active.map((q) => ({ id: q.id, question: q.text })), names) as Issue[]).filter((i) => i.code !== 'noExpected');
  for (const q of active) {
    if (!q.asks.length && !q.sparql) out.push({ id: q.id, code: 'noAsks' });
    for (const a of q.asks) if (a.via && !a.from && !a.to) out.push({ id: q.id, code: 'looseVia', detail: a.via });
  }
  return out;
}

// ---- Turtle ----
const esc = (s: string) => s.replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\r?\n/g, '\\n');
const lit = (s: string, lang: string) => `"${esc(s)}"@${lang}`;
const ref = (name: string) => (name.startsWith('xsd:') ? name : `:${name}`);
const HEAD = (ns: string) => `@prefix : <${ns}> .\n@prefix owl: <http://www.w3.org/2002/07/owl#> .\n@prefix rdfs: <http://www.w3.org/2000/01/rdf-schema#> .\n@prefix xsd: <http://www.w3.org/2001/XMLSchema#> .\n@prefix skos: <http://www.w3.org/2004/02/skos/core#> .\n`;

export function ontologyTurtle(p: Project): string {
  const out = [HEAD(p.ns), `<${p.ns}> a owl:Ontology${p.title ? ` ;\n    rdfs:label ${lit(p.title, p.lang)}` : ''}${p.purpose ? ` ;\n    rdfs:comment ${lit(p.purpose, p.lang)}` : ''} .\n`];
  for (const c of p.classes) {
    const lines = [`:${c.name} a owl:Class`, `rdfs:label ${lit(c.label || c.name, p.lang)}`];
    if (c.parent) lines.push(`rdfs:subClassOf :${c.parent}`);
    if (c.comment) lines.push(`rdfs:comment ${lit(c.comment, p.lang)}`);
    if (c.reuse) lines.push(`skos:closeMatch <${c.reuse}>`);
    out.push(lines.join(' ;\n    ') + ' .');
  }
  if (p.props.length) out.push('');
  for (const x of p.props) {
    const types = [x.kind === 'object' ? 'owl:ObjectProperty' : 'owl:DatatypeProperty', ...(x.single ? ['owl:FunctionalProperty'] : [])];
    const lines = [`:${x.name} a ${types.join(', ')}`, `rdfs:label ${lit(x.label || x.name, p.lang)}`];
    if (x.domain) lines.push(`rdfs:domain :${x.domain}`);
    if (x.range) lines.push(`rdfs:range ${ref(x.range)}`);
    if (x.inverse && x.kind === 'object') lines.push(`owl:inverseOf :${x.inverse}`);
    if (x.reuse) lines.push(`skos:closeMatch <${x.reuse}>`);
    out.push(lines.join(' ;\n    ') + ' .');
  }
  return out.join('\n') + '\n';
}

/** 꼭 있어야 함(required), 하나만(single)을 SHACL로. 개체 속성은 치역의 클래스도 검사한다. */
export function shapesTurtle(p: Project): { turtle: string; count: number } {
  const byClass = new Map<string, Prop[]>();
  for (const x of p.props) if (x.domain && (x.required || x.single)) { if (!byClass.has(x.domain)) byClass.set(x.domain, []); byClass.get(x.domain)!.push(x); }
  const out = [HEAD(p.ns) + '@prefix sh: <http://www.w3.org/ns/shacl#> .\n'];
  for (const [cls, props] of byClass) {
    const ps = props.map((x) => {
      const rows = [`sh:path :${x.name}`];
      if (x.required) rows.push('sh:minCount 1');
      if (x.single) rows.push('sh:maxCount 1');
      if (x.range?.startsWith('xsd:')) rows.push(`sh:datatype ${x.range}`);
      else if (x.range) rows.push(`sh:class :${x.range}`);
      return `[ ${rows.join(' ; ')} ]`;
    });
    out.push(`:${cls}Shape a sh:NodeShape ;\n    sh:targetClass :${cls} ;\n    sh:property ${ps.join(' ,\n        ')} .`);
  }
  return { turtle: out.join('\n') + '\n', count: byClass.size };
}

const DATA_NS = (ns: string) => `${ns.replace(/[#/]?$/, '')}/id/`;
export function dataTurtle(p: Project): string {
  const props = new Map(p.props.map((x) => [x.name, x]));
  const out = [HEAD(p.ns) + `@prefix d: <${DATA_NS(p.ns)}> .\n`];
  for (const t of p.things) {
    const lines = [`d:${thingId(t.id)} a :${t.cls}`];
    if (t.label) lines.push(`rdfs:label ${lit(t.label, p.lang)}`);
    for (const [k, v] of Object.entries(t.values)) {
      if (!v.trim()) continue;
      const x = props.get(k);
      if (x?.kind === 'object') { lines.push(`:${k} d:${thingId(v)}`); continue; }
      const dt = x?.range?.startsWith('xsd:') ? x.range : 'xsd:string';
      lines.push(`:${k} ${dt === 'xsd:string' ? `"${esc(v)}"` : `"${esc(v.trim())}"^^${dt}`}`);
    }
    out.push(lines.join(' ;\n    ') + ' .');
  }
  return out.join('\n') + '\n';
}

// ---- Turtle 읽기 ----
const RDF_TYPE = 'http://www.w3.org/1999/02/22-rdf-syntax-ns#type';
const OWL = 'http://www.w3.org/2002/07/owl#', RDFS = 'http://www.w3.org/2000/01/rdf-schema#', XSD = 'http://www.w3.org/2001/XMLSchema#';
const tail = (iri: string) => iri.replace(/^.*[#/]/, '');
const nsOf = (iri: string) => iri.slice(0, iri.length - tail(iri).length);

/** 붙여 넣은 온톨로지(Turtle)에서 클래스와 속성을 읽어 의미계층으로 바꾼다. 가장 많이 쓰인 네임스페이스를 프로젝트의 것으로 본다. */
export async function readOntology(text: string, lang: 'ko' | 'en'): Promise<Pick<Project, 'ns' | 'classes' | 'props'>> {
  const { Parser } = await import('n3');
  const quads = new Parser().parse(text);
  const typesOf = new Map<string, Set<string>>();
  const val = new Map<string, Map<string, { value: string; language?: string; termType: string }[]>>();
  for (const q of quads) {
    if (q.subject.termType !== 'NamedNode') continue;
    const s = q.subject.value, pr = q.predicate.value;
    if (pr === RDF_TYPE) { if (!typesOf.has(s)) typesOf.set(s, new Set()); typesOf.get(s)!.add(q.object.value); }
    if (!val.has(s)) val.set(s, new Map());
    const m = val.get(s)!;
    if (!m.has(pr)) m.set(pr, []);
    m.get(pr)!.push(q.object as { value: string; language?: string; termType: string });
  }
  const is = (s: string, t: string) => typesOf.get(s)?.has(t);
  const classIris = [...typesOf.keys()].filter((s) => is(s, OWL + 'Class') || is(s, RDFS + 'Class'));
  const propIris = [...typesOf.keys()].filter((s) => is(s, OWL + 'ObjectProperty') || is(s, OWL + 'DatatypeProperty'));
  const count = new Map<string, number>();
  for (const s of [...classIris, ...propIris]) count.set(nsOf(s), (count.get(nsOf(s)) ?? 0) + 1);
  const ns = [...count].sort((a, b) => b[1] - a[1])[0]?.[0] ?? 'https://example.org/my-ontology/';
  const mine = (iri?: string) => !!iri && iri.startsWith(ns);
  const one = (s: string, pr: string) => val.get(s)?.get(pr)?.find((o) => o.termType === 'NamedNode')?.value;
  const label = (s: string) => {
    const ls = (val.get(s)?.get(RDFS + 'label') ?? []).filter((o) => o.termType === 'Literal');
    return (ls.find((o) => o.language === lang) ?? ls.find((o) => !o.language) ?? ls[0])?.value ?? tail(s);
  };
  const comment = (s: string) => val.get(s)?.get(RDFS + 'comment')?.find((o) => o.termType === 'Literal')?.value;
  const classes: Cls[] = classIris.filter(mine).map((s) => {
    const parent = (val.get(s)?.get(RDFS + 'subClassOf') ?? []).map((o) => o.value).find(mine);
    return { name: tail(s), label: label(s), ...(parent && { parent: tail(parent) }), ...(comment(s) && { comment: comment(s) }) };
  });
  const props: Prop[] = propIris.filter(mine).map((s) => {
    const kind = is(s, OWL + 'DatatypeProperty') ? 'data' : 'object';
    const d = one(s, RDFS + 'domain'), r = one(s, RDFS + 'range'), inv = one(s, OWL + 'inverseOf');
    return {
      name: tail(s), label: label(s), kind,
      ...(mine(d) && { domain: tail(d!) }),
      ...(r && (r.startsWith(XSD) ? { range: `xsd:${tail(r)}` } : mine(r) ? { range: tail(r) } : {})),
      ...(is(s, OWL + 'FunctionalProperty') && { single: true }),
      ...(mine(inv) && { inverse: tail(inv!) }),
    };
  });
  return { ns, classes, props };
}

// ---- 질의 ----
/** 질의 글에서 프로젝트 네임스페이스의 이름을 모은다. ':이름'과 '<ns이름>'을 본다. 한글 이름도 읽는다. */
export function namesInSparql(text: string, ns: string): Set<string> {
  const body = text.replace(/#[^\n]*/g, ' ').replace(/"(?:[^"\\]|\\.)*"/g, '""');
  const prefixes: Record<string, string> = {};
  for (const m of body.matchAll(/\bPREFIX\s+([A-Za-z][\w.-]*)?:\s*<([^>]*)>/gi)) prefixes[m[1] || ''] = m[2];
  const out = new Set<string>();
  for (const m of body.matchAll(/<([^<>\s]+)>/g)) if (m[1].startsWith(ns) && m[1].length > ns.length) out.add(m[1].slice(ns.length));
  const rest = body.replace(/\bPREFIX[^\n>]*>/gi, ' ').replace(/<[^<>\s]*>/g, ' ');
  for (const m of rest.matchAll(/(?<![\p{L}\p{N}_?$:.-])([A-Za-z][\w.-]*)?:([\p{L}\p{N}_][\p{L}\p{N}_.-]*)/gu)) {
    if (prefixes[m[1] || ''] === ns) out.add(m[2].replace(/\.+$/, ''));
  }
  return out;
}

/** 질의가 쓰는 이름 중 의미계층에 없는 것. */
export function unknownIn(text: string, p: Pick<Project, 'ns' | 'classes' | 'props'>): string[] {
  const known = new Set([...p.classes.map((c) => c.name), ...p.props.map((x) => x.name)]);
  return [...namesInSparql(text, p.ns)].filter((n) => !known.has(n));
}

const varOf = (name: string) => {
  const w = name.charAt(0).toLowerCase() + name.slice(1);
  return /^[\p{L}_][\p{L}\p{N}_]*$/u.test(w) ? w : 'x';
};

/** 전제에서 질의를 만든다. 같은 클래스는 같은 변수로 이어서, 전제 여럿이 한 길이 되게 한다. */
export function sparqlFor(q: Question, ns: string): string {
  const vars = new Map<string, string>();
  const used = new Set<string>();
  const fresh = (base: string) => { let v = base, i = 2; while (used.has(v)) v = `${base}${i++}`; used.add(v); return v; };
  const v = (cls: string) => { if (!vars.has(cls)) vars.set(cls, fresh(varOf(cls))); return vars.get(cls)!; };
  const lines: string[] = [];
  const add = (l: string) => { if (!lines.includes(l)) lines.push(l); };
  for (const a of q.asks) {
    const s = a.from ? v(a.from) : a.via ? fresh('s') : null;
    if (a.from) add(`?${s} a :${a.from} .`);
    if (a.via) {
      const o = a.to && !isDatatype(a.to) ? v(a.to) : fresh(varOf(a.via));
      add(`?${s} :${a.via} ?${o} .`);
      if (a.to && !isDatatype(a.to)) add(`?${o} a :${a.to} .`);
    } else if (a.to && !isDatatype(a.to) && !a.from) add(`?${v(a.to)} a :${a.to} .`);
  }
  const head = `PREFIX : <${ns}>\n# ${q.id}. ${q.text.replace(/\s+/g, ' ').trim()}\n`;
  if (!lines.length) return `${head}SELECT * WHERE { }\n`;
  return `${head}SELECT DISTINCT ${[...used].map((x) => `?${x}`).join(' ')} WHERE {\n  ${lines.join('\n  ')}\n}\nLIMIT 100\n`;
}
export const queryOf = (q: Question, ns: string) => q.sparql ?? sparqlFor(q, ns);

// ---- 질문의 상태 (오른쪽 진척 패널) ----
export type Run = { kind: 'rows'; vars: string[]; rows: Record<string, string>[]; total: number; plain: number } | { kind: 'error'; message: string } | { kind: 'skipped'; unknown: string[] };
export type Stage = 'held' | 'draft' | 'checked' | 'modeled' | 'answered' | 'empty' | 'error';
export const STAGES: Stage[] = ['draft', 'checked', 'modeled', 'answered'];

export function stageOf(q: Question, p: Project, run?: Run): Stage {
  if (q.held) return 'held';
  if (!q.ok) return 'draft';
  const model = gaps(q, p).some((g) => g.code === 'missingClass' || g.code === 'missingProp') || (q.sparql ? unknownIn(q.sparql, p).length > 0 : false) || (!q.asks.length && !q.sparql);
  if (model) return 'checked';
  if (!run || run.kind === 'skipped') return 'modeled';
  if (run.kind === 'error') return 'error';
  return run.total > 0 ? 'answered' : 'empty';
}

// ---- 파일 ----
export function serialize(p: Project): string {
  return JSON.stringify({ ...p, updated: new Date().toISOString() }, null, 2) + '\n';
}

const str = (x: unknown, max = 2000) => (typeof x === 'string' ? x.slice(0, max) : '');
/** 프로젝트 파일, 또는 질문 파일(질문 보드·명령줄 도구의 꼴: [{id, question, priority, asks}])을 읽는다. 모르는 값은 버린다. */
export function parseProject(text: string, lang: 'ko' | 'en'): Project | null {
  let raw: unknown;
  try { raw = JSON.parse(text); } catch { return null; }
  const obj = raw as Record<string, unknown>;
  const list = Array.isArray(raw) ? raw : Array.isArray(obj?.questions) ? (obj.questions as unknown[]) : null;
  if (!list) return null;
  const asks = (x: unknown): Ask[] => (Array.isArray(x) ? x : []).flatMap((a) => {
    if (!a || typeof a !== 'object') return [];
    const r = a as Record<string, unknown>;
    const out: Ask = {};
    if (str(r.from, 120)) out.from = str(r.from, 120);
    if (str(r.via, 120)) out.via = str(r.via, 120);
    if (str(r.to, 120)) out.to = str(r.to, 120);
    return out.from || out.via || out.to ? [out] : [];
  });
  const questions: Question[] = list.slice(0, 300).flatMap((x, i) => {
    if (!x || typeof x !== 'object') return [];
    const r = x as Record<string, unknown>;
    const text = str(r.text) || str(r.question);
    if (!text.trim()) return [];
    return [{
      id: str(r.id, 20) || `Q${i + 1}`, text, asks: asks(r.asks),
      priority: PRIORITIES.includes(r.priority as Priority) ? (r.priority as Priority) : 'should',
      ...((r.held === true || r.status === 'held') && { held: true }),
      ...(str(r.reason) && { reason: str(r.reason) }),
      ...(str(r.sparql, 20000) && { sparql: str(r.sparql, 20000) }),
      ...(r.ok === true && { ok: true }),
    }];
  });
  const isProject = !Array.isArray(raw) && obj.format === FORMAT;
  const p = emptyProject(obj.lang === 'en' || obj.lang === 'ko' ? obj.lang : lang);
  if (!isProject) return { ...p, title: str(obj?.title, 200), purpose: str(obj?.purpose), questions };
  const arr = <T,>(x: unknown, f: (r: Record<string, unknown>) => T | null): T[] => (Array.isArray(x) ? x : []).flatMap((r) => (r && typeof r === 'object' ? [f(r as Record<string, unknown>)].filter((y): y is T => y !== null) : []));
  return {
    ...p,
    title: str(obj.title, 200), purpose: str(obj.purpose), ns: /^https?:\/\/\S+[#/]$/.test(str(obj.ns, 300)) ? str(obj.ns, 300) : p.ns,
    questions,
    classes: arr(obj.classes, (r) => (str(r.name, 120) ? { name: str(r.name, 120), label: str(r.label, 200) || str(r.name, 120), ...(str(r.parent, 120) && { parent: str(r.parent, 120) }), ...(str(r.comment) && { comment: str(r.comment) }), ...(str(r.reuse, 400) && { reuse: str(r.reuse, 400) }) } : null)),
    props: arr(obj.props, (r) => (str(r.name, 120) ? {
      name: str(r.name, 120), label: str(r.label, 200) || str(r.name, 120), kind: r.kind === 'data' ? 'data' : 'object',
      ...(str(r.domain, 120) && { domain: str(r.domain, 120) }), ...(str(r.range, 120) && { range: str(r.range, 120) }),
      ...(r.required === true && { required: true }), ...(r.single === true && { single: true }),
      ...(str(r.inverse, 120) && { inverse: str(r.inverse, 120) }), ...(str(r.reuse, 400) && { reuse: str(r.reuse, 400) }),
    } as Prop : null)),
    things: arr(obj.things, (r) => (str(r.id, 120) && str(r.cls, 120) ? {
      id: str(r.id, 120), cls: str(r.cls, 120), ...(str(r.label, 200) && { label: str(r.label, 200) }),
      values: Object.fromEntries(Object.entries((r.values && typeof r.values === 'object' ? r.values : {}) as Record<string, unknown>).filter(([, v]) => typeof v === 'string').map(([k, v]) => [k.slice(0, 120), (v as string).slice(0, 2000)])),
    } : null)),
    ...(str(obj.extraData, 500000) && { extraData: str(obj.extraData, 500000) }),
  };
}

/** 질문 보드와 명령줄 도구(axioth cq)가 읽는 질문 파일과 질의 파일. */
export function boardFiles(p: Project): { questions: string; queries: Record<string, string> } {
  const queries: Record<string, string> = {};
  const list = p.questions.map((q) => {
    const file = !q.held && (q.asks.length || q.sparql) ? `${q.id.toLowerCase()}.rq` : undefined;
    if (file) queries[file] = queryOf(q, p.ns);
    return {
      id: q.id, question: q.text, priority: q.priority,
      ...(q.asks.length && { asks: q.asks.map((a) => ({ ...a, ...(a.to && isDatatype(a.to) && { to: undefined }) })) }),
      ...(q.held ? { status: 'held', ...(q.reason && { reason: q.reason }) } : file ? { file } : { implemented: false }),
    };
  });
  return { questions: JSON.stringify(list, null, 2) + '\n', queries };
}
