'use client';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { bounds, staticLayout } from './layout';
import { curve, defaultCollapsed, edgeText, fit, layout, M, measure, plan, relations, roundedPath, sizeW, type Placed } from './classDiagram';

export type TRow = { label: string; type: string; sup?: string };
export type TUnion = { key: string; members: string[]; label: string; attrs: TRow[] };
// more: 아직 불러오지 않은 바로 아래 자식 수(펼치면 onExpand로 불러온다). size: 그 갈래 아래 클래스 수(상자 머리에 작게 적는다).
export type TNode = { id: string; label: string; lang: string; comment: string | null; own?: boolean; attrs?: TRow[]; more?: number; size?: number };
// u: 정의역이 합집합인 속성에서 나온 선(합집합의 키), q: 클래스 제약에서 나온 선의 종류(∃, ∀, ≥1 …)
export type TLink = { s: string; t: string; kind: 'sub' | 'prop'; label: string; u?: string; q?: string };
type Strings = Record<string, string | undefined>;
type View = { x: number; y: number; k: number };

const PAD = 28;
const MAXH = 780;
// 다이어그램 전체가 한 화면에 들어오게 하는 배율과 위치. 너무 작아지면 글자를 읽을 수 없으므로 하한을 둔다.
function fitTo(p: { w: number; h: number }, cw: number, chMax: number, TOP: number) {
  const k = Math.max(0.45, Math.min(1, (cw - PAD * 2) / Math.max(1, p.w), (chMax - TOP - PAD) / Math.max(1, p.h)));
  const h = Math.round(Math.max(420, Math.min(chMax, p.h * k + TOP + PAD)));
  return { k, h, x: Math.max(PAD, (cw - p.w * k) / 2), y: TOP };
}


export default function TermGraph({ nodes, links, unions, free, strings, onExpand, boxLimit = 40 }: { nodes: TNode[]; links: TLink[]; unions?: TUnion[]; free?: TRow[]; strings: Strings; onExpand?: (id: string) => Promise<void>; boxLimit?: number }) {
  const [ready, setReady] = useState(false);
  const [mode, setMode] = useState<'structure' | 'network'>('structure');
  const [sel, setSel] = useState<string | null>(null);
  const [hover, setHover] = useState<string | null>(null);
  const svg = useRef<SVGSVGElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const wrap = useRef<HTMLDivElement>(null);
  const tools = useRef<HTMLDivElement>(null);
  // 도구 줄 아래부터 그린다. 좁은 화면에서는 도구 줄이 두 줄이 된다.
  const top = () => (tools.current?.offsetHeight ?? 30) + 30;
  const [full, setFull] = useState(false);
  const toggleFull = () => { if (document.fullscreenElement) document.exitFullscreen(); else wrap.current?.requestFullscreen?.(); };
  const drag = useRef<{ x: number; y: number } | null>(null);
  useEffect(() => setReady(true), []);
  const byId = useMemo(() => new Map(nodes.map((n) => [n.id, n])), [nodes]);
  const name = (id: string) => byId.get(id)?.label ?? id.replace(/^.*[#/]/, '');

  // ── 구조 보기 상태 ──
  const rel = useMemo(() => relations(nodes, links), [nodes, links]);
  const initial = useMemo(() => defaultCollapsed(nodes, links, rel, boxLimit), [nodes, links, rel, boxLimit]);
  // 불러오지 않은 자식만 있는 클래스는 접힌 것으로 둔다(펼치면 불러온다).
  const unloaded = (ns: TNode[]) => ns.filter((n) => n.more && !(rel.kids.get(n.id) || []).length).map((n) => n.id);
  const [collapsed, setCollapsed] = useState<Set<string>>(() => new Set([...initial, ...unloaded(nodes)]));
  const [toggles, setToggles] = useState<Set<string>>(initial);
  const [focus, setFocus] = useState<string | null>(null);
  const [loading, setLoading] = useState<string | null>(null);
  // 노드가 바뀌면 접기 상태를 처음으로 되돌린다. 펼쳐서 불러온 경우(onExpand)는 지금 상태를 두고 새로 온 노드만 접어 둔다.
  const grown = useRef(false);
  useEffect(() => {
    if (onExpand && grown.current) { setCollapsed((c) => new Set([...c, ...unloaded(nodes)])); return; }
    grown.current = true;
    setCollapsed(new Set([...initial, ...unloaded(nodes)])); setToggles(initial); setFocus(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initial]);
  const planned = useMemo(() => plan(nodes, links, rel, collapsed, toggles, focus, { unions, free, freeLabel: strings.freeProps }), [nodes, links, rel, collapsed, toggles, focus, unions, free, strings.freeProps]);
  const [placed, setPlaced] = useState<Placed | null>(null);
  const [failed, setFailed] = useState(false);
  const [size, setSize] = useState({ w: 800, h: 520 });
  const [view, setView] = useState<View>({ x: 0, y: 0, k: 1 });
  const anchor = useRef<{ id: string; sx: number; sy: number } | null>(null);
  useEffect(() => {
    const on = () => {
      const isFull = document.fullscreenElement === wrap.current;
      setFull(isFull);
      const el = box.current;
      if (!el || !placed) return;
      const cw = el.clientWidth, ch = isFull ? window.innerHeight : fitTo(placed, cw, MAXH, top()).h;
      const f = fitTo(placed, cw, ch, top());
      setSize({ w: cw, h: ch });
      setView({ k: f.k, x: f.x, y: f.y });
    };
    document.addEventListener('fullscreenchange', on);
    return () => document.removeEventListener('fullscreenchange', on);
  }, [placed]);

  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setSize((s) => ({ ...s, w: el.clientWidth || s.w })));
    ro.observe(el);
    setSize((s) => ({ ...s, w: el.clientWidth || s.w }));
    return () => ro.disconnect();
  }, [ready]);

  useEffect(() => {
    if (mode !== 'structure') return;
    let live = true;
    layout(planned.boxes, planned.edges, (box.current?.clientWidth || size.w) / 720).then((p) => {
      if (!live) return;
      const cw = box.current?.clientWidth || size.w;
      const a = anchor.current && p.boxes.find((b) => b.id === anchor.current!.id);
      if (a && anchor.current) {
        // 펼치거나 접은 상자가 화면에서 제자리에 머물도록 맞춘다.
        const k = view.k;
        setView({ k, x: anchor.current.sx - (a.x + a.w / 2) * k, y: anchor.current.sy - a.y * k });
      } else {
        const full = document.fullscreenElement === wrap.current;
        const f = fitTo(p, cw, full ? window.innerHeight : MAXH, top());
        setSize({ w: cw, h: full ? window.innerHeight : f.h });
        setView({ k: f.k, x: f.x, y: f.y });
      }
      anchor.current = null;
      setPlaced(p);
    }, () => { if (live) { setFailed(true); setMode('network'); } });
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [planned, mode]);

  // 고른 클래스가 오른쪽 설명 패널에 가리지 않게 화면을 옮긴다.
  useEffect(() => {
    if (mode !== 'structure' || !sel || !placed) return;
    const b = placed.boxes.find((x) => x.id === (planned.groupOf.get(sel) || sel));
    if (!b) return;
    const right = size.w - Math.min(360, size.w - 24) - 16;
    setView((v) => {
      const sx = v.x + b.x * v.k, ex = v.x + (b.x + b.w) * v.k, sy = v.y + b.y * v.k, ey = v.y + (b.y + b.h) * v.k;
      let x = v.x, y = v.y;
      if (ex > right) x -= ex - right; if (sx + (x - v.x) < 16) x = v.x + (16 - sx);
      if (ey > size.h - 16) y -= ey - (size.h - 16); if (sy + (y - v.y) < 56) y = v.y + (56 - sy);
      return x === v.x && y === v.y ? v : { ...v, x, y };
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sel, placed]);

  // 아직 불러오지 않은 자식을 불러온다. 불러오는 동안에도 이미 있는 자식은 먼저 보인다.
  const loadMore = (id: string) => {
    if (!onExpand || loading === id) return;
    const b = placed?.boxes.find((x) => x.id === id);
    if (b) anchor.current = { id, sx: view.x + (b.x + b.w / 2) * view.k, sy: view.y + b.y * view.k };
    setLoading(id);
    onExpand(id).finally(() => setLoading((l) => (l === id ? null : l)));
  };
  const toggleBox = (id: string) => {
    if (collapsed.has(id) && byId.get(id)?.more) loadMore(id);
    const b = placed?.boxes.find((x) => x.id === id);
    if (b) anchor.current = { id, sx: view.x + (b.x + b.w / 2) * view.k, sy: view.y + b.y * view.k };
    setCollapsed((c) => { const n = new Set(c); if (n.has(id)) n.delete(id); else n.add(id); return n; });
    setToggles((t) => new Set(t).add(id));
  };
  const showFocus = (id: string | null) => { anchor.current = null; setFocus(id); };

  // ── 네트워크 보기(예전의 힘 기반 배치) ──
  const net = useMemo(() => {
    if (mode !== 'network') return null;
    const merged = new Map<string, TLink>();
    for (const l of links) {
      const k = `${l.s}|${l.t}|${l.kind}`;
      const e = merged.get(k);
      if (e) { if (e.label.split(', ').length < 3) e.label += `, ${l.label}`; } else merged.set(k, { ...l });
    }
    const ls = [...merged.values()];
    const deg = new Map<string, number>();
    for (const l of ls) { deg.set(l.s, (deg.get(l.s) || 0) + 1); deg.set(l.t, (deg.get(l.t) || 0) + 1); }
    const ns = staticLayout(nodes.map((n) => ({ ...n, deg: deg.get(n.id) || 0, r: 5 + Math.sqrt(deg.get(n.id) || 0) * 1.6 })), ls, { charge: nodes.length > 60 ? -160 : -320, distance: nodes.length > 60 ? 60 : 90, gravity: 0.08 });
    return { ns, ls, byId: new Map(ns.map((n) => [n.id, n])), b: bounds(ns) };
  }, [mode, nodes, links]);
  const [netView, setNetView] = useState<View>({ x: 0, y: 0, k: 1 });
  const npad = 70;
  const nvb = net ? `${net.b.x0 - npad} ${net.b.y0 - npad} ${net.b.w + npad * 2} ${net.b.h + npad * 2}` : '0 0 1 1';
  const netScale = () => { const r = svg.current!.getBoundingClientRect(); return net ? Math.max((net.b.w + npad * 2) / r.width, (net.b.h + npad * 2) / r.height) : 1; };

  // ── 공통: 강조, 확대, 저장 ──
  const lit = hover || sel;
  const litBox = lit ? (planned.groupOf.get(lit) || lit) : null;
  const near = new Set<string>(litBox ? [litBox] : []);
  if (mode === 'structure' && placed && litBox) for (const e of placed.edges) { if (e.s === litBox) near.add(e.t); if (e.t === litBox) near.add(e.s); }
  if (mode === 'network' && net && lit) { near.add(lit); for (const l of net.ls) { if (l.s === lit) near.add(l.t); if (l.t === lit) near.add(l.s); } }

  const zoomAt = (f: number, px?: number, py?: number) => {
    if (mode === 'network') return setNetView((v) => ({ ...v, k: Math.min(6, Math.max(0.4, v.k * f)) }));
    setView((v) => {
      const k = Math.min(3, Math.max(0.2, v.k * f));
      const cx = px ?? size.w / 2, cy = py ?? size.h / 2;
      return { k, x: cx - (cx - v.x) * (k / v.k), y: cy - (cy - v.y) * (k / v.k) };
    });
  };
  const reset = () => {
    if (mode === 'network') return setNetView({ x: 0, y: 0, k: 1 });
    if (!placed) return;
    const f = fitTo(placed, size.w, size.h, top());
    setView({ k: f.k, x: f.x, y: f.y });
  };

  // 지금 보이는 그래프 전체를 그림 파일로 저장한다. CSS 변수로 칠한 색을 실제 색으로 바꿔 넣어야 파일만으로 보인다.
  const exportAs = async (format: 'svg' | 'png') => {
    const el = svg.current;
    if (!el) return;
    const css = getComputedStyle(document.documentElement);
    const clone = el.cloneNode(true) as SVGSVGElement;
    let x0: number, y0: number, w: number, h: number;
    if (mode === 'structure' && placed) {
      [x0, y0, w, h] = [-PAD, -PAD, placed.w + PAD * 2, placed.h + PAD * 2];
      clone.querySelector('[data-root]')?.setAttribute('transform', '');
      clone.querySelectorAll('[data-chip]').forEach((n) => n.remove());
    } else [x0, y0, w, h] = nvb.split(' ').map(Number);
    clone.setAttribute('viewBox', `${x0} ${y0} ${w} ${h}`);
    clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
    clone.setAttribute('width', String(Math.round(w)));
    clone.setAttribute('height', String(Math.round(h)));
    clone.setAttribute('font-family', getComputedStyle(el).fontFamily);
    clone.removeAttribute('style');
    clone.querySelectorAll('[opacity]').forEach((n) => n.removeAttribute('opacity'));
    const bgRect = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
    Object.entries({ x: x0, y: y0, width: w, height: h, fill: 'var(--bg)' }).forEach(([k, v]) => bgRect.setAttribute(k, String(v)));
    clone.insertBefore(bgRect, clone.firstChild);
    const text = new XMLSerializer().serializeToString(clone).replace(/var\((--[\w-]+)\)/g, (_, v) => css.getPropertyValue(v).trim() || '#000');
    const done = (blob: Blob, ext: string) => { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `class-graph.${ext}`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); };
    const blob = new Blob([text], { type: 'image/svg+xml;charset=utf-8' });
    if (format === 'svg') return done(blob, 'svg');
    const img = new Image();
    img.src = URL.createObjectURL(blob);
    await img.decode();
    const k = Math.min(3, Math.max(1, 2400 / Math.max(w, h)));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(w * k); canvas.height = Math.round(h * k);
    canvas.getContext('2d')!.drawImage(img, 0, 0, canvas.width, canvas.height);
    URL.revokeObjectURL(img.src);
    canvas.toBlob((b2) => b2 && done(b2, 'png'), 'image/png');
  };

  const onDown = (e: React.PointerEvent) => { drag.current = { x: e.clientX, y: e.clientY }; };
  const onMove = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d) return;
    const dx = e.clientX - d.x, dy = e.clientY - d.y;
    d.x = e.clientX; d.y = e.clientY;
    if (mode === 'network') { const s = netScale(); setNetView((v) => ({ ...v, x: v.x + dx * s, y: v.y + dy * s })); } else setView((v) => ({ ...v, x: v.x + dx, y: v.y + dy }));
  };
  const onUp = () => { drag.current = null; };
  const onWheel = (e: React.WheelEvent) => {
    const r = svg.current?.getBoundingClientRect();
    zoomAt(e.deltaY < 0 ? 1.12 : 1 / 1.12, r ? e.clientX - r.left : undefined, r ? e.clientY - r.top : undefined);
  };
  // 그래프 위에서 굴리면 페이지가 아니라 그래프만 확대·축소되게 한다. React의 onWheel은 수동(passive)이라 기본 동작을 막을 수 없어 직접 붙인다.
  const wheel = useRef(onWheel);
  wheel.current = onWheel;
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const h = (e: WheelEvent) => { if (!(e.target as Element).closest?.('svg')) return; e.preventDefault(); wheel.current(e as unknown as React.WheelEvent); };
    el.addEventListener('wheel', h, { passive: false });
    return () => el.removeEventListener('wheel', h);
  }, [ready]);
  const pick = (id: string) => setSel(id);
  const keyPick = (id: string) => (e: React.KeyboardEvent) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(id); } };

  const selNode = sel ? byId.get(sel) : null;
  const relOf = (kind: 'sub' | 'prop', dir: 'out' | 'in') => links.filter((l) => l.kind === kind && (dir === 'out' ? l.s === sel : l.t === sel));
  const canvasH = mode === 'structure' ? size.h : undefined;
  const boxAt = new Map((placed?.boxes || []).map((b) => [b.id, b]));

  return (
    <>
      <div ref={wrap} className={`graph${mode === 'structure' ? ' overlay' : ''}${mode === 'structure' && selNode ? ' has-sel' : ''}${full ? ' full' : ''}`}>
        <div className={`canvas gridbg${mode === 'structure' ? ' structure' : ''}`} ref={box} style={canvasH ? { height: canvasH } : undefined}>
          <div className="tools" ref={tools}>
            {strings.structure && strings.network && !failed && (
              <span className="seg" role="group">
                <button type="button" aria-pressed={mode === 'structure'} onClick={() => setMode('structure')}>{strings.structure}</button>
                <button type="button" aria-pressed={mode === 'network'} onClick={() => setMode('network')}>{strings.network}</button>
              </span>
            )}
            <button type="button" onClick={() => zoomAt(1.25)} aria-label={strings.zoomIn}>+</button>
            <button type="button" onClick={() => zoomAt(1 / 1.25)} aria-label={strings.zoomOut}>−</button>
            <button type="button" onClick={reset}>{strings.reset}</button>
            {(['svg', 'png'] as const).map((f) => <button key={f} type="button" onClick={() => exportAs(f)} aria-label={strings.save?.replace('{format}', f.toUpperCase())} title={strings.save?.replace('{format}', f.toUpperCase())}>{f.toUpperCase()}</button>)}
            {mode === 'structure' && ready && document.fullscreenEnabled && <button type="button" onClick={toggleFull} aria-pressed={full}>{full ? strings.exitFull : strings.full}</button>}
            {mode === 'structure' && focus && <button type="button" className="on" onClick={() => showFocus(null)}>{strings.showAll}</button>}
          </div>
          {ready && mode === 'structure' && !placed && <p className="graph-wait small muted">{strings.laying}</p>}
          {ready && mode === 'structure' && placed && (
            <svg ref={svg} viewBox={`0 0 ${size.w} ${size.h}`} style={{ position: 'absolute', inset: 0 }} onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerLeave={onUp}>
              <defs>
                <marker id="gen" viewBox="0 0 12 12" refX="11" refY="6" markerWidth="11" markerHeight="11" orient="auto-start-reverse" markerUnits="userSpaceOnUse"><path d="M1 1L11 6L1 11z" fill="var(--bg)" stroke="var(--fg-2)" strokeWidth="1.2" strokeLinejoin="round" /></marker>
                <marker id="arr-p" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="8" markerHeight="8" orient="auto-start-reverse" markerUnits="userSpaceOnUse"><path d="M0 1L10 5L0 9z" fill="var(--accent)" /></marker>
              </defs>
              <g data-root transform={`translate(${view.x} ${view.y}) scale(${view.k})`}>
                {placed.edges.map((e) => {
                  const on = !!litBox && (e.s === litBox || e.t === litBox);
                  if (e.points.length < 2) {
                    // 배치에 넣지 않은 관계 선은 고르거나 가리킨 클래스의 것만 곡선으로 그린다.
                    const a = on && boxAt.get(e.s), c = on && boxAt.get(e.t);
                    if (!a || !c) return null;
                    const cv = curve(a, c);
                    return (
                      <g key={e.id} data-curve>
                        <path d={cv.d} fill="none" stroke="var(--accent)" strokeWidth={1.6} markerEnd="url(#arr-p)" />
                        <text x={cv.mid.x} y={cv.mid.y - 4} fontSize={M.small} textAnchor="middle" fill="var(--accent)" style={{ paintOrder: 'stroke', stroke: 'var(--bg)', strokeWidth: 4, strokeLinejoin: 'round' }}>{edgeText(e.labels)}</text>
                      </g>
                    );
                  }
                  const dim = !!litBox && !on;
                  if (e.kind === 'mem') return <path key={e.id} d={roundedPath(e.points)} fill="none" stroke="var(--fg-3)" strokeWidth={1} strokeDasharray="2 3" opacity={dim ? 0.15 : 1} />;
                  const sub = e.kind === 'sub';
                  const mid = e.points[Math.floor((e.points.length - 1) / 2)], mid2 = e.points[Math.floor((e.points.length - 1) / 2) + 1] || mid;
                  const label = e.label ?? (on && !sub ? { x: (mid.x + mid2.x) / 2 - 40, y: (mid.y + mid2.y) / 2 - 8, w: 80, h: 16, text: edgeText(e.labels) } : undefined);
                  return (
                    <g key={e.id} opacity={dim ? 0.15 : 1}>
                      <path d={roundedPath(e.points)} fill="none" stroke={sub ? 'var(--fg-2)' : 'var(--accent)'} strokeWidth={on ? 1.8 : 1.1} markerStart={sub ? 'url(#gen)' : undefined} markerEnd={sub ? undefined : 'url(#arr-p)'} />
                      {!sub && label && (
                        <text x={label.x + label.w / 2} y={label.y + label.h / 2 + 4} fontSize={M.small} textAnchor="middle" fill="var(--accent)" style={{ paintOrder: 'stroke', stroke: 'var(--bg)', strokeWidth: 4, strokeLinejoin: 'round' }}>{label.text}</text>
                      )}
                    </g>
                  );
                })}
                {placed.boxes.map((b) => {
                  const dim = !!litBox && !near.has(b.id);
                  if (b.kind === 'group') {
                    return (
                      <g key={b.id} transform={`translate(${b.x} ${b.y})`} opacity={dim ? 0.3 : 1}>
                        <rect width={b.w} height={b.h} rx={6} fill="var(--bg-2)" stroke="var(--border-2)" strokeDasharray="3 3" />
                        {b.items!.map(({ n: m, depth, col, row }) => {
                          const on = m.id === sel;
                          const ind = depth * 12;
                          return (
                            <g key={m.id} transform={`translate(${6 + col * b.colW!} ${7 + row * M.item})`} style={{ cursor: 'pointer' }} tabIndex={0} role="button" aria-label={m.label}
                              onClick={() => pick(m.id)} onKeyDown={keyPick(m.id)} onPointerEnter={() => setHover(m.id)} onPointerLeave={() => setHover(null)}>
                              <rect x={ind} width={b.colW! - 4 - ind} height={M.item - 2} rx={4} fill={on ? 'var(--accent-soft)' : 'transparent'} />
                              {depth > 0 && <path d={`M${ind - 4} 3V10H${ind + 2}`} fill="none" stroke="var(--fg-3)" />}
                              <text x={6 + ind} y={13.5} fontSize={M.font} fill={on ? 'var(--accent)' : depth ? 'var(--fg-2)' : 'var(--fg)'} fontWeight={on ? 600 : 400} lang={m.lang}>{fit(m.label, b.colW! - 14 - ind)}</text>
                            </g>
                          );
                        })}
                      </g>
                    );
                  }
                  const n = b.node;
                  const on = !!n && n.id === sel;
                  const ext = n?.own === false;
                  const extraBox = b.kind === 'union' || b.kind === 'free';
                  const act = n ? { style: { cursor: 'pointer' }, tabIndex: 0, role: 'button', 'aria-label': n.label, onClick: () => pick(n.id), onKeyDown: keyPick(n.id) } : {};
                  return (
                    <g key={b.id} transform={`translate(${b.x} ${b.y})`} opacity={dim ? 0.3 : 1}>
                      <g {...act} onPointerEnter={() => setHover(b.id)} onPointerLeave={() => setHover(null)}>
                        <rect width={b.w} height={b.h} rx={6} fill={b.kind === 'free' ? 'var(--bg-2)' : 'var(--bg)'} stroke={on ? 'var(--accent)' : ext || extraBox ? 'var(--fg-3)' : 'var(--fg-2)'} strokeWidth={on ? 2 : 1.2} strokeDasharray={ext ? '4 3' : extraBox ? '2 3' : undefined} />
                        <path d={`M1 ${M.head}V7a6 6 0 0 1 6-6h${b.w - 14}a6 6 0 0 1 6 6V${M.head}z`} fill={on ? 'var(--accent-soft)' : extraBox ? 'transparent' : 'var(--bg-3)'} />
                        <text x={(b.w - sizeW(n)) / 2} y={18.5} fontSize={13} fontWeight={extraBox ? 500 : 600} fontStyle={b.kind === 'free' ? 'italic' : undefined} textAnchor="middle" fill={ext || extraBox ? 'var(--fg-2)' : 'var(--fg)'} lang={n?.lang}>{fit(b.label || '', b.w - M.pad * 2 - sizeW(n), 13, 600)}</text>
                        {n?.size && n.size > 1 ? <text x={b.w - M.pad} y={18} fontSize={M.small} textAnchor="end" fill="var(--fg-3)">{n.size.toLocaleString()}</text> : null}
                        {b.rows!.length > 0 && <line x1={0} x2={b.w} y1={M.head} y2={M.head} stroke="var(--border-2)" />}
                        {b.rows!.map((r, i) => {
                          const tw = r.type ? Math.min((b.w - M.pad * 2) * 0.55, measure(r.type, M.small) + 2) : 0;
                          return (
                            <g key={i} transform={`translate(0 ${M.head + 4 + i * M.row})`}>
                              <text x={M.pad} y={13} fontSize={M.font} fill="var(--fg)">{fit(r.label, b.w - M.pad * 2 - tw - 10)}</text>
                              {r.type && <text x={b.w - M.pad} y={13} fontSize={M.small} textAnchor="end" fill={r.rel ? 'var(--accent)' : 'var(--fg-2)'}>{fit(r.type, tw, M.small)}</text>}
                            </g>
                          );
                        })}
                        {b.moreRows! > 0 && <text x={M.pad} y={M.head + 4 + b.rows!.length * M.row + 13} fontSize={M.small} fill="var(--fg-3)">+{b.moreRows}</text>}
                      </g>
                      {b.toggle && !b.collapsed && n?.more && onExpand ? (
                        // 펼친 상자에 아직 불러오지 않은 자식이 남았으면: 왼쪽은 접기, 오른쪽은 더 불러오기.
                        <g data-chip transform={`translate(0 ${b.h - M.chip})`}>
                          <line x1={0} x2={b.w} y1={0} y2={0} stroke="var(--border)" />
                          <line x1={b.w / 3} x2={b.w / 3} y1={4} y2={M.chip - 4} stroke="var(--border)" />
                          <g style={{ cursor: 'pointer' }} tabIndex={0} role="button" aria-label={strings.collapse} aria-expanded
                            onClick={(ev) => { ev.stopPropagation(); toggleBox(b.id); }} onKeyDown={(ev) => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); toggleBox(b.id); } }}>
                            <rect y={0.5} width={b.w / 3} height={M.chip - 1.5} fill="transparent" />
                            <text x={b.w / 6} y={15} fontSize={M.small} textAnchor="middle" fill="var(--accent)">−</text>
                          </g>
                          <g style={{ cursor: 'pointer' }} tabIndex={0} role="button" aria-label={strings.expand?.replace('{count}', String(n.more))}
                            onClick={(ev) => { ev.stopPropagation(); loadMore(b.id); }} onKeyDown={(ev) => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); loadMore(b.id); } }}>
                            <rect x={b.w / 3} y={0.5} width={(b.w * 2) / 3} height={M.chip - 1.5} fill="transparent" />
                            <text x={(b.w * 2) / 3} y={15} fontSize={M.small} textAnchor="middle" fill="var(--accent)">{loading === b.id ? '…' : `+${n.more.toLocaleString()}`}</text>
                          </g>
                        </g>
                      ) : b.toggle && (
                        <g data-chip transform={`translate(0 ${b.h - M.chip})`} style={{ cursor: 'pointer' }} tabIndex={0} role="button"
                          aria-label={b.collapsed ? strings.expand?.replace('{count}', String(b.hidden)) : strings.collapse} aria-expanded={!b.collapsed}
                          onClick={(ev) => { ev.stopPropagation(); toggleBox(b.id); }} onKeyDown={(ev) => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); toggleBox(b.id); } }}>
                          <line x1={0} x2={b.w} y1={0} y2={0} stroke="var(--border)" />
                          <rect y={0.5} width={b.w} height={M.chip - 1.5} fill="transparent" />
                          <text x={b.w / 2} y={15} fontSize={M.small} textAnchor="middle" fill="var(--accent)">{loading === b.id ? '…' : b.collapsed ? `+${b.hidden.toLocaleString()}` : '−'}</text>
                        </g>
                      )}
                    </g>
                  );
                })}
              </g>
            </svg>
          )}
          {ready && mode === 'network' && net && (
            <svg ref={svg} viewBox={nvb} preserveAspectRatio="xMidYMid meet" style={{ position: 'absolute', inset: 0 }} onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerLeave={onUp}>
              <defs>
                <marker id="arr" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="var(--fg-2)" /></marker>
                <marker id="arr-b" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="var(--accent)" /></marker>
              </defs>
              <g data-root transform={`translate(${netView.x} ${netView.y}) translate(${(net.b.x0 + net.b.x1) / 2} ${(net.b.y0 + net.b.y1) / 2}) scale(${netView.k}) translate(${-(net.b.x0 + net.b.x1) / 2} ${-(net.b.y0 + net.b.y1) / 2})`}>
                {net.ls.map((l, i) => {
                  const a = net.byId.get(l.s), c = net.byId.get(l.t);
                  if (!a || !c || a === c) return null;
                  const on = lit && (l.s === lit || l.t === lit);
                  const dx = c.x - a.x, dy = c.y - a.y, len = Math.hypot(dx, dy) || 1;
                  const x2 = c.x - (dx / len) * (c.r + 3), y2 = c.y - (dy / len) * (c.r + 3);
                  return (
                    <g key={i} opacity={lit && !on ? 0.12 : 1}>
                      <line x1={a.x} y1={a.y} x2={x2} y2={y2} stroke={l.kind === 'sub' ? 'var(--fg-2)' : 'var(--accent)'} strokeWidth={on ? 1.8 : 1} strokeDasharray={l.kind === 'prop' ? '4 3' : undefined} markerEnd={`url(#${l.kind === 'sub' ? 'arr' : 'arr-b'})`} />
                      {on && l.kind === 'prop' && <text x={(a.x + c.x) / 2} y={(a.y + c.y) / 2 - 3} fontSize={10 / Math.sqrt(netView.k)} textAnchor="middle" fill="var(--accent)" style={{ paintOrder: 'stroke', stroke: 'var(--bg)', strokeWidth: 3 }}>{l.label}</text>}
                    </g>
                  );
                })}
                {(() => {
                  const showAllLabels = nodes.length <= 45;
                  const degCut = [...net.ns].sort((a, b2) => b2.deg - a.deg)[Math.min(24, net.ns.length - 1)]?.deg ?? 0;
                  return net.ns.map((n) => {
                    const dim = lit && !near.has(n.id);
                    const label = showAllLabels || near.has(n.id) || n.deg >= degCut;
                    return (
                      <g key={n.id} opacity={dim ? 0.25 : 1} style={{ cursor: 'pointer' }} tabIndex={0} role="button" aria-label={n.label}
                        onClick={() => pick(n.id)} onKeyDown={keyPick(n.id)} onPointerEnter={() => setHover(n.id)} onPointerLeave={() => setHover(null)}>
                        <circle cx={n.x} cy={n.y} r={n.r} fill={n.id === sel ? 'var(--fg)' : 'var(--bg)'} stroke="var(--fg)" strokeWidth={1.5} />
                        {label && !dim && <text x={n.x} y={n.y - n.r - 4} fontSize={11 / Math.sqrt(netView.k)} textAnchor="middle" fill="var(--fg)" style={{ paintOrder: 'stroke', stroke: 'var(--bg)', strokeWidth: 3 }}>{n.label}</text>}
                      </g>
                    );
                  });
                })()}
              </g>
            </svg>
          )}
        </div>
        <aside aria-live="polite" hidden={mode === 'structure' && !selNode}>
          {!selNode && <p className="muted">{strings.pick}</p>}
          {selNode && (
            <>
              {mode === 'structure' && <button type="button" className="aside-close" aria-label={strings.close} onClick={() => setSel(null)}>×</button>}
              <h3 lang={selNode.lang}>{selNode.label}</h3>
              <p className="mono small muted">{selNode.id}</p>
              {mode === 'structure' && strings.focus && (
                <p style={{ margin: '0 0 12px' }}>
                  {focus === selNode.id
                    ? <button type="button" className="btn ghost sm" onClick={() => showFocus(null)}>{strings.showAll}</button>
                    : <button type="button" className="btn ghost sm" onClick={() => showFocus(selNode.id)}>{strings.focus}</button>}
                </p>
              )}
              {selNode.comment ? <p className="small original" lang="en"><span className="src">{strings.original}</span>{selNode.comment}</p> : <p className="small muted">{strings.noDefinition}</p>}
              {!!selNode.attrs?.length && (
                <div>
                  <h4>{strings.attributes} ({selNode.attrs.length})</h4>
                  <ul className="stmts">
                    {selNode.attrs.map((a, i) => <li className="stmt small" key={i}><span className="p">{a.label}</span>{a.type && <span className="muted">{a.type}</span>}{a.sup && <span className="muted"> ⊑ {a.sup}</span>}</li>)}
                  </ul>
                </div>
              )}
              {([['sub', 'out', strings.parents], ['sub', 'in', strings.children], ['prop', 'out', strings.outgoing], ['prop', 'in', strings.incoming]] as const).map(([k, d, title]) => {
                const list = relOf(k, d);
                if (!list.length) return null;
                return (
                  <div key={k + d}>
                    <h4>{title} ({list.length})</h4>
                    <ul className="stmts">
                      {list.slice(0, 30).map((l, i) => {
                        const other = d === 'out' ? l.t : l.s;
                        return (
                          <li className="stmt small" key={i}>
                            {k === 'prop' && <span className="p">{l.q ? `${l.q} ${l.label}` : l.label}</span>}
                            <button type="button" className="n" onClick={() => pick(other)} style={{ cursor: 'pointer' }}>{name(other)}</button>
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
      {mode === 'structure' ? (
        <p className="legend">
          <span><svg width="26" height="12" aria-hidden="true"><path d="M2 6H14" stroke="var(--fg-2)" strokeWidth="1.2" /><path d="M14 1.5L23 6L14 10.5z" fill="var(--bg)" stroke="var(--fg-2)" strokeWidth="1.2" strokeLinejoin="round" /></svg>{strings.legendGen}</span>
          <span><svg width="26" height="12" aria-hidden="true"><path d="M2 6H18" stroke="var(--accent)" strokeWidth="1.2" /><path d="M17 2L24 6L17 10z" fill="var(--accent)" /></svg>{strings.legendProp}</span>
          <span><svg width="18" height="12" aria-hidden="true"><rect x="1" y="1" width="16" height="10" rx="2" fill="var(--bg-2)" stroke="var(--border-2)" strokeDasharray="2 2" /></svg>{strings.legendGroup}</span>
          <span><svg width="18" height="12" aria-hidden="true"><rect x="1" y="1" width="16" height="10" rx="2" fill="none" stroke="var(--fg-3)" strokeDasharray="3 2" /></svg>{strings.legendExt}</span>
          {!!unions?.length && <span><svg width="18" height="12" aria-hidden="true"><path d="M2 6H16" stroke="var(--fg-3)" strokeDasharray="2 3" /></svg>{strings.legendUnion}</span>}
        </p>
      ) : null}
      {mode === 'structure' ? (
        <p className="legend small">{strings.legendRows} {links.some((l) => l.q) && strings.legendQ}</p>
      ) : (
        <p className="legend"><span><i className="ln" />{strings.legendSub}</span><span><i className="ln dash" />{strings.legendProp}</span></p>
      )}
    </>
  );
}
