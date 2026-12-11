// 클래스 그래프의 "구조" 보기: ERD·UML 클래스 다이어그램처럼 상위 클래스를 위에, 하위 클래스를 아래에 둔다.
// 1) 어떤 상자를 그릴지 정하고(접힌 가지 숨기기, 초점 보기, 말단 형제 묶기) 2) ELK로 층을 나눠 배치하고 선을 직각으로 돌린다.
import type { TLink, TNode, TRow, TUnion } from './TermGraph';

export type Box = {
  id: string; kind: 'class' | 'group' | 'union' | 'free'; w: number; h: number;
  node?: TNode; label?: string; rows?: Row[]; moreRows?: number;
  items?: { n: TNode; depth: number; col: number; row: number }[]; members?: string[]; cols?: number; colW?: number; rowsN?: number;
  hidden: number; toggle: boolean; collapsed: boolean;
};
export type Row = TRow & { rel?: boolean };
// mem: 합집합 상자와 그 구성 클래스를 잇는 점선
export type DEdge = { id: string; s: string; t: string; kind: 'sub' | 'prop' | 'mem'; labels: string[] };
export type Pt = { x: number; y: number };
export type Placed = {
  boxes: (Box & Pt)[];
  edges: (DEdge & { points: Pt[]; label?: Pt & { w: number; h: number; text: string } })[];
  w: number; h: number; showLabels: boolean; routed: boolean;
};

export const M = { head: 28, row: 18, pad: 10, maxW: 250, minW: 96, item: 20, chip: 22, maxRows: 8, font: 12, small: 11 };
const FAMILY = '"IBM Plex Sans", "IBM Plex Sans KR", "IBM Plex Sans JP", system-ui, sans-serif';

let ctx: CanvasRenderingContext2D | null = null;
export function measure(text: string, size = M.font, weight = 400) {
  if (!ctx && typeof document !== 'undefined') ctx = document.createElement('canvas').getContext('2d');
  if (!ctx) return text.length * size * 0.56;
  ctx.font = `${weight} ${size}px ${FAMILY}`;
  return ctx.measureText(text).width;
}
export function fit(text: string, max: number, size = M.font, weight = 400) {
  if (measure(text, size, weight) <= max) return text;
  let t = text;
  while (t.length > 1 && measure(`${t}…`, size, weight) > max) t = t.slice(0, -1);
  return `${t}…`;
}

export function edgeText(labels: string[]) {
  return labels.length > 2 ? `${labels.slice(0, 2).join(', ')} +${labels.length - 2}` : labels.join(', ');
}

type Rel = { parents: Map<string, string[]>; kids: Map<string, string[]>; propDeg: Map<string, number>; byId: Map<string, TNode> };
export function relations(nodes: TNode[], links: TLink[]): Rel {
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const parents = new Map<string, string[]>(), kids = new Map<string, string[]>(), propDeg = new Map<string, number>();
  for (const l of links) {
    if (!byId.has(l.s) || !byId.has(l.t) || l.s === l.t) continue;
    if (l.kind === 'sub') {
      if (!(parents.get(l.s) || []).includes(l.t)) { parents.set(l.s, [...(parents.get(l.s) || []), l.t]); kids.set(l.t, [...(kids.get(l.t) || []), l.s]); }
    } else { propDeg.set(l.s, (propDeg.get(l.s) || 0) + 1); propDeg.set(l.t, (propDeg.get(l.t) || 0) + 1); }
  }
  return { parents, kids, propDeg, byId };
}

// 뿌리에서 몇 단계 아래인지. 여러 부모가 있으면 가장 얕은 쪽을 쓴다.
export function depths(nodes: TNode[], rel: Rel) {
  const d = new Map<string, number>();
  const queue = nodes.filter((n) => !(rel.parents.get(n.id) || []).length).map((n) => n.id);
  for (const id of queue) d.set(id, 0);
  for (let i = 0; i < queue.length; i++) for (const k of rel.kids.get(queue[i]) || []) if (!d.has(k)) { d.set(k, d.get(queue[i])! + 1); queue.push(k); }
  for (const n of nodes) if (!d.has(n.id)) d.set(n.id, 0); // 순환 안에만 있는 것
  return d;
}

// 화면에 보일 클래스: 접힌 클래스의 아래는 숨긴다. 초점 보기에서는 그 클래스의 조상, 자식, 속성으로 이어진 것만 남긴다.
function visibleSet(nodes: TNode[], links: TLink[], rel: Rel, collapsed: Set<string>, focus: string | null) {
  const vis = new Set<string>();
  if (focus && rel.byId.has(focus)) {
    const up = [focus];
    for (let i = 0; i < up.length; i++) { vis.add(up[i]); for (const p of rel.parents.get(up[i]) || []) if (!vis.has(p)) up.push(p); }
    for (const k of rel.kids.get(focus) || []) vis.add(k);
    for (const l of links) if (l.kind === 'prop') { if (l.s === focus) vis.add(l.t); if (l.t === focus) vis.add(l.s); }
    return vis;
  }
  const queue = nodes.filter((n) => !(rel.parents.get(n.id) || []).length).map((n) => n.id);
  for (const id of queue) vis.add(id);
  for (let i = 0; i < queue.length; i++) {
    if (collapsed.has(queue[i])) continue;
    for (const k of rel.kids.get(queue[i]) || []) if (!vis.has(k)) { vis.add(k); queue.push(k); }
  }
  // 순환 안에만 있어 어느 뿌리에서도 닿지 않는 클래스는 접기와 상관없이 보인다.
  const reach = new Set(queue.slice(0, nodes.filter((n) => !(rel.parents.get(n.id) || []).length).length));
  const all = [...reach];
  for (let i = 0; i < all.length; i++) for (const k of rel.kids.get(all[i]) || []) if (!reach.has(k)) { reach.add(k); all.push(k); }
  for (const n of nodes) if (!reach.has(n.id)) vis.add(n.id);
  return vis;
}

// 묶음에 넣을 수 있는 가지인지: 부모가 하나뿐이고 속성 연결도 값 속성도 없는 클래스들로만 이뤄진 작은 가지(4개 이하). 넣을 수 있으면 가지 크기를 돌려준다.
function plain(id: string, rel: Rel, focus: string | null, seen: Set<string>): number {
  // 아직 불러오지 않은 자식이 있는 클래스(more)는 펼칠 수 있어야 하므로 묶지 않는다.
  if (seen.has(id) || id === focus || (rel.parents.get(id) || []).length !== 1 || rel.propDeg.get(id) || rel.byId.get(id)!.attrs?.length || rel.byId.get(id)!.more) return 0;
  seen.add(id);
  let size = 1;
  for (const k of rel.kids.get(id) || []) { const n = plain(k, rel, focus, seen); if (!n) return 0; size += n; }
  return size <= 4 ? size : 0;
}

const linkText = (l: TLink) => (l.q ? `${l.q} ${l.label}` : l.label);
const targets = (ts: string[]) => `→ ${ts.length > 2 ? `${ts.slice(0, 2).join(' | ')} +${ts.length - 2}` : ts.join(' | ')}`;

/** 상자 머리 오른쪽에 적는 갈래 크기의 너비(없으면 0). */
export const sizeW = (n?: TNode) => (n?.size && n.size > 1 ? measure(n.size.toLocaleString(), M.small) + 10 : 0);

// 줄 목록으로 상자 크기를 정한다.
function sized(b: Omit<Box, 'w' | 'h' | 'rows' | 'moreRows'>, all: Row[], max = M.maxRows): Box {
  const rows = all.slice(0, max);
  const moreRows = all.length - rows.length;
  const labelW = measure(b.label || '', 13, 600) + M.pad * 2 + 10 + sizeW(b.node);
  const rowW = Math.max(0, ...rows.map((r) => measure(r.label) + (r.type ? Math.min(150, measure(r.type, M.small)) + 18 : 0) + M.pad * 2));
  const w = Math.round(Math.min(M.maxW, Math.max(M.minW, labelW, rowW)));
  const h = M.head + (rows.length ? rows.length * M.row + (moreRows > 0 ? M.row : 0) + 8 : 0) + (b.toggle ? M.chip : 0);
  return { ...b, w, h, rows, moreRows };
}

export function plan(nodes: TNode[], links: TLink[], rel: Rel, collapsed: Set<string>, toggles: Set<string>, focus: string | null, extra: { unions?: TUnion[]; free?: TRow[]; freeLabel?: string } = {}) {
  const vis = visibleSet(nodes, links, rel, collapsed, focus);
  // 말단 형제 묶기: 부모가 하나뿐이고, 자식도 속성 연결도 값 속성도 없는 하위 클래스가 넷 이상이면 상자 하나에 목록으로 모은다.
  const groupOf = new Map<string, string>();
  const groups = new Map<string, { n: TNode; depth: number }[]>();
  for (const p of nodes) {
    if (!vis.has(p.id)) continue;
    const leaves = (rel.kids.get(p.id) || []).filter((k) => vis.has(k) && plain(k, rel, focus, new Set([p.id])) > 0);
    if (leaves.length < 4) continue;
    const gid = `group:${p.id}`;
    // 묶음 안에서는 작은 가지(예: Accept 아래 TentativeAccept)를 들여 써서 함께 보여 준다.
    const flat: { n: TNode; depth: number }[] = [];
    const walk = (id: string, depth: number) => { flat.push({ n: rel.byId.get(id)!, depth }); groupOf.set(id, gid); for (const k of [...(rel.kids.get(id) || [])].sort((a, b) => rel.byId.get(a)!.label.localeCompare(rel.byId.get(b)!.label))) walk(k, depth + 1); };
    for (const k of leaves.sort((a, b) => rel.byId.get(a)!.label.localeCompare(rel.byId.get(b)!.label))) walk(k, 0);
    groups.set(gid, flat);
  }
  const boxOf = (id: string) => groupOf.get(id) || id;
  const boxes: Box[] = [];
  for (const n of nodes) {
    if (!vis.has(n.id) || groupOf.has(n.id)) continue;
    const kids = rel.kids.get(n.id) || [];
    // 숨은 자식: 접혀서 안 보이는 것과 아직 불러오지 않은 것(more).
    const hidden = kids.filter((k) => !vis.has(k)).length + (collapsed.has(n.id) || !kids.length ? n.more || 0 : 0);
    // 상자 안의 줄: 이 클래스에서 나가는 관계(→ 대상 클래스)를 먼저, 그다음 값 속성. 합집합 정의역에서 온 관계는 합집합 상자에 적는다.
    const out = new Map<string, string[]>();
    for (const l of links) if (l.kind === 'prop' && !l.u && l.s === n.id && rel.byId.has(l.t)) out.set(linkText(l), [...(out.get(linkText(l)) || []), rel.byId.get(l.t)!.label]);
    const toggle = !focus && (kids.length > 0 || !!n.more) && (hidden > 0 || toggles.has(n.id));
    boxes.push(sized({ id: n.id, kind: 'class', node: n, label: n.label, hidden, toggle, collapsed: collapsed.has(n.id) }, [...[...out].map(([label, ts]) => ({ label, type: targets(ts), rel: true })), ...(n.attrs || [])]));
  }
  // 합집합 정의역 상자: 구성 클래스가 둘 이상 보일 때만 만든다.
  const unionBox = new Map<string, string>();
  for (const u of extra.unions || []) {
    const members = u.members.filter((m) => vis.has(m));
    if (members.length < 2) continue;
    const id = `union:${u.key}`;
    const out = new Map<string, string[]>();
    for (const l of links) if (l.kind === 'prop' && l.u === u.key && members.includes(l.s) && rel.byId.has(l.t)) { const k = linkText(l); const ts = out.get(k) || []; const name = rel.byId.get(l.t)!.label; if (!ts.includes(name)) ts.push(name); out.set(k, ts); }
    boxes.push(sized({ id, kind: 'union', label: members.map((m) => rel.byId.get(m)!.label).join(' ∪ '), hidden: 0, toggle: false, collapsed: false, members }, [...[...out].map(([label, ts]) => ({ label, type: targets(ts), rel: true })), ...u.attrs]));
    unionBox.set(u.key, id);
  }
  // 정의역이 없는 속성: 어느 클래스에도 붙지 않으므로 따로 모아 보여 준다.
  if (!focus && extra.free?.length) boxes.push(sized({ id: 'free', kind: 'free', label: extra.freeLabel || '', hidden: 0, toggle: false, collapsed: false }, extra.free, 12));
  for (const [gid, flat] of groups) {
    const itemW = Math.min(180, Math.max(...flat.map((m) => measure(m.n.label) + m.depth * 12)) + 18);
    const cols = Math.max(1, Math.min(3, Math.ceil(flat.length / 10)));
    const target = Math.ceil(flat.length / cols);
    // 한 가지가 두 열로 갈라지지 않게, 맨 위 항목 단위로 열을 채운다.
    const items: NonNullable<Box['items']> = [];
    let col = 0, row = 0;
    for (let i = 0; i < flat.length; i++) {
      if (flat[i].depth === 0 && row > 0) {
        let len = 1;
        while (flat[i + len] && flat[i + len].depth > 0) len++;
        if (row + len > target && col < cols - 1) { col++; row = 0; }
      }
      items.push({ ...flat[i], col, row: row++ });
    }
    const rowsN = Math.max(...items.map((x) => x.row)) + 1;
    boxes.push({ id: gid, kind: 'group', w: Math.round((col + 1) * itemW + 12), h: rowsN * M.item + 14, items, cols: col + 1, colW: itemW, rowsN, hidden: 0, toggle: false, collapsed: false });
  }
  const ids = new Set(boxes.map((b) => b.id));
  const merged = new Map<string, DEdge>();
  for (const b of boxes) if (b.kind === 'union') for (const m of b.members!) { const s = boxOf(m); if (ids.has(s) && !merged.has(`mem|${s}|${b.id}`)) merged.set(`mem|${s}|${b.id}`, { id: `e${merged.size}`, s, t: b.id, kind: 'mem', labels: [] }); }
  for (const l of links) {
    const s = l.u && unionBox.has(l.u) ? unionBox.get(l.u)! : boxOf(l.s), t = boxOf(l.t);
    if (!vis.has(l.s) || !vis.has(l.t) || !ids.has(s) || !ids.has(t) || s === t) continue;
    const key = `${l.kind}|${s}|${t}`;
    const e = merged.get(key);
    if (e) { if (l.kind === 'prop' && !e.labels.includes(linkText(l))) e.labels.push(linkText(l)); }
    else merged.set(key, { id: `e${merged.size}`, s, t, kind: l.kind, labels: l.kind === 'prop' ? [linkText(l)] : [] });
  }
  return { boxes, edges: [...merged.values()], groupOf };
}

// 기본으로 접을 클래스: 상자가 너무 많으면 깊은 층부터 접어 처음 화면을 한눈에 들어오게 한다.
export function defaultCollapsed(nodes: TNode[], links: TLink[], rel: Rel, limit = 40) {
  const none = new Set<string>();
  if (plan(nodes, links, rel, none, none, null).boxes.length <= limit) return none;
  const d = depths(nodes, rel);
  let best = none;
  for (const cut of [4, 3, 2, 1]) {
    best = new Set(nodes.filter((n) => d.get(n.id)! >= cut && (rel.kids.get(n.id) || []).length).map((n) => n.id));
    if (plan(nodes, links, rel, best, best, null).boxes.length <= limit) break;
  }
  return best;
}

type ElkLike = { layout: (g: unknown) => Promise<ElkOut> };
type ElkOut = { width?: number; height?: number; children?: { id: string; x?: number; y?: number }[]; edges?: { id: string; sections?: { startPoint: Pt; endPoint: Pt; bendPoints?: Pt[] }[]; labels?: { x?: number; y?: number; width?: number; height?: number; text?: string }[] }[] };
let elk: Promise<ElkLike> | null = null;
function getElk() {
  elk ??= import('elkjs/lib/elk-api.js').then((m) => {
    const ELK = (m as unknown as { default: new (o: object) => ElkLike }).default;
    return new ELK({ workerUrl: '/vendor/elk-worker.min.js' });
  });
  return elk;
}

// 관계 선이 적으면 배치에 넣어 직각으로 돌리고 이름을 붙인다. 많으면 상속만으로 배치하고, 관계는 상자 안의 줄로 읽게 한 뒤 고른 클래스의 선만 곡선으로 보여 준다.
export const ROUTE_LIMIT = 14;
export async function layout(boxes: Box[], all: DEdge[], aspect = 1.6): Promise<Placed> {
  const routed = all.filter((e) => e.kind === 'prop').length <= ROUTE_LIMIT;
  const edges = routed ? all : all.filter((e) => e.kind !== 'prop');
  const showLabels = routed;
  const graph = {
    id: 'root',
    layoutOptions: {
      'elk.algorithm': 'layered',
      'elk.direction': 'DOWN',
      'elk.edgeRouting': 'ORTHOGONAL',
      'elk.layered.spacing.nodeNodeBetweenLayers': '52',
      'elk.layered.spacing.edgeNodeBetweenLayers': '20',
      'elk.spacing.nodeNode': '24',
      'elk.spacing.edgeNode': '18',
      'elk.spacing.edgeEdge': '12',
      'elk.spacing.edgeLabel': '4',
      'elk.spacing.componentComponent': '40',
      'elk.layered.nodePlacement.strategy': 'BRANDES_KOEPF',
      'elk.layered.nodePlacement.bk.fixedAlignment': 'BALANCED',
      'elk.layered.crossingMinimization.strategy': 'LAYER_SWEEP',
      'elk.layered.mergeEdges': 'false',
      'elk.layered.compaction.postCompaction.strategy': 'EDGE_LENGTH',
      'elk.edgeLabels.placement': 'CENTER',
      'elk.aspectRatio': String(aspect),
    },
    children: boxes.map((b) => ({ id: b.id, width: b.w, height: b.h })),
    // 상속은 상위 → 하위 방향으로 넘겨 상위가 위층에 오게 하고, 방향을 지키는 우선순위를 높게 준다. 속성 선은 배치를 크게 흔들지 않게 낮게 둔다.
    edges: edges.map((e) => e.kind === 'sub' || e.kind === 'mem'
      ? { id: e.id, sources: [e.kind === 'sub' ? e.t : e.s], targets: [e.kind === 'sub' ? e.s : e.t], layoutOptions: { 'elk.layered.priority.direction': e.kind === 'sub' ? '20' : '10', 'elk.layered.priority.straightness': '5' } }
      : { id: e.id, sources: [e.s], targets: [e.t], layoutOptions: { 'elk.layered.priority.direction': '0', 'elk.layered.priority.shortness': '1' },
          labels: showLabels ? [{ id: `${e.id}l`, text: edgeText(e.labels), width: Math.ceil(measure(edgeText(e.labels), M.small)) + 8, height: 16 }] : [] }),
  };
  const out = await (await getElk()).layout(graph);
  const pos = new Map((out.children || []).map((c) => [c.id, c]));
  const byEdge = new Map((out.edges || []).map((e) => [e.id, e]));
  return {
    boxes: boxes.map((b) => ({ ...b, x: pos.get(b.id)?.x ?? 0, y: pos.get(b.id)?.y ?? 0 })),
    edges: all.map((e) => {
      const o = byEdge.get(e.id);
      const sec = o?.sections?.[0];
      const points = sec ? [sec.startPoint, ...(sec.bendPoints || []), sec.endPoint] : [];
      const lb = o?.labels?.[0];
      return { ...e, points, label: lb && lb.x != null ? { x: lb.x, y: lb.y ?? 0, w: lb.width ?? 0, h: lb.height ?? 16, text: edgeText(e.labels) } : undefined };
    }),
    w: out.width ?? 0, h: out.height ?? 0, showLabels, routed,
  };
}

// 꺾이는 곳을 둥글린 선.
export function roundedPath(pts: Pt[], r = 6) {
  if (pts.length < 2) return '';
  let d = `M${pts[0].x} ${pts[0].y}`;
  for (let i = 1; i < pts.length - 1; i++) {
    const a = pts[i - 1], b = pts[i], c = pts[i + 1];
    const l1 = Math.hypot(b.x - a.x, b.y - a.y), l2 = Math.hypot(c.x - b.x, c.y - b.y);
    const k = Math.min(r, l1 / 2, l2 / 2);
    const p1 = { x: b.x - ((b.x - a.x) / (l1 || 1)) * k, y: b.y - ((b.y - a.y) / (l1 || 1)) * k };
    const p2 = { x: b.x + ((c.x - b.x) / (l2 || 1)) * k, y: b.y + ((c.y - b.y) / (l2 || 1)) * k };
    d += ` L${p1.x} ${p1.y} Q${b.x} ${b.y} ${p2.x} ${p2.y}`;
  }
  const z = pts[pts.length - 1];
  return `${d} L${z.x} ${z.y}`;
}

// 배치에 넣지 않은 관계 선: 두 상자의 마주 보는 변을 잇는 곡선.
export function curve(a: { x: number; y: number; w: number; h: number }, b: { x: number; y: number; w: number; h: number }) {
  const ac = { x: a.x + a.w / 2, y: a.y + a.h / 2 }, bc = { x: b.x + b.w / 2, y: b.y + b.h / 2 };
  if (Math.abs(bc.y - ac.y) > (a.h + b.h) / 2) {
    const down = bc.y > ac.y;
    const p = { x: ac.x, y: down ? a.y + a.h : a.y }, q = { x: bc.x, y: down ? b.y : b.y + b.h };
    const dy = Math.max(30, Math.abs(q.y - p.y) / 2) * (down ? 1 : -1);
    return { d: `M${p.x} ${p.y} C${p.x} ${p.y + dy} ${q.x} ${q.y - dy} ${q.x} ${q.y}`, mid: { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 } };
  }
  const right = bc.x > ac.x;
  const p = { x: right ? a.x + a.w : a.x, y: ac.y }, q = { x: right ? b.x : b.x + b.w, y: bc.y };
  const dx = Math.max(30, Math.abs(q.x - p.x) / 2) * (right ? 1 : -1);
  return { d: `M${p.x} ${p.y} C${p.x + dx} ${p.y} ${q.x - dx} ${q.y} ${q.x} ${q.y}`, mid: { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 } };
}
