'use client';
import { labelSpace, stepNode } from '@/lib/mapNavigation';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { areasOf } from '@/lib/areas';
import { areaColor } from '@/lib/domains';

// 지도는 수집할 때 만들어 둔 정적 파일을 받아 그리기만 한다 (좌표 계산 없음).
//   /map/map.json      점과 확인된 관계: 처음 그리는 데 필요한 것
//   /map/details.json  설명·키워드·유사도 후보: 분야를 고르거나 점을 누를 때 받는다
type RawMap = { areas: [string, string, number][]; nodes: [string, string, string, number, number, number, number, number, number][]; rel: [number, number, number][] };
type RawDetails = { info: [string, string[], string[]][]; sim: [number, number, number][] };
type Node = { i: number; id: string; prefix: string; name: string; area: number; deg: number; r: number; color: string; fx: number; fy: number; cx: number; cy: number };
type Area = { code: string; label: string; color: string; count: number; domain: string; domainLabel: string };
type Strings = Record<'nearby' | 'keys' | 'open' | 'verified' | 'candidates' | 'showCandidates' | 'zoomIn' | 'zoomOut' | 'reset' | 'none' | 'fallback' | 'cluster' | 'areas' | 'areasNote' | 'showAll' | 'find' | 'findPlaceholder' | 'back' | 'matches' | 'listTitle' | 'keywords' | 'autoTerms' | 'noKeywords' | 'keywordFilter' | 'clearKeyword' | 'more' | 'onMap' | 'listHint' | 'loading' | 'loadError', string>;
const REL = ['imports', 'depends_on', 'reuses_terms'];
const norm = (s: string) => s.normalize('NFKC').toLowerCase().replace(/\s+/g, '');

export default function OntologyMap({ locale, mode, strings, labels }: { locale: string; mode: 'hero' | 'full'; strings: Strings; labels: Record<string, string> }) {
  const router = useRouter();
  const box = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [raw, setRaw] = useState<RawMap | null>(null);
  const [details, setDetails] = useState<RawDetails | null>(null);
  const [failed, setFailed] = useState(false);
  const [hover, setHover] = useState<number | null>(null);
  const [nearby, setNearby] = useState<number[]>([]);
  const [sel, setSel] = useState<number | null>(null);
  const [showSim, setShowSim] = useState(false);
  const [clustered, setClustered] = useState(mode === 'full');
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [q, setQ] = useState('');
  const [kw, setKw] = useState<string | null>(null);
  const [limit, setLimit] = useState(30);
  // 이동·확대는 React 상태에 두지 않는다: 끌 때마다 화면 전체를 다시 계산하지 않고 캔버스만 다시 그린다.
  const view = useRef({ x: 0, y: 0, k: 1 });
  const size = useRef({ w: 0, h: 0 });
  const drag = useRef<{ x: number; y: number; moved: boolean } | null>(null);
  const frame = useRef(0);
  const drawRef = useRef<() => void>(() => {});
  const schedule = useCallback(() => { if (!frame.current) frame.current = requestAnimationFrame(() => { frame.current = 0; drawRef.current(); }); }, []);

  useEffect(() => {
    let alive = true;
    // 홈에서는 지도가 배경이므로 페이지가 먼저 뜬 뒤에 받는다.
    const start = () => fetch('/map/map.json').then((r) => (r.ok ? r.json() : Promise.reject())).then((d) => { if (alive) setRaw(d); }).catch(() => { if (alive) setFailed(true); });
    const id = mode === 'hero' ? window.setTimeout(start, 250) : (start(), 0);
    if (mode === 'full') {
      // 주소의 ?area=코드,코드 로 분야를 미리 고른 채 열 수 있다. 상위 분야 코드는 그 아래 세부 분야 전체를 뜻한다.
      const want = (new URLSearchParams(window.location.search).get('area') || '').split(',').filter(Boolean);
      if (want.length) setPicked(new Set(want));
    }
    return () => { alive = false; window.clearTimeout(id); };
  }, [mode]);
  const needDetails = mode === 'full' && (picked.size > 0 || sel !== null || showSim);
  useEffect(() => {
    if (!needDetails || details) return;
    let alive = true;
    fetch('/map/details.json').then((r) => (r.ok ? r.json() : Promise.reject())).then((d) => { if (alive) setDetails(d); }).catch(() => {});
    return () => { alive = false; };
  }, [needDetails, details]);

  const model = useMemo(() => {
    if (!raw) return null;
    const dl = (d: string) => labels[`domain.${d}`] || d.replace(/-/g, ' ');
    const areas: Area[] = raw.areas.map(([code, domain, count]) => {
      const list = areasOf(domain);
      return { code, domain, count, color: areaColor(domain, list.indexOf(code), list.length), label: code === domain ? dl(domain) : labels[`area.${code}`] || code, domainLabel: dl(domain) };
    });
    const all: Node[] = raw.nodes.map(([id, prefix, name, area, deg, fx, fy, cx, cy], i) => ({ i, id, prefix, name, area, deg, r: Math.min(11, 3 + Math.sqrt(deg) * 0.7), color: areas[area].color, fx, fy, cx, cy }));
    // 홈의 배경 지도에는 다른 것과 연결된 온톨로지만 그린다.
    const shown = mode === 'hero' ? all.filter((n) => n.deg > 0) : all;
    const adj: [number, number, boolean][][] = all.map(() => []);
    for (const [a, b, t] of raw.rel) { adj[a].push([b, t, true]); adj[b].push([a, t, false]); }
    return { areas, all, shown, adj, rel: raw.rel };
  }, [raw, labels, mode]);
  const simAdj = useMemo(() => {
    if (!model || !details) return null;
    const adj: [number, number][][] = model.all.map(() => []);
    for (const [a, b, s] of details.sim) { adj[a].push([b, s]); adj[b].push([a, s]); }
    return adj;
  }, [model, details]);

  // 주소로 받은 상위 분야 코드를 세부 분야 코드로 펼친다.
  useEffect(() => {
    if (!model || !picked.size) return;
    const codes = new Set(model.areas.map((a) => a.code));
    if ([...picked].every((p) => codes.has(p))) return;
    setPicked(new Set(model.areas.filter((a) => picked.has(a.code) || picked.has(a.domain)).map((a) => a.code)));
  }, [model, picked]);

  const nq = norm(q);
  const active = useMemo(() => {
    if (!model || (!picked.size && !nq && !kw)) return null;
    const out = new Uint8Array(model.all.length);
    let n = 0;
    for (const node of model.all) {
      if (picked.size && !picked.has(model.areas[node.area].code)) continue;
      if (nq && !norm(node.name + node.prefix).includes(nq)) continue;
      if (kw) { const info = details?.info[node.i]; if (!info || !(info[1].includes(kw) || info[2].includes(kw))) continue; }
      out[node.i] = 1; n++;
    }
    return { mask: out, count: n };
  }, [model, picked, nq, kw, details]);

  const fit = useCallback(() => {
    if (!model || !size.current.w) return;
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const n of model.shown) { const x = clustered ? n.cx : n.fx, y = clustered ? n.cy : n.fy; x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
    const { w, h } = size.current;
    const k = Math.min((w - 60) / Math.max(1, x1 - x0), (h - 60) / Math.max(1, y1 - y0)) * (mode === 'hero' ? 1.5 : 1);
    view.current = { k, x: w / 2 - ((x0 + x1) / 2) * k, y: h / 2 - ((y0 + y1) / 2) * k };
    schedule();
  }, [model, clustered, mode, schedule]);

  useEffect(() => {
    const el = box.current!;
    const ro = new ResizeObserver(() => { const first = !size.current.w; size.current = { w: el.clientWidth, h: el.clientHeight }; if (first) fit(); else schedule(); });
    ro.observe(el);
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    mq.addEventListener('change', schedule);
    // 머리말의 버튼으로 밝기를 바꿨을 때도 다시 그린다.
    window.addEventListener('themechange', schedule);
    return () => { ro.disconnect(); mq.removeEventListener('change', schedule); window.removeEventListener('themechange', schedule); cancelAnimationFrame(frame.current); frame.current = 0; };
  }, [fit, schedule]);
  useEffect(() => { fit(); }, [fit]);

  // 그리기: 같은 모양의 선은 한 경로로, 같은 색의 점은 한 번에 채운다 (선·점마다 따로 그리면 수천 번의 그리기 호출이 된다).
  drawRef.current = () => {
    const c = canvas.current;
    const { w, h } = size.current;
    if (!c || !model || !w) return;
    const dpr = window.devicePixelRatio || 1;
    if (c.width !== Math.round(w * dpr) || c.height !== Math.round(h * dpr)) { c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); }
    const g = c.getContext('2d')!;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, w, h);
    const cs = getComputedStyle(c);
    const v = (n: string) => cs.getPropertyValue(n).trim();
    const C = { line: v('--graph-line'), weak: v('--graph-line-weak'), fg: v('--fg'), bg: v('--bg'), labelBg: v('--graph-label-bg') };
    const { x: vx, y: vy, k } = view.current;
    const X = (n: Node) => (clustered ? n.cx : n.fx) * k + vx, Y = (n: Node) => (clustered ? n.cy : n.fy) * k + vy;
    const R = (n: Node) => Math.max(1.6, n.r * Math.min(1.6, Math.max(0.46, k)));
    const on = (i: number) => !active || active.mask[i] === 1;
    const inView = (x: number, y: number) => x > -20 && x < w + 20 && y > -20 && y < h + 20;
    const hero = mode === 'hero';
    const focus = hover ?? sel;

    // 1) 선
    const path = (list: [number, number, number][], dashed: boolean, style: string) => {
      g.beginPath();
      for (const [a, b] of list) {
        const na = model.all[a], nb = model.all[b];
        if (hero && (na.deg === 0 || nb.deg === 0)) continue;
        if (active && !(active.mask[a] && active.mask[b])) continue;
        const ax = X(na), ay = Y(na), bx = X(nb), by = Y(nb);
        if (!inView(ax, ay) && !inView(bx, by)) continue;
        g.moveTo(ax, ay); g.lineTo(bx, by);
      }
      g.setLineDash(dashed ? [3, 4] : []);
      g.strokeStyle = style; g.lineWidth = 1; g.stroke();
    };
    g.globalAlpha = clustered ? 0.35 : 1;
    path(model.rel, false, clustered || focus !== null ? C.weak : C.line);
    if (showSim && details) path(details.sim, true, C.weak);
    g.setLineDash([]); g.globalAlpha = 1;

    // 2) 점: 색별로 모아 한 번에. 걸러진 점은 옅게.
    const reserve = labelSpace(w, h);
    const tools = box.current?.querySelector<HTMLElement>('.tools');
    if (tools) reserve(0, 0, tools.offsetWidth + 16, tools.offsetHeight + 16, true);
    const buckets = new Map<string, Node[]>(), faded = new Map<string, Node[]>();
    for (const n of model.shown) {
      if (!inView(X(n), Y(n))) continue;
      const r = R(n);
      if (on(n.i)) reserve(X(n) - r, Y(n) - r, 2 * r, 2 * r, true);
      const m = on(n.i) ? buckets : faded;
      (m.get(n.color) || m.set(n.color, []).get(n.color)!).push(n);
    }
    const dots = (m: Map<string, Node[]>, alpha: number, outline: boolean) => {
      g.globalAlpha = alpha;
      for (const [color, list] of m) {
        g.beginPath();
        for (const n of list) { const x = X(n), y = Y(n), r = R(n); g.moveTo(x + r, y); g.arc(x, y, r, 0, Math.PI * 2); }
        g.fillStyle = color; g.fill();
        if (outline) { g.strokeStyle = C.bg; g.lineWidth = 1; g.stroke(); }
      }
      g.globalAlpha = 1;
    };
    dots(faded, 0.1, false);
    dots(buckets, focus !== null ? 0.3 : 1, focus === null);

    // 3) 강조: 가리킨 점과 그 이웃만 위에 다시 그린다.
    const put = (x: number, y: number, text: string, strong: boolean, gap = 0) => {
      const tw = g.measureText(text).width + 8;
      const offsets = strong ? [[0, 0], [0, -20], [0, -40], [-16, -20], [16, -20]] : [[gap, 0], [-tw - gap, 0], [-tw / 2, -gap - 10], [-tw / 2, gap + 10]];
      const slot = offsets.find(([dx, dy]) => reserve(x + dx, y + dy - 10, tw, 20));
      if (!slot) return;
      x += slot[0]; y += slot[1];
      g.fillStyle = strong ? C.fg : C.labelBg; g.fillRect(x, y - 9, tw, 18);
      g.fillStyle = strong ? C.bg : C.fg; g.fillText(text, x + 4, y);
    };
    g.textBaseline = 'middle';
    if (focus !== null) {
      const f = model.all[focus];
      const near: Node[] = [f];
      g.beginPath();
      for (const [j] of model.adj[focus]) { const n = model.all[j]; if (hero && n.deg === 0) continue; near.push(n); g.moveTo(X(f), Y(f)); g.lineTo(X(n), Y(n)); }
      g.globalAlpha = near.length > 40 ? 0.3 : 0.8;
      g.strokeStyle = C.fg; g.lineWidth = 1.5; g.stroke();
      if (showSim && simAdj) {
        g.beginPath(); g.setLineDash([3, 4]);
        for (const [j] of simAdj[focus]) { const n = model.all[j]; near.push(n); g.moveTo(X(f), Y(f)); g.lineTo(X(n), Y(n)); }
        g.stroke(); g.setLineDash([]);
      }
      g.globalAlpha = 1;
      for (const n of near.slice().reverse()) { g.beginPath(); g.arc(X(n), Y(n), R(n), 0, Math.PI * 2); g.fillStyle = n.color; g.fill(); g.strokeStyle = n === f ? C.fg : C.bg; g.lineWidth = n === f ? 2 : 1; g.stroke(); }
      g.font = '500 11px "IBM Plex Sans", "IBM Plex Sans KR", sans-serif';
      put(X(f), Y(f), f.prefix, false, R(f) + 3);
      for (const n of near.slice(1, 40)) put(X(n), Y(n), n.prefix, false, R(n) + 3);
      return;
    }
    // 4) 이름표: 분야 이름(모아 보기)과, 연결이 많은 점의 접두어
    if (clustered && !hero) {
      g.font = '600 11.5px "IBM Plex Sans", "IBM Plex Sans KR", sans-serif';
      const top = new Map<number, [number, number, number]>();
      for (const n of model.shown) { const t = top.get(n.area) || [0, Infinity, 0]; t[0] += X(n); t[1] = Math.min(t[1], Y(n)); t[2]++; top.set(n.area, t); }
      model.areas.forEach((a, i) => {
        if (picked.size && !picked.has(a.code)) return;
        const t = top.get(i);
        if (!t) return;
        const tw = g.measureText(a.label).width + 8;
        put(t[0] / t[2] - tw / 2, t[1] - 16, a.label, true);
      });
    }
    g.font = '500 11px "IBM Plex Sans", "IBM Plex Sans KR", sans-serif';
    const few = active && active.count <= 60;
    const cand = model.shown.filter((n) => on(n.i) && (few || n.deg >= 25 || k > 2.2) && inView(X(n), Y(n))).sort((a, b) => b.deg - a.deg).slice(0, 80);
    for (const n of cand) put(X(n), Y(n), n.prefix, false, R(n) + 3);
  };
  useEffect(schedule);

  const hit = (e: React.PointerEvent, collect = false): number | null => {
    if (!model) return null;
    const rect = canvas.current!.getBoundingClientRect();
    const mx = e.clientX - rect.left, my = e.clientY - rect.top, { x: vx, y: vy, k } = view.current;
    const radius = e.pointerType === 'touch' ? 22 : 14;
    const hits: [number, number][] = [];
    let best: number | null = null, bd = radius * radius;
    for (const n of model.shown) {
      if (active && !active.mask[n.i]) continue;
      const dx = (clustered ? n.cx : n.fx) * k + vx - mx, dy = (clustered ? n.cy : n.fy) * k + vy - my;
      const d = dx * dx + dy * dy;
      if (collect && d < radius * radius) hits.push([n.i, d]);
      if (d < bd) { bd = d; best = n.i; }
    }
    if (collect) setNearby(hits.sort((a, b) => a[1] - b[1]).map(([id]) => id));
    return best;
  };
  const zoom = (f: number) => { const { w, h } = size.current, v = view.current; view.current = { k: v.k * f, x: w / 2 - (w / 2 - v.x) * f, y: h / 2 - (h / 2 - v.y) * f }; schedule(); };
  const toggle = (code: string) => { setKw(null); setLimit(30); setPicked((p) => { const n = new Set(p); if (n.has(code)) n.delete(code); else n.add(code); return n; }); };

  // 선택한 분야의 온톨로지 목록과 키워드 집계 (키워드 필터를 걸기 전 기준으로 센다).
  const panel = useMemo(() => {
    if (!model || !picked.size) return null;
    const inArea = model.all.filter((n) => picked.has(model.areas[n.area].code));
    const info = (n: Node) => details?.info[n.i];
    const count = (which: 1 | 2) => {
      const m = new Map<string, number>();
      for (const n of inArea) for (const key of new Set(info(n)?.[which] || [])) m.set(key, (m.get(key) || 0) + 1);
      return [...m].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
    };
    const list = inArea.filter((n) => !kw || info(n)?.[1].includes(kw) || info(n)?.[2].includes(kw)).sort((a, b) => b.deg - a.deg || a.name.localeCompare(b.name));
    return { tags: count(1).slice(0, 28), terms: count(2).filter(([, c]) => c > 1 || inArea.length < 8).slice(0, 24), list };
  }, [model, picked, kw, details]);

  const order = useMemo(() => model?.shown.filter(n => !active || active.mask[n.i])
    .sort((a, b) => b.deg - a.deg).map(n => n.i) ?? [], [model, active]);
  function select(id: number | null) {
    setHover(null);
    setSel(id);
    if (id === null || !model) return;
    const n = model.all[id], { w, h } = size.current;
    const k = Math.max(view.current.k, 2.5);
    view.current = { k, x: w / 2 - k * (clustered ? n.cx : n.fx), y: h / 2 - k * (clustered ? n.cy : n.fy) };
    schedule();
  }
  const selNode = model && sel !== null ? model.all[sel] : null;
  const hoverNode = model && hover !== null ? model.all[hover] : null;
  // 지도 위에서 굴리면 페이지가 아니라 지도만 확대·축소되게 한다. React의 onWheel은 수동(passive)이라 기본 동작을 막을 수 없어 직접 붙인다.
  const zoomRef = useRef(zoom);
  zoomRef.current = zoom;
  useEffect(() => {
    const el = canvas.current;
    if (!el || mode !== 'full') return;
    const h = (e: WheelEvent) => { e.preventDefault(); zoomRef.current(e.deltaY < 0 ? 1.12 : 1 / 1.12); };
    el.addEventListener('wheel', h, { passive: false });
    return () => el.removeEventListener('wheel', h);
  }, [mode]);
  const canvasEl = (
    <div className="canvas gridbg" ref={box} style={mode === 'hero' ? { position: 'absolute', inset: 0 } : undefined}>
      {mode === 'full' && (
        <div className="tools">
          <button type="button" onClick={() => zoom(1.3)} aria-label={strings.zoomIn}>+</button>
          <button type="button" onClick={() => zoom(1 / 1.3)} aria-label={strings.zoomOut}>−</button>
          <button type="button" onClick={() => { select(null); fit(); }}>{strings.reset}</button>
          <label><input type="checkbox" checked={clustered} onChange={(e) => { select(null); setClustered(e.target.checked); }} /> {strings.cluster}</label>
          <label><input type="checkbox" checked={showSim} onChange={(e) => setShowSim(e.target.checked)} /> {strings.showCandidates}</label>
        </div>
      )}
      <canvas
        ref={canvas}
        role="button" tabIndex={0}
        aria-label={strings.fallback + ' ' + strings.keys}
        onKeyDown={(e) => {
          if (e.altKey || e.metaKey || e.ctrlKey) return;
          const next = stepNode(order, sel, e.key);
          if (next !== undefined) { e.preventDefault(); select(next); }
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            if (selNode) box.current?.parentElement?.querySelector<HTMLAnchorElement>('aside a.btn')?.focus();
            else if (order.length) select(order[0]);
          }
        }}
        onPointerCancel={() => { drag.current = null; setHover(null); }}
        style={{ cursor: hover !== null ? 'pointer' : 'grab' }}
        onPointerDown={(e) => { drag.current = { x: e.clientX, y: e.clientY, moved: false }; (e.target as Element).setPointerCapture(e.pointerId); }}
        onPointerMove={(e) => {
          const d = drag.current;
          if (d) {
            const dx = e.clientX - d.x, dy = e.clientY - d.y;
            if (Math.abs(dx) + Math.abs(dy) > 3) d.moved = true;
            if (d.moved) { d.x = e.clientX; d.y = e.clientY; view.current = { ...view.current, x: view.current.x + dx, y: view.current.y + dy }; schedule(); }
          } else { const id = hit(e); if (id !== hover) setHover(id); }
        }}
        onPointerUp={(e) => {
          const d = drag.current; drag.current = null;
          if (!d || d.moved) return;
          const id = hit(e, true);
          if (mode === 'hero') { if (id !== null && model) router.push(`/${locale}/ontologies/${model.all[id].id}`); } else select(id);
        }}
        onPointerLeave={() => { drag.current = null; setHover(null); }}
      />
      <span className="map-keys">{strings.keys}</span>
      {!model && <p className="map-status" aria-live="polite">{failed ? strings.loadError : strings.loading}</p>}
      {hoverNode && model && <div className="hero-tip">{hoverNode.name} <span style={{ opacity: 0.6 }}>{model.areas[hoverNode.area].label}</span></div>}
    </div>
  );
  if (mode === 'hero') return canvasEl;

  const areas = model?.areas || [];
  const domains = [...new Set(areas.map((a) => a.domain))];
  const relList = selNode && model ? model.adj[selNode.i] : [];
  const simList = selNode && simAdj ? simAdj[selNode.i] : [];
  return (
    <>
      <div className="graph map" onKeyDown={(e) => {
        if (e.key === 'Escape' && sel !== null) { select(null); fit(); canvas.current?.focus(); }
      }}>
        {canvasEl}
        <span className="sr-only" role="status">{selNode?.name}</span>
        <aside>
          {!selNode && (
            <>
              <label className="label" htmlFor="map-q">{strings.find}</label>
              <input id="map-q" onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.nativeEvent.isComposing && order.length) { select(order[0]); canvas.current?.focus(); }
              }} className="field" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={strings.findPlaceholder} />
              <div className="area-head">
                <h2 style={{ margin: 0, fontSize: "1rem" }}>{strings.areas.replace('{count}', String(areas.length))}</h2>
                {(picked.size > 0 || nq) && <button type="button" className="btn ghost sm" onClick={() => { setPicked(new Set()); setQ(''); setKw(null); }}>{strings.showAll}</button>}
              </div>
              {active && <p role="status" className="small muted" style={{ margin: '0 0 6px' }}>{strings.matches.replace('{count}', String(active.count))}</p>}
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
          {selNode && model && (
            <>
              <button type="button" className="btn ghost sm" onClick={() => { select(null); fit(); canvas.current?.focus(); }} style={{ marginBottom: 12 }}>← {strings.back}</button>
              <h2 style={{ fontSize: "1.1rem" }}>{selNode.name}</h2>
              <p className="small muted"><span className="dot" style={{ background: selNode.color }} />{model.areas[selNode.area].label}</p>
              {details?.info[selNode.i][0] && <p className="small" lang="en">{details.info[selNode.i][0]}{details.info[selNode.i][0].length > 260 ? '…' : ''}</p>}
              <Link className="btn sm" href={`/${locale}/ontologies/${selNode.id}`}>{strings.open}</Link>
              {nearby.length > 1 && nearby.includes(selNode.i) && (
                <label className="label" style={{ display: 'block', marginTop: 12 }}>
                  {strings.nearby} ({nearby.length})
                  <select className="field" value={selNode.i} onChange={e => select(Number(e.target.value))}>
                    {nearby.map(i => <option key={i} value={i}>{model.all[i].name} ({model.all[i].prefix})</option>)}
                  </select>
                </label>
              )}
              <h3 style={{ fontSize: "1rem" }}>{strings.verified} ({relList.length})</h3>
              {relList.length === 0 && <p className="small muted">{strings.none}</p>}
              <ul className="small" style={{ paddingLeft: 18, margin: 0 }}>
                {relList.slice(0, 14).map(([j, t, out], i) => (
                  <li key={i}><button type="button" className="term" onClick={() => { select(j); canvas.current?.focus(); }}>{model.all[j].name}</button> <span className="muted">{out ? '→' : '←'} {labels[`rel.${REL[t]}`]}</span></li>
                ))}
              </ul>
              <h3 style={{ fontSize: "1rem" }}>{strings.candidates} ({simList.length})</h3>
              {simList.length === 0 && <p className="small muted">{strings.none}</p>}
              <ul className="small" style={{ paddingLeft: 18, margin: 0 }}>
                {simList.slice(0, 14).map(([j, score], i) => (
                  <li key={i}><button type="button" className="term" onClick={() => { select(j); canvas.current?.focus(); }}>{model.all[j].name}</button> <span className="muted">{labels['rel.similar']} {(score / 100).toFixed(2)}</span></li>
                ))}
              </ul>
            </>
          )}
        </aside>
      </div>
      {panel && model && (
        <section className="area-panel" aria-live="polite">
          <div className="area-panel-head">
            <h2>{strings.listTitle.replace('{count}', String(panel.list.length))}</h2>
            <div className="tags">{areas.filter((a) => picked.has(a.code)).map((a) => <button key={a.code} type="button" className="tag" onClick={() => toggle(a.code)}><span className="dot" style={{ background: a.color }} />{a.label}&nbsp;×</button>)}</div>
          </div>
          <div className="cols" style={{ gap: 24 }}>
            <div>
              <p className="label">{strings.keywords}</p>
              {!details ? <p className="small muted">{strings.loading}</p> : panel.tags.length === 0 ? <p className="small muted">{strings.noKeywords}</p> : (
                <div className="tags" lang="en">{panel.tags.map(([key, c]) => <button key={key} type="button" className="tag kw" aria-pressed={kw === key} onClick={() => { setKw(kw === key ? null : key); setLimit(30); }}>{key}<span className="mono">{c}</span></button>)}</div>
              )}
            </div>
            <div>
              <p className="label">{strings.autoTerms}</p>
              <div className="tags" lang="en">{panel.terms.map(([key, c]) => <button key={key} type="button" className="tag kw cand" aria-pressed={kw === key} onClick={() => { setKw(kw === key ? null : key); setLimit(30); }}>{key}<span className="mono">{c}</span></button>)}</div>
            </div>
          </div>
          {kw && <p className="small" style={{ margin: '14px 0 0' }}>{strings.keywordFilter.replace('{keyword}', kw)} <button type="button" className="btn ghost sm" onClick={() => setKw(null)}>{strings.clearKeyword}</button></p>}
          <ul className="rows" style={{ marginTop: 16 }}>
            {panel.list.slice(0, limit).map((n) => {
              const info = details?.info[n.i];
              return (
                <li key={n.id} onPointerEnter={() => setHover(n.i)} onPointerLeave={() => setHover(null)}>
                  <div>
                    <h3><Link href={`/${locale}/ontologies/${n.id}`} lang="en">{n.name}</Link><span className="prefix">{n.prefix}</span></h3>
                    {info?.[0] && <p className="desc" lang="en">{info[0]}</p>}
                    <div className="tags" lang="en">
                      <span className="tag"><span className="dot" style={{ background: n.color }} /><span lang={locale}>{model.areas[n.area].label}</span></span>
                      {info?.[1].slice(0, 5).map((key) => <span key={key} className="tag">{key}</span>)}
                      {info && info[1].length === 0 && info[2].slice(0, 4).map((key) => <span key={key} className="tag cand">{key}</span>)}
                    </div>
                  </div>
                  <div className="side">
                    <button type="button" className="btn ghost sm" onClick={() => { select(n.i); canvas.current?.focus(); }}>{strings.onMap}</button>
                  </div>
                </li>
              );
            })}
          </ul>
          {panel.list.length > limit && <p style={{ marginTop: 14 }}><button type="button" className="btn ghost" onClick={() => setLimit((l) => l + 30)}>{strings.more} ({limit}/{panel.list.length})</button></p>}
        </section>
      )}
    </>
  );
}
