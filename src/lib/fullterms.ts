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
