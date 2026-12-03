// 계보: 이 온톨로지가 기반으로 삼는 것(가져오기·의존)을 여러 단계로, 그리고 이것을 기반으로 삼는 것의 수를 간접까지 센다.
// 용어 재사용은 넣지 않는다. 관계가 너무 많아 나무가 읽히지 않고, 기반이라기보다 빌려 쓴 것이기 때문이다.
import { getCatalog } from './catalog';

const KINDS = new Set(['imports', 'depends_on']);
type Graph = { up: Map<string, string[]>; down: Map<string, string[]> };
let graph: Promise<Graph> | null = null;

const getGraph = () => (graph ??= getCatalog().then((cat) => {
  const up = new Map<string, Set<string>>(), down = new Map<string, Set<string>>();
  const add = (m: Map<string, Set<string>>, a: string, b: string) => { if (!m.has(a)) m.set(a, new Set()); m.get(a)!.add(b); };
  for (const r of cat.relations) {
    if (!KINDS.has(r.type) || r.from === r.to || !cat.bySlug.has(r.from) || !cat.bySlug.has(r.to)) continue;
    add(up, r.from, r.to); add(down, r.to, r.from);
  }
  const arr = (m: Map<string, Set<string>>) => new Map([...m].map(([k, v]) => [k, [...v]]));
  return { up: arr(up), down: arr(down) };
}));

const reach = (m: Map<string, string[]>, start: string) => {
  const seen = new Set<string>(), stack = [start];
  while (stack.length) for (const n of m.get(stack.pop()!) || []) if (n !== start && !seen.has(n)) { seen.add(n); stack.push(n); }
  return seen;
};

export type LineageNode = { slug: string; children: LineageNode[]; more: number; seen: boolean };
export type Lineage = { up: LineageNode[]; upTotal: number; downDirect: { slug: string; total: number }[]; downTotal: number };

// 나무는 세 단계, 한 노드에 여덟 개까지. 이미 보여 준 것은 다시 넣지 않는다(순환 가져오기도 여기서 끊긴다).
export async function lineage(slug: string): Promise<Lineage> {
  const g = await getGraph();
  const shown = new Set<string>([slug]);
  const grow = (s: string, depth: number): LineageNode[] => {
    const kids = (g.up.get(s) || []).slice().sort((a, b) => reach(g.down, b).size - reach(g.down, a).size);
    // 형제를 먼저 모두 표시해 둬야, 앞 형제의 하위에 같은 것이 다시 나오지 않는다.
    const list = kids.filter((k) => !shown.has(k)).slice(0, 8);
    list.forEach((k) => shown.add(k));
    return list.map((k) => {
      return { slug: k, seen: false, children: depth < 3 ? grow(k, depth + 1) : [], more: depth >= 3 ? (g.up.get(k) || []).filter((x) => !shown.has(x)).length : 0 };
    });
  };
  const downDirect = (g.down.get(slug) || []).map((d) => ({ slug: d, total: reach(g.down, d).size })).sort((a, b) => b.total - a.total);
  return { up: grow(slug, 1), upTotal: reach(g.up, slug).size, downDirect, downTotal: reach(g.down, slug).size };
}
