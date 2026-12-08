import 'server-only';
// IRI → 라벨 표(data/labels/{slug}.json.gz, scripts/ingest/iri-labels.mjs가 만든다)를 읽는다.
// 숫자로 된 IRI(FOODON_00001261 등)를 사람이 읽는 이름으로 바꾸고, 에이전트가 단 주석 라벨이 맞는지 대조하는 데 쓴다.
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { gunzipSync } from 'node:zlib';

import { keyOf } from '../../scripts/ingest/names.mjs';
import { getTerms, type Term } from './catalog';

export type LabelEntry = { label: string; definition: string; deprecated: boolean; kind: 'c' | 'p' | null; parents: string[]; synonyms: string[] };
type Row = [string, string, string, number, ('c' | 'p')?, string[]?, string[]?];

// 최근에 쓴 온톨로지의 표만 메모리에 둔다(가장 큰 표도 압축을 풀면 수 MB).
const tables = new Map<string, Map<string, LabelEntry> | null>();
export async function getLabels(slug: string): Promise<Map<string, LabelEntry> | null> {
  if (!/^[a-z0-9-]+$/.test(slug)) return null;
  if (tables.has(slug)) { const v = tables.get(slug)!; tables.delete(slug); tables.set(slug, v); return v; }
  let m: Map<string, LabelEntry> | null = null;
  try {
    const d = JSON.parse(gunzipSync(await readFile(path.join(process.cwd(), 'data', 'labels', `${slug}.json.gz`))).toString('utf8')) as { rows: Row[] };
    m = new Map(d.rows.map(([iri, label, definition, dep, kind, parents, synonyms]) => [iri, { label, definition, deprecated: dep === 1, kind: kind ?? null, parents: parents ?? [], synonyms: synonyms ?? [] }]));
  } catch { /* 표가 없는 온톨로지(OLS API로 일부만 받는 거대 온톨로지 등) */ }
  tables.set(slug, m);
  if (tables.size > 24) tables.delete(tables.keys().next().value!);
  return m;
}

// 주석 라벨과 실제 라벨이 같은가. 대소문자, 공백, 밑줄·하이픈, 언어 태그("..."@en) 차이는 무시한다.
export const sameLabel = (a: string, b: string) => {
  const n = (s: string) => s.replace(/^["']|["'](@[a-z-]+)?$/gi, '').toLowerCase().replace(/[\s_-]+/g, ' ').trim();
  return n(a) === n(b);
};

// 한쪽 이름의 낱말이 모두 다른 쪽에 들어 있는가(milk ⊂ cow milk (liquid)). 같은 것을 넓게 또는 좁게 부른 것일 수 있다.
export const similarLabel = (a: string, b: string) => {
  const w = (s: string) => new Set(s.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean));
  const x = w(a), y = w(b);
  if (!x.size || !y.size) return false;
  const inside = (p: Set<string>, q: Set<string>) => [...p].every((t) => q.has(t));
  return inside(x, y) || inside(y, x);
};

// 화면용 용어 파일에 없는 용어를 라벨 표에서 용어 모양으로 만든다. 큰 온톨로지(FoodOn 등)는 용어 파일에 일부만 있으므로,
// 이름으로 찾기와 상위 사슬 따라가기가 나머지 용어에도 닿게 한다. 정의는 앞 100자뿐이다.
export const asTerm = (iri: string, e: LabelEntry): Term => ({ iri, own: true, label: e.label, labels: {}, ...(e.synonyms.length ? { synonyms: e.synonyms } : {}), comment: e.definition || null, deprecated: e.deprecated, parents: e.parents });

// 이름(key, keyOf로 정규화)으로 찾는 규칙: 라벨, IRI 끝 이름, 동의어 중 하나가 같다. 자체 용어이고 폐기되지 않은 것만.
export const nameMatch = (key: string) => (x: Term) =>
  x.own && !x.deprecated && (keyOf(x.label || '') === key || keyOf(x.iri.replace(/^.*[#/]/, '')) === key || !!x.synonyms?.some((n) => keyOf(n) === key));
// 라벨이나 IRI 끝 이름이 아니라 동의어로 찾았으면 그 동의어(matcha → green tea (powdered)).
export const viaSynonym = (x: Term, key: string) =>
  keyOf(x.label || '') === key || keyOf(x.iri.replace(/^.*[#/]/, '')) === key ? null : x.synonyms?.find((n) => keyOf(n) === key) ?? null;

// 용어 파일이 잘렸는가: 그 온톨로지가 정의한 용어(all)가 파일에 든 자체 용어보다 많다. 잘리지 않았으면 라벨 표를 읽을 필요가 없다.
export const isPartial = (t: { classes: Term[]; properties: Term[]; all?: string[] } | null) =>
  !t || (t.all ? t.all.length > t.classes.filter((x) => x.own).length + t.properties.filter((x) => x.own).length : false);

// 라벨 표의 이름별 색인(라벨과 IRI 끝 이름을 keyOf로 정규화). 표를 처음 찾을 때 한 번 만들어 표와 함께 둔다.
const byKey = new WeakMap<Map<string, LabelEntry>, Map<string, string[]>>();
function keysOf(table: Map<string, LabelEntry>) {
  let k = byKey.get(table);
  if (k) return k;
  k = new Map();
  for (const [iri, e] of table) for (const n of new Set([keyOf(e.label || ''), keyOf(iri.replace(/^.*[#/]/, '')), ...e.synonyms.map((y) => keyOf(y))])) if (n) { const l = k.get(n); if (l) l.push(iri); else k.set(n, [iri]); }
  byKey.set(table, k);
  return k;
}

// 이름으로 찾기: 용어 파일에서 맞는 것과, 용어 파일에 없지만 라벨 표에서 이름(key)이 맞는 것을 함께 돌려준다.
// labelsOnly: 용어 파일에 없는 용어만 라벨 표에서 찾는다(src/lib/catalog.ts의 slugsOf가 알려 준다). 그때만 표를 연다.
export async function findTerms(slug: string, key: string, match: (x: Term) => boolean, labelsOnly = false): Promise<{ classes: Term[]; properties: Term[] } | null> {
  const terms = await getTerms(slug);
  const table = labelsOnly ? await getLabels(slug) : null;
  if (!labelsOnly) return terms ? { classes: terms.classes.filter(match), properties: terms.properties.filter(match) } : null;
  const classes: Term[] = [], properties: Term[] = [];
  if (table) {
    // 용어 파일에 있는 용어는 그 모양(상위·정의역 등)을 쓰고, 라벨 표의 동의어만 더한다.
    const inFile = new Map(terms ? [...terms.classes, ...terms.properties].map((x) => [x.iri, x]) : []);
    for (const iri of keysOf(table).get(key) || []) {
      const e = table.get(iri)!;
      const f = inFile.get(iri);
      const x = f ? { ...f, synonyms: e.synonyms } : asTerm(iri, e);
      if (match(x)) ((f ? terms!.properties.includes(f) : e.kind === 'p') ? properties : classes).push(x);
    }
  }
  return { classes, properties };
}
