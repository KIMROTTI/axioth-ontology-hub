import { forceCenter, forceCollide, forceLink, forceManyBody, forceSimulation, forceX, forceY } from 'd3-force';

export type LNode = { id: string; x?: number; y?: number; r?: number };
export type LLink = { s: string; t: string; weak?: boolean };

// 고정 횟수만 계산하는 정적 배치. 화면에서 노드가 계속 움직이지 않는다.
export function staticLayout<N extends LNode>(nodes: N[], links: LLink[], opts: { charge?: number; distance?: number; gravity?: number; ticks?: number; linkStrength?: number; anchor?: (id: string) => { x: number; y: number } | undefined; anchorStrength?: number } = {}): (N & { x: number; y: number })[] {
  const ns = nodes.map((n) => ({ ...n }));
  const ids = new Set(ns.map((n) => n.id));
  const ls = links.filter((l) => ids.has(l.s) && ids.has(l.t)).map((l) => ({ source: l.s, target: l.t, weak: l.weak }));
  const sim = forceSimulation(ns as never[])
    .force('link', forceLink(ls as never[]).id((d) => (d as LNode).id).distance(opts.distance ?? 46).strength((l) => ((l as { weak?: boolean }).weak ? 0.03 : opts.linkStrength ?? 0.5)))
    .force('charge', forceManyBody().strength(opts.charge ?? -70))
    .force('x', opts.anchor ? forceX((d) => opts.anchor!((d as LNode).id)?.x ?? 0).strength(opts.anchorStrength ?? 0.3) : forceX().strength(opts.gravity ?? 0.06))
    .force('y', opts.anchor ? forceY((d) => opts.anchor!((d as LNode).id)?.y ?? 0).strength(opts.anchorStrength ?? 0.3) : forceY().strength((opts.gravity ?? 0.06) * 1.25))
    .force('collide', forceCollide().radius((d) => ((d as LNode).r ?? 5) + 3))
    .force('center', opts.anchor ? null : forceCenter())
    .stop();
  sim.tick(opts.ticks ?? 300);
  return ns as (N & { x: number; y: number })[];
}

export function bounds(nodes: { x: number; y: number }[]) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const n of nodes) {
    x0 = Math.min(x0, n.x); y0 = Math.min(y0, n.y); x1 = Math.max(x1, n.x); y1 = Math.max(y1, n.y);
  }
  return { x0, y0, x1, y1, w: Math.max(1, x1 - x0), h: Math.max(1, y1 - y0) };
}

// 분야별 모으기의 기준점: 상위 분야를 타원 위에 놓고, 세부 분야는 그 주위에 작게 둘러 놓는다.
export function areaAnchors(areas: { code: string; domain: string; count: number }[]): Map<string, { x: number; y: number }> {
  const m = new Map<string, { x: number; y: number }>();
  const domains = [...new Set(areas.map((a) => a.domain))];
  // 세부 분야가 많거나 항목이 많은 분야일수록 둘레에서 더 넓은 자리를 준다.
  const weight = (d: string) => { const subs = areas.filter((a) => a.domain === d); return Math.sqrt(subs.reduce((n, a) => n + a.count, 0)) + (subs.length > 1 ? subs.length * 3.2 : 1.5); };
  const total = domains.reduce((n, d) => n + weight(d), 0);
  const scale = Math.max(1, Math.sqrt(areas.reduce((n, a) => n + a.count, 0) / 300));
  let acc = 0;
  for (const d of domains) {
    const ang = ((acc + weight(d) / 2) / total) * Math.PI * 2 - Math.PI / 2;
    acc += weight(d);
    const cx = Math.cos(ang) * 760 * scale, cy = Math.sin(ang) * 470 * scale;
    const subs = areas.filter((a) => a.domain === d);
    subs.forEach((a, i) => {
      const r = subs.length > 1 ? (70 + subs.length * 17) * Math.sqrt(scale) : 0;
      const sa = ang + (i / subs.length) * Math.PI * 2;
      m.set(a.code, { x: cx + Math.cos(sa) * r, y: cy + Math.sin(sa) * r * 0.85 });
    });
  }
  return m;
}
