// 자르지 않은 용어 파일: 온톨로지마다 이름과 관계(상위, 정의역, 치역)를 전부 담은 파일을 필요할 때 하나씩 읽는다.
// 화면용 파일(data/terms)은 클래스 500개, 속성 300개까지만 담아 서버 함수에 묶인다. 이 파일은 묶지 않고 Vercel Blob에 온톨로지별로 둔다(full/<slug>.json.gz).
// 만드는 곳: scripts/ingest/full-terms.mjs, 올리는 곳: scripts/store/blob.mjs push-full.
// 로컬에 data/full 이 있으면 그것을 먼저 읽는다(개발할 때와 수집한 기계).
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { gunzipSync } from 'node:zlib';

/** classes[iri] = [이름, [상위...], 표시], properties[iri] = [이름, 종류, [정의역], [치역], [상위], 표시]. 표시: 1 자체 용어, 2 폐기. */
export type FullTerms = {
  v: 1; slug: string;
  classes: Record<string, [string | null, string[], number]>;
  properties: Record<string, [string | null, string, string[], string[], string[], number]>;
  /** of: 레지스트리가 알려 준 전체 클래스 수. partial: 그보다 적게 담겼다(아주 큰 온톨로지는 수집이 일부만 받았다). */
  counts: { classes: number; properties: number; of: number; partial: boolean };
};

const KEEP = 24; // 메모리에 남겨 두는 파일 수
const cache = new Map<string, Promise<FullTerms | null>>();
let access: 'private' | 'public' | null = (process.env.BLOB_ACCESS as 'private' | 'public' | undefined) ?? null;

async function fromBlob(slug: string): Promise<Buffer | null> {
  if (!process.env.BLOB_READ_WRITE_TOKEN && !process.env.BLOB_STORE_ID) return null;
  const { get } = await import('@vercel/blob');
  // 저장소가 공개형인지 비공개형인지 모르면 차례로 해 보고, 된 쪽을 기억한다.
  for (const a of access ? [access] : (['private', 'public'] as const)) {
    try {
      const r = await get(`full/${slug}.json.gz`, { access: a });
      if (!r || r.statusCode !== 200) { access = a; return null; }
      access = a;
      return Buffer.from(await new Response(r.stream).arrayBuffer());
    } catch { /* 다른 접근 방식으로 다시 */ }
  }
  return null;
}

async function load(slug: string): Promise<FullTerms | null> {
  if (!/^[a-z0-9][a-z0-9._-]*$/i.test(slug)) return null;
  let buf: Buffer | null = null;
  try { buf = await readFile(path.join(process.cwd(), 'data', 'full', `${slug}.json.gz`)); } catch { buf = await fromBlob(slug).catch(() => null); }
  if (!buf) return null;
  try { return JSON.parse(gunzipSync(buf).toString('utf8')) as FullTerms; } catch { return null; }
}

/** 온톨로지 하나의 자르지 않은 용어. 없으면(만들지 않았거나 읽지 못하면) null. */
export function getFullTerms(slug: string): Promise<FullTerms | null> {
  let hit = cache.get(slug);
  if (hit) { cache.delete(slug); cache.set(slug, hit); return hit; }
  hit = load(slug);
  cache.set(slug, hit);
  if (cache.size > KEEP) cache.delete(cache.keys().next().value!);
  // 읽지 못한 것은 기억하지 않는다(다음에 다시 해 본다).
  hit.then((x) => { if (!x && cache.get(slug) === hit) cache.delete(slug); });
  return hit;
}

export type Neighbour = { iri: string; label: string | null };
export type Relations = {
  kind: 'class' | 'property'; label: string | null; deprecated: boolean;
  parents: Neighbour[]; children: Neighbour[]; childCount: number; ancestors: Neighbour[][];
  domain?: Neighbour[]; range?: Neighbour[];
  /** 이 온톨로지의 용어를 일부만 알고 있다. 하위 목록이 다 아닐 수 있다. */
  partial: boolean;
};
/** 용어 하나의 관계: 상위, 하위(40개까지), 맨 위까지의 길(가장 짧은 것 하나). */
export function relationsOf(full: FullTerms, iri: string): Relations | null {
  const name = (x: string): Neighbour => ({ iri: x, label: full.classes[x]?.[0] ?? full.properties[x]?.[0] ?? null });
  const c = full.classes[iri], p = full.properties[iri];
  if (!c && !p) return null;
  const parentsOf = (x: string) => full.classes[x]?.[1] ?? full.properties[x]?.[4] ?? [];
  const kids: string[] = [];
  for (const [k, v] of Object.entries(c ? full.classes : full.properties)) if ((c ? (v as FullTerms['classes'][string])[1] : (v as FullTerms['properties'][string])[4]).includes(iri)) kids.push(k);
  // 맨 위까지: 너비 우선으로 올라가며 가장 먼저 닿는 길 하나를 적는다(갈래가 많은 온톨로지에서 길이 폭발하지 않게).
  const path1: Neighbour[] = [];
  const seen = new Set([iri]);
  let cur = iri;
  for (let i = 0; i < 40; i++) { const up = parentsOf(cur).find((x) => !seen.has(x)); if (!up) break; seen.add(up); path1.push(name(up)); cur = up; }
  const byLabel = (a: Neighbour, b: Neighbour) => (a.label || a.iri).localeCompare(b.label || b.iri);
  return {
    kind: c ? 'class' : 'property', label: (c ?? p)![0], deprecated: !!(((c ? c[2] : p![5]) ?? 0) & 2),
    parents: parentsOf(iri).map(name), children: kids.map(name).sort(byLabel).slice(0, 40), childCount: kids.length, ancestors: path1.length ? [path1] : [],
    ...(p ? { domain: p[2].map(name), range: p[3].map(name) } : {}),
    partial: full.counts.partial,
  };
}

// ── 화면에서 전체를 훑어보기 위한 색인 ──
// 클래스 트리를 한 층씩 내려 주고, 이름으로 찾는다. 파일 하나에 한 번만 만들고 파일과 같이 기억한다.
export type TreeItem = { iri: string; label: string | null; kids: number; deprecated: boolean; kind: 'class' | 'property' };
type Index = { kids: Map<string, string[]>; roots: string[]; propRoots: string[]; propKids: Map<string, string[]> };
const indexes = new WeakMap<FullTerms, Index>();
function indexOf(full: FullTerms): Index {
  let ix = indexes.get(full);
  if (ix) return ix;
  const kids = new Map<string, string[]>(), propKids = new Map<string, string[]>();
  const own = (f: number) => (f & 1) === 1;
  const roots: string[] = [], propRoots: string[] = [];
  for (const [iri, [, parents, f]] of Object.entries(full.classes)) {
    if (!own(f)) continue;
    // 자체 용어 사이의 상위만 트리로 잇는다. 상위가 모두 바깥 용어(BFO 등)면 맨 위에 둔다.
    const up = parents.filter((p) => full.classes[p] && own(full.classes[p][2]));
    if (!up.length) roots.push(iri);
    for (const p of up) kids.set(p, [...(kids.get(p) || []), iri]);
  }
  for (const [iri, v] of Object.entries(full.properties)) {
    if (!own(v[5])) continue;
    const up = v[4].filter((p) => full.properties[p] && own(full.properties[p][5]));
    if (!up.length) propRoots.push(iri);
    for (const p of up) propKids.set(p, [...(propKids.get(p) || []), iri]);
  }
  ix = { kids, roots, propRoots, propKids };
  indexes.set(full, ix);
  return ix;
}
const itemOf = (full: FullTerms, ix: Index, iri: string): TreeItem => {
  const c = full.classes[iri];
  if (c) return { iri, label: c[0], kids: ix.kids.get(iri)?.length || 0, deprecated: (c[2] & 2) === 2, kind: 'class' };
  const p = full.properties[iri];
  return { iri, label: p?.[0] ?? null, kids: ix.propKids.get(iri)?.length || 0, deprecated: ((p?.[5] ?? 0) & 2) === 2, kind: 'property' };
};
const byName = (a: TreeItem, b: TreeItem) => (a.label || a.iri).localeCompare(b.label || b.iri);

/** 한 층: parent가 없으면 맨 위. 이름순으로 offset부터 limit개. */
export function treeLevel(full: FullTerms, kind: 'class' | 'property', parent: string | null, offset = 0, limit = 200) {
  const ix = indexOf(full);
  const list = parent ? (kind === 'class' ? ix.kids : ix.propKids).get(parent) || [] : kind === 'class' ? ix.roots : ix.propRoots;
  const items = list.map((x) => itemOf(full, ix, x)).sort(byName);
  return { total: items.length, items: items.slice(offset, offset + limit) };
}

/** 이름이나 주소 끝으로 찾는다. 맞은 용어마다 맨 위까지의 길(트리에서 펼칠 순서)을 같이 준다. */
export function searchFull(full: FullTerms, q: string, limit = 50) {
  const ix = indexOf(full);
  const needle = q.trim().toLowerCase();
  if (!needle) return { total: 0, items: [] as (TreeItem & { path: string[] })[] };
  const hits: TreeItem[] = [];
  const test = (iri: string, label: string | null) => (label || '').toLowerCase().includes(needle) || iri.toLowerCase().endsWith(needle) || iri.toLowerCase().includes('/' + needle) || iri.toLowerCase().includes('#' + needle);
  for (const [iri, [label, , f]] of Object.entries(full.classes)) if ((f & 1) && test(iri, label)) hits.push(itemOf(full, ix, iri));
  for (const [iri, v] of Object.entries(full.properties)) if ((v[5] & 1) && test(iri, v[0])) hits.push(itemOf(full, ix, iri));
  // 이름이 찾는 말로 시작하는 것을 앞에, 그다음 짧은 이름을 앞에.
  const rank = (x: TreeItem) => ((x.label || '').toLowerCase().startsWith(needle) ? 0 : 1);
  hits.sort((a, b) => rank(a) - rank(b) || (a.label || a.iri).length - (b.label || b.iri).length);
  const pathTo = (x: TreeItem) => {
    const out: string[] = [];
    const seen = new Set([x.iri]);
    let cur = x.iri;
    for (let i = 0; i < 60; i++) {
      const parents = x.kind === 'class' ? full.classes[cur]?.[1] : full.properties[cur]?.[4];
      const up = (parents || []).find((p) => !seen.has(p) && (x.kind === 'class' ? full.classes[p] && full.classes[p][2] & 1 : full.properties[p] && full.properties[p][5] & 1));
      if (!up) break;
      out.unshift(up); seen.add(up); cur = up;
    }
    return out;
  };
  return { total: hits.length, items: hits.slice(0, limit).map((x) => ({ ...x, path: pathTo(x) })) };
}
