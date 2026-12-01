// 지도 배치 계산. 수집할 때 한 번만 돌리고 결과 좌표를 파일로 남긴다 (웹 서버와 브라우저는 계산하지 않는다).
import { forceCenter, forceCollide, forceLink, forceManyBody, forceSimulation, forceX, forceY } from 'd3-force';

export function staticLayout(nodes, links, opts = {}) {
  const ns = nodes.map((n) => ({ ...n }));
  const ids = new Set(ns.map((n) => n.id));
  const ls = links.filter((l) => ids.has(l.s) && ids.has(l.t)).map((l) => ({ source: l.s, target: l.t, weak: l.weak }));
  const g = opts.gravity ?? 0.06;
  const sim = forceSimulation(ns)
    .force('link', forceLink(ls).id((d) => d.id).distance(opts.distance ?? 46).strength((l) => (l.weak ? 0.03 : opts.linkStrength ?? 0.5)))
    .force('charge', forceManyBody().strength(opts.charge ?? -70))
    .force('x', opts.anchor ? forceX((d) => opts.anchor(d.id)?.x ?? 0).strength(opts.anchorStrength ?? 0.3) : forceX().strength(g))
    .force('y', opts.anchor ? forceY((d) => opts.anchor(d.id)?.y ?? 0).strength(opts.anchorStrength ?? 0.3) : forceY().strength(g * 1.25))
    .force('collide', forceCollide().radius((d) => (d.r ?? 5) + 3))
    .force('center', opts.anchor ? null : forceCenter())
    .stop();
  sim.tick(opts.ticks ?? 300);
  return ns;
}

// 분야별 모으기의 기준점: 상위 분야를 타원 위에 놓고, 세부 분야는 그 주위에 작게 둘러 놓는다.
export function areaAnchors(areas) {
  const m = new Map();
  const domains = [...new Set(areas.map((a) => a.domain))];
  // 세부 분야가 많거나 항목이 많은 분야일수록 둘레에서 더 넓은 자리를 준다.
  const weight = (d) => { const subs = areas.filter((a) => a.domain === d); return Math.sqrt(subs.reduce((n, a) => n + a.count, 0)) + (subs.length > 1 ? subs.length * 3.2 : 1.5); };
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
