// 따라 쓰기 패널이 쓰는 작은 SPARQL 질의기. 수업에 나오는 범위만 다룬다:
// SELECT(DISTINCT, 집계, AS) · ASK · CONSTRUCT, 기본 패턴, OPTIONAL · UNION · MINUS · FILTER(NOT EXISTS 포함),
// 속성 경로(/ | ^ * + ?), GROUP BY · HAVING · ORDER BY · LIMIT · OFFSET.
// 항의 표기는 walk.ts 와 같다. IRI는 전체 주소, 리터럴은 "값" 또는 "값"@언어, 변수는 ?이름.
import type { T3 } from './walk';

const RDF_TYPE = 'http://www.w3.org/1999/02/22-rdf-syntax-ns#type';

type Row = Record<string, string>;
type Path =
  | { k: 'iri'; iri: string }
  | { k: 'inv'; p: Path }
  | { k: 'seq' | 'alt'; a: Path; b: Path }
  | { k: 'mod'; p: Path; m: '*' | '+' | '?' };
type Expr =
  | { k: 'term'; v: string }
  | { k: 'op'; op: string; args: Expr[] }
  | { k: 'exists'; g: Group; not: boolean }
  | { k: 'agg'; fn: string; arg: Expr | null; distinct: boolean };
type Elem =
  | { k: 'tp'; s: string; p: Path | string; o: string }
  | { k: 'optional' | 'minus' | 'group'; g: Group }
  | { k: 'union'; gs: Group[] }
  | { k: 'filter'; e: Expr };
type Group = Elem[];
type Item = { v: string; e?: Expr };
type Query = {
  form: 'select' | 'ask' | 'construct';
  items: Item[] | '*'; distinct: boolean; template: T3[]; where: Group;
  groupBy: string[] | null; having: Expr[]; orderBy: { e: Expr; desc: boolean }[]; limit?: number; offset?: number;
};

export type QueryResult = {
  vars: string[]; rows: Row[];
  /** WHERE 안의 트리플 패턴 수. */
  patterns: number;
  /** ASK 질의의 답. */
  ask?: boolean;
  /** CONSTRUCT 질의가 만든 트리플. */
  triples?: T3[];
  error?: string;
};

const TOKEN = /\s+|#[^\n]*|<[^<>\s]*>|"(?:[^"\\]|\\.)*"(?:@[\w-]+|\^\^(?:<[^>]*>|[\w-]*:[\w-]*))?|[?$]\w+|\d+(?:\.\d+)?|\|\||&&|!=|<=|>=|[{}().;,=<>!*+/|^?]|[\w-]*:(?:[\w-]|\.(?=[\w-]))*|\w+/gy;
const AGGREGATES = ['COUNT', 'SUM', 'AVG', 'MIN', 'MAX', 'SAMPLE'];

function tokenize(text: string): string[] {
  const out: string[] = [];
  TOKEN.lastIndex = 0;
  for (let at = 0; at < text.length; ) {
    TOKEN.lastIndex = at;
    const m = TOKEN.exec(text);
    if (!m) throw new Error(`Unexpected "${text[at]}"`);
    at = TOKEN.lastIndex;
    if (m[0].trim() && !m[0].startsWith('#')) out.push(m[0]);
  }
  return out;
}

function parse(text: string, base: [string, string][]): Query {
  const toks = tokenize(text);
  const ns = new Map(base);
  let i = 0;
  const peek = (n = 0) => toks[i + n];
  const up = (n = 0) => peek(n)?.toUpperCase();
  const next = () => { if (i >= toks.length) throw new Error('Unexpected end of query'); return toks[i++]; };
  const expect = (t: string) => { const got = next(); if (got.toUpperCase() !== t) throw new Error(`Expected "${t}" but found "${got}"`); };
  const isVar = (t?: string) => !!t && /^[?$]\w/.test(t);

  /** 변수는 ?이름으로, IRI는 전체 주소로, 리터럴은 자료형을 떼고 "값"(@언어)으로 맞춘다. */
  const term = (tok: string): string => {
    if (isVar(tok)) return '?' + tok.slice(1);
    if (tok.startsWith('"')) return tok.replace(/\^\^.*$/, '');
    if (/^\d/.test(tok) || tok === 'true' || tok === 'false') return `"${tok}"`;
    if (tok === 'a') return RDF_TYPE;
    if (/^<.*>$/.test(tok)) return tok.slice(1, -1);
    const c = tok.indexOf(':');
    if (c >= 0 && ns.has(tok.slice(0, c))) return ns.get(tok.slice(0, c))! + tok.slice(c + 1);
    throw new Error(`Unknown term "${tok}"`);
  };

  const pathPrimary = (): Path => {
    if (peek() === '(') { next(); const p = pathAlt(); expect(')'); return p; }
    return { k: 'iri', iri: term(next()) };
  };
  const pathElt = (): Path => {
    const inv = peek() === '^' ? (next(), true) : false;
    let p = pathPrimary();
    if (peek() === '*' || peek() === '+' || peek() === '?') p = { k: 'mod', p, m: next() as '*' | '+' | '?' };
    return inv ? { k: 'inv', p } : p;
  };
  const pathSeq = (): Path => { let p = pathElt(); while (peek() === '/') { next(); p = { k: 'seq', a: p, b: pathElt() }; } return p; };
  const pathAlt = (): Path => { let p = pathSeq(); while (peek() === '|') { next(); p = { k: 'alt', a: p, b: pathSeq() }; } return p; };

  const primary = (): Expr => {
    const t = next(), u = t.toUpperCase();
    if (t === '(') { const e = expr(); expect(')'); return e; }
    if (u === 'NOT') { expect('EXISTS'); return { k: 'exists', g: group(), not: true }; }
    if (u === 'EXISTS') return { k: 'exists', g: group(), not: false };
    if (AGGREGATES.includes(u) && peek() === '(') {
      next();
      const distinct = up() === 'DISTINCT' ? (next(), true) : false;
      const arg = peek() === '*' ? (next(), null) : expr();
      expect(')');
      return { k: 'agg', fn: u, arg, distinct };
    }
    if (/^[A-Za-z]\w*$/.test(t) && peek() === '(') {
      next();
      const args: Expr[] = [];
      while (peek() !== ')') { args.push(expr()); if (peek() === ',') next(); }
      next();
      return { k: 'op', op: u, args };
    }
    return { k: 'term', v: term(t) };
  };
  const unary = (): Expr => (peek() === '!' ? (next(), { k: 'op', op: '!', args: [unary()] }) : primary());
  const rel = (): Expr => {
    const a = unary();
    return ['=', '!=', '<', '>', '<=', '>='].includes(peek()) ? { k: 'op', op: next(), args: [a, unary()] } : a;
  };
  const and = (): Expr => { let e = rel(); while (peek() === '&&') { next(); e = { k: 'op', op: '&&', args: [e, rel()] }; } return e; };
  const expr = (): Expr => { let e = and(); while (peek() === '||') { next(); e = { k: 'op', op: '||', args: [e, and()] }; } return e; };

  /** 주어 하나에 `;` 와 `,` 로 이어 쓴 트리플들. */
  const triples = (): Extract<Elem, { k: 'tp' }>[] => {
    const out: Extract<Elem, { k: 'tp' }>[] = [];
    const s = term(next());
    for (;;) {
      const p = isVar(peek()) ? term(next()) : pathAlt();
      for (;;) { out.push({ k: 'tp', s, p, o: term(next()) }); if (peek() === ',') next(); else break; }
      if (peek() !== ';') break;
      next();
      if (peek() === '.' || peek() === '}') break;
    }
    return out;
  };
  function group(): Group {
    expect('{');
    const g: Group = [];
    while (peek() !== '}') {
      const u = up();
      if (peek() === '.') next();
      else if (peek() === '{') {
        const gs = [group()];
        while (up() === 'UNION') { next(); gs.push(group()); }
        g.push(gs.length > 1 ? { k: 'union', gs } : { k: 'group', g: gs[0] });
      } else if (u === 'OPTIONAL') { next(); g.push({ k: 'optional', g: group() }); }
      else if (u === 'MINUS') { next(); g.push({ k: 'minus', g: group() }); }
      else if (u === 'FILTER') { next(); g.push({ k: 'filter', e: primary() }); }
      else g.push(...triples());
    }
    next();
    return g;
  }

  while (up() === 'PREFIX') { next(); const p = next(); ns.set(p.replace(/:$/, ''), next().slice(1, -1)); }
  const q: Query = { form: 'select', items: [], distinct: false, template: [], where: [], groupBy: null, having: [], orderBy: [] };
  const form = next().toUpperCase();
  if (form === 'SELECT') {
    if (up() === 'DISTINCT' || up() === 'REDUCED') q.distinct = next().toUpperCase() === 'DISTINCT';
    if (peek() === '*') { next(); q.items = '*'; }
    else {
      const items: Item[] = [];
      while (isVar(peek()) || peek() === '(') {
        if (peek() === '(') { next(); const e = expr(); expect('AS'); items.push({ v: term(next()), e }); expect(')'); }
        else items.push({ v: term(next()) });
      }
      q.items = items;
    }
  } else if (form === 'ASK') q.form = 'ask';
  else if (form === 'CONSTRUCT') {
    q.form = 'construct';
    expect('{');
    while (peek() !== '}') {
      if (peek() === '.') { next(); continue; }
      for (const t of triples()) {
        if (typeof t.p !== 'string' && t.p.k !== 'iri') throw new Error('A CONSTRUCT template takes plain predicates only');
        q.template.push([t.s, typeof t.p === 'string' ? t.p : t.p.iri, t.o]);
      }
    }
    next();
  } else throw new Error(`Expected SELECT, ASK or CONSTRUCT but found "${form}"`);
  if (up() === 'WHERE') next();
  q.where = group();
  while (i < toks.length) {
    const u = next().toUpperCase();
    if (u === 'GROUP') { expect('BY'); q.groupBy = []; while (isVar(peek())) q.groupBy.push(term(next())); }
    else if (u === 'HAVING') q.having.push(primary());
    else if (u === 'ORDER') {
      expect('BY');
      while (isVar(peek()) || ['ASC', 'DESC'].includes(up() ?? '')) {
        if (isVar(peek())) q.orderBy.push({ e: { k: 'term', v: term(next()) }, desc: false });
        else { const desc = next().toUpperCase() === 'DESC'; q.orderBy.push({ e: primary(), desc }); }
      }
    } else if (u === 'LIMIT') q.limit = Number(next());
    else if (u === 'OFFSET') q.offset = Number(next());
    else throw new Error(`Unexpected "${toks[i - 1]}"`);
  }
  return q;
}

const isVariable = (t: string) => t.startsWith('?');
/** 리터럴은 따옴표와 언어 표시를 뗀 값, IRI는 그대로. */
const lexical = (v: string) => (v.startsWith('"') ? v.slice(1, v.lastIndexOf('"')) : v);
const numeric = (v: string) => (v.startsWith('"') && lexical(v).trim() !== '' && !v.slice(v.lastIndexOf('"') + 1) && !Number.isNaN(Number(lexical(v))) ? Number(lexical(v)) : undefined);
const literal = (v: string | number | boolean) => `"${v}"`;
const compare = (a: string, b: string) => {
  const x = numeric(a), y = numeric(b);
  return x !== undefined && y !== undefined ? x - y : lexical(a) < lexical(b) ? -1 : lexical(a) > lexical(b) ? 1 : 0;
};

function evaluate(q: Query, data: T3[]): QueryResult {
  const nodes = [...new Set(data.flatMap(([s, , o]) => [s, o]))];
  const pairCache = new Map<Path, [string, string][]>();
  const uniq = (ps: [string, string][]) => { const seen = new Set<string>(); return ps.filter(([a, b]) => { const k = `${a}\n${b}`; return seen.has(k) ? false : (seen.add(k), true); }); };
  /** 경로가 잇는 (시작, 끝) 쌍 전부. 길이 0인 경로는 그래프에 있는 점마다 자기 자신과 이어진다. */
  const pairs = (p: Path): [string, string][] => {
    const hit = pairCache.get(p);
    if (hit) return hit;
    let out: [string, string][] = [];
    if (p.k === 'iri') out = data.filter((t) => t[1] === p.iri).map((t) => [t[0], t[2]]);
    else if (p.k === 'inv') out = pairs(p.p).map(([a, b]) => [b, a]);
    else if (p.k === 'alt') out = [...pairs(p.a), ...pairs(p.b)];
    else if (p.k === 'seq' && 'a' in p) { const right = pairs(p.b); out = pairs(p.a).flatMap(([a, mid]) => right.filter(([s]) => s === mid).map(([, b]): [string, string] => [a, b])); }
    else if (p.k === 'mod') {
      const step = pairs(p.p);
      out = [...step];
      if (p.m !== '?') for (let grew = true; grew; ) {
        grew = false;
        const have = new Set(out.map(([a, b]) => `${a}\n${b}`));
        for (const [a, mid] of [...out]) for (const [s, b] of step) if (s === mid && !have.has(`${a}\n${b}`)) { have.add(`${a}\n${b}`); out.push([a, b]); grew = true; }
      }
      if (p.m !== '+') out.push(...nodes.map((n): [string, string] => [n, n]));
    }
    else out = [];
    out = uniq(out);
    pairCache.set(p, out);
    return out;
  };

  const bind = (row: Row, pattern: string, value: string): Row | null => {
    if (!isVariable(pattern)) return pattern === value ? row : null;
    if (row[pattern] !== undefined) return row[pattern] === value ? row : null;
    return { ...row, [pattern]: value };
  };
  const matchPattern = (e: Extract<Elem, { k: 'tp' }>, row: Row): Row[] => {
    const out: Row[] = [];
    if (typeof e.p === 'string') {
      for (const [s, p, o] of data) { let r = bind(row, e.s, s); r = r && bind(r, e.p, p); r = r && bind(r, e.o, o); if (r) out.push(r); }
    } else for (const [s, o] of pairs(e.p)) { let r = bind(row, e.s, s); r = r && bind(r, e.o, o); if (r) out.push(r); }
    return out;
  };
  const evalGroup = (g: Group, seed: Row[]): Row[] => {
    let rows = seed;
    const filters: Expr[] = [];
    for (const e of g) {
      if (e.k === 'tp') rows = rows.flatMap((r) => matchPattern(e, r));
      else if (e.k === 'optional') rows = rows.flatMap((r) => { const more = evalGroup(e.g, [r]); return more.length ? more : [r]; });
      else if (e.k === 'union') rows = rows.flatMap((r) => e.gs.flatMap((branch) => evalGroup(branch, [r])));
      else if (e.k === 'group') rows = rows.flatMap((r) => evalGroup(e.g, [r]));
      else if (e.k === 'minus') {
        const right = evalGroup(e.g, [{}]);
        rows = rows.filter((r) => !right.some((x) => { const shared = Object.keys(x).filter((v) => r[v] !== undefined); return shared.length > 0 && shared.every((v) => r[v] === x[v]); }));
      } else if (e.k === 'filter') filters.push(e.e);
    }
    return rows.filter((r) => filters.every((f) => value(f, r) === true));
  };

  /** 식의 값. 항(문자열), 참·거짓, 또는 오류(undefined). group 은 집계 함수가 볼 행들이다. */
  const value = (e: Expr, row: Row, grp?: Row[]): string | boolean | undefined => {
    if (e.k === 'term') return isVariable(e.v) ? row[e.v] : e.v;
    if (e.k === 'exists') return (evalGroup(e.g, [row]).length > 0) !== e.not;
    if (e.k === 'agg') {
      const members = grp ?? [row];
      let vals = e.arg ? members.map((r) => value(e.arg!, r)).filter((v): v is string => typeof v === 'string') : members.map((r) => JSON.stringify(r));
      if (e.distinct) vals = [...new Set(vals)];
      if (e.fn === 'COUNT') return literal(vals.length);
      if (e.fn === 'SAMPLE') return vals[0];
      if (!vals.length) return e.fn === 'SUM' ? literal(0) : undefined;
      if (e.fn === 'MIN' || e.fn === 'MAX') return [...vals].sort(compare)[e.fn === 'MIN' ? 0 : vals.length - 1];
      const nums = vals.map(numeric);
      if (nums.some((n) => n === undefined)) return undefined;
      const sum = (nums as number[]).reduce((a, b) => a + b, 0);
      return literal(e.fn === 'SUM' ? sum : Math.round((sum / nums.length) * 100) / 100);
    }
    const arg = (n: number) => value(e.args[n], row, grp);
    const text = (n: number) => { const v = arg(n); return typeof v === 'string' ? lexical(v) : undefined; };
    switch (e.op) {
      case '!': { const v = arg(0); return typeof v === 'boolean' ? !v : undefined; }
      case '&&': { const a = arg(0), b = arg(1); return a === false || b === false ? false : a === true && b === true ? true : undefined; }
      case '||': { const a = arg(0), b = arg(1); return a === true || b === true ? true : a === false && b === false ? false : undefined; }
      case '=': case '!=': case '<': case '>': case '<=': case '>=': {
        const a = arg(0), b = arg(1);
        if (typeof a !== 'string' || typeof b !== 'string') return undefined;
        const same = numeric(a) !== undefined && numeric(b) !== undefined ? numeric(a) === numeric(b) : a === b;
        if (e.op === '=') return same;
        if (e.op === '!=') return !same;
        const c = compare(a, b);
        return e.op === '<' ? c < 0 : e.op === '>' ? c > 0 : e.op === '<=' ? c <= 0 : c >= 0;
      }
      case 'BOUND': return e.args[0]?.k === 'term' && row[e.args[0].v] !== undefined;
      case 'LANG': { const v = arg(0); return typeof v === 'string' && v.startsWith('"') ? literal(v.slice(v.lastIndexOf('"') + 2)) : undefined; }
      case 'STR': { const v = text(0); return v === undefined ? undefined : literal(v); }
      case 'ISIRI': case 'ISURI': { const v = arg(0); return typeof v === 'string' && !v.startsWith('"') && !v.startsWith('_:'); }
      case 'ISLITERAL': { const v = arg(0); return typeof v === 'string' && v.startsWith('"'); }
      case 'CONTAINS': { const a = text(0), b = text(1); return a === undefined || b === undefined ? undefined : a.includes(b); }
      case 'STRSTARTS': { const a = text(0), b = text(1); return a === undefined || b === undefined ? undefined : a.startsWith(b); }
      case 'REGEX': { const a = text(0), b = text(1); return a === undefined || b === undefined ? undefined : new RegExp(b, text(2) ?? '').test(a); }
      default: throw new Error(`Unsupported function ${e.op}`);
    }
  };

  const countPatterns = (g: Group): number => g.reduce((n, e) => n + (e.k === 'tp' ? 1 : e.k === 'union' ? e.gs.reduce((m, x) => m + countPatterns(x), 0) : e.k === 'filter' ? 0 : countPatterns(e.g)), 0);
  const patterns = countPatterns(q.where);
  const found = patterns ? evalGroup(q.where, [{}]) : [];

  if (q.form === 'ask') return { vars: [], rows: found.slice(0, 1), patterns, ask: found.length > 0 };
  if (q.form === 'construct') {
    const seen = new Set<string>(), triples: T3[] = [];
    for (const r of found) for (const t of q.template) {
      const made = t.map((x) => (isVariable(x) ? r[x] : x));
      if (made.every((x) => x !== undefined) && !made[0].startsWith('"') && !seen.has(made.join(' '))) { seen.add(made.join(' ')); triples.push(made as T3); }
    }
    return { vars: [], rows: found, patterns, triples };
  }

  const usesAggregate = (e?: Expr): boolean => !!e && (e.k === 'agg' || (e.k === 'op' && e.args.some(usesAggregate)));
  const allVars = (g: Group): string[] => g.flatMap((e) => (e.k === 'tp' ? [e.s, typeof e.p === 'string' ? e.p : '', e.o].filter(isVariable) : e.k === 'union' ? e.gs.flatMap(allVars) : e.k === 'filter' || e.k === 'minus' ? [] : allVars(e.g)));
  const items: Item[] = q.items === '*' ? [...new Set(allVars(q.where))].map((v) => ({ v })) : q.items;
  const vars = items.map((it) => it.v);
  const project = (row: Row, grp?: Row[]): Row => {
    const out: Row = {};
    for (const it of items) { const v = it.e ? value(it.e, row, grp) : row[it.v]; if (v !== undefined) out[it.v] = typeof v === 'boolean' ? literal(v) : v; }
    return out;
  };

  let rows: Row[];
  // 정렬 기준은 내보내기 전의 값과 AS 로 붙인 이름을 모두 볼 수 있다.
  let sortKeys: Row[];
  if (q.groupBy || items.some((it) => usesAggregate(it.e)) || q.having.length) {
    const groups = new Map<string, Row[]>();
    for (const r of found) { const k = (q.groupBy ?? []).map((v) => r[v] ?? '').join('\n'); groups.set(k, [...(groups.get(k) ?? []), r]); }
    if (!q.groupBy && !groups.size) groups.set('', []);
    const kept = [...groups.values()].filter((g) => q.having.every((h) => value(h, g[0] ?? {}, g) === true));
    rows = kept.map((g) => project(g[0] ?? {}, g));
    sortKeys = kept.map((g, n) => ({ ...(g[0] ?? {}), ...rows[n] }));
  } else {
    rows = found.map((r) => project(r));
    sortKeys = found.map((r, n) => ({ ...r, ...rows[n] }));
  }
  let order = rows.map((_, n) => n);
  if (q.orderBy.length) order.sort((a, b) => {
    for (const o of q.orderBy) {
      const x = value(o.e, sortKeys[a]), y = value(o.e, sortKeys[b]);
      const c = typeof x !== 'string' ? (typeof y !== 'string' ? 0 : -1) : typeof y !== 'string' ? 1 : compare(x, y);
      if (c) return o.desc ? -c : c;
    }
    return a - b;
  });
  if (q.distinct) { const seen = new Set<string>(); order = order.filter((n) => { const k = vars.map((v) => rows[n][v] ?? '').join('\n'); return seen.has(k) ? false : (seen.add(k), true); }); }
  order = order.slice(q.offset ?? 0, q.limit === undefined ? undefined : (q.offset ?? 0) + q.limit);
  return { vars, rows: order.map((n) => rows[n]), patterns };
}

/** 질의를 읽어 트리플에 대고 실행한다. 읽지 못하면 error 에 이유를 담는다. */
export function runSparql(text: string, triples: T3[], prefixes: [string, string][]): QueryResult {
  try {
    return evaluate(parse(text, prefixes), triples);
  } catch (e) {
    return { vars: [], rows: [], patterns: 0, error: e instanceof Error ? e.message : String(e) };
  }
}
