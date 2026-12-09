'use client';
// 브랜딩 시안 "살아 있는 지도": 홈 첫 화면을 온톨로지 지도로 채운다.
// 점 하나가 온톨로지, 선 하나가 재사용 관계다(지금 홈과 같은 /map/map.json). 꾸민 그림이 아니라 실제 데이터다.
// 장면 셋을 보통의 섹션으로 위아래에 쌓는다: 전체 지도, 연결이 가장 많은 무리, 온톨로지 하나.
// 스크롤하면 페이지가 그대로 내려간다. 화면을 붙잡아 두고 스크롤로 움직임을 모는 방식은 쓰지 않는다.
//   - 첫 장면은 들어올 때 한 번: 점들이 가운데에서 제자리로 퍼진다.
//   - 커서: 가까운 점들이 밀려났다 돌아오고, 가장 가까운 점과 그 이웃이 밝아진다. 누르면 그 온톨로지가 열린다.
// 움직임을 줄이도록 설정한 기기에서는 퍼지는 장면과 흔들림을 뺀다. 화면에 보이는 장면만 그린다.
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';

type RawMap = { nodes: [string, string, string, number, number, number, number, number, number][]; rel: [number, number, number][] };
type Node = { slug: string; prefix: string; name: string; deg: number; x: number; y: number; delay: number; near: number[] };
type Model = { nodes: Node[]; rel: [number, number][]; labelled: number[]; bounds: { x0: number; x1: number; y0: number; y1: number }; hub: { x: number; y: number }; pick: number; hubs: string[] };
type View = 'whole' | 'hub' | 'one';
type Beat = { eyebrow: string; title: string[]; body: string };
export type LivingMapText = { beats: [Beat, Beat, Beat]; search: string; searchLabel: string; go: string; scroll: string; openOne: string; openMap: string; links: string };

const ACCENT = '50, 145, 255';
const ease = (t: number) => (t <= 0 ? 0 : t >= 1 ? 1 : 1 - Math.pow(1 - t, 4));
const fill = (s: string, vars: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (_, k) => String(vars[k] ?? ''));

// 지도 데이터는 한 번만 받아 세 장면이 함께 쓴다.
let loading: Promise<Model> | null = null;
function loadModel(): Promise<Model> {
  return (loading ??= fetch('/map/map.json').then((r) => r.json()).then((raw: RawMap) => {
    const nodes: Node[] = raw.nodes.map(([slug, prefix, name, , deg, x, y]) => ({ slug, prefix, name, deg, x, y, delay: 0, near: [] }));
    const rel = raw.rel.map(([a, c]) => [a, c] as [number, number]);
    for (const [a, c] of rel) { nodes[a].near.push(c); nodes[c].near.push(a); }
    const xs = nodes.map((n) => n.x), ys = nodes.map((n) => n.y);
    const bounds = { x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) };
    const cx = (bounds.x0 + bounds.x1) / 2, cy = (bounds.y0 + bounds.y1) / 2, far = Math.hypot(bounds.x1 - cx, bounds.y1 - cy);
    // 가운데에 가까운 점부터 퍼진다.
    for (const n of nodes) n.delay = 0.15 + (Math.hypot(n.x - cx, n.y - cy) / far) * 0.9;
    const byDeg = nodes.map((_, i) => i).sort((a, c) => nodes[c].deg - nodes[a].deg);
    // 연결이 가장 많은 점들의 무게중심이 무리의 자리다. 그 안에서 이름이 알려진 하나를 고른다.
    const top = byDeg.slice(0, 5);
    const hub = { x: top.reduce((a, i) => a + nodes[i].x, 0) / top.length, y: top.reduce((a, i) => a + nodes[i].y, 0) / top.length };
    const bfo = nodes.findIndex((n) => n.prefix === 'BFO');
    return { nodes, rel, labelled: byDeg.slice(0, 260), bounds, hub, pick: bfo >= 0 ? bfo : top[0], hubs: top.slice(0, 3).map((i) => nodes[i].prefix) };
  }).catch((e) => { loading = null; throw e; }));
}

// 장면 하나의 지도. view가 카메라의 자리와 배율을 정한다.
function Scene({ view, locale, linksText, enter = false }: { view: View; locale: string; linksText: string; enter?: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const tip = useRef<HTMLDivElement>(null);
  const router = useRouter();

  useEffect(() => {
    const cv = canvas.current;
    const ctx = cv?.getContext('2d');
    if (!cv || !ctx) return;
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let model: Model | null = null, W = 0, H = 0, raf = 0, alive = true, visible = false, started = 0, focus = -1;
    let ox = new Float32Array(0), oy = new Float32Array(0), vx = new Float32Array(0), vy = new Float32Array(0), sx = new Float32Array(0), sy = new Float32Array(0), al = new Float32Array(0);
    const mouse = { x: -9999, y: -9999, on: false };

    const size = () => {
      const r = cv.getBoundingClientRect(), dpr = Math.min(2, window.devicePixelRatio || 1);
      W = r.width; H = r.height;
      cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    // 넓은 화면에서는 지도를 오른쪽에 두고 글을 왼쪽 아래에 놓는다. 좁은 화면에서는 지도를 위쪽 가운데에 둔다.
    const camera = (m: Model) => {
      const wide = W >= 860, fit = Math.min(W / (m.bounds.x1 - m.bounds.x0), H / (m.bounds.y1 - m.bounds.y0));
      if (view === 'hub') return { x: m.hub.x, y: m.hub.y, s: fit * (wide ? 6.5 : 5), ax: wide ? 0.66 : 0.5, ay: wide ? 0.46 : 0.34, fit };
      if (view === 'one') return { x: m.nodes[m.pick].x, y: m.nodes[m.pick].y, s: fit * (wide ? 15 : 11), ax: wide ? 0.68 : 0.5, ay: wide ? 0.44 : 0.32, fit };
      return { x: (m.bounds.x0 + m.bounds.x1) / 2, y: (m.bounds.y0 + m.bounds.y1) / 2, s: fit * (wide ? 1.5 : 1.25), ax: wide ? 0.62 : 0.5, ay: wide ? 0.46 : 0.36, fit };
    };

    const draw = (now: number) => {
      raf = 0;
      if (!alive || !visible || !model) return;
      raf = requestAnimationFrame(draw);
      const { nodes, rel, labelled } = model, cam = camera(model);
      const zoom = cam.s / cam.fit, t = (now - started) / 1000, cx = W * cam.ax, cy = H * cam.ay, pinned = view === 'one' ? model.pick : -1;
      const moving = !still;

      ctx.clearRect(0, 0, W, H);
      // 점의 화면 자리: 카메라, 들어오는 장면, 커서에 밀린 만큼, 느린 흔들림.
      let best = -1, bestD = 22 * 22;
      for (let i = 0; i < nodes.length; i++) {
        const n = nodes[i], e = enter && moving ? ease((t - n.delay) / 1.5) : 1;
        let x = (n.x - cam.x) * cam.s * e + cx, y = (n.y - cam.y) * cam.s * e + cy;
        if (moving) {
          if (mouse.on) {
            const dx = x + ox[i] - mouse.x, dy = y + oy[i] - mouse.y, d2 = dx * dx + dy * dy, R = 150;
            if (d2 < R * R && d2 > 0.01) { const d = Math.sqrt(d2), push = Math.pow(1 - d / R, 2) * 2.2; vx[i] += (dx / d) * push; vy[i] += (dy / d) * push; }
          }
          vx[i] += -ox[i] * 0.07; vy[i] += -oy[i] * 0.07; vx[i] *= 0.8; vy[i] *= 0.8; ox[i] += vx[i]; oy[i] += vy[i];
          x += ox[i] + Math.sin(t * 0.55 + i * 1.7) * 1.1; y += oy[i] + Math.cos(t * 0.45 + i * 2.3) * 1.1;
        }
        sx[i] = x; sy[i] = y; al[i] = e;
        if (mouse.on && e > 0.9) { const dx = x - mouse.x, dy = y - mouse.y, d2 = dx * dx + dy * dy; if (d2 < bestD) { bestD = d2; best = i; } }
      }
      focus = best >= 0 ? best : pinned;

      // 선: 한 번에 그린다. 확대한 장면일수록 조금 진하다.
      const linesIn = enter && moving ? Math.min(1, Math.max(0, (t - 1.1) / 1.2)) : 1;
      ctx.lineWidth = 0.6;
      ctx.strokeStyle = `rgba(255,255,255,${(0.05 + Math.min(0.07, (zoom - 1) * 0.012)) * linesIn})`;
      ctx.beginPath();
      // 확대한 장면에서는 화면 밖 멀리까지 뻗는 긴 선이 수천 개라 느려진다. 양쪽 끝이 화면 가까이에 있는 선만 그린다.
      // (고른 점의 선은 아래에서 따로, 끝까지 그린다.)
      const inside = (i: number) => sx[i] > -400 && sx[i] < W + 400 && sy[i] > -400 && sy[i] < H + 400;
      for (const [a, c] of rel) {
        if (zoom > 3 ? !(inside(a) && inside(c)) : (sx[a] < 0 && sx[c] < 0) || (sx[a] > W && sx[c] > W) || (sy[a] < 0 && sy[c] < 0) || (sy[a] > H && sy[c] > H)) continue;
        ctx.moveTo(sx[a], sy[a]); ctx.lineTo(sx[c], sy[c]);
      }
      ctx.stroke();
      // 고른 점의 선과 이웃
      const lit = new Set<number>();
      if (focus >= 0) {
        ctx.strokeStyle = `rgba(${ACCENT},0.55)`; ctx.lineWidth = 1;
        ctx.beginPath();
        for (const j of nodes[focus].near) { lit.add(j); ctx.moveTo(sx[focus], sy[focus]); ctx.lineTo(sx[j], sy[j]); }
        ctx.stroke();
      }
      // 점: 연결이 많을수록 크고 밝다. 색은 고른 점과 이웃에만 쓴다.
      const grow = Math.pow(Math.max(1, zoom), 0.42);
      for (let i = 0; i < nodes.length; i++) {
        const x = sx[i], y = sy[i];
        if (x < -20 || x > W + 20 || y < -20 || y > H + 20) continue;
        const n = nodes[i], r = (0.7 + Math.sqrt(n.deg) * 0.34) * grow, hot = i === focus, warm = lit.has(i);
        if (n.deg > 60 || hot) { ctx.fillStyle = hot ? `rgba(${ACCENT},0.16)` : `rgba(255,255,255,${0.05 * al[i]})`; ctx.beginPath(); ctx.arc(x, y, r * 2.6, 0, 6.2832); ctx.fill(); }
        ctx.fillStyle = hot ? `rgb(${ACCENT})` : warm ? 'rgba(150,200,255,0.95)' : `rgba(255,255,255,${(0.28 + Math.min(0.62, n.deg / 46)) * al[i]})`;
        ctx.beginPath(); ctx.arc(x, y, hot ? r + 1.5 : r, 0, 6.2832); ctx.fill();
      }
      // 이름표: 화면에서 충분히 큰 점만. 확대한 장면일수록 더 많이 나온다.
      ctx.font = '500 10.5px ui-monospace, "IBM Plex Mono", Menlo, monospace'; ctx.textBaseline = 'middle';
      for (const i of labelled) {
        const n = nodes[i], r = (0.7 + Math.sqrt(n.deg) * 0.34) * grow;
        if (al[i] < 0.95 || sx[i] < 0 || sx[i] > W || sy[i] < 0 || sy[i] > H) continue;
        if (!(r > 5.2 || i === focus || (lit.has(i) && (zoom > 7 || n.deg > 30)))) continue;
        ctx.fillStyle = i === focus ? '#fff' : lit.has(i) ? 'rgba(190,220,255,0.9)' : `rgba(255,255,255,${Math.min(0.62, 0.2 + r * 0.045)})`;
        ctx.fillText(n.prefix, sx[i] + r + 5, sy[i]);
      }
      // 커서 아래의 점 이름
      const tp = tip.current;
      if (tp) {
        if (best >= 0) {
          const strong = document.createElement('strong');
          strong.textContent = nodes[best].name;
          tp.replaceChildren(strong, ` · ${fill(linksText, { n: nodes[best].deg })}`);
          tp.style.transform = `translate(${Math.max(8, Math.min(W - 280, sx[best] + 14))}px, ${sy[best] + 16}px)`; tp.style.opacity = '1';
        } else tp.style.opacity = '0';
      }
      cv.style.cursor = best >= 0 ? 'pointer' : 'default';
    };
    const run = () => { if (!raf && alive && visible && model) raf = requestAnimationFrame(draw); };

    const move = (e: PointerEvent) => { const r = cv.getBoundingClientRect(); mouse.x = e.clientX - r.left; mouse.y = e.clientY - r.top; mouse.on = e.pointerType !== 'touch'; };
    const leave = () => { mouse.on = false; };
    const click = () => { if (model && focus >= 0 && mouse.on) router.push(`/${locale}/ontologies/${model.nodes[focus].slug}`); };
    const ro = new ResizeObserver(size);
    ro.observe(cv);
    // 화면에 보일 때만 그린다.
    // 맞닿은 이웃 장면까지 그리지 않도록, 실제로 조금이라도 보일 때만 그린다.
    const io = new IntersectionObserver(([entry]) => { visible = entry.intersectionRatio > 0.02; run(); }, { threshold: [0, 0.02, 0.05] });
    io.observe(cv);
    cv.addEventListener('pointermove', move); cv.addEventListener('pointerleave', leave); cv.addEventListener('click', click);

    loadModel().then((m) => {
      if (!alive) return;
      model = m;
      const n = m.nodes.length;
      ox = new Float32Array(n); oy = new Float32Array(n); vx = new Float32Array(n); vy = new Float32Array(n); sx = new Float32Array(n); sy = new Float32Array(n); al = new Float32Array(n);
      size();
      started = performance.now();
      run();
    }).catch(() => { /* 지도를 받지 못해도 글과 검색은 그대로 쓸 수 있다. */ });

    return () => { alive = false; cancelAnimationFrame(raf); ro.disconnect(); io.disconnect(); cv.removeEventListener('pointermove', move); cv.removeEventListener('pointerleave', leave); cv.removeEventListener('click', click); };
  }, [view, locale, linksText, enter, router]);

  return (
    <>
      <canvas ref={canvas} className="lm-canvas" aria-hidden="true" />
      <div className="lm-shade" aria-hidden="true" />
      <div ref={tip} className="lm-tip" aria-hidden="true" />
    </>
  );
}

export default function LivingMap({ locale, text }: { locale: string; text: LivingMapText }) {
  const [model, setModel] = useState<Model | null>(null);
  useEffect(() => { let on = true; loadModel().then((m) => { if (on) setModel(m); }).catch(() => {}); return () => { on = false; }; }, []);
  const one = model?.nodes[model.pick];
  const vars = { count: model ? model.nodes.length.toLocaleString(locale) : '2,600+', hubs: model ? model.hubs.join(', ') : 'BFO, RO, IAO', prefix: one?.prefix ?? 'BFO', deg: one?.deg ?? '' };
  const views: View[] = ['whole', 'hub', 'one'];

  return (
    <div className="lm">
      {text.beats.map((b, i) => {
        const H = i === 0 ? 'h1' : 'h2';
        return (
          <section key={i} className="lm-scene" data-view={views[i]}>
            <Scene view={views[i]} locale={locale} linksText={text.links} enter={i === 0} />
            <div className="lm-copy wrap">
              <p className="lm-eyebrow">{b.eyebrow}</p>
              <H className="lm-title">{b.title.map((line, j) => <span key={j}>{fill(line, vars)}</span>)}</H>
              <p className="lm-body">{fill(b.body, vars)}</p>
              {i === 0 && (
                <form className="lm-search" action={`/${locale}/ontologies`} role="search">
                  <label className="sr-only" htmlFor="lm-q">{text.searchLabel}</label>
                  <input id="lm-q" name="q" type="search" placeholder={text.search} autoComplete="off" />
                  <button type="submit">{text.go}<span aria-hidden="true">→</span></button>
                </form>
              )}
              {i === 2 && one && (
                <p className="lm-actions">
                  <Link className="lm-btn primary" href={`/${locale}/ontologies/${one.slug}`}>{fill(text.openOne, vars)}<span aria-hidden="true">→</span></Link>
                  <Link className="lm-btn" href={`/${locale}/map`}>{text.openMap}</Link>
                </p>
              )}
            </div>
            {i === 0 && <p className="lm-scroll wrap" aria-hidden="true"><span>{text.scroll}<b>↓</b></span></p>}
          </section>
        );
      })}
    </div>
  );
}
