import 'server-only';
import { areaOf, areasOf } from './areas';
import { getCatalog, getSimilar, getSimilarityIndex, ONTO_RELATIONS } from './catalog';
import { areaColor } from './domains';
import type { T } from './i18n';
import { areaAnchors, staticLayout } from '@/components/layout';
import type { MapArea, MapLink, MapNode } from '@/components/OntologyMap';

// 배치 계산은 무겁고 언어와 무관하므로 프로세스에서 한 번만 한다.
const layoutCache = new Map<boolean, Map<string, { deg: number; r: number; p: [number, number, number, number] }>>();

export async function mapData(t: T, withSim: boolean): Promise<{ nodes: MapNode[]; links: MapLink[]; areas: MapArea[] }> {
  const [cat, sim] = await Promise.all([getCatalog(), getSimilar()]);
  // 전체 지도에서는 분야별 목록에 쓸 키워드도 함께 보낸다: 레지스트리 키워드와, 유사도 색인에서 가중치가 높은 단어.
  const topTerms = new Map<string, string[]>();
  if (withSim) for (const d of (await getSimilarityIndex()).docs) if (d.kind === 'ontology') topTerms.set(d.id, Object.entries(d.vec).sort((a, b) => b[1] - a[1]).slice(0, 6).map((e) => e[0]));
  const dl = (d: string) => t(`domain.${d}`) || d;
  const areaMap = new Map<string, MapArea>();
  const nodes = cat.resources.map((r) => {
    const area = areaOf(r);
    const list = areasOf(r.domain);
    const color = areaColor(r.domain, list.indexOf(area), list.length);
    const label = area === r.domain ? dl(r.domain) : t(`area.${area}`) || area;
    const a = areaMap.get(area) || { code: area, label, color, count: 0, domain: r.domain, domainLabel: dl(r.domain) };
    a.count++;
    areaMap.set(area, a);
    return { id: r.slug, name: r.name, prefix: r.prefix, area, areaLabel: label, color, desc: withSim && r.description ? r.description.slice(0, 261) : null, tags: withSim ? r.tags.slice(0, 8) : [], terms: topTerms.get(r.slug) || [], deg: 0, r: 3, p: [0, 0, 0, 0] as [number, number, number, number] };
  });
  // 상위 분야가 큰 순서로, 같은 분야 안에서는 세부 분야가 큰 순서로 정렬한다.
  const domainSize = new Map<string, number>();
  for (const a of areaMap.values()) domainSize.set(a.domain, (domainSize.get(a.domain) || 0) + a.count);
  const areas = [...areaMap.values()].sort((a, b) => domainSize.get(b.domain)! - domainSize.get(a.domain)! || a.domain.localeCompare(b.domain) || b.count - a.count);
  // 지도에서는 쌍마다 선 하나만 그리고, 용어 재사용은 10개 이상 참조한 경우만 그린다 (상세 화면에는 전부 표시).
  const links: MapLink[] = [];
  const pairs = new Set<string>();
  for (const r of cat.relations) {
    if (!ONTO_RELATIONS.includes(r.type) || (r.type === 'reuses_terms' && (r.count || 0) < 10)) continue;
    const k = [r.from, r.to].sort().join('|');
    if (pairs.has(k)) continue;
    pairs.add(k);
    links.push({ s: r.from, t: r.to, kind: 'rel', label: t(`rel.${r.type}`) });
  }
  if (withSim) {
    for (const r of cat.resources) {
      for (const s of (sim[r.slug]?.ontologies || []).slice(0, 2)) {
        const k = [r.slug, s.id].sort().join('|');
        if (pairs.has(k)) continue;
        pairs.add(k);
        links.push({ s: r.slug, t: s.id, kind: 'sim', label: `${t('rel.similar')} ${s.score.toFixed(2)}` });
      }
    }
  }
  let pos = layoutCache.get(withSim);
  if (!pos) {
    const deg = new Map<string, number>();
    for (const l of links) if (l.kind === 'rel') { deg.set(l.s, (deg.get(l.s) || 0) + 1); deg.set(l.t, (deg.get(l.t) || 0) + 1); }
    const input = nodes.map((n) => ({ id: n.id, area: n.area, deg: deg.get(n.id) || 0, r: Math.min(11, 3 + Math.sqrt(deg.get(n.id) || 0) * 0.7) }));
    const ll = links.map((l) => ({ s: l.s, t: l.t, weak: l.kind === 'sim' }));
    const anchors = areaAnchors(areas);
    const areaById = new Map(nodes.map((n) => [n.id, n.area]));
    const free = staticLayout(input, ll, { charge: -140, distance: 70, gravity: 0.09, linkStrength: 0.12, ticks: 220 });
    const grouped = staticLayout(input, ll, { charge: -26, distance: 40, linkStrength: 0.004, anchor: (id) => anchors.get(areaById.get(id)!), anchorStrength: 0.34, ticks: 200 });
    const g = new Map(grouped.map((n) => [n.id, n]));
    pos = new Map(free.map((n) => [n.id, { deg: n.deg, r: n.r, p: [Math.round(n.x), Math.round(n.y), Math.round(g.get(n.id)!.x), Math.round(g.get(n.id)!.y)] as [number, number, number, number] }]));
    layoutCache.set(withSim, pos);
  }
  for (const n of nodes) Object.assign(n, pos.get(n.id));
  // 홈의 배경 지도는 장식에 가까우므로, 다른 것과 연결된 온톨로지만 보내 페이지를 가볍게 한다.
  if (!withSim) return { nodes: nodes.filter((n) => n.deg > 0), links, areas };
  return { nodes, links, areas };
}

export const mapStrings = (t: T) => ({
  open: t('map.open'), verified: t('map.verified'), candidates: t('map.candidates'), showCandidates: t('map.showCandidates'),
  zoomIn: t('graph.zoomIn'), zoomOut: t('graph.zoomOut'), reset: t('graph.reset'), none: t('common.none'), fallback: t('map.fallback'),
  cluster: t('map.cluster'), areas: t('map.areas', { count: '{count}' }), areasNote: t('map.areasNote'), showAll: t('map.showAll'),
  find: t('map.find'), findPlaceholder: t('map.findPlaceholder'), back: t('map.back'), matches: t('map.matches', { count: '{count}' }),
  listTitle: t('map.listTitle', { count: 2 }).replace('2', '{count}'), keywords: t('map.keywords'), autoTerms: t('map.autoTerms'), noKeywords: t('map.noKeywords'),
  keywordFilter: t('map.keywordFilter', { keyword: '{keyword}' }), clearKeyword: t('map.clearKeyword'), more: t('map.more'), onMap: t('map.onMap'), listHint: t('map.listHint'),
});
