// 검색 결과 미리보기 데모의 계산: JSON-LD 마크업을 읽어 트리플로 풀고, Schema.org 발췌본에 견줘 점검하고, 검색 결과에 무엇이 나올지 정한다.
// JSON-LD는 이 데모가 쓰는 범위만 읽는다(@context가 schema.org인 한 덩어리, 중첩 객체, 배열, @type, @id).
import excerpt from '../../content/sim/schema-excerpt.json';

export const VOCAB = excerpt as unknown as { retrieved: string; url: string; sha256: string; fileTerms: number; classes: Record<string, { parents: string[]; datatype?: boolean }>; props: Record<string, { domain: string[]; range: string[] }>; enums: Record<string, string> };
const S = 'https://schema.org/';

export type Triple = { s: string; p: string; o: string; lit: boolean };
export type Level = 'error' | 'warn';
export type Code = 'json' | 'context' | 'noType' | 'unknownType' | 'unknownProp' | 'wrongDomain' | 'badDate' | 'badDuration' | 'badNumber' | 'badCurrency' | 'badEnum' | 'needObject' | 'missing' | 'mismatch' | 'range';
export type Issue = { level: Level; code: Code; path: string; a?: string; b?: string };
export type Node = { type: string; id: string; path: string; values: Record<string, unknown[]> };
export type Visible = { name: string; price?: number; currency?: string; rating?: number; reviews?: number; start?: string; place?: string; soldOut?: boolean };
export type Preview = { kind: 'Product' | 'Event' | 'Recipe' | null; name?: string; price?: string; inStock?: boolean | null; rating?: number; count?: number; start?: string; place?: string; time?: string; lost: string[] };
export type Result = { nodes: Node[]; triples: Triple[]; issues: Issue[]; preview: Preview };

/** 유형과 그 상위 유형들. */
export function ancestors(t: string): string[] {
  const out: string[] = [], q = [t];
  for (let i = 0; i < q.length; i++) { if (out.includes(q[i])) continue; out.push(q[i]); q.push(...(VOCAB.classes[q[i]]?.parents || [])); }
  return out;
}
const isA = (t: string, target: string) => ancestors(t).includes(target);
const DATE = /^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2}(:\d{2})?(Z|[+-]\d{2}:\d{2})?)?$/;
const DURATION = /^P(?=\d|T\d)(\d+Y)?(\d+M)?(\d+D)?(T(\d+H)?(\d+M)?(\d+S)?)?$/;
const NUMBER = /^-?\d+(\.\d+)?$/;
const arr = (v: unknown) => (Array.isArray(v) ? v : [v]);
const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const text = (v: unknown) => (isObj(v) ? '' : String(v));

export function analyze(markup: string, visible: Visible): Result {
  const issues: Issue[] = [], triples: Triple[] = [], nodes: Node[] = [];
  const none: Preview = { kind: null, lost: [] };
  let doc: unknown;
  try { doc = JSON.parse(markup); } catch (e) { return { nodes, triples, issues: [{ level: 'error', code: 'json', path: '', a: String(e instanceof Error ? e.message : e).slice(0, 120) }], preview: none }; }
  if (!isObj(doc)) return { nodes, triples, issues: [{ level: 'error', code: 'json', path: '' }], preview: none };
  if (!/^https?:\/\/schema\.org\/?$/.test(String(doc['@context'] ?? ''))) issues.push({ level: 'error', code: 'context', path: '@context', a: String(doc['@context'] ?? '') });
  let bn = 0;
  const walk = (o: Record<string, unknown>, path: string): string => {
    const type = String(arr(o['@type'])[0] ?? '');
    const id = typeof o['@id'] === 'string' ? (o['@id'] as string) : `_:b${bn++}`;
    const node: Node = { type, id, path, values: {} };
    nodes.push(node);
    if (!type) issues.push({ level: 'error', code: 'noType', path: path || '(root)' });
    else {
      triples.push({ s: id, p: 'rdf:type', o: S + type, lit: false });
      if (!VOCAB.classes[type]) issues.push({ level: 'error', code: 'unknownType', path: path || '(root)', a: type });
    }
    for (const [k, raw] of Object.entries(o)) {
      if (k.startsWith('@')) continue;
      const here = path ? `${path}.${k}` : k;
      const def = VOCAB.props[k];
      node.values[k] = arr(raw);
      if (!def) issues.push({ level: 'error', code: 'unknownProp', path: here, a: k, b: nearest(k) });
      else if (type && VOCAB.classes[type] && !ancestors(type).some((t) => def.domain.includes(t))) issues.push({ level: 'error', code: 'wrongDomain', path: here, a: type, b: def.domain.filter((d) => VOCAB.classes[d]).slice(0, 3).join(', ') });
      for (const v of arr(raw)) {
        if (isObj(v)) { triples.push({ s: id, p: S + k, o: walk(v, here), lit: false }); continue; }
        const sv = String(v);
        const enumRange = def?.range.find((r) => Object.values(VOCAB.enums).includes(r));
        if (enumRange) {
          const m = sv.replace(/^https?:\/\/schema\.org\//, '');
          if (VOCAB.enums[m] !== enumRange) issues.push({ level: 'error', code: 'badEnum', path: here, a: sv, b: Object.entries(VOCAB.enums).filter(([, t]) => t === enumRange).map(([n]) => n).slice(0, 4).join(', ') });
          triples.push({ s: id, p: S + k, o: VOCAB.enums[m] === enumRange ? S + m : sv, lit: VOCAB.enums[m] !== enumRange });
          continue;
        }
        triples.push({ s: id, p: S + k, o: sv, lit: true });
        if (!def) continue;
        const r = def.range;
        const literalOk = r.some((x) => VOCAB.classes[x]?.datatype) || r.includes('Duration'); // 기간은 ISO 8601 글자로 적는다
        if (!literalOk && r.length) { issues.push({ level: 'error', code: 'needObject', path: here, a: sv, b: r.slice(0, 2).join(', ') }); continue; }
        if ((r.includes('Date') || r.includes('DateTime')) && !r.includes('Text') && !DATE.test(sv)) issues.push({ level: 'error', code: 'badDate', path: here, a: sv });
        if (r.includes('Duration') && !DURATION.test(sv)) issues.push({ level: 'error', code: 'badDuration', path: here, a: sv });
        if (r.includes('Number') && typeof v !== 'number' && !NUMBER.test(sv)) issues.push({ level: 'error', code: 'badNumber', path: here, a: sv });
        if (k === 'priceCurrency' && !/^[A-Z]{3}$/.test(sv)) issues.push({ level: 'error', code: 'badCurrency', path: here, a: sv });
      }
    }
    return id;
  };
  walk(doc, '');

  // 검색 결과에 무엇이 나오는가. 조건은 이 데모가 정한 것이다(검색엔진마다 요구는 다르고 바뀐다).
  const root = nodes[0];
  const bad = (p: string) => issues.some((i) => i.level === 'error' && (i.path === p || i.path.startsWith(p + '.')));
  const child = (n: Node | undefined, k: string) => (n ? nodes.find((x) => x.path === (n.path ? `${n.path}.${k}` : k)) : undefined);
  const val = (n: Node | undefined, k: string) => { const p = n ? (n.path ? `${n.path}.${k}` : k) : ''; const v = n?.values[k]?.[0]; return v == null || isObj(v) || bad(p) ? undefined : text(v); };
  const need = (ok: unknown, path: string, what: string) => { if (!ok && !issues.some((i) => i.path === path || i.path.startsWith(path + '.'))) issues.push({ level: 'warn', code: 'missing', path, a: what }); };
  const pv: Preview = { kind: null, lost: [], name: val(root, 'name') };
  if (root && isA(root.type, 'Product')) {
    pv.kind = 'Product';
    const offer = child(root, 'offers'), rating = child(root, 'aggregateRating');
    const price = val(offer, 'price'), cur = val(offer, 'priceCurrency');
    need(offer, 'offers', 'price'); if (offer) { need(price != null || bad('offers.price'), 'offers.price', 'price'); need(cur != null || bad('offers.priceCurrency'), 'offers.priceCurrency', 'price'); }
    if (price != null && cur != null) { pv.price = `${cur} ${Number(price).toLocaleString('en')}`; const a = val(offer, 'availability'); pv.inStock = a == null ? null : a.endsWith('InStock'); } else pv.lost.push('price');
    const rv = val(rating, 'ratingValue'), rc = val(rating, 'reviewCount') ?? val(rating, 'ratingCount');
    if (rating) { need(rv != null || bad('aggregateRating.ratingValue'), 'aggregateRating.ratingValue', 'rating'); need(rc != null, 'aggregateRating.reviewCount', 'rating'); }
    if (rv != null && rc != null) {
      const best = Number(val(rating, 'bestRating') ?? 5);
      if (Number(rv) > best || Number(rv) < 0) { issues.push({ level: 'error', code: 'range', path: 'aggregateRating.ratingValue', a: rv, b: String(best) }); pv.lost.push('rating'); }
      else { pv.rating = Number(rv); pv.count = Number(rc); }
    } else if (visible.rating != null) pv.lost.push('rating');
    if (pv.price && visible.price != null && Number(price) !== visible.price) issues.push({ level: 'warn', code: 'mismatch', path: 'offers.price', a: String(price), b: String(visible.price) });
    if (pv.rating != null && visible.rating != null && (pv.rating !== visible.rating || pv.count !== visible.reviews)) issues.push({ level: 'warn', code: 'mismatch', path: 'aggregateRating', a: `${pv.rating} (${pv.count})`, b: `${visible.rating} (${visible.reviews})` });
    if (pv.inStock === true && visible.soldOut) issues.push({ level: 'warn', code: 'mismatch', path: 'offers.availability', a: 'InStock', b: 'sold out' });
  } else if (root && isA(root.type, 'Event')) {
    pv.kind = 'Event';
    const start = val(root, 'startDate'), loc = child(root, 'location');
    need(start != null || bad('startDate'), 'startDate', 'date'); need(loc || bad('location'), 'location', 'place');
    if (start != null) pv.start = start; else pv.lost.push('date');
    const place = val(loc, 'name') ?? val(root, 'location'); // 장소를 글자로만 적어도 읽는다
    if (place != null) pv.place = place; else pv.lost.push('place');
    if (start != null && visible.start && start.slice(0, 16) !== visible.start.slice(0, 16)) issues.push({ level: 'warn', code: 'mismatch', path: 'startDate', a: start, b: visible.start });
  } else if (root && isA(root.type, 'Recipe')) {
    pv.kind = 'Recipe';
    const total = val(root, 'totalTime') ?? val(root, 'cookTime');
    need(root.values.recipeIngredient || bad('recipeIngredient'), 'recipeIngredient', 'ingredients');
    if (total != null) pv.time = total; else pv.lost.push('time');
    if (!root.values.recipeIngredient) pv.lost.push('ingredients');
    const rating = child(root, 'aggregateRating'); const rv = val(rating, 'ratingValue'), rc = val(rating, 'reviewCount') ?? val(rating, 'ratingCount');
    if (rv != null && rc != null) { pv.rating = Number(rv); pv.count = Number(rc); }
  }
  if (!pv.name || issues.some((i) => i.code === 'context' || i.code === 'unknownType' && i.path === '(root)')) { pv.kind = null; }
  return { nodes, triples, issues, preview: pv };
}

/** 철자가 가장 가까운 속성 이름(없는 속성을 썼을 때 알려 준다). */
function nearest(k: string): string | undefined {
  const low = k.toLowerCase();
  let best: string | undefined, bd = 3;
  for (const p of Object.keys(VOCAB.props)) {
    if (Math.abs(p.length - k.length) > 2) continue;
    const d = p.toLowerCase() === low ? 0 : dist(p.toLowerCase(), low);
    if (d < bd) { bd = d; best = p; }
  }
  return best;
}
function dist(a: string, b: string) {
  const m = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) m[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) m[i][j] = Math.min(m[i - 1][j] + 1, m[i][j - 1] + 1, m[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return m[a.length][b.length];
}
/** ISO 8601 기간을 분으로. */
export const minutes = (d: string) => { const m = d.match(/^P(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?)?/); return m ? Number(m[1] || 0) * 1440 + Number(m[2] || 0) * 60 + Number(m[3] || 0) : 0; };
export const nt = (t: Triple) => `${t.s.startsWith('_:') ? t.s : `<${t.s}>`} ${t.p === 'rdf:type' ? 'a' : `schema:${t.p.replace(S, '')}`} ${t.lit ? JSON.stringify(t.o) : t.o.startsWith('_:') ? t.o : `schema:${t.o.replace(S, '')}`} .`;
