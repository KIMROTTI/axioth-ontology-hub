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

async function fromBlob(name: string): Promise<Buffer | null> {
  if (!process.env.BLOB_READ_WRITE_TOKEN && !process.env.BLOB_STORE_ID) return null;
  const { get } = await import('@vercel/blob');
  // 저장소가 공개형인지 비공개형인지 모르면 차례로 해 보고, 된 쪽을 기억한다.
  for (const a of access ? [access] : (['private', 'public'] as const)) {
    try {
      const r = await get(`full/${name}`, { access: a });
      if (!r || r.statusCode !== 200) { access = a; return null; }
      access = a;
      return Buffer.from(await new Response(r.stream).arrayBuffer());
    } catch { /* 다른 접근 방식으로 다시 */ }
  }
  return null;
}
const SAFE = /^[a-z0-9][a-z0-9._-]*$/i;
/** full/ 아래의 파일 하나(로컬 data/full 이 있으면 그것, 없으면 Blob). */
// 로컬에 data/full 이 있으면(수집한 기계, 개발) 그것만 읽는다. 로컬과 Blob을 섞으면 형식이 바뀐 온톨로지에서 예전 파일을 읽게 된다.
let localDir: Promise<boolean> | null = null;
const hasLocal = () => (localDir ??= readFile(path.join(process.cwd(), 'data', 'full', 'manifest.json')).then(() => true, () => false));
async function readJson<T>(name: string): Promise<T | null> {
  let buf: Buffer | null = null;
  if (await hasLocal()) { try { buf = await readFile(path.join(process.cwd(), 'data', 'full', name)); } catch { return null; } }
  else buf = await fromBlob(name).catch(() => null);
  if (!buf) return null;
  try { return JSON.parse(gunzipSync(buf).toString('utf8')) as T; } catch { return null; }
}
function remember<T>(map: Map<string, Promise<T | null>>, key: string, keep: number, make: () => Promise<T | null>): Promise<T | null> {
  let hit = map.get(key);
  if (hit) { map.delete(key); map.set(key, hit); return hit; }
  hit = make();
  map.set(key, hit);
  if (map.size > keep) map.delete(map.keys().next().value!);
  hit.then((x) => { if (!x && map.get(key) === hit) map.delete(key); });
  return hit;
}

/** 온톨로지 하나의 자르지 않은 용어(파일 하나로 둔 작은 온톨로지). 조각으로 나눈 큰 온톨로지는 null. */
export function getFullTerms(slug: string): Promise<FullTerms | null> {
  if (!SAFE.test(slug)) return Promise.resolve(null);
  return remember(cache, slug, KEEP, () => readJson<FullTerms>(`${slug}.json.gz`));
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
type Index = { kids: Map<string, string[]>; roots: string[]; depRoots: string[]; propRoots: string[]; propKids: Map<string, string[]> };
/** 상위가 없는 폐기 용어를 모아 두는 가지(트리 맨 위에 하나로 보인다). */
export const DEPRECATED = 'urn:axioth:deprecated';
const indexes = new WeakMap<FullTerms, Index>();
function indexOf(full: FullTerms): Index {
  let ix = indexes.get(full);
  if (ix) return ix;
  const kids = new Map<string, string[]>(), propKids = new Map<string, string[]>();
  const own = (f: number) => (f & 1) === 1;
  const roots: string[] = [], depRoots: string[] = [], propRoots: string[] = [];
  for (const [iri, [, parents, f]] of Object.entries(full.classes)) {
    if (!own(f)) continue;
    // 자체 용어 사이의 상위만 트리로 잇는다. 상위가 모두 바깥 용어(BFO 등)면 맨 위에 둔다.
    const up = parents.filter((p) => full.classes[p] && own(full.classes[p][2]));
    if (!up.length) (f & 2 ? depRoots : roots).push(iri);
    for (const p of up) kids.set(p, [...(kids.get(p) || []), iri]);
  }
  for (const [iri, v] of Object.entries(full.properties)) {
    if (!own(v[5])) continue;
    const up = v[4].filter((p) => full.properties[p] && own(full.properties[p][5]));
    if (!up.length) propRoots.push(iri);
    for (const p of up) propKids.set(p, [...(propKids.get(p) || []), iri]);
  }
  ix = { kids, roots, depRoots, propRoots, propKids };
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
  const list = parent === DEPRECATED ? ix.depRoots : parent ? (kind === 'class' ? ix.kids : ix.propKids).get(parent) || [] : kind === 'class' ? ix.roots : ix.propRoots;
  const items = list.map((x) => itemOf(full, ix, x)).sort(byName);
  if (!parent && kind === 'class' && ix.depRoots.length) items.push({ iri: DEPRECATED, label: null, kids: ix.depRoots.length, deprecated: true, kind: 'class' });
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

// ── 큰 온톨로지: 조각 ──
// full/<slug>/meta.json.gz: 맨 위 층과 조각 수. t<k>.json.gz: IRI 해시로 나눈 용어와 그 자식. q<열쇠>.json.gz: 이름 찾기.
// 조각 번호와 찾기 열쇠는 scripts/ingest/full-terms.mjs 와 같은 규칙이어야 한다.
type Tuple = [string, string | null, number, number, number]; // iri, 이름, 자식 수, 표시, 종류(0 클래스, 1 속성)
type Meta = { v: 2; slug: string; n: number; counts: FullTerms['counts']; roots: Tuple[]; depRoots?: Tuple[]; propRoots: Tuple[]; q: string[]; qLen: number };
type Shard = { terms: Record<string, [string | null, string[], number, number, string[]?, string[]?]>; kids: Record<string, Tuple[]> };
const fnv = (s: string) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; };
const qKey = (w: string, len: number) => { const k = w.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]/g, '').slice(0, len); return k.length === len ? k : '_'; };
const metas = new Map<string, Promise<Meta | null>>();
const shards = new Map<string, Promise<Shard | null>>();
const qshards = new Map<string, Promise<Tuple[] | null>>();
const getMeta = (slug: string) => (SAFE.test(slug) ? remember(metas, slug, 64, () => readJson<Meta>(`${slug}/meta.json.gz`)) : Promise.resolve(null));
const getShard = (slug: string, m: Meta, iri: string) => { const k = fnv(iri) % m.n; return remember(shards, `${slug}/${k}`, 48, () => readJson<Shard>(`${slug}/t${k}.json.gz`)); };
const toItem = (x: Tuple): TreeItem => ({ iri: x[0], label: x[1], kids: x[2], deprecated: (x[3] & 2) === 2, kind: x[4] ? 'property' : 'class' });

/** 작은 것이든 큰 것이든 같은 방식으로 묻는다. */
export type Ontology = {
  counts: FullTerms['counts'];
  level(kind: 'class' | 'property', parent: string | null, offset?: number, limit?: number): Promise<{ total: number; items: TreeItem[] }>;
  search(q: string, limit?: number): Promise<{ total: number; items: TreeItem[] }>;
  /** 맨 위에서 이 용어 바로 위까지(트리를 펼칠 순서). */
  pathTo(iri: string): Promise<string[]>;
  relations(iri: string): Promise<Relations | null>;
};
export async function openOntology(slug: string): Promise<Ontology | null> {
  // 데이터베이스가 있으면 그것을 읽는다(수집한 전체, 거대한 온톨로지 포함). 없으면 파일.
  const { hasDb, openDbOntology } = await import('./termdb');
  if (hasDb()) return openDbOntology(slug);
  const full = await getFullTerms(slug);
  if (full) return smallOntology(full);
  const m = await getMeta(slug);
  return m ? shardedOntology(slug, m) : null;
}
const sortItems = (xs: TreeItem[]) => xs.sort((a, b) => (a.label || a.iri).localeCompare(b.label || b.iri));
function smallOntology(full: FullTerms): Ontology {
  return {
    counts: full.counts,
    level: async (kind, parent, offset = 0, limit = 200) => treeLevel(full, kind, parent, offset, limit),
    search: async (q, limit = 50) => { const r = searchFull(full, q, limit); return { total: r.total, items: r.items.map(({ path: _p, ...x }) => x) }; },
    pathTo: async (iri) => searchPath(full, iri),
    relations: async (iri) => relationsOf(full, iri),
  };
}
function searchPath(full: FullTerms, iri: string) {
  if (indexOf(full).depRoots.includes(iri)) return [DEPRECATED];
  const isClass = !!full.classes[iri];
  const out: string[] = [];
  const seen = new Set([iri]);
  let cur = iri;
  for (let i = 0; i < 60; i++) {
    const parents = isClass ? full.classes[cur]?.[1] : full.properties[cur]?.[4];
    const up = (parents || []).find((p) => !seen.has(p) && (isClass ? full.classes[p] && full.classes[p][2] & 1 : full.properties[p] && full.properties[p][5] & 1));
    if (!up) break;
    out.unshift(up); seen.add(up); cur = up;
  }
  return out;
}
function shardedOntology(slug: string, m: Meta): Ontology {
  const term = async (iri: string) => (await getShard(slug, m, iri))?.terms[iri] ?? null;
  const ownOf = async (iri: string) => { const x = await term(iri); return x && (x[2] & 1) === 1 ? x : null; };
  const pathTo = async (iri: string) => {
    if (m.depRoots?.some((x) => x[0] === iri)) return [DEPRECATED];
    const out: string[] = [];
    const seen = new Set([iri]);
    let cur = iri;
    const me = await term(iri);
    for (let i = 0; i < 60; i++) {
      const x = await term(cur);
      let up: string | undefined;
      for (const p of x?.[1] || []) { if (seen.has(p)) continue; const px = await ownOf(p); if (px && px[3] === (me?.[3] ?? 0)) { up = p; break; } }
      if (!up) break;
      out.unshift(up); seen.add(up); cur = up;
    }
    return out;
  };
  return {
    counts: m.counts,
    level: async (kind, parent, offset = 0, limit = 200) => {
      const list = parent === DEPRECATED ? m.depRoots || [] : parent ? ((await getShard(slug, m, parent))?.kids[parent] || []).filter((x) => (x[4] ? 'property' : 'class') === kind) : kind === 'class' ? m.roots : m.propRoots;
      const items = sortItems(list.map(toItem));
      if (!parent && kind === 'class' && m.depRoots?.length) items.push({ iri: DEPRECATED, label: null, kids: m.depRoots.length, deprecated: true, kind: 'class' });
      return { total: items.length, items: items.slice(offset, offset + limit) };
    },
    search: async (q, limit = 50) => {
      const needle = q.trim().toLowerCase();
      const key = qKey(needle, m.qLen);
      if (!needle || !m.q.includes(key)) return { total: 0, items: [] };
      const list = (await remember(qshards, `${slug}/${key}`, 24, () => readJson<Tuple[]>(`${slug}/q${key}.json.gz`))) || [];
      const words = (s: string) => s.toLowerCase().split(/[\s\-_/(),]+/);
      const hits = list.filter((x) => (x[1] || '').toLowerCase().includes(needle) || words(x[1] || '').some((w) => w.startsWith(needle))).map(toItem);
      const rank = (x: TreeItem) => ((x.label || '').toLowerCase().startsWith(needle) ? 0 : 1);
      hits.sort((a, b) => rank(a) - rank(b) || (a.label || a.iri).length - (b.label || b.iri).length);
      return { total: hits.length, items: hits.slice(0, limit) };
    },
    pathTo,
    relations: async (iri) => {
      const x = await term(iri);
      if (!x) return null;
      const name = async (p: string): Promise<Neighbour> => ({ iri: p, label: (await term(p))?.[0] ?? null });
      const kids = ((await getShard(slug, m, iri))?.kids[iri] || []).map(toItem);
      const up = await pathTo(iri);
      return {
        kind: x[3] ? 'property' : 'class', label: x[0], deprecated: (x[2] & 2) === 2,
        parents: await Promise.all(x[1].map(name)), children: sortItems(kids).slice(0, 40).map((k) => ({ iri: k.iri, label: k.label })), childCount: kids.length,
        ancestors: up.length ? [await Promise.all([...up].reverse().map(name))] : [],
        ...(x[3] ? { domain: await Promise.all((x[4] || []).map(name)), range: await Promise.all((x[5] || []).map(name)) } : {}),
        partial: m.counts.partial,
      };
    },
  };
}
