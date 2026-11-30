// 따라 쓰기(코드 패널)의 계산 부분: 단계별 파일 내용, Turtle 파싱, RDFS 추론, 트리플 패턴 질의.
// 화면에 그리는 결과는 모두 그 시점의 코드를 실제로 읽어서 얻는다.
import { Parser } from 'n3';
import type { Rule, Walk } from '../../content/walks';

export type T3 = [string, string, string];
export type FileId = 'data' | 'query' | 'shapes';
export type Files = Record<FileId, string>;

const RDF = 'http://www.w3.org/1999/02/22-rdf-syntax-ns#', RDFS = 'http://www.w3.org/2000/01/rdf-schema#', OWL = 'http://www.w3.org/2002/07/owl#', SH = 'http://www.w3.org/ns/shacl#';
export const TYPE = RDF + 'type';
// 수업 예시에 나오는 접두어 전부. 그래프와 표에서 IRI를 코드에 적은 모양으로 줄여 보여 주는 데 쓴다.
const PREFIXES: [string, string][] = [
  ['ex', 'https://example.org/'], ['rdf', RDF], ['rdfs', RDFS], ['owl', OWL], ['xsd', 'http://www.w3.org/2001/XMLSchema#'],
  ['skos', 'http://www.w3.org/2004/02/skos/core#'], ['sh', SH],
  ['ha', 'https://hospital-a.example/'], ['hb', 'https://hospital-b.example/'], ['shelter', 'https://shelter.example.org/cat/'], ['lib', 'https://library.example.org/subjects/'],
];

export const tkey = (t: T3) => t.join(' ');
export const isLiteral = (id: string) => id.startsWith('"');
/** 그래프와 표에 쓰는 짧은 표기. 코드에 적은 모양과 같게 보여 준다. */
export function short(id: string, asPredicate = false): string {
  if (isLiteral(id) || id.startsWith('_:')) return id;
  if (asPredicate && id === TYPE) return 'a';
  const hit = PREFIXES.find(([, ns]) => id.startsWith(ns));
  return hit ? `${hit[0]}:${id.slice(hit[1].length)}` : `<${id}>`;
}

/** step번째 단계까지 적용한 파일 내용. step = -1 은 수업을 시작할 때의 상태다. */
export function filesAt(walk: Walk, step: number): Files {
  const files: Files = { data: walk.base.data ?? '', query: walk.base.query ?? '', shapes: walk.base.shapes ?? '' };
  for (const s of walk.steps.slice(0, step + 1)) {
    const f = s.file ?? 'data';
    if (s.set !== undefined) files[f] = s.set;
    else if (s.add) files[f] = files[f] ? `${files[f]}\n${s.add}` : s.add;
  }
  return files;
}

/** 이전 내용과 비교해 새로 쓰거나 고친 줄 번호(0부터). 줄 단위 최장 공통 부분열에 들지 않는 줄이다. */
export function changedLines(prev: string, next: string): number[] {
  const a = prev ? prev.split('\n') : [], b = next ? next.split('\n') : [];
  const lcs = Array.from({ length: a.length + 1 }, () => new Array<number>(b.length + 1).fill(0));
  for (let i = a.length - 1; i >= 0; i--) for (let j = b.length - 1; j >= 0; j--) lcs[i][j] = a[i] === b[j] ? lcs[i + 1][j + 1] + 1 : Math.max(lcs[i + 1][j], lcs[i][j + 1]);
  const out: number[] = [];
  for (let i = 0, j = 0; j < b.length; ) {
    if (i < a.length && a[i] === b[j]) { i++; j++; }
    else if (i < a.length && lcs[i + 1][j] >= lcs[i][j + 1]) i++;
    else out.push(j++);
  }
  return out.filter((j) => b[j].trim());
}

export function parseTurtle(text: string): { triples: T3[]; error?: string } {
  if (!text.trim()) return { triples: [] };
  try {
    const term = (t: { termType: string; value: string; language?: string }) =>
      t.termType === 'Literal' ? `"${t.value}"${t.language ? `@${t.language}` : ''}` : t.termType === 'BlankNode' ? `_:${t.value}` : t.value;
    const seen = new Set<string>();
    const triples: T3[] = [];
    for (const q of new Parser().parse(text)) {
      const t: T3 = [term(q.subject), term(q.predicate), term(q.object)];
      if (!seen.has(tkey(t))) { seen.add(tkey(t)); triples.push(t); }
    }
    return { triples };
  } catch (e) {
    return { triples: [], error: e instanceof Error ? e.message : String(e) };
  }
}

/**
 * 규칙을 더 나올 것이 없을 때까지 적용하고, 새로 얻은 트리플만 돌려준다.
 * sub·dom·rng 는 RDFS의 하위 클래스·정의역·치역. owl 은 파일에 선언이 있을 때만 작동하는 OWL 규칙 다섯 가지
 * (inverseOf, equivalentProperty, SymmetricProperty, TransitiveProperty, sameAs)다.
 */
export function infer(triples: T3[], rules: Rule[]): T3[] {
  if (!rules.length) return [];
  const all = new Map(triples.map((t) => [tkey(t), t]));
  const derived: T3[] = [];
  for (let changed = true; changed; ) {
    changed = false;
    const cur = [...all.values()];
    const add = (t: T3) => { if (!all.has(tkey(t)) && !isLiteral(t[0])) { all.set(tkey(t), t); derived.push(t); changed = true; } };
    for (const [s, p, o] of cur) {
      if (rules.includes('sub') && p === TYPE) for (const [c, q, d] of cur) if (q === RDFS + 'subClassOf' && c === o) add([s, TYPE, d]);
      if (rules.includes('dom')) for (const [prop, q, c] of cur) if (q === RDFS + 'domain' && prop === p) add([s, TYPE, c]);
      if (rules.includes('rng')) for (const [prop, q, c] of cur) if (q === RDFS + 'range' && prop === p) add([o, TYPE, c]);
      if (rules.includes('owl')) for (const [a, q, b] of cur) {
        if (q === OWL + 'inverseOf') { if (p === a) add([o, b, s]); if (p === b) add([o, a, s]); }
        if (q === OWL + 'equivalentProperty') { if (p === a) add([s, b, o]); if (p === b) add([s, a, o]); }
        if (q === TYPE && b === OWL + 'SymmetricProperty' && p === a) add([o, p, s]);
        if (q === TYPE && b === OWL + 'TransitiveProperty' && p === a) for (const [s2, p2, o2] of cur) if (p2 === p && s2 === o) add([s, p, o2]);
        if (q === OWL + 'sameAs') { add([b, q, a]); if (p !== q) { if (s === a) add([b, p, o]); if (o === a) add([s, p, b]); } }
      }
    }
  }
  return derived;
}

export type Violation = { focus: string; path: string; rule: string; value?: string };
export type Report = { conforms: boolean; results: Violation[]; error?: string };
/**
 * 작은 SHACL 검사기. sh:targetClass 로 대상을 고르고, 속성 형태의 sh:minCount · sh:maxCount · sh:class 만 검사한다.
 * 클래스 소속은 SHACL 명세대로 데이터 그래프의 rdfs:subClassOf 를 따라 올라가며 본다.
 */
export function validate(shapes: string, triples: T3[]): Report | null {
  if (!shapes.trim()) return null;
  const sh = parseTurtle(shapes);
  if (sh.error) return { conforms: false, results: [], error: sh.error };
  const get = (s: string, p: string) => sh.triples.filter((t) => t[0] === s && t[1] === SH + p).map((t) => t[2]);
  const num = (v?: string) => (v === undefined ? undefined : Number(v.replace(/"/g, '')));
  const isA = (x: string, cls: string) => {
    const seen = new Set<string>(), todo = triples.filter((t) => t[0] === x && t[1] === TYPE).map((t) => t[2]);
    while (todo.length) {
      const c = todo.pop()!;
      if (c === cls) return true;
      if (!seen.has(c)) { seen.add(c); todo.push(...triples.filter((t) => t[0] === c && t[1] === RDFS + 'subClassOf').map((t) => t[2])); }
    }
    return false;
  };
  const results: Violation[] = [];
  for (const shape of new Set(sh.triples.filter((t) => t[1] === SH + 'targetClass').map((t) => t[0]))) {
    const focus = new Set(get(shape, 'targetClass').flatMap((cls) => triples.map((t) => t[0]).filter((x) => isA(x, cls))));
    for (const f of focus) for (const prop of get(shape, 'property')) {
      const path = get(prop, 'path')[0];
      if (!path) continue;
      const values = triples.filter((t) => t[0] === f && t[1] === path).map((t) => t[2]);
      const min = num(get(prop, 'minCount')[0]), max = num(get(prop, 'maxCount')[0]);
      if (min !== undefined && values.length < min) results.push({ focus: f, path, rule: `sh:minCount ${min}` });
      if (max !== undefined && values.length > max) results.push({ focus: f, path, rule: `sh:maxCount ${max}` });
      for (const cls of get(prop, 'class')) for (const v of values) if (!isA(v, cls)) results.push({ focus: f, path, rule: `sh:class ${short(cls)}`, value: v });
    }
  }
  return { conforms: results.length === 0, results };
}

export type QueryResult = { vars: string[]; rows: Record<string, string>[]; patterns: number };
/** SELECT … WHERE { 트리플 패턴들 } 만 읽는 작은 질의기. 수업의 예시 범위(기본 그래프 패턴)까지만 다룬다. */
export function runQuery(text: string, triples: T3[]): QueryResult | null {
  const select = text.match(/SELECT\s+([^{]*?)\s*WHERE/is);
  const open = text.indexOf('{');
  if (!select || open < 0) return null;
  const ns = new Map(PREFIXES);
  for (const m of text.matchAll(/PREFIX\s+([\w-]*):\s*<([^>]*)>/gi)) ns.set(m[1], m[2]);
  const expand = (tok: string): string => {
    if (tok.startsWith('?') || tok.startsWith('"')) return tok;
    if (tok === 'a') return TYPE;
    if (/^<.*>$/.test(tok)) return tok.slice(1, -1);
    const i = tok.indexOf(':');
    return i >= 0 && ns.has(tok.slice(0, i)) ? ns.get(tok.slice(0, i))! + tok.slice(i + 1) : tok;
  };
  const close = text.indexOf('}', open);
  const patterns = text.slice(open + 1, close < 0 ? undefined : close).split(/\s\.(?=\s|$)/).map((p) => p.trim().split(/\s+/).filter(Boolean)).filter((p) => p.length === 3).map((p) => p.map(expand) as T3);
  let rows: Record<string, string>[] = [{}];
  for (const pat of patterns) {
    const next: Record<string, string>[] = [];
    for (const row of rows) for (const t of triples) {
      const b = { ...row };
      if (pat.every((x, i) => (x.startsWith('?') ? (b[x] ??= t[i]) === t[i] : x === t[i]))) next.push(b);
    }
    rows = next;
  }
  const all = [...new Set(patterns.flat().filter((x) => x.startsWith('?')))];
  const vars = select[1].trim() === '*' ? all : select[1].trim().split(/\s+/).filter((v) => v.startsWith('?'));
  const seen = new Set<string>();
  rows = patterns.length ? rows.filter((r) => { const k = vars.map((v) => r[v]).join(' '); return seen.has(k) ? false : (seen.add(k), true); }) : [];
  return { vars, rows, patterns: patterns.length };
}

/** 줄 단위 구문 강조용 토큰. cls는 globals.css의 .tk-* 와 짝을 이룬다. */
export function tokens(line: string): { text: string; cls?: string }[] {
  const out: { text: string; cls?: string }[] = [];
  const re = /(#.*$)|("(?:[^"\\]|\\.)*"(?:@[\w-]+|\^\^\S+)?)|(<[^>\s]*>)|(@prefix|PREFIX|SELECT|WHERE)\b|(\?\w+)|((?:^|(?<=\s))a(?=\s))|([\w-]*:[\w-]*)/gi;
  let last = 0;
  for (const m of line.matchAll(re)) {
    if (m.index > last) out.push({ text: line.slice(last, m.index) });
    out.push({ text: m[0], cls: m[1] ? 'c' : m[2] ? 's' : m[3] ? 'i' : m[4] || m[6] ? 'k' : m[5] ? 'v' : /^(rdfs?|owl|xsd|skos|sh):/.test(m[0]) ? 'k' : undefined });
    last = m.index + m[0].length;
  }
  if (last < line.length) out.push({ text: line.slice(last) });
  return out;
}
