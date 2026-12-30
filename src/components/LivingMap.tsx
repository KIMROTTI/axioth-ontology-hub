'use client';
// 홈의 첫 화면(히어로) "살아 있는 지도": 화면을 온톨로지 지도로 채운다. 그 아래는 보통의 정보 섹션이다(src/app/[locale]/home.tsx).
// 점 하나가 온톨로지, 선 하나가 재사용 관계다(지도 화면과 같은 /map/map.json). 꾸민 그림이 아니라 실제 데이터다.
//   - 커서: 가까운 점들이 밀려났다 돌아오고, 가장 가까운 점과 그 이웃이 밝아진다.
//   - 점을 누르면 카메라가 그 점으로 부드럽게 들어간다. 왼쪽 글이 그 온톨로지의 이름, 연결 수, 이웃으로 바뀐다.
//     이웃을 누르면 그쪽으로 건너가고, 빈 곳이나 Esc, "전체 지도로"를 누르면 다시 물러난다.
// 스크롤은 페이지를 내릴 뿐이다. 스크롤로 확대하거나 화면을 붙잡아 두지 않는다.
// 움직임을 줄이도록 설정한 기기에서는 흔들림을 빼고 카메라를 바로 옮긴다. 화면에 보이고 바뀔 때만 그린다.
import { labelSpace, stepNode } from '@/lib/mapNavigation';
import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import { isDark } from '@/components/ThemeToggle';
import { areasOf } from '@/lib/areas';
import { areaColor } from '@/lib/domains';

type RawMap = { areas: [string, string, number][]; nodes: [string, string, string, number, number, number, number, number, number][]; rel: [number, number, number][] };
type Node = { slug: string; prefix: string; name: string; deg: number; x: number; y: number; near: number[]; color: string; tint: string; domain: string };
export type LegendItem = { code: string; label: string; count: number; color: string };
type Model = { nodes: Node[]; rel: [number, number][]; order: number[]; labelled: number[]; bounds: { x0: number; x1: number; y0: number; y1: number } };
export type LivingMapText = {
  // eyebrow: 위쪽 알약의 글. 로고를 되풀이하지 않고 사실 하나를 말한다(수집한 곳과 날짜).
  eyebrow: string; title: string[]; body: string; search: string; searchLabel: string; go: string; scroll: string;
  keys: string; links: string; linked: string; neighbours: string; open: string; back: string; picked: string; fields: string;
};

// 밝기마다의 색.
//   어두운 화면: 빛나는 점. 연결이 많을수록 크고 밝고, 큰 점 둘레가 번진다. 점마다 분야 색을 밝고 옅게 입혀(tint)
//             범례의 색과 맞춘다. 고른 것만 파랑.
//   밝은 화면: 분야마다 다른 색(지금 홈의 지도와 같은 규칙). 흰 바탕에 검정이나 회색 한 가지 색의 점이 뭉치면
//             벌레처럼 보였는데(옅은 파랑, 고리, 작은 회색 점, 어두운 창도 해 보았다), 색이 섞이면 그렇게 읽히지 않는다. 고른 것은 검정.
//   ink 선·이름표(어두운 화면에서는 점도)의 색 / pick 고른 점과 그 선 / near 이웃 점(null이면 제 색을 진하게) / nearLabel 이웃 이름 / strong 고른 점의 이름
//   line 선의 진하기 / glow 큰 점 둘레의 번짐 / dim, lift 점의 가장 옅은 값과 연결 수로 더해지는 값 / hue 분야 색을 쓴다
const PALETTE = {
  dark: { ink: '255,255,255', pick: '50,145,255', near: 'rgba(150,200,255,0.95)' as string | null, nearLabel: 'rgba(190,220,255,0.9)', strong: '#fff', line: 0.05, glow: 0.05, dim: 0.28, lift: 0.62, hue: false },
  light: { ink: '23,23,23', pick: '23,23,23', near: null as string | null, nearLabel: 'rgba(23,23,23,0.92)', strong: '#000', line: 0.055, glow: 0, dim: 0.62, lift: 0.3, hue: true },
};
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const fill = (s: string, vars: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (_, k) => String(vars[k] ?? ''));

function toModel(raw: RawMap): Model {
  // 분야의 색은 지금 홈의 지도와 같은 규칙으로 정한다: 같은 큰 분야의 세부 분야는 같은 계열의 색이다.
  const colors = raw.areas.map(([code, domain]) => { const list = areasOf(domain); return areaColor(domain, list.indexOf(code), list.length); });
  // 어두운 화면용: 같은 색상을 밝고 옅게. 빛나는 흰 점의 느낌을 지키면서 분야 색이 은은하게 돈다.
  const tints = colors.map((color) => { const hue = /hsl\(([\d.]+)/.exec(color); return hue ? `hsl(${hue[1]} 82% 80%)` : '#fff'; });
  const nodes: Node[] = raw.nodes.map(([slug, prefix, name, area, deg, x, y]) => ({ slug, prefix, name, deg, x, y, near: [], color: colors[area], tint: tints[area], domain: raw.areas[area][1] }));
  const rel = raw.rel.map(([a, c]) => [a, c] as [number, number]);
  for (const [a, c] of rel) { nodes[a].near.push(c); nodes[c].near.push(a); }
  const xs = nodes.map((n) => n.x), ys = nodes.map((n) => n.y);
  const bounds = { x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) };
  const byDeg = nodes.map((_, i) => i).sort((a, c) => nodes[c].deg - nodes[a].deg);
  return { nodes, rel, order: byDeg, labelled: byDeg.slice(0, 260), bounds };
}

export default function LivingMap({ locale, text, count, legend }: { locale: string; text: LivingMapText; count: number; legend: LegendItem[] }) {
  const hero = useRef<HTMLElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const tip = useRef<HTMLDivElement>(null);
  const copy = useRef<HTMLDivElement>(null); // 지금 보이는 글 묶음
  const picked = useRef(-1); // 누른 점. 그리기 쪽이 매 프레임 읽는다.
  const redraw = useRef<(duration?: number) => void>(() => {});
  // 범례에서 가리키거나 누른 분야. 그 분야의 점만 제 색으로 밝히고 나머지는 흐리게 한다. 가리킨 것이 누른 것보다 먼저다.
  const spot = useRef({ hover: '', pin: '' });
  const [pin, setPin] = useState('');
  const [model, setModel] = useState<Model | null>(null);
  const [sel, setSel] = useState(-1);
  const pick = useCallback((i: number) => { picked.current = i; setSel(i); redraw.current(1100); }, []);

  useEffect(() => {
    const cv = canvas.current, box = hero.current;
    const ctx = cv?.getContext('2d');
    if (!cv || !ctx || !box) return;
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let m: Model | null = null, W = 0, H = 0, raf = 0, alive = true, visible = false, animateUntil = 0, hover = -1;
    let ox = new Float32Array(0), oy = new Float32Array(0), vx = new Float32Array(0), vy = new Float32Array(0), sx = new Float32Array(0), sy = new Float32Array(0);
    const cam = { x: 0, y: 0, s: 1, ax: 0.5, ay: 0.5 }, mouse = { x: -9999, y: -9999, on: false, movedAt: -Infinity };
    let c = PALETTE[isDark() ? 'dark' : 'light'];
    const retheme = () => { c = PALETTE[isDark() ? 'dark' : 'light']; run(); };
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    mq.addEventListener('change', retheme); window.addEventListener('themechange', retheme);

    const size = () => {
      const r = cv.getBoundingClientRect(), dpr = Math.min(2, window.devicePixelRatio || 1);
      W = r.width; H = r.height;
      cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      run();
    };
    // 카메라가 향할 곳. 고른 점이 없으면 전체 지도, 있으면 그 점과 이웃이 화면에 들어오는 배율.
    // 넓은 화면에서는 글이 가운데 폭(.wrap)의 왼쪽에, 지도의 중심이 그 폭의 오른쪽에 온다. 화면이 아무리 넓어도 둘이 나란히 선다.
    // 좁은 화면에서는 지도를 위쪽 가운데에 두고 글을 아래에 놓는다.
    const target = (mm: Model) => {
      const wide = W >= 860, i = picked.current;
      const wrap = Math.min(W - 48, 1160), left = (W - wrap) / 2;
      const ax = wide ? (left + wrap * 0.76) / W : 0.5, ay = wide ? 0.5 : 0.3;
      // 전체 지도는 히어로의 높이에 맞춘다. 너비에 맞추면 넓은 화면에서 지도가 납작하게 작아진다.
      const fit = Math.min(H / (mm.bounds.y1 - mm.bounds.y0), (wide ? wrap * 0.95 : W) / (mm.bounds.x1 - mm.bounds.x0));
      if (i < 0) return { x: (mm.bounds.x0 + mm.bounds.x1) / 2 + (wide ? 260 : 0), y: (mm.bounds.y0 + mm.bounds.y1) / 2 - (wide ? 260 : 120), s: fit * (wide ? 1.9 : 1.5), ax, ay, fit };
      const n = mm.nodes[i];
      // 이웃의 대부분(거리 순으로 70%)이 화면 반지름 안에 오도록 배율을 잡는다. 이웃이 없으면 넉넉히 들어간다.
      const far = n.near.map((j) => Math.hypot(mm.nodes[j].x - n.x, mm.nodes[j].y - n.y)).sort((a, b) => a - b);
      const reach = far.length ? far[Math.floor((far.length - 1) * 0.7)] : 0;
      const radius = wide ? Math.min(wrap * 0.24, H * 0.4) : Math.min(W, H) * 0.26;
      const s = Math.min(fit * 26, Math.max(fit * 4, reach > 0 ? radius / reach : fit * 12));
      return { x: n.x, y: n.y, s, ax, ay, fit };
    };

    const draw = (now: number) => {
      raf = 0;
      if (!alive || !visible || !m || !W || !H) return;
      const { nodes, rel, labelled } = m, to = target(m), moving = now < animateUntil;
      // 카메라는 목표로 조금씩 다가간다. 배율은 곱으로 이어야 들어가는 속도가 고르게 느껴진다.
      const f = moving ? 0.075 : 1;
      cam.x = mix(cam.x, to.x, f); cam.y = mix(cam.y, to.y, f); cam.ax = mix(cam.ax, to.ax, f); cam.ay = mix(cam.ay, to.ay, f);
      cam.s = f === 1 ? to.s : cam.s * Math.pow(to.s / cam.s, f);
      const zoom = cam.s / to.fit, cx = W * cam.ax, cy = H * cam.ay, chosen = picked.current;
      const field = spot.current.hover || spot.current.pin;

      ctx.clearRect(0, 0, W, H);
      // 글이 놓인 자리 위에서는 점을 가리키지 않는다. 그 뒤의 점은 걷어 내서 보이지 않는데 이름표만 뜨면 이상하다.
      let pointing = mouse.on;
      if (pointing && copy.current) {
        const b = copy.current.getBoundingClientRect(), o = cv.getBoundingClientRect(), mx = mouse.x + o.left, my = mouse.y + o.top;
        if (mx > b.left - 40 && mx < b.right + 60 && my > b.top - 30 && my < b.bottom + 30) pointing = false;
      }
      // 점의 화면 자리: 카메라와 커서에 밀린 만큼.
      let best = -1, bestD = 26 * 26;
      for (let i = 0; i < nodes.length; i++) {
        const n = nodes[i];
        let x = (n.x - cam.x) * cam.s + cx, y = (n.y - cam.y) * cam.s + cy;
        if (moving) {
          if (pointing && now - mouse.movedAt < 100) {
            const dx = x + ox[i] - mouse.x, dy = y + oy[i] - mouse.y, d2 = dx * dx + dy * dy, R = 150;
            // 커서 바로 아래(34px 안)의 점은 밀지 않는다. 누르려는 점이 도망가면 안 된다.
            if (d2 < R * R && d2 > 34 * 34) { const d = Math.sqrt(d2), push = Math.pow(1 - d / R, 2) * 2.2; vx[i] += (dx / d) * push; vy[i] += (dy / d) * push; }
          }
          vx[i] += -ox[i] * 0.07; vy[i] += -oy[i] * 0.07; vx[i] *= 0.8; vy[i] *= 0.8; ox[i] += vx[i]; oy[i] += vy[i];
          x += ox[i]; y += oy[i];
        } else { ox[i] = oy[i] = vx[i] = vy[i] = 0; }
        sx[i] = x; sy[i] = y;
        if (pointing) { const dx = x - mouse.x, dy = y - mouse.y, d2 = dx * dx + dy * dy; if (d2 < bestD) { bestD = d2; best = i; } }
      }
      hover = best;
      const focus = best >= 0 ? best : chosen;

      // 선: 한 번에 그린다. 들어갈수록 조금 진해진다.
      ctx.lineWidth = 0.6;
      ctx.strokeStyle = `rgba(${c.ink},${(c.line + Math.min(0.07, (zoom - 1) * 0.012)) * (field ? 0.45 : 1)})`;
      ctx.beginPath();
      // 들어간 뒤에는 화면 밖 멀리까지 뻗는 긴 선이 수천 개라 느려진다. 양쪽 끝이 화면 가까이에 있는 선만 그린다.
      const inside = (i: number) => sx[i] > -400 && sx[i] < W + 400 && sy[i] > -400 && sy[i] < H + 400;
      for (const [a, c] of rel) {
        if (zoom > 3 ? !(inside(a) && inside(c)) : (sx[a] < 0 && sx[c] < 0) || (sx[a] > W && sx[c] > W) || (sy[a] < 0 && sy[c] < 0) || (sy[a] > H && sy[c] > H)) continue;
        ctx.moveTo(sx[a], sy[a]); ctx.lineTo(sx[c], sy[c]);
      }
      ctx.stroke();
      // 고른 점(과 가리킨 점)의 선과 이웃
      const lit = new Set<number>();
      for (const who of best === chosen ? [chosen] : [chosen, best]) {
        if (who < 0) continue;
        ctx.strokeStyle = `rgba(${c.pick},${who === chosen ? 0.5 : 0.4})`; ctx.lineWidth = 1;
        ctx.beginPath();
        for (const j of nodes[who].near) { lit.add(j); ctx.moveTo(sx[who], sy[who]); ctx.lineTo(sx[j], sy[j]); }
        ctx.stroke();
      }
      // 점: 연결이 많을수록 크고 밝다. 색은 고른 점과 이웃에만 쓴다.
      const reserve = labelSpace(W, H);
      const grow = Math.pow(Math.max(1, zoom), 0.42);
      const radius = (deg: number) => (0.7 + Math.sqrt(deg) * 0.34) * grow;
      for (let i = 0; i < nodes.length; i++) {
        const x = sx[i], y = sy[i];
        if (x < -20 || x > W + 20 || y < -20 || y > H + 20) continue;
        const n = nodes[i], r = radius(n.deg), hot = i === focus || i === chosen, warm = lit.has(i);
        reserve(x - r, y - r, r * 2, r * 2, true);
        if ((c.glow && n.deg > 60) || hot) { ctx.fillStyle = hot ? `rgba(${c.pick},0.14)` : `rgba(${c.ink},${c.glow})`; ctx.beginPath(); ctx.arc(x, y, r * 2.6, 0, 6.2832); ctx.fill(); }
        if (field && !hot) {
          // 범례에서 고른 분야: 그 분야의 점은 제 색으로 또렷하게, 나머지는 흐리게. 어두운 화면에서도 이때는 색을 쓴다.
          const mine = n.domain === field;
          ctx.globalAlpha = mine ? 0.95 : c.hue ? 0.1 : 0.12;
          ctx.fillStyle = mine ? n.color : c.hue ? n.color : n.tint;
        } else if (c.hue && !hot) {
          // 분야 색. 이웃은 제 색을 그대로 진하게, 나머지는 연결 수에 따라.
          ctx.globalAlpha = warm ? 1 : c.dim + Math.min(c.lift, n.deg / 46);
          ctx.fillStyle = n.color;
        } else if (hot || (warm && c.near)) ctx.fillStyle = hot ? `rgb(${c.pick})` : c.near!;
        else { ctx.globalAlpha = c.dim + Math.min(c.lift, n.deg / 46); ctx.fillStyle = n.tint; }
        ctx.beginPath(); ctx.arc(x, y, hot ? r + 1.5 : r, 0, 6.2832); ctx.fill();
        ctx.globalAlpha = 1;
      }
      // 이름표: 화면에서 충분히 큰 점, 고른 점, 들어간 뒤의 이웃.
      // 먼저 놓인 이름표와 겹치면 그리지 않는다. 고른 점과 가리킨 점이 먼저, 그다음은 연결이 많은 순서다.
      ctx.font = '500 10.5px ui-monospace, "IBM Plex Mono", Menlo, monospace'; ctx.textBaseline = 'middle';
      const named = new Set<number>();
      const label = (i: number) => {
        if (named.has(i)) return;
        const n = nodes[i], r = radius(n.deg);
        if (sx[i] < 0 || sx[i] > W || sy[i] < 0 || sy[i] > H) return;
        const width = ctx.measureText(n.prefix).width + 4;
        const x0 = [sx[i] + r + 5, sx[i] - r - width - 5].find(x => reserve(x, sy[i] - 7, width, 14));
        if (x0 === undefined) return;
        named.add(i);
        ctx.fillStyle = i === focus || i === chosen ? c.strong : lit.has(i) ? c.nearLabel : `rgba(${c.ink},${Math.min(0.7, 0.3 + Math.sqrt(n.deg) * 0.03)})`;
        ctx.fillText(n.prefix, x0, sy[i]);
      };
      for (const i of [chosen, best]) if (i >= 0) label(i);
      for (const i of labelled) if (radius(nodes[i].deg) > 5.2 || (lit.has(i) && nodes[i].deg > 30)) label(i);
      if (chosen >= 0 && zoom > 3.5) { let shown = 0; for (const j of nodes[chosen].near) { if (shown > 60) break; if (!named.has(j)) { label(j); shown++; } } }

      // 커서 아래의 점 이름
      const tp = tip.current;
      if (tp) {
        if (best >= 0 && best !== chosen) {
          const strong = document.createElement('strong');
          strong.textContent = nodes[best].name;
          tp.replaceChildren(strong, ` · ${fill(text.links, { n: nodes[best].deg })}`);
          tp.style.transform = `translate(${Math.max(8, Math.min(W - 280, sx[best] + 14))}px, ${sy[best] + 16}px)`; tp.style.opacity = '1';
        } else tp.style.opacity = '0';
      }
      cv.style.cursor = best >= 0 ? 'pointer' : chosen >= 0 ? 'zoom-out' : 'default';
      if (moving) raf = requestAnimationFrame(draw);
    };
    const run = (duration = 0) => {
      if (duration && !still) animateUntil = Math.max(animateUntil, performance.now() + duration);
      if (!raf && alive && visible && m) raf = requestAnimationFrame(draw);
    };
    redraw.current = run;

    const at = (e: PointerEvent | MouseEvent) => { const r = cv.getBoundingClientRect(); mouse.x = e.clientX - r.left; mouse.y = e.clientY - r.top; };
    const move = (e: PointerEvent) => { at(e); mouse.on = e.pointerType !== 'touch'; mouse.movedAt = performance.now(); run(500); };
    const leave = () => { mouse.on = false; run(500); };
    // 점을 누르면 그 점으로 들어가고, 빈 곳을 누르면 물러난다. 손가락으로 누를 때는 가리킨 점이 없으므로 누른 자리에서 가장 가까운 점을 찾는다.
    const click = (e: MouseEvent) => {
      if (!m) return;
      let i = mouse.on ? hover : -1;
      if (!mouse.on) { at(e); let d = 28 * 28; for (let k = 0; k < m.nodes.length; k++) { const dx = sx[k] - mouse.x, dy = sy[k] - mouse.y, q = dx * dx + dy * dy; if (q < d) { d = q; i = k; } } }
      pick(i >= 0 ? i : -1);
    };
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape' && picked.current >= 0 && box.contains(e.target as Element)) { pick(-1); cv.focus(); } };
    const ro = new ResizeObserver(size);
    ro.observe(cv);
    const io = new IntersectionObserver(([entry]) => { visible = entry.intersectionRatio > 0.02; run(); }, { threshold: [0, 0.02, 0.05] });
    io.observe(cv);
    cv.addEventListener('pointermove', move); cv.addEventListener('pointerleave', leave); cv.addEventListener('click', click); window.addEventListener('keydown', key);

    fetch('/map/map.json').then((r) => r.json()).then((raw: RawMap) => {
      if (!alive) return;
      m = toModel(raw);
      const n = m.nodes.length;
      ox = new Float32Array(n); oy = new Float32Array(n); vx = new Float32Array(n); vy = new Float32Array(n); sx = new Float32Array(n); sy = new Float32Array(n);
      setModel(m);
      size();
    }).catch(() => { /* 지도를 받지 못해도 글과 검색은 그대로 쓸 수 있다. */ });

    return () => { alive = false; cancelAnimationFrame(raf); ro.disconnect(); io.disconnect(); cv.removeEventListener('pointermove', move); cv.removeEventListener('pointerleave', leave); cv.removeEventListener('click', click); window.removeEventListener('keydown', key); mq.removeEventListener('change', retheme); window.removeEventListener('themechange', retheme); };
  }, [pick, text.links]);

  const node = model && sel >= 0 ? model.nodes[sel] : null;
  const neighbours = model && node ? [...node.near].sort((a, c) => model.nodes[c].deg - model.nodes[a].deg).slice(0, 8) : [];
  return (
    <section className="lm" ref={hero} data-picked={sel >= 0}>
      <canvas ref={canvas} className="lm-canvas" role="button" tabIndex={0}
        aria-label={text.picked + ' · ' + text.keys}
        onKeyDown={(e) => {
          if (!model || e.altKey || e.metaKey || e.ctrlKey) return;
          const next = stepNode(model.order, sel, e.key);
          if (next !== undefined) { e.preventDefault(); pick(next); }
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            if (node) hero.current?.querySelector<HTMLAnchorElement>('.lm-actions a')?.focus();
            else if (model.order.length) pick(model.order[0]);
          }
        }} />
      <span className="map-keys">{text.keys}</span>
      <div className="lm-shade" aria-hidden="true" />
      <div ref={tip} className="lm-tip" aria-hidden="true" />
      <div className="lm-copy wrap">
        <div className="lm-panel" data-on={!node} ref={node ? undefined : copy}>
          <Link className="lm-pill" href={`/${locale}/ontologies`} tabIndex={node ? -1 : 0}><span className="lm-dot" aria-hidden="true" />{text.eyebrow}</Link>
          <h1 className="lm-title">{text.title.map((line, j) => <span key={j}>{j > 0 && ' '}{fill(line, { count: count.toLocaleString(locale) })}</span>)}</h1>
          <p className="lm-body">{text.body.split('|').map((line, j) => <span key={j}>{line}{' '}</span>)}</p>
          <form className="lm-search" action={`/${locale}/ontologies`} role="search">
            <label className="sr-only" htmlFor="lm-q">{text.searchLabel}</label>
            <input id="lm-q" name="q" type="search" placeholder={text.search} autoComplete="off" tabIndex={node ? -1 : 0} />
            <button type="submit" tabIndex={node ? -1 : 0}>{text.go}<span aria-hidden="true">→</span></button>
          </form>
        </div>
        <div className="lm-panel" data-on={!!node} aria-live="polite" ref={node ? copy : undefined}>
          {node && model && (
            <>
              <p className="lm-eyebrow">{text.picked} · {node.prefix}</p>
              <h2 className="lm-title small">{node.name}</h2>
              <p className="lm-body">{fill(text.linked, { n: node.deg })}</p>
              {neighbours.length > 0 && (
                <div className="lm-near">
                  <span className="lm-near-label">{text.neighbours}</span>
                  {neighbours.map((j) => <button key={j} type="button" onClick={() => { pick(j); canvas.current?.focus(); }}>{model.nodes[j].prefix}</button>)}
                </div>
              )}
              <p className="lm-actions">
                <Link className="lm-btn primary" href={`/${locale}/ontologies/${node.slug}`}>{fill(text.open, { prefix: node.prefix })}<span aria-hidden="true">→</span></Link>
                <button type="button" className="lm-btn" onClick={() => { pick(-1); canvas.current?.focus(); }}><span aria-hidden="true" className="back">←</span>{text.back}</button>
              </p>
            </>
          )}
        </div>
      </div>
      <div className="lm-foot wrap">
        <span className="lm-scroll" aria-hidden="true">{text.scroll}<b>↓</b></span>
        {/* 분야 범례. 가리키면 그 분야의 점만 밝아지고, 누르면 그대로 둔다. 다시 누르면 푼다. */}
        <ul className="lm-legend" aria-label={text.fields}>
          {legend.map((f) => (
            <li key={f.code}>
              <button type="button" aria-pressed={pin === f.code}
                onMouseEnter={() => { spot.current.hover = f.code; redraw.current(); }} onMouseLeave={() => { spot.current.hover = ''; redraw.current(); }}
                onFocus={() => { spot.current.hover = f.code; redraw.current(); }} onBlur={() => { spot.current.hover = ''; redraw.current(); }}
                onClick={() => { const next = pin === f.code ? '' : f.code; spot.current.pin = next; setPin(next); redraw.current(); }}>
                <i style={{ background: f.color }} />{f.label}<span>{f.count.toLocaleString(locale)}</span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
