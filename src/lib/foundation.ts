// 상위 온톨로지(기반): 한 온톨로지가 어떤 상위 온톨로지 위에 서 있는지.
// 세 가지 기록으로 본다.
//   1) 가져오기·의존 관계를 위로 따라가 닿는 상위 온톨로지
//   2) 상위 온톨로지의 용어를 직접 3개 이상 빌려 쓴 경우
//   3) 자기 클래스를 상위 온톨로지의 클래스 아래에 둔 경우(data/foundations.json, scripts/build/term-index.mjs가 만든다)
// 용어를 재사용하면 그 용어가 기대는 상위 온톨로지의 범주와 공리도 함께 따라오므로, 용어 검색 결과와 초안 도구, API에 보여 준다.
// 관계가 기록된 것만 알 수 있다. 기반이 비어 있으면 "없다"가 아니라 "확인되지 않았다"는 뜻이다.
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { getCatalog } from './catalog';
import { FOUNDATIONS, NO_UPPER } from './foundation-names';

export { FOUNDATIONS, FOUNDATION_NAME, NO_UPPER } from './foundation-names';
const MIN_REUSED_TERMS = 3;
const isFoundation = (s: string) => (FOUNDATIONS as readonly string[]).includes(s);

async function readParents(): Promise<Record<string, Record<string, number>>> {
  try { return JSON.parse(await readFile(path.join(process.cwd(), 'data', 'foundations.json'), 'utf8')).bySlug || {}; } catch { return {}; }
}

let graph: Promise<Map<string, string[]>> | null = null;
const getUp = () => (graph ??= Promise.all([getCatalog(), readParents()]).then(([cat, parents]) => {
  const up = new Map<string, Set<string>>();
  const add = (a: string, b: string) => { if (!up.has(a)) up.set(a, new Set()); up.get(a)!.add(b); };
  for (const r of cat.relations) {
    if (r.from === r.to) continue;
    if (r.type === 'imports' || r.type === 'depends_on') add(r.from, r.to);
    else if (r.type === 'reuses_terms' && isFoundation(r.to) && (r.count || 0) >= MIN_REUSED_TERMS) add(r.from, r.to);
  }
  for (const [slug, found] of Object.entries(parents)) for (const f of Object.keys(found)) if (isFoundation(f) && f !== slug) add(slug, f);
  return new Map([...up].map(([k, v]) => [k, [...v]]));
}));

const cache = new Map<string, string[]>();
export async function foundationsOf(slug: string): Promise<string[]> {
  if (cache.has(slug)) return cache.get(slug)!;
  const up = await getUp();
  const seen = new Set<string>(), stack = [slug];
  while (stack.length) for (const n of up.get(stack.pop()!) || []) if (!seen.has(n)) { seen.add(n); stack.push(n); }
  const out = FOUNDATIONS.filter((f) => f === slug || seen.has(f));
  cache.set(slug, out);
  return out;
}

// 기반이 확인되지 않았고, 상위 온톨로지 없이 만든 것으로 알려진 어휘인가.
export async function withoutUpper(slug: string): Promise<boolean> {
  return NO_UPPER.includes(slug) && !(await foundationsOf(slug)).length;
}
