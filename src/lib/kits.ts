// 분야별 기본 세트: 그 분야의 온톨로지들이 다른 분야보다 유난히 많이 가져다 쓰는 온톨로지.
// 어느 분야에서나 쓰는 메타데이터 어휘(Dublin Core, SKOS, VANN 등)는 따로 모은다. 손으로 고른 목록이 아니라 관계 데이터에서 계산한다.
import { getCatalog, ONTO_RELATIONS } from './catalog';

// 주로 주석·메타데이터에 쓰는 어휘. 분야를 가리지 않으므로 분야별 세트에서 뺀다.
export const METADATA = ['dcterms', 'dce', 'skos', 'vann', 'voaf', 'cc', 'foaf', 'oboinowl', 'obo', 'iao', 'xsd', 'vs', 'dctype', 'rdf-schema', 'owl', 'rdf', 'prov-o', 'schema-org', 'omo'];

export type KitItem = { slug: string; users: number; lift: number };
export type Kits = { byDomain: Map<string, { size: number; items: KitItem[] }>; common: { slug: string; users: number }[] };

let kits: Promise<Kits> | null = null;
export const getKits = () => (kits ??= getCatalog().then((cat) => {
  const domainOf = new Map(cat.resources.map((r) => [r.slug, r.domain]));
  const size = new Map<string, number>();
  for (const r of cat.resources) size.set(r.domain, (size.get(r.domain) || 0) + 1);
  const inDomain = new Map<string, Map<string, Set<string>>>(), all = new Map<string, Set<string>>();
  for (const x of cat.relations) {
    if (!ONTO_RELATIONS.includes(x.type) || x.from === x.to || !domainOf.has(x.from) || !domainOf.has(x.to)) continue;
    const d = domainOf.get(x.from)!;
    if (!inDomain.has(d)) inDomain.set(d, new Map());
    const m = inDomain.get(d)!;
    if (!m.has(x.to)) m.set(x.to, new Set());
    m.get(x.to)!.add(x.from);
    if (!all.has(x.to)) all.set(x.to, new Set());
    all.get(x.to)!.add(x.from);
  }
  const N = cat.resources.length;
  const meta = new Set(METADATA);
  const byDomain = new Map<string, { size: number; items: KitItem[] }>();
  for (const [d, m] of inDomain) {
    const n = size.get(d) || 1;
    const items = [...m].filter(([slug, users]) => !meta.has(slug) && users.size >= 3)
      .map(([slug, users]) => ({ slug, users: users.size, lift: (users.size / n) / ((all.get(slug)?.size || 1) / N) }))
      .filter((x) => x.lift >= 1.5)
      .sort((a, b) => b.users * Math.log1p(b.lift) - a.users * Math.log1p(a.lift))
      .slice(0, 8);
    if (items.length) byDomain.set(d, { size: n, items });
  }
  const common = METADATA.map((slug) => ({ slug, users: all.get(slug)?.size || 0 })).filter((x) => x.users >= 20 && cat.bySlug.has(x.slug)).sort((a, b) => b.users - a.users);
  return { byDomain, common };
}));
