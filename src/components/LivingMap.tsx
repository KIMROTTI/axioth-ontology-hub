'use client';
// 브랜딩 시안 "살아 있는 지도": 홈 첫 화면을 온톨로지 지도 하나로 채운다.
// 점 하나가 온톨로지, 선 하나가 재사용 관계다(지금 홈과 같은 /map/map.json). 꾸민 그림이 아니라 실제 데이터다.
//   - 들어올 때 한 번: 점들이 가운데에서 제자리로 퍼진다.
//   - 커서: 가까운 점들이 밀려났다 돌아오고, 가장 가까운 점과 그 이웃이 밝아진다. 누르면 그 온톨로지가 열린다.
//   - 스크롤: 전체 지도 → 연결이 가장 많은 무리 → 온톨로지 하나로 들어간다. 화면은 붙어 있고 카메라만 움직인다.
// 움직임을 줄이도록 설정한 기기에서는 퍼지는 장면과 흔들림을 빼고, 카메라는 바로 옮긴다.
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';

type RawMap = { nodes: [string, string, string, number, number, number, number, number, number][]; rel: [number, number, number][] };
type Node = { slug: string; prefix: string; name: string; deg: number; x: number; y: number; ox: number; oy: number; vx: number; vy: number; delay: number; near: number[] };
type Copy = { eyebrow: string; title: string[]; body: string }[];
export type LivingMapText = {
  beats: Copy; search: string; searchLabel: string; go: string; scroll: string; openOne: string; openMap: string; links: string;
};

const ACCENT = '50, 145, 255';
const ease = (t: number) => (t <= 0 ? 0 : t >= 1 ? 1 : 1 - Math.pow(1 - t, 4));
const smooth = (t: number) => { const x = Math.min(1, Math.max(0, t)); return x * x * (3 - 2 * x); };
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const fill = (s: string, vars: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (_, k) => String(vars[k] ?? ''));

export default function LivingMap({ locale, text }: { locale: string; text: LivingMapText }) {
  const stage = useRef<HTMLDivElement>(null);
  const track = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const tip = useRef<HTMLDivElement>(null);
  const [beat, setBeat] = useState(0);
  const [featured, setFeatured] = useState<{ slug: string; prefix: string; name: string; deg: number; hubs: string[]; count: number } | null>(null);
  const router = useRouter();

  useEffect(() => {
    const cv = canvas.current, st = stage.current, tr = track.current;
    if (!cv || !st || !tr) return;
    const ctx = cv.getContext('2d');
    if (!ctx) return;
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let nodes: Node[] = [], rel: [number, number][] = [], labelled: number[] = [];
    let W = 0, H = 0, dpr = 1, raf = 0, alive = true, started = 0, focus = -1, pinned = -1, lastBeat = 0;
    let bounds = { x0: 0, x1: 1, y0: 0, y1: 1 }, hub = { x: 0, y: 0 }, one = { x: 0, y: 0 };
    const cam = { x: 0, y: 0, s: 1, ax: 0.5, ay: 0.5 }, mouse = { x: -9999, y: -9999, on: false };

    const size = () => {
      const r = st.getBoundingClientRect();
      W = r.width; H = r.height; dpr = Math.min(2, window.devicePixelRatio || 1);
      cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    // 스크롤 진행에 따른 카메라: 전체 → 무리 → 하나. 좁은 화면에서는 지도를 위쪽 가운데에 둔다.
    const target = (p: number) => {
      const wide = W >= 860;
      const fit = Math.min(W / (bounds.x1 - bounds.x0), H / (bounds.y1 - bounds.y0));
      const k = [
        { x: (bounds.x0 + bounds.x1) / 2, y: (bounds.y0 + bounds.y1) / 2, s: fit * (wide ? 1.5 : 1.25), ax: wide ? 0.62 : 0.5, ay: wide ? 0.46 : 0.36 },
        { x: hub.x, y: hub.y, s: fit * (wide ? 6.5 : 5), ax: wide ? 0.66 : 0.5, ay: wide ? 0.46 : 0.34 },
        { x: one.x, y: one.y, s: fit * (wide ? 15 : 11), ax: wide ? 0.68 : 0.5, ay: wide ? 0.44 : 0.32 },
      ];
      const seg = p < 0.5 ? 0 : 1, t = smooth(seg === 0 ? p / 0.5 : (p - 0.5) / 0.42);
      const a = k[seg], b = k[seg + 1];
      // 배율은 곱으로 이어야 확대 속도가 고르게 느껴진다.
      return { x: mix(a.x, b.x, t), y: mix(a.y, b.y, t), s: a.s * Math.pow(b.s / a.s, t), ax: mix(a.ax, b.ax, t), ay: mix(a.ay, b.ay, t), fit };
    };
    const progress = () => {
      const r = tr.getBoundingClientRect(), span = r.height - window.innerHeight;
      return span <= 0 ? 0 : Math.min(1, Math.max(0, -r.top / span));
    };

    const draw = (now: number) => {
      if (!alive) return;
      raf = requestAnimationFrame(draw);
      const p = progress(), to = target(p);
      const b = p < 0.24 ? 0 : p < 0.7 ? 1 : 2;
      if (b !== lastBeat) { lastBeat = b; setBeat(b); }
      const f = still ? 1 : 0.085;
      cam.x = mix(cam.x, to.x, f); cam.y = mix(cam.y, to.y, f); cam.ax = mix(cam.ax, to.ax, f); cam.ay = mix(cam.ay, to.ay, f);
      cam.s = still ? to.s : cam.s * Math.pow(to.s / cam.s, f);
      const zoom = cam.s / to.fit, t = (now - started) / 1000, ox = W * cam.ax, oy = H * cam.ay;
      pinned = b === 2 ? nodes.findIndex((n) => n.slug === (featuredRef.current || '')) : -1;

      ctx.clearRect(0, 0, W, H);
      // 점의 화면 자리: 카메라, 들어오는 장면, 커서에 밀린 만큼, 느린 흔들림.
      const sx = new Float32Array(nodes.length), sy = new Float32Array(nodes.length), al = new Float32Array(nodes.length);
      let best = -1, bestD = 22 * 22;
      for (let i = 0; i < nodes.length; i++) {
        const n = nodes[i];
        const e = still ? 1 : ease((t - n.delay) / 1.5);
        let x = (n.x - cam.x) * cam.s * e + ox, y = (n.y - cam.y) * cam.s * e + oy;
        if (!still) {
          if (mouse.on) {
            const dx = x + n.ox - mouse.x, dy = y + n.oy - mouse.y, d2 = dx * dx + dy * dy, R = 150;
            if (d2 < R * R && d2 > 0.01) { const d = Math.sqrt(d2), push = Math.pow(1 - d / R, 2) * 2.2; n.vx += (dx / d) * push; n.vy += (dy / d) * push; }
          }
          n.vx += -n.ox * 0.07; n.vy += -n.oy * 0.07; n.vx *= 0.8; n.vy *= 0.8; n.ox += n.vx; n.oy += n.vy;
          x += n.ox + Math.sin(t * 0.55 + i * 1.7) * 1.1; y += n.oy + Math.cos(t * 0.45 + i * 2.3) * 1.1;
        }
        sx[i] = x; sy[i] = y; al[i] = e;
        if (mouse.on && e > 0.9) { const dx = x - mouse.x, dy = y - mouse.y, d2 = dx * dx + dy * dy; if (d2 < bestD) { bestD = d2; best = i; } }
      }
      focus = best >= 0 ? best : pinned;

      // 선: 한 번에 그린다. 확대할수록 조금 진해진다.
      const linesIn = still ? 1 : Math.min(1, Math.max(0, (t - 1.1) / 1.2));
      ctx.lineWidth = 0.6;
      ctx.strokeStyle = `rgba(255,255,255,${(0.05 + Math.min(0.07, (zoom - 1) * 0.012)) * linesIn})`;
      ctx.beginPath();
      for (const [a, c] of rel) {
        if ((sx[a] < 0 && sx[c] < 0) || (sx[a] > W && sx[c] > W) || (sy[a] < 0 && sy[c] < 0) || (sy[a] > H && sy[c] > H)) continue;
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
        ctx.fillStyle = hot ? `rgb(${ACCENT})` : warm ? `rgba(150,200,255,0.95)` : `rgba(255,255,255,${(0.28 + Math.min(0.62, n.deg / 46)) * al[i]})`;
        ctx.beginPath(); ctx.arc(x, y, hot ? r + 1.5 : r, 0, 6.2832); ctx.fill();
      }
      // 이름표: 화면에서 충분히 큰 점만. 확대할수록 더 많이 나온다.
      ctx.font = '500 10.5px ui-monospace, "IBM Plex Mono", Menlo, monospace'; ctx.textBaseline = 'middle';
      const showAll = zoom > 7;
      for (const i of labelled) {
        const n = nodes[i], r = (0.7 + Math.sqrt(n.deg) * 0.34) * grow;
        if (al[i] < 0.95 || sx[i] < 0 || sx[i] > W || sy[i] < 0 || sy[i] > H) continue;
        if (!(r > 5.2 || i === focus || (lit.has(i) && (showAll || n.deg > 30)))) continue;
        ctx.fillStyle = i === focus ? '#fff' : lit.has(i) ? 'rgba(190,220,255,0.9)' : `rgba(255,255,255,${Math.min(0.62, 0.2 + r * 0.045)})`;
        ctx.fillText(n.prefix, sx[i] + r + 5, sy[i]);
      }
      // 커서 아래의 점 이름
      const tp = tip.current;
      if (tp) {
        if (best >= 0) {
          const n = nodes[best];
          tp.textContent = ''; const strong = document.createElement('strong'); strong.textContent = n.name; tp.append(strong, ` · ${fill(text.links, { n: n.deg })}`);
          tp.style.transform = `translate(${Math.min(W - 280, sx[best] + 14)}px, ${sy[best] + 16}px)`; tp.style.opacity = '1';
        } else tp.style.opacity = '0';
      }
      cv.style.cursor = best >= 0 ? 'pointer' : 'default';
    };

    const featuredRef = { current: '' as string };
    const move = (e: PointerEvent) => { const r = cv.getBoundingClientRect(); mouse.x = e.clientX - r.left; mouse.y = e.clientY - r.top; mouse.on = e.pointerType !== 'touch'; };
    const leave = () => { mouse.on = false; };
    const click = () => { if (focus >= 0 && mouse.on && focus !== pinned) router.push(`/${locale}/ontologies/${nodes[focus].slug}`); };

    fetch('/map/map.json').then((r) => r.json()).then((raw: RawMap) => {
      if (!alive) return;
      nodes = raw.nodes.map(([slug, prefix, name, , deg, x, y]) => ({ slug, prefix, name, deg, x, y, ox: 0, oy: 0, vx: 0, vy: 0, delay: 0, near: [] }));
      rel = raw.rel.map(([a, c]) => [a, c]);
      for (const [a, c] of rel) { nodes[a].near.push(c); nodes[c].near.push(a); }
      const xs = nodes.map((n) => n.x), ys = nodes.map((n) => n.y);
      bounds = { x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) };
      const cx = (bounds.x0 + bounds.x1) / 2, cy = (bounds.y0 + bounds.y1) / 2, far = Math.hypot(bounds.x1 - cx, bounds.y1 - cy);
      // 가운데에 가까운 점부터 퍼진다.
      for (const n of nodes) n.delay = 0.15 + (Math.hypot(n.x - cx, n.y - cy) / far) * 0.9;
      const byDeg = nodes.map((_, i) => i).sort((a, c) => nodes[c].deg - nodes[a].deg);
      labelled = byDeg.slice(0, 260);
      // 연결이 가장 많은 점들의 무게중심이 무리의 자리다. 그 안에서 이름이 알려진 하나를 고른다.
      const top = byDeg.slice(0, 5).map((i) => nodes[i]);
      hub = { x: top.reduce((a, n) => a + n.x, 0) / top.length, y: top.reduce((a, n) => a + n.y, 0) / top.length };
      const pick = nodes.find((n) => n.prefix === 'BFO') || top[0];
      one = { x: pick.x, y: pick.y };
      featuredRef.current = pick.slug;
      setFeatured({ slug: pick.slug, prefix: pick.prefix, name: pick.name, deg: pick.deg, hubs: top.slice(0, 3).map((n) => n.prefix), count: nodes.length });
      size();
      Object.assign(cam, target(progress()));
      started = performance.now();
      raf = requestAnimationFrame(draw);
    }).catch(() => { /* 지도를 받지 못해도 글과 검색은 그대로 쓸 수 있다. */ });

    const ro = new ResizeObserver(size);
    ro.observe(st);
    cv.addEventListener('pointermove', move); cv.addEventListener('pointerleave', leave); cv.addEventListener('click', click);
    return () => { alive = false; cancelAnimationFrame(raf); ro.disconnect(); cv.removeEventListener('pointermove', move); cv.removeEventListener('pointerleave', leave); cv.removeEventListener('click', click); };
  }, [locale, router, text.links]);

  const vars = { count: featured ? featured.count.toLocaleString(locale) : '2,600+', hubs: featured ? featured.hubs.join(', ') : 'BFO, RO, IAO', name: featured?.name ?? '', prefix: featured?.prefix ?? '', deg: featured?.deg ?? '' };
  return (
    <div className="lm" ref={track}>
      <div className="lm-stage" ref={stage} data-beat={beat}>
        <canvas ref={canvas} className="lm-canvas" aria-hidden="true" />
        <div className="lm-shade" aria-hidden="true" />
        <div ref={tip} className="lm-tip" aria-hidden="true" />
        <div className="lm-copy wrap">
          {text.beats.map((b, i) => {
            const H = i === 0 ? 'h1' : 'h2';
            return (
              <div key={i} className="lm-beat" data-on={beat === i} aria-hidden={beat !== i && i !== 0 ? true : undefined}>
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
                {i === 2 && featured && (
                  <p className="lm-actions">
                    <Link className="lm-btn primary" href={`/${locale}/ontologies/${featured.slug}`} tabIndex={beat === 2 ? 0 : -1}>{fill(text.openOne, vars)}<span aria-hidden="true">→</span></Link>
                    <Link className="lm-btn" href={`/${locale}/map`} tabIndex={beat === 2 ? 0 : -1}>{text.openMap}</Link>
                  </p>
                )}
              </div>
            );
          })}
        </div>
        <div className="lm-foot wrap" aria-hidden="true">
          <span className="lm-steps">{[0, 1, 2].map((i) => <i key={i} data-on={beat === i} />)}</span>
          <span className="lm-scroll" data-hide={beat === 2}>{text.scroll}<b>↓</b></span>
        </div>
      </div>
    </div>
  );
}
