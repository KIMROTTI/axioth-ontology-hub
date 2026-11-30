'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { bounds, staticLayout } from './layout';

export type TNode = { id: string; label: string; lang: string; comment: string | null };
export type TLink = { s: string; t: string; kind: 'sub' | 'prop'; label: string };
type Strings = { pick: string; parents: string; children: string; outgoing: string; incoming: string; noDefinition: string; original: string; zoomIn: string; zoomOut: string; reset: string; none: string };

export default function TermGraph({ nodes, links, strings }: { nodes: TNode[]; links: TLink[]; strings: Strings }) {
  const [ready, setReady] = useState(false);
  const [sel, setSel] = useState<string | null>(null);
  const [hover, setHover] = useState<string | null>(null);
  const [view, setView] = useState({ x: 0, y: 0, k: 1 });
  const drag = useRef<{ x: number; y: number } | null>(null);
  const svg = useRef<SVGSVGElement>(null);
  useEffect(() => setReady(true), []);

  const laid = useMemo(() => {
    const deg = new Map<string, number>();
    for (const l of links) { deg.set(l.s, (deg.get(l.s) || 0) + 1); deg.set(l.t, (deg.get(l.t) || 0) + 1); }
    const ns = staticLayout(nodes.map((n) => ({ ...n, deg: deg.get(n.id) || 0, r: 5 + Math.sqrt(deg.get(n.id) || 0) * 1.6 })), links, { charge: nodes.length > 60 ? -160 : -320, distance: nodes.length > 60 ? 60 : 90, gravity: 0.08 });
    return { ns, byId: new Map(ns.map((n) => [n.id, n])), b: bounds(ns) };
  }, [nodes, links]);
  const pad = 70;
  const { b } = laid;
  const vb = `${b.x0 - pad} ${b.y0 - pad} ${b.w + pad * 2} ${b.h + pad * 2}`;
  const focus = hover || sel;
  const near = new Set<string>(focus ? [focus] : []);
  if (focus) for (const l of links) { if (l.s === focus) near.add(l.t); if (l.t === focus) near.add(l.s); }
  const showAllLabels = nodes.length <= 45;
  const degCut = [...laid.ns].sort((a, b2) => b2.deg - a.deg)[Math.min(24, laid.ns.length - 1)]?.deg ?? 0;
  const selNode = sel ? laid.byId.get(sel) : null;
  const rel = (kind: 'sub' | 'prop', dir: 'out' | 'in') => links.filter((l) => l.kind === kind && (dir === 'out' ? l.s === sel : l.t === sel));
  const name = (id: string) => laid.byId.get(id)?.label ?? id;
  const zoom = (f: number) => setView((v) => ({ ...v, k: Math.min(6, Math.max(0.4, v.k * f)) }));
  const scale = () => { const r = svg.current!.getBoundingClientRect(); return Math.max((b.w + pad * 2) / r.width, (b.h + pad * 2) / r.height); };

  return (
    <div className="graph">
      <div className="canvas gridbg">
        <div className="tools">
          <button type="button" onClick={() => zoom(1.3)} aria-label={strings.zoomIn}>+</button>
          <button type="button" onClick={() => zoom(1 / 1.3)} aria-label={strings.zoomOut}>−</button>
          <button type="button" onClick={() => setView({ x: 0, y: 0, k: 1 })}>{strings.reset}</button>
        </div>
        {ready && (
          <svg
            ref={svg} viewBox={vb} preserveAspectRatio="xMidYMid meet" style={{ position: 'absolute', inset: 0 }}
            onPointerDown={(e) => { drag.current = { x: e.clientX, y: e.clientY }; }}
            onPointerMove={(e) => { const d = drag.current; if (!d) return; const s = scale(); const dx = (e.clientX - d.x) * s, dy = (e.clientY - d.y) * s; d.x = e.clientX; d.y = e.clientY; setView((v) => ({ ...v, x: v.x + dx, y: v.y + dy })); }}
            onPointerUp={() => { drag.current = null; }}
            onPointerLeave={() => { drag.current = null; }}
            onWheel={(e) => zoom(e.deltaY < 0 ? 1.12 : 1 / 1.12)}
          >
            <defs>
              <marker id="arr" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="var(--fg-2)" /></marker>
              <marker id="arr-b" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="var(--accent)" /></marker>
            </defs>
            <g transform={`translate(${view.x} ${view.y}) translate(${(b.x0 + b.x1) / 2} ${(b.y0 + b.y1) / 2}) scale(${view.k}) translate(${-(b.x0 + b.x1) / 2} ${-(b.y0 + b.y1) / 2})`}>
              {links.map((l, i) => {
                const a = laid.byId.get(l.s), c = laid.byId.get(l.t);
                if (!a || !c || a === c) return null;
                const on = focus && (l.s === focus || l.t === focus);
                const dx = c.x - a.x, dy = c.y - a.y, len = Math.hypot(dx, dy) || 1;
                const x2 = c.x - (dx / len) * (c.r + 3), y2 = c.y - (dy / len) * (c.r + 3);
                return (
                  <g key={i} opacity={focus && !on ? 0.12 : 1}>
                    <line x1={a.x} y1={a.y} x2={x2} y2={y2} stroke={l.kind === 'sub' ? 'var(--fg-2)' : 'var(--accent)'} strokeWidth={on ? 1.8 : 1} strokeDasharray={l.kind === 'prop' ? '4 3' : undefined} markerEnd={`url(#${l.kind === 'sub' ? 'arr' : 'arr-b'})`} />
                    {on && l.kind === 'prop' && <text x={(a.x + c.x) / 2} y={(a.y + c.y) / 2 - 3} fontSize={10 / Math.sqrt(view.k)} textAnchor="middle" fill="var(--accent)" style={{ paintOrder: 'stroke', stroke: 'var(--bg)', strokeWidth: 3 }}>{l.label}</text>}
                  </g>
                );
              })}
              {laid.ns.map((n) => {
                const dim = focus && !near.has(n.id);
                const label = showAllLabels || near.has(n.id) || n.deg >= degCut;
                return (
                  <g key={n.id} opacity={dim ? 0.25 : 1} style={{ cursor: 'pointer' }} tabIndex={0} role="button" aria-label={n.label}
                    onClick={() => setSel(n.id)} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setSel(n.id); } }}
                    onPointerEnter={() => setHover(n.id)} onPointerLeave={() => setHover(null)}>
                    <circle cx={n.x} cy={n.y} r={n.r} fill={n.id === sel ? 'var(--fg)' : 'var(--bg)'} stroke="var(--fg)" strokeWidth={1.5} />
                    {label && !dim && <text x={n.x} y={n.y - n.r - 4} fontSize={11 / Math.sqrt(view.k)} textAnchor="middle" fill="var(--fg)" style={{ paintOrder: 'stroke', stroke: 'var(--bg)', strokeWidth: 3 }}>{n.label}</text>}
                  </g>
                );
              })}
            </g>
          </svg>
        )}
      </div>
      <aside aria-live="polite">
        {!selNode && <p className="muted">{strings.pick}</p>}
        {selNode && (
          <>
            <h3 lang={selNode.lang}>{selNode.label}</h3>
            <p className="mono small muted">{selNode.id}</p>
            {selNode.comment ? <p className="small original" lang="en"><span className="src">{strings.original}</span>{selNode.comment}</p> : <p className="small muted">{strings.noDefinition}</p>}
            {([['sub', 'out', strings.parents], ['sub', 'in', strings.children], ['prop', 'out', strings.outgoing], ['prop', 'in', strings.incoming]] as const).map(([k, d, title]) => {
              const list = rel(k, d);
              if (!list.length) return null;
              return (
                <div key={k + d}>
                  <h4>{title} ({list.length})</h4>
                  <ul className="stmts">
                    {list.slice(0, 20).map((l, i) => {
                      const other = d === 'out' ? l.t : l.s;
                      return (
                        <li className="stmt small" key={i}>
                          {k === 'prop' && <span className="p">{l.label}</span>}
                          <button type="button" className="n" onClick={() => setSel(other)} style={{ cursor: 'pointer' }}>{name(other)}</button>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              );
            })}
          </>
        )}
      </aside>
    </div>
  );
}
