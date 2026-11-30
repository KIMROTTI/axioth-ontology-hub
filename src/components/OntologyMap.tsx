'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useRef, useState } from 'react';
import { bounds } from './layout';

export type MapNode = { id: string; name: string; prefix: string; area: string; areaLabel: string; color: string; desc: string | null; tags: string[]; terms: string[]; deg: number; r: number; p: [number, number, number, number] };
export type MapLink = { s: string; t: string; kind: 'rel' | 'sim'; label: string };
export type MapArea = { code: string; label: string; color: string; count: number; domain: string; domainLabel: string };
type Strings = Record<'open' | 'verified' | 'candidates' | 'showCandidates' | 'zoomIn' | 'zoomOut' | 'reset' | 'none' | 'fallback' | 'cluster' | 'areas' | 'areasNote' | 'showAll' | 'find' | 'findPlaceholder' | 'back' | 'matches' | 'listTitle' | 'keywords' | 'autoTerms' | 'noKeywords' | 'keywordFilter' | 'clearKeyword' | 'more' | 'onMap' | 'listHint', string>;
const norm = (s: string) => s.normalize('NFKC').toLowerCase().replace(/\s+/g, '');

export default function OntologyMap({ nodes, links, areas, locale, mode, strings, initialAreas = [] }: { nodes: MapNode[]; links: MapLink[]; areas: MapArea[]; locale: string; mode: 'hero' | 'full'; strings: Strings; initialAreas?: string[] }) {
  const router = useRouter();
  const box = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [view, setView] = useState<{ x: number; y: number; k: number } | null>(null);
  const [hover, setHover] = useState<string | null>(null);
  const [sel, setSel] = useState<string | null>(null);
  const [showSim, setShowSim] = useState(false);
  const [clustered, setClustered] = useState(mode === 'full');
  const [picked, setPicked] = useState<Set<string>>(() => new Set(initialAreas));
  const [q, setQ] = useState('');
  const [kw, setKw] = useState<string | null>(null);
  const [limit, setLimit] = useState(30);
  const listRef = useRef<HTMLElement>(null);
  const drag = useRef<{ x: number; y: number; moved: boolean } | null>(null);
  const [scheme, setScheme] = useState(0);
  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const on = () => setScheme((n) => n + 1);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);

  // 좌표는 서버에서 한 번 계산해 내려보낸다. 브라우저에서는 배치 계산을 하지 않는다.
  const laid = useMemo(() => {
    const ns = nodes.map((n) => ({ ...n, x: clustered ? n.p[2] : n.p[0], y: clustered ? n.p[3] : n.p[1] }));
    const centroids = new Map<string, { x: number; y: number; top: number; n: number }>();
    for (const n of ns) {
      const c = centroids.get(n.area) || { x: 0, y: 0, top: Infinity, n: 0 };
      c.x += n.x; c.y += n.y; c.top = Math.min(c.top, n.y); c.n++;
      centroids.set(n.area, c);
    }
    for (const c of centroids.values()) { c.x /= c.n; c.y /= c.n; }
    return { ns, byId: new Map(ns.map((n) => [n.id, n])), b: bounds(ns), centroids };
  }, [nodes, clustered]);

  const neighbors = useMemo(() => {
    const m = new Map<string, { id: string; kind: string; label: string; out: boolean }[]>();
    for (const l of links) {
      if (!m.has(l.s)) m.set(l.s, []);
      if (!m.has(l.t)) m.set(l.t, []);
      m.get(l.s)!.push({ id: l.t, kind: l.kind, label: l.label, out: true });
      m.get(l.t)!.push({ id: l.s, kind: l.kind, label: l.label, out: false });
    }
    return m;
  }, [links]);

  const nq = norm(q);
  const active = useMemo(() => {
    if (!picked.size && !nq) return null;
    return new Set(nodes.filter((n) => (!picked.size || picked.has(n.area)) && (!nq || norm(n.name + n.prefix).includes(nq)) && (!kw || n.tags.includes(kw) || n.terms.includes(kw))).map((n) => n.id));
  }, [nodes, picked, nq, kw]);

  // 선택한 분야의 온톨로지 목록과 키워드 집계 (키워드 필터를 걸기 전 기준으로 센다).
  const panel = useMemo(() => {
    if (!picked.size) return null;
    const inArea = laid.ns.filter((n) => picked.has(n.area));
    const count = (pick: (n: (typeof inArea)[number]) => string[]) => {
      const m = new Map<string, number>();
      for (const n of inArea) for (const k of new Set(pick(n))) m.set(k, (m.get(k) || 0) + 1);
      return [...m].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
    };
    const list = inArea.filter((n) => !kw || n.tags.includes(kw) || n.terms.includes(kw)).sort((a, b) => b.deg - a.deg || a.name.localeCompare(b.name));
    return { tags: count((n) => n.tags).slice(0, 28), terms: count((n) => n.terms).filter(([, c]) => c > 1 || inArea.length < 8).slice(0, 24), list };
  }, [laid, picked, kw]);

  useEffect(() => {
    const el = box.current!;
    const ro = new ResizeObserver(() => setSize({ w: el.clientWidth, h: el.clientHeight }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const fit = () => {
    if (!size.w) return null;
    const { b } = laid;
    const k = Math.min((size.w - 60) / b.w, (size.h - 60) / b.h) * (mode === 'hero' ? 1.5 : 1);
    return { k, x: size.w / 2 - ((b.x0 + b.x1) / 2) * k, y: size.h / 2 - ((b.y0 + b.y1) / 2) * k };
  };
  useEffect(() => { setView(fit()); /* eslint-disable-next-line */ }, [size.w, size.h, laid]);

  useEffect(() => {
    const c = canvas.current;
    if (!c || !view || !size.w) return;
    const dpr = window.devicePixelRatio || 1;
    c.width = size.w * dpr; c.height = size.h * dpr;
    const g = c.getContext('2d')!;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, size.w, size.h);
    const cs = getComputedStyle(c);
    const v = (n: string) => cs.getPropertyValue(n).trim();
    const C = { line: v('--graph-line'), weak: v('--graph-line-weak'), fg: v('--fg'), fg2: v('--fg-2'), bg: v('--bg'), labelBg: v('--graph-label-bg') };
    const focus = hover || sel;
    const near = new Set<string>(focus ? [focus, ...(neighbors.get(focus) || []).filter((n) => showSim || n.kind === 'rel').map((n) => n.id)] : []);
    const lit = (id: string) => (focus ? near.has(id) : !active || active.has(id));
    const P = (n: { x: number; y: number }) => [n.x * view.k + view.x, n.y * view.k + view.y] as const;
    for (const l of links) {
      if (l.kind === 'sim' && !showSim) continue;
      const a = laid.byId.get(l.s), b = laid.byId.get(l.t);
      if (!a || !b) continue;
      const on = focus && (l.s === focus || l.t === focus);
      if (!focus && active && !(active.has(l.s) && active.has(l.t))) continue;
      g.beginPath();
      g.setLineDash(l.kind === 'sim' ? [3, 4] : []);
      g.strokeStyle = on ? C.fg : l.kind === 'sim' || focus || clustered ? C.weak : C.line;
      g.lineWidth = on ? 1.6 : 1;
      const [ax, ay] = P(a), [bx, by] = P(b);
      g.moveTo(ax, ay); g.lineTo(bx, by); g.stroke();
    }
    g.setLineDash([]);
    g.textBaseline = 'middle';
    const labelled: [number, number, string, number][] = [];
    for (const n of laid.ns) {
      const [x, y] = P(n);
      const on = lit(n.id);
      g.globalAlpha = on ? 1 : 0.1;
      g.beginPath();
      g.arc(x, y, Math.max(2.5, n.r * Math.min(1.6, Math.max(0.8, view.k))), 0, Math.PI * 2);
      g.fillStyle = n.color;
      g.fill();
      if (n.id === sel || n.id === hover) { g.strokeStyle = C.fg; g.lineWidth = 2; g.stroke(); } else { g.strokeStyle = C.bg; g.lineWidth = 1; g.stroke(); }
      const want = focus ? near.has(n.id) : active ? active.has(n.id) && (active.size <= 60 || n.deg >= 25) : n.deg >= 25 || view.k > 2.2;
      if (on && want) labelled.push([x, y, n.prefix, near.has(n.id) ? 1e6 : n.deg]);
    }
    g.globalAlpha = 1;
    const placed: [number, number, number][] = [];
    const put = (x: number, y: number, text: string, strong: boolean) => {
      const w = g.measureText(text).width + 8;
      if (placed.some(([px, py, pw]) => Math.abs(py - y) < 17 && x < px + pw && px < x + w)) return;
      placed.push([x, y, w]);
      g.fillStyle = strong ? C.fg : C.labelBg;
      g.fillRect(x, y - 9, w, 18);
      g.fillStyle = strong ? C.bg : C.fg;
      g.fillText(text, x + 4, y);
    };
    // 분야 이름표: 모아 보기일 때 각 무리 위에 붙인다.
    if (clustered && mode === 'full' && !focus) {
      g.font = '600 11.5px "IBM Plex Sans", "IBM Plex Sans KR", sans-serif';
      for (const a of areas) {
        if (picked.size && !picked.has(a.code)) continue;
        const c = laid.centroids.get(a.code);
        if (!c) continue;
        const w = g.measureText(a.label).width + 8;
        put(c.x * view.k + view.x - w / 2, c.top * view.k + view.y - 16, a.label, true);
      }
    }
    g.font = '500 11px "IBM Plex Sans", "IBM Plex Sans KR", sans-serif';
    labelled.sort((a, b) => b[3] - a[3]);
    for (const [x, y, text] of labelled) put(x + 7, y, text, false);
  }, [view, size, laid, links, hover, sel, showSim, neighbors, scheme, active, clustered, areas, picked, mode]);

  const hit = (e: React.PointerEvent) => {
    if (!view) return null;
    const rect = canvas.current!.getBoundingClientRect();
    const mx = e.clientX - rect.left, my = e.clientY - rect.top;
    let best: string | null = null, bd = 14 * 14;
    for (const n of laid.ns) {
      if (active && !active.has(n.id)) continue;
      const dx = n.x * view.k + view.x - mx, dy = n.y * view.k + view.y - my;
      const d = dx * dx + dy * dy;
      if (d < bd) { bd = d; best = n.id; }
    }
    return best;
  };
  const zoom = (f: number) => setView((v) => v && { k: v.k * f, x: size.w / 2 - (size.w / 2 - v.x) * f, y: size.h / 2 - (size.h / 2 - v.y) * f });
  const toggle = (code: string) => { setKw(null); setLimit(30); setPicked((p) => { const n = new Set(p); if (n.has(code)) n.delete(code); else n.add(code); return n; }); };

  const selNode = sel ? laid.byId.get(sel) : null;
  const hoverNode = hover ? laid.byId.get(hover) : null;
  const canvasEl = (
    <div className="canvas gridbg" ref={box} style={mode === 'hero' ? { position: 'absolute', inset: 0 } : undefined}>
      {mode === 'full' && (
        <div className="tools">
          <button type="button" onClick={() => zoom(1.3)} aria-label={strings.zoomIn}>+</button>
          <button type="button" onClick={() => zoom(1 / 1.3)} aria-label={strings.zoomOut}>−</button>
          <button type="button" onClick={() => setView(fit())}>{strings.reset}</button>
          <label><input type="checkbox" checked={clustered} onChange={(e) => setClustered(e.target.checked)} /> {strings.cluster}</label>
          <label><input type="checkbox" checked={showSim} onChange={(e) => setShowSim(e.target.checked)} /> {strings.showCandidates}</label>
        </div>
      )}
      <canvas
        ref={canvas}
        role="img"
        aria-label={strings.fallback}
        style={{ cursor: hover ? 'pointer' : 'grab' }}
        onPointerDown={(e) => { drag.current = { x: e.clientX, y: e.clientY, moved: false }; (e.target as Element).setPointerCapture(e.pointerId); }}
        onPointerMove={(e) => {
          const d = drag.current;
          if (d) {
            const dx = e.clientX - d.x, dy = e.clientY - d.y;
            if (Math.abs(dx) + Math.abs(dy) > 3) d.moved = true;
            if (d.moved) { d.x = e.clientX; d.y = e.clientY; setView((v) => v && { ...v, x: v.x + dx, y: v.y + dy }); }
          } else setHover(hit(e));
        }}
        onPointerUp={(e) => {
          const d = drag.current; drag.current = null;
          if (d?.moved) return;
          const id = hit(e);
          if (mode === 'hero') { if (id) router.push(`/${locale}/ontologies/${id}`); } else setSel(id);
        }}
        onPointerLeave={() => setHover(null)}
        onWheel={mode === 'full' ? (e) => zoom(e.deltaY < 0 ? 1.12 : 1 / 1.12) : undefined}
      />
      {hoverNode && <div className="hero-tip">{hoverNode.name} <span style={{ opacity: 0.6 }}>{hoverNode.areaLabel}</span></div>}
    </div>
  );
  if (mode === 'hero') return canvasEl;

  const domains = [...new Set(areas.map((a) => a.domain))];
  return (
    <>
    <div className="graph map">
      {canvasEl}
      <aside aria-live="polite">
        {!selNode && (
          <>
            <label className="label" htmlFor="map-q">{strings.find}</label>
            <input id="map-q" className="field" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={strings.findPlaceholder} />
            <div className="area-head">
              <h4 style={{ margin: 0 }}>{strings.areas.replace('{count}', String(areas.length))}</h4>
              {(picked.size > 0 || nq) && <button type="button" className="btn ghost sm" onClick={() => { setPicked(new Set()); setQ(''); setKw(null); }}>{strings.showAll}</button>}
            </div>
            {active && <p className="small muted" style={{ margin: '0 0 6px' }}>{strings.matches.replace('{count}', String(active.size))}</p>}
            <div className="area-list">
              {domains.map((d) => {
                const subs = areas.filter((a) => a.domain === d);
                return (
                  <div key={d} className={subs.length > 1 ? 'area-group' : undefined}>
                    {subs.length > 1 && <p className="area-parent">{subs[0].domainLabel}</p>}
                    {subs.map((a) => (
                      <button key={a.code} type="button" className="area" aria-pressed={picked.has(a.code)} onClick={() => toggle(a.code)}>
                        <span className="dot" style={{ background: a.color }} /><span>{a.label}</span><span className="mono">{a.count}</span>
                      </button>
                    ))}
                  </div>
                );
              })}
            </div>
            <p className="small muted" style={{ marginTop: 12 }}>{strings.listHint} {strings.areasNote}</p>
          </>
        )}
        {selNode && (
          <>
            <button type="button" className="btn ghost sm" onClick={() => setSel(null)} style={{ marginBottom: 12 }}>← {strings.back}</button>
            <h3>{selNode.name}</h3>
            <p className="small muted"><span className="dot" style={{ background: selNode.color }} />{selNode.areaLabel}</p>
            {selNode.desc && <p className="small" lang="en">{selNode.desc.slice(0, 260)}{selNode.desc.length > 260 ? '…' : ''}</p>}
            <Link className="btn sm" href={`/${locale}/ontologies/${selNode.id}`}>{strings.open}</Link>
            {(['rel', 'sim'] as const).map((kind) => {
              const list = (neighbors.get(selNode.id) || []).filter((n) => n.kind === kind);
              return (
                <div key={kind}>
                  <h4>{kind === 'rel' ? strings.verified : strings.candidates} ({list.length})</h4>
                  {list.length === 0 && <p className="small muted">{strings.none}</p>}
                  <ul className="small" style={{ paddingLeft: 18, margin: 0 }}>
                    {list.slice(0, 14).map((n, i) => (
                      <li key={i}>
                        <button type="button" onClick={() => setSel(n.id)} style={{ border: 0, background: 'none', padding: 0, color: 'var(--fg)', textDecoration: 'underline', cursor: 'pointer', textAlign: 'left' }}>{laid.byId.get(n.id)?.name}</button>{' '}
                        <span className="muted">{n.out ? '→' : '←'} {n.label}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })}
          </>
        )}
      </aside>
    </div>
    {panel && (
      <section className="area-panel" ref={listRef} aria-live="polite">
        <div className="area-panel-head">
          <h2>{strings.listTitle.replace('{count}', String(panel.list.length))}</h2>
          <div className="tags">{areas.filter((a) => picked.has(a.code)).map((a) => <button key={a.code} type="button" className="tag" onClick={() => toggle(a.code)}><span className="dot" style={{ background: a.color }} />{a.label}&nbsp;×</button>)}</div>
        </div>
        <div className="cols" style={{ gap: 24 }}>
          <div>
            <p className="label">{strings.keywords}</p>
            {panel.tags.length === 0 ? <p className="small muted">{strings.noKeywords}</p> : (
              <div className="tags" lang="en">{panel.tags.map(([k, c]) => <button key={k} type="button" className="tag kw" aria-pressed={kw === k} onClick={() => { setKw(kw === k ? null : k); setLimit(30); }}>{k}<span className="mono">{c}</span></button>)}</div>
            )}
          </div>
          <div>
            <p className="label">{strings.autoTerms}</p>
            <div className="tags" lang="en">{panel.terms.map(([k, c]) => <button key={k} type="button" className="tag kw cand" aria-pressed={kw === k} onClick={() => { setKw(kw === k ? null : k); setLimit(30); }}>{k}<span className="mono">{c}</span></button>)}</div>
          </div>
        </div>
        {kw && <p className="small" style={{ margin: '14px 0 0' }}>{strings.keywordFilter.replace('{keyword}', kw)} <button type="button" className="btn ghost sm" onClick={() => setKw(null)}>{strings.clearKeyword}</button></p>}
        <ul className="rows" style={{ marginTop: 16 }}>
          {panel.list.slice(0, limit).map((n) => (
            <li key={n.id} onPointerEnter={() => setHover(n.id)} onPointerLeave={() => setHover(null)}>
              <div>
                <h3><Link href={`/${locale}/ontologies/${n.id}`} lang="en">{n.name}</Link><span className="prefix">{n.prefix}</span></h3>
                {n.desc && <p className="desc" lang="en">{n.desc}</p>}
                <div className="tags" lang="en">
                  <span className="tag"><span className="dot" style={{ background: n.color }} /><span lang={locale}>{n.areaLabel}</span></span>
                  {n.tags.slice(0, 5).map((k) => <span key={k} className="tag">{k}</span>)}
                  {n.tags.length === 0 && n.terms.slice(0, 4).map((k) => <span key={k} className="tag cand">{k}</span>)}
                </div>
              </div>
              <div className="side">
                <button type="button" className="btn ghost sm" onClick={() => { setSel(n.id); box.current?.scrollIntoView({ behavior: 'smooth', block: 'center' }); }}>{strings.onMap}</button>
              </div>
            </li>
          ))}
        </ul>
        {panel.list.length > limit && <p style={{ marginTop: 14 }}><button type="button" className="btn ghost" onClick={() => setLimit((l) => l + 30)}>{strings.more} ({limit}/{panel.list.length})</button></p>}
      </section>
    )}
    </>
  );
}
