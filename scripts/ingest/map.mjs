// 지도용 데이터를 미리 만든다: 점의 좌표(자유 배치·분야별 배치)와 선을 작은 정적 파일로 남긴다.
// 웹 페이지는 이 파일을 내려받아 그리기만 하므로, 서버도 브라우저도 배치를 계산하지 않는다.
//   public/map/map.json      처음 그리는 데 필요한 것 (점, 확인된 관계)
//   public/map/details.json  나중에 필요한 것 (설명, 키워드, 유사도 후보 선)
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { areaOf } from './areas.mjs';
import { areaAnchors, staticLayout } from './layout.mjs';

const REL = ['imports', 'depends_on', 'reuses_terms'];

export async function buildMap(root) {
  const read = async (f) => JSON.parse(await readFile(path.join(root, 'data', f), 'utf8'));
  const [cat, sim, index] = await Promise.all([read('catalog.json'), read('similar.json'), read('similarity-index.json')]);
  const idx = new Map(cat.resources.map((r, i) => [r.slug, i]));
  // 쌍마다 선 하나만 그리고, 용어 재사용은 10개 이상 참조한 경우만 그린다 (상세 화면에는 전부 표시).
  const pairs = new Set();
  const rel = [];
  for (const r of cat.relations) {
    if (!REL.includes(r.type) || (r.type === 'reuses_terms' && (r.count || 0) < 10)) continue;
    const a = idx.get(r.from), b = idx.get(r.to);
    if (a === undefined || b === undefined) continue;
    const k = a < b ? `${a}|${b}` : `${b}|${a}`;
    if (pairs.has(k)) continue;
    pairs.add(k);
    rel.push([a, b, REL.indexOf(r.type)]);
  }
  const simLinks = [];
  for (const r of cat.resources) for (const s of (sim[r.slug]?.ontologies || []).slice(0, 2)) {
    const a = idx.get(r.slug), b = idx.get(s.id);
    if (b === undefined) continue;
    const k = a < b ? `${a}|${b}` : `${b}|${a}`;
    if (pairs.has(k)) continue;
    pairs.add(k);
    simLinks.push([a, b, Math.round(s.score * 100)]);
  }
  const deg = new Array(cat.resources.length).fill(0);
  for (const [a, b] of rel) { deg[a]++; deg[b]++; }
  const areaOfNode = cat.resources.map((r) => areaOf(r));
  const areaCount = new Map();
  cat.resources.forEach((r, i) => { const a = areaCount.get(areaOfNode[i]) || { code: areaOfNode[i], domain: r.domain, count: 0 }; a.count++; areaCount.set(a.code, a); });
  const domainSize = new Map();
  for (const a of areaCount.values()) domainSize.set(a.domain, (domainSize.get(a.domain) || 0) + a.count);
  // 상위 분야가 큰 순서로, 같은 분야 안에서는 세부 분야가 큰 순서로. 미분류는 맨 뒤.
  const areas = [...areaCount.values()].sort((a, b) => Number(a.domain === 'unclassified') - Number(b.domain === 'unclassified') || domainSize.get(b.domain) - domainSize.get(a.domain) || a.domain.localeCompare(b.domain) || b.count - a.count);
  const areaIdx = new Map(areas.map((a, i) => [a.code, i]));

  const input = cat.resources.map((r, i) => ({ id: r.slug, deg: deg[i], r: Math.min(11, 3 + Math.sqrt(deg[i]) * 0.7) }));
  const ll = [...rel.map(([a, b]) => ({ s: cat.resources[a].slug, t: cat.resources[b].slug })), ...simLinks.map(([a, b]) => ({ s: cat.resources[a].slug, t: cat.resources[b].slug, weak: true }))];
  const anchors = areaAnchors(areas);
  const free = staticLayout(input, ll, { charge: -140, distance: 70, gravity: 0.09, linkStrength: 0.12, ticks: 220 });
  const grouped = staticLayout(input, ll, { charge: -26, distance: 40, linkStrength: 0.004, anchor: (id) => anchors.get(areaOfNode[idx.get(id)]), anchorStrength: 0.34, ticks: 200 });

  const map = {
    v: 1, generatedAt: cat.generatedAt,
    areas: areas.map((a) => [a.code, a.domain, a.count]),
    // [slug, 접두어, 이름, 분야 번호, 연결 수, 자유 배치 x, y, 분야별 배치 x, y]
    nodes: cat.resources.map((r, i) => [r.slug, r.prefix, r.name, areaIdx.get(areaOfNode[i]), deg[i], Math.round(free[i].x), Math.round(free[i].y), Math.round(grouped[i].x), Math.round(grouped[i].y)]),
    rel,
  };
  const terms = new Map(index.docs.filter((d) => d.kind === 'ontology').map((d) => [d.id, Object.entries(d.vec).sort((a, b) => b[1] - a[1]).slice(0, 6).map((e) => e[0])]));
  const details = {
    v: 1,
    // 슬러그 순서는 map.json의 nodes와 같다: [설명, 레지스트리 키워드, 자주 나오는 단어]
    info: cat.resources.map((r) => [r.description ? r.description.replace(/\s+/g, ' ').slice(0, 261) : '', r.tags.slice(0, 8), terms.get(r.slug) || []]),
    sim: simLinks,
  };
  const out = path.join(root, 'public', 'map');
  await mkdir(out, { recursive: true });
  await writeFile(path.join(out, 'map.json'), JSON.stringify(map));
  await writeFile(path.join(out, 'details.json'), JSON.stringify(details));
  return { nodes: map.nodes.length, rel: rel.length, sim: simLinks.length, areas: areas.length };
}

// 직접 실행하면 이미 수집된 data/ 로부터 지도 파일만 다시 만든다: pnpm run map
if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
  const t = Date.now();
  buildMap(root).then((r) => console.log(`map: ${JSON.stringify(r)} in ${((Date.now() - t) / 1000).toFixed(1)}s`));
}
