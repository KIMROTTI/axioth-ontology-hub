// 온톨로지 하나의 "뼈대": 맨 위에서 몇 단계까지의 큰 갈래와 갈래마다의 크기, 깊이, 큰 갈래 사이를 잇는 속성.
// 상세 화면이 구조를 한눈에 보여 주고(검색엔진이 읽는 글자로도) 클래스 그래프의 첫 화면으로 쓴다.
// 수집한 전체 용어로 데이터베이스에 넣을 때 한 번 계산해 axioth_hub.ontology.outline 에 둔다(scripts/store/db.mjs).
//
// 크기는 그 클래스 아래에 딸린 클래스 수(자기 포함)다. 상위가 여럿인 클래스는 한 갈래에만 센다
// (자체 상위 중 먼저 나온 것, 사이트의 "맨 위까지의 길"과 같은 규칙). 그래서 갈래 크기를 더하면 전체 수가 된다.

/** 계산 방식을 바꾸면 올린다. db.mjs sync 가 판이 다른 뼈대를 다시 계산한다. */
export const OUTLINE_VERSION = 1;

const localName = (iri) => decodeURIComponent(iri.replace(/^.*[#/]/, '')) || iri;
const nameOf = (t) => t.label || localName(t.iri);

/**
 * @param {{ classes?: any[], properties?: any[] }} ex  term-source.mjs 가 꺼내 준 용어
 * @returns 뼈대. nodes[i].p 는 부모의 nodes 번호(-1은 맨 위). k 는 바로 아래 자식 수, s 는 아래 전체 크기(자기 포함).
 */
export function outline(ex, { maxRoots = 20, maxKids = 12, maxDepth = 8, maxNodes = 150, maxLinks = 40 } = {}) {
  // 자체 클래스(같은 IRI가 두 번 나오면 먼저 것).
  const own = new Map();
  for (const t of ex.classes || []) if (t.own !== false && !own.has(t.iri)) own.set(t.iri, t);
  const live = [...own.values()].filter((t) => !t.deprecated);
  const n = live.length;
  const idx = new Map(live.map((t, i) => [t.iri, i]));

  // 갈래를 하나로 정한 나무(spanning tree): 자체 상위 중 목록에서 먼저 나온 것을 부모로 둔다.
  const parent = new Int32Array(n).fill(-1);
  for (let i = 0; i < n; i++) {
    for (const p of live[i].parents || []) { const j = idx.get(p); if (j !== undefined && j !== i) { parent[i] = j; break; } }
  }
  const head = new Int32Array(n).fill(-1), next = new Int32Array(n).fill(-1), kids = new Int32Array(n);
  for (let i = n - 1; i >= 0; i--) { const p = parent[i]; if (p >= 0) { next[i] = head[p]; head[p] = i; kids[p]++; } }

  // 맨 위에서 너비 우선으로 내려가며 깊이와 순서를 정한다. 상위끼리 돌고 도는 클래스는 닿지 않는다(unplaced).
  const order = new Int32Array(n), depth = new Int32Array(n).fill(-1);
  let len = 0;
  for (let i = 0; i < n; i++) if (parent[i] < 0) { order[len++] = i; depth[i] = 0; }
  const roots = len;
  for (let q = 0; q < len; q++) { const u = order[q]; for (let c = head[u]; c >= 0; c = next[c]) if (depth[c] < 0) { depth[c] = depth[u] + 1; order[len++] = c; } }
  const size = new Int32Array(n).fill(1);
  let maxD = 0;
  for (let q = len - 1; q >= 0; q--) { const u = order[q]; if (parent[u] >= 0 && depth[parent[u]] >= 0) size[parent[u]] += size[u]; if (depth[u] > maxD) maxD = depth[u]; }

  // 보일 갈래 고르기: 맨 위는 큰 것부터 maxRoots개. 그다음은 몇 단계까지로 자르지 않고, 보이는 갈래 중 가장 큰 것을
  // 차례로 펼친다(한 번에 큰 자식 maxKids개). maxNodes개가 차면 멈춘다. 위가 넓은 온톨로지(GO)는 넓게,
  // 위가 좁고 깊은 온톨로지(NCBITaxon)는 깊게 보인다. 너무 깊이 파고들지 않게 maxDepth 단계까지만 펼친다.
  const bySize = (a, b) => size[b] - size[a] || nameOf(live[a]).localeCompare(nameOf(live[b]));
  const nodes = [], at = new Map();
  const add = (i, p) => { at.set(i, nodes.length); nodes.push({ iri: live[i].iri, label: nameOf(live[i]), s: size[i], k: kids[i], p }); };
  const top = [];
  for (let q = 0; q < roots; q++) top.push(order[q]);
  top.sort(bySize);
  const open = [];
  for (const i of top.slice(0, maxRoots)) { add(i, -1); if (kids[i]) open.push(i); }
  while (open.length && nodes.length < maxNodes) {
    open.sort(bySize);
    const u = open.shift();
    const cs = [];
    for (let c = head[u]; c >= 0; c = next[c]) if (depth[c] === depth[u] + 1) cs.push(c);
    cs.sort(bySize);
    for (const c of cs.slice(0, maxKids)) {
      if (nodes.length >= maxNodes) break;
      add(c, at.get(u));
      if (kids[c] && depth[c] + 1 < maxDepth) open.push(c);
    }
  }

  // 큰 갈래 사이의 속성: 정의역과 치역을 각각 보이는 갈래 중 가장 가까운 조상으로 올려 묶는다.
  const memo = new Map();
  const shown = (iri) => {
    let i = idx.get(iri);
    if (i === undefined) return -1;
    const path = [];
    let found = -1;
    for (let guard = 0; i >= 0 && guard < 200; guard++) {
      if (at.has(i)) { found = at.get(i); break; }
      if (memo.has(i)) { found = memo.get(i); break; }
      path.push(i); i = parent[i];
    }
    for (const x of path) memo.set(x, found);
    return found;
  };
  const links = new Map();
  let properties = 0;
  for (const p of ex.properties || []) {
    if (p.own === false || p.deprecated) continue;
    properties++;
    for (const d of p.domain || []) for (const r of p.range || []) {
      const a = shown(d), b = shown(r);
      if (a < 0 || b < 0) continue;
      const key = `${a}|${b}`;
      const l = links.get(key) || { s: a, t: b, n: 0, labels: [] };
      l.n++;
      const name = nameOf(p);
      if (l.labels.length < 3 && !l.labels.includes(name)) l.labels.push(name);
      links.set(key, l);
    }
  }

  return {
    v: OUTLINE_VERSION,
    classes: n, deprecated: own.size - n, properties, roots, depth: maxD + (n ? 1 : 0), unplaced: n - len,
    nodes,
    links: [...links.values()].sort((a, b) => b.n - a.n).slice(0, maxLinks),
  };
}
