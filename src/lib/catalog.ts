import 'server-only';
import { readFile } from 'node:fs/promises';
import { gunzipSync } from 'node:zlib';
import path from 'node:path';
// 데이터 파일은 실행 중 바뀌지 않으므로 프로세스에서 한 번만 읽어 둔다 (요청마다 다시 파싱하지 않는다).
const memo = <T,>(fn: () => Promise<T>) => { let p: Promise<T> | null = null; return () => (p ??= fn()); };

export type Check = { requestedUrl: string | null; finalUrl: string | null; status: 'not_checked' | 'fetched' | 'parsed' | 'failed' | 'unsupported' | 'blocked'; format: string | null; sha256: string | null; size: number | null; checkedAt: string | null; parser: string | null; error: string | null; note: string | null };
export type Resource = {
  slug: string; source: 'curated' | 'obo' | 'lov' | 'bioregistry' | 'tib' | 'aberowl' | 'bioportal' | 'agroportal' | 'ecoportal' | 'matportal';
  // Wikidata에서 받은 다른 언어 이름과 항목 번호(공식 사이트 주소가 같은 항목)
  names?: Partial<Record<'ko' | 'ja' | 'zh-Hans', string>>; wikidata?: string; reported?: { classes: number; properties: number; source: string } | null; bioregistryUrl?: string; alsoIn?: string[]; lovStats?: { reusedByVocabularies: number | null; reusedByDatasets: number | null }; lovUrl?: string; kind: string; name: string; prefix: string; namespace: string; domain: string; tags: string[];
  status: string; replacedBy?: string | null; description: string | null; descriptionSource: string | null; fileTitle: string | null; summaryKo: string | null;
  homepage: string | null; spec: string | null; standard: string | null; repository: string | null;
  license: { label: string; url: string | null; basis: string } | null;
  version: { info: string | null; iri: string | null; modified: string | null } | null; ontologyIri: string | null;
  // 정의 파일의 owl:imports IRI. slug는 허브에서 찾은 자원(없으면 null). 2026-12-11 이후 수집부터 기록한다.
  imports?: { iri: string; slug: string | null }[];
  distributions: { title: string; url: string; format: string }[]; check: Check;
  stats: { classes: number; properties: number; externalClasses: number; externalProperties: number; triples: number | null; basis: string } | null;
  links: { title: string; url: string }[]; contact: string | null; usages: { user: string; description: string | null }[]; registryUrl?: string;
};
export type Publication = { slug: string; kind: 'paper' | 'standard'; title: string; url: string; doi: string | null; year: number | null; authors: string[]; venue: string | null; verifiedBy: string; biblio?: string; about?: string };
export type Relation = { from: string; to: string; type: string; evidence: string; basis: string; checkedAt: string; count?: number; examples?: string[] };
export type Catalog = { generatedAt: string; sources: { id: string; label: string; url: string | null }[]; resources: Resource[]; publications: Publication[]; relations: Relation[]; collections: { slug: string; members: string[] }[]; repos?: Record<string, RepoInfo> };
export type RepoInfo = { description: string | null; license: string | null; pushedAt: string | null; archived: boolean; fullName: string; openIssues?: number | null };

// 관리 상태: 저장소의 마지막 변경(없으면 정의 파일의 수정일)으로 나눈다. 기준 시각은 수집 시각이라 같은 데이터면 늘 같은 결과다.
export type Upkeep = { level: 'archived' | 'recent' | 'quiet' | 'stale' | 'unknown'; changed: string | null; openIssues: number | null };
export function upkeep(r: Resource, cat: Pick<Catalog, 'repos' | 'generatedAt'>): Upkeep {
  const repo = r.repository ? cat.repos?.[r.repository.replace(/\/$/, '').replace(/\.git$/, '')] : undefined;
  const changed = repo?.pushedAt || (r.version?.modified && !Number.isNaN(Date.parse(r.version.modified)) ? r.version.modified : null);
  const openIssues = repo?.openIssues ?? null;
  if (repo?.archived) return { level: 'archived', changed, openIssues };
  if (!changed) return { level: 'unknown', changed: null, openIssues };
  const years = (Date.parse(cat.generatedAt) - Date.parse(changed)) / (365.25 * 864e5);
  return { level: years <= 1 ? 'recent' : years <= 3 ? 'quiet' : 'stale', changed, openIssues };
}
export type Term = { iri: string; own: boolean; label: string; labels: Record<string, string>; synonyms?: string[]; comment: string | null; deprecated?: boolean; parents: string[]; kind?: string; domain?: string[]; range?: string[]; domainAnd?: boolean; domainLoose?: boolean; rangeLoose?: boolean; rel?: ([string, string] | [string, string, string])[] };
// all, deprecated: 그 온톨로지가 정의한 용어 IRI 전부와 폐기된 것. 실험실의 외부 용어 확인에 쓴다(수집기가 2026-12-03 수집부터 기록).
export type Terms = { slug: string; classes: Term[]; properties: Term[]; all?: string[]; deprecated?: string[] };
export type Sim = { id: string; score: number; shared: string[] };

const readJson = async <T,>(rel: string): Promise<T> => JSON.parse(await readFile(path.join(process.cwd(), 'data', rel), 'utf8'));

export const getCatalog = memo(async () => {
  const c = await readJson<Catalog>('catalog.json');
  const bySlug = new Map(c.resources.map((r) => [r.slug, r]));
  const pubBySlug = new Map(c.publications.map((p) => [p.slug, p]));
  return { ...c, bySlug, pubBySlug };
});
export const getSimilar = memo(() => readJson<Record<string, { ontologies: Sim[]; publications: Sim[] }>>('similar.json'));
export const getSimilarityIndex = memo(() => readJson<{ idf: Record<string, number>; docs: { id: string; kind: string; vec: Record<string, number> }[] }>('similarity-index.json'));
// 수집 사이에 바뀐 용어(수집기가 data/history.json에 적는다). 없으면 빈 이력.
export type HistoryEntry = { from: string; to: string; versionBefore: string | null; versionAfter: string | null; added: number; removed: number; addedSample: string[]; removedSample: string[] };
export const getHistory = memo(async (): Promise<Record<string, HistoryEntry[]>> => { try { return await readJson('history.json'); } catch { return {}; } });

// 용어 이름 색인(scripts/build/term-index.mjs가 빌드 전에 만든다). 없으면 빈 색인.
// names: 라벨 표에만 있는 이름까지 센 이름 수. 그런 이름은 앞 두 글자별 조각(data/term-index-labels/)에 있다.
export type TermIndex = { slugs: string[]; keys: Record<string, number[]>; sorted: string[]; names?: number };
// 조각 이름: scripts/build/term-index.mjs의 shardOf와 같아야 한다.
const shardOf = (key: string) => Buffer.from([...key].slice(0, 2).join(''), 'utf8').toString('hex');
type Shard = { keys: Record<string, number[]>; sorted: string[] };
const shards = new Map<string, Promise<Shard>>();
const getShard = (key: string): Promise<Shard> => {
  const s = shardOf(key);
  if (!/^[0-9a-f]{2,16}$/.test(s)) return Promise.resolve({ keys: {}, sorted: [] });
  if (!shards.has(s)) shards.set(s, readJson<Record<string, number[]>>(`term-index-labels/${s}.json`).then((keys): Shard => ({ keys, sorted: Object.keys(keys) }), (): Shard => ({ keys: {}, sorted: [] })));
  return shards.get(s)!;
};
// 그 이름을 정의한 온톨로지. labelsOnly면 그 이름의 용어가 용어 파일에 없는 것까지 라벨 표(data/labels)에 있다.
// 같은 온톨로지가 두 번(용어 파일, 라벨 표) 나올 수 있다.
export async function slugsOf(index: TermIndex, key: string) {
  const extra = (await getShard(key)).keys[key] || [];
  return [...(index.keys[key] || []).map((i) => ({ slug: index.slugs[i], labelsOnly: false })), ...extra.map((i) => ({ slug: index.slugs[i], labelsOnly: true }))];
}
// 이 이름으로 시작하는 더 긴 이름과, 그 이름을 정의한 온톨로지 수(많은 순). 정렬된 이름 목록에서 이분 탐색한다.
export async function namesStartingWith(index: TermIndex, key: string, limit: number) {
  const count = new Map<string, number>();
  const scan = (sorted: string[], keys: Record<string, number[]>) => {
    let lo = 0, hi = sorted.length;
    while (lo < hi) { const m = (lo + hi) >> 1; if (sorted[m] < key) lo = m + 1; else hi = m; }
    for (let i = lo, n = 0; i < sorted.length && n < 60 && sorted[i].startsWith(key); i++, n++) if (sorted[i] !== key) count.set(sorted[i], (count.get(sorted[i]) || 0) + keys[sorted[i]].length);
  };
  scan(index.sorted, index.keys);
  const sh = await getShard(key);
  scan(sh.sorted, sh.keys);
  return [...count].sort((a, b) => b[1] - a[1]).slice(0, limit);
}
export const getTermIndex = memo(async (): Promise<TermIndex> => {
  try {
    const d = await readJson<{ slugs: string[]; keys: Record<string, number[]>; names?: number }>('term-index.json');
    return { ...d, sorted: Object.keys(d.keys) };
  } catch {
    return { slugs: [], keys: {}, sorted: [] };
  }
});
export const getTerms = async (slug: string): Promise<Terms | null> => {
  if (!/^[a-z0-9-]+$/.test(slug)) return null;
  // Vercel 빌드는 용어 파일을 gzip으로 바꿔 둔다(scripts/build/term-index.mjs). 압축본이 있으면 그것을, 없으면 JSON을 읽는다.
  try {
    return JSON.parse(gunzipSync(await readFile(path.join(process.cwd(), 'data', `terms/${slug}.json.gz`))).toString('utf8')) as Terms;
  } catch {
    try { return await readJson<Terms>(`terms/${slug}.json`); } catch { return null; }
  }
};

export const isFlagged = (r: { status: string }) => !['active', 'listed'].includes(r.status);
export const BASIS_OF: Record<string, string> = { curated: 'curated', obo: 'obo_registry', lov: 'lov', bioregistry: 'bioregistry', tib: 'tib', aberowl: 'aberowl' };
export const ONTO_RELATIONS = ['imports', 'depends_on', 'reuses_terms'];
export const PUB_RELATIONS = ['introduces', 'specifies', 'registry_publication', 'related_publication', 'cited_by_definition'];

export { termLabel } from './termviews';

export function repoName(url: string): string {
  return url.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '');
}

// 검색용 정규화: 원문과 IRI에는 적용하지 않고 비교용 복제 문자열에만 적용한다 (7.8절).
export function norm(s: string): string {
  return s.normalize('NFKC').toLowerCase().replace(/\s+/g, '');
}
export function matches(r: Resource, q: string): number {
  const n = norm(q);
  if (!n) return 1;
  if (norm(r.prefix) === n || norm(r.slug) === n) return 100;
  if (norm(r.name).includes(n) || Object.values(r.names || {}).some((x) => norm(x).includes(n))) return 60;
  if (norm(r.prefix).includes(n)) return 50;
  if (r.namespace.toLowerCase().includes(q.trim().toLowerCase()) || (r.ontologyIri || '').toLowerCase().includes(q.trim().toLowerCase())) return 40;
  if (norm(r.summaryKo || '').includes(n)) return 30;
  if (norm(r.description || '').includes(n)) return 20;
  if (r.tags.some((t) => norm(t).includes(n)) || norm(r.domain).includes(n)) return 10;
  return 0;
}
