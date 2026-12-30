'use client';
// Chainsight: 공급망 리스크 관제 화면. 계산은 빌드할 때 SPARQL과 SHACL로 돌려 둔 결과(content/sim/scm-results.json)를 읽고, 화면은 지도, 부품 구성, 네트워크, 재고 소진 곡선으로 보여 준다.
import { useMemo, useState } from 'react';
import AppShell, { type NavGroup } from './AppShell';
import { useHashPage } from './CaseModal';
import { TEXT } from '../../content/demos/scm';
import land from '../../content/sim/asia-land.json';
import results from '../../content/sim/scm-results.json';
import { applyAll, BORROWED, EVENTS, MODEL, ONTOLOGY, REGIONS, summarize, type Candidate, type EventId, type Row } from '@/lib/scm-model';

type Slim = { total: number; byProduct: { product: string; pl: string; loss: number; lossDays: number; stockout: number; c: string; cl: string }[]; first: { c: string; cl: string; pl: string; cover: number } | null };
type Ev = { base: { severity: number }; ms: number; regions: { id: string; label: string }[]; sites: { id: string; label: string; region: string }[]; components: string[]; rows: Row[]; summary: Slim; queries: Record<string, string>; grid: Record<string, Slim>; candidates: Candidate[]; signed: Record<string, { verdict: Candidate['verdict']; reasons: string[] }> };
const R = results as unknown as { computed: string; engine: string; triples: number; own: number; counts: { type: string; n: number }[]; usage: { prop: string; n: number }[]; grid: { severity: number[]; buffer: number[]; logistics: number[] }; recovery: number[]; shapes: string; events: Record<string, Ev>; sizes: { suppliers: number; sites: number; components: number; products: number } };

const NAV = ['situation', 'impact', 'network', 'simulate', 'respond', 'audit', 'ontology', 'rules'] as const;
const fill = (s: string, v: Record<string, string | number | undefined>) => Object.entries(v).reduce((a, [k, x]) => a.replaceAll(`{${k}}`, String(x ?? '')), s);
const money = (m: number) => (m >= 1000 ? `$${(m / 1000).toFixed(2)}B` : `$${m.toFixed(m < 10 ? 1 : 0)}M`);
const usd = (v: number) => (v >= 1e6 ? `$${(v / 1e6).toFixed(1)}M` : v ? `$${Math.round(v / 1000)}K` : '$0');
const d1 = (v: number) => (Math.round(v * 10) / 10).toFixed(1);
const SITE = new Map(MODEL.sites.map((s) => [s.id, s]));
const COMP = new Map(MODEL.components.map((c) => [c.id, c]));
const REGION = new Map(REGIONS.map((r) => [r.id, r]));
const [W, E, S, N] = (land as { bbox: number[] }).bbox;
// 지도에서 이름표를 놓는 쪽(겹치지 않게).
const LABEL: Record<string, 'l' | 'b'> = { 'CN-SZ': 'l', 'TW-TNN': 'b', 'VN-BN': 'l' };
const HUES = ['#ea580c', '#0369a1', '#7c3aed', '#059669', '#be123c'];

export default function ScmApp({ locale }: { locale: string }) {
  const lang = locale === 'ko' ? 'ko' : 'en';
  const T = TEXT[lang] as Record<string, string>;
  const [page] = useHashPage(NAV);
  const [event, setEventId] = useState<EventId>('EVT-TW-EQ');
  const ev = R.events[event];
  const meta = EVENTS.find((e) => e.id === event)!;
  const [sim, setSim] = useState({ severity: meta.severity as number, buffer: 0, logistics: 4 });
  const [done, setDone] = useState<{ c: Candidate; by: string }[]>([]);
  const [signed, setSigned] = useState<Set<string>>(new Set());
  const [selC, setSelC] = useState<string | null>(null);
  const [selRegion, setSelRegion] = useState<string | null>(null);
  const [selR, setSelR] = useState<string | null>(null);
  const [product, setProduct] = useState(MODEL.products[0].id);
  const [tab, setTab] = useState('hop5');
  const [filter, setFilter] = useState<'all' | Candidate['verdict']>('all');
  const setEvent = (id: EventId) => { setEventId(id); setSim({ severity: EVENTS.find((e) => e.id === id)!.severity, buffer: 0, logistics: 4 }); setDone([]); setSigned(new Set()); setSelC(null); setSelRegion(null); setSelR(null); };

  // 실행한 대응을 반영한 지금의 수치(기본 조건에서).
  const rows = useMemo(() => ev.rows.map(applyAll(done.map((d) => d.c))), [ev, done]);
  const now = useMemo(() => summarize(rows), [rows]);
  const cands = useMemo(() => ev.candidates.map((c) => (signed.has(c.id) && ev.signed[c.id] ? { ...c, ...ev.signed[c.id] } : c)), [ev, signed]);
  const counts = { allowed: cands.filter((c) => c.verdict === 'allowed').length, approval: cands.filter((c) => c.verdict === 'approval').length, blocked: cands.filter((c) => c.verdict === 'blocked').length };
  const isDone = (c: Candidate) => done.some((d) => d.c.id === c.id);
  const affectedRegions = new Set(ev.regions.map((r) => r.id));
  const affectedSites = new Set(ev.sites.map((s) => s.id));
  const rowOf = (c: string) => rows.filter((r) => r.c === c).sort((a, b) => b.loss - a.loss)[0];
  const status = (c: string) => { const r = rowOf(c); return !r ? 'ok' : r.lossDays > 0 ? 'stop' : 'risk'; };
  const outage = ev.rows[0]?.outage ?? 0;

  const nav: NavGroup[] = [
    { title: T.g_ops, items: [{ id: 'situation', label: T.nav_situation, icon: 'globe' }, { id: 'impact', label: T.nav_impact, icon: 'tree' }, { id: 'network', label: T.nav_network, icon: 'link' }, { id: 'simulate', label: T.nav_simulate, icon: 'chart' }, { id: 'respond', label: T.nav_respond, icon: 'check', count: counts.allowed + counts.approval - done.length }, { id: 'audit', label: T.nav_audit, icon: 'list' }] },
    { title: T.g_model, items: [{ id: 'ontology', label: T.nav_ontology, icon: 'book' }, { id: 'rules', label: T.nav_rules, icon: 'code' }] },
  ];
  const EventPick = () => <select className="ak-input" value={event} aria-label={T.event} onChange={(e) => setEvent(e.target.value as EventId)}>{EVENTS.map((e) => <option key={e.id} value={e.id}>{T[`e_${e.kind}`]}</option>)}</select>;
  const Kpis = ({ x, was }: { x: { total: number; byProduct: unknown[]; first: Slim['first'] }; was?: number }) => (
    <dl className="ak-kpis sc-kpis">
      <div className={x.first ? 'red' : 'green'}><dt>{T.k_stockout}</dt><dd>{x.first ? fill(T.k_in, { n: d1(x.first.cover) }) : '—'}<small>{x.first ? x.first.cl : T.k_stockout_none}</small></dd></div>
      <div className={x.total ? 'red' : 'green'}><dt>{T.k_loss}</dt><dd>{money(x.total)}{was != null && was !== x.total && <small>{money(was)} → {fill(T.k_after, { n: done.length })}</small>}</dd></div>
      <div><dt>{T.k_products}</dt><dd>{x.byProduct.length}<small className="in"> / {MODEL.products.length}</small></dd></div>
      <div><dt>{T.k_sites}</dt><dd>{ev.sites.length}<small className="in"> / {MODEL.sites.length}</small></dd></div>
    </dl>
  );
  const Status = ({ s }: { s: string }) => <span className={`ak-tag ${s === 'stop' ? 'red' : s === 'risk' ? 'amber' : ''}`}>{T[`st_${s}`]}</span>;
  const detail = (c: Candidate) => c.kind === 'SwitchSupplier' || c.kind === 'QualificationWaiver' ? fill(T.d_switch, { a: c.targetLabel, b: c.lead, c: T[`q_${c.qual}`] }) : c.kind === 'SpotBuy' ? fill(T.d_days, { a: c.days }) : c.kind === 'AirFreight' ? fill(T.d_air, { a: c.days }) : c.kind === 'Reallocate' ? fill(T.d_donor, { a: c.donor, b: c.days, c: c.donorAfter }) : T.d_prio;

  // ── 지도 ──
  function activate(e: React.KeyboardEvent<SVGGElement>) {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      e.currentTarget.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    }
  }
  const renderMap = () => {
    const per = REGIONS.map((r) => ({ r, n: MODEL.sites.filter((s) => s.region === r.id).length, hit: affectedRegions.has(r.id), on: r.lon >= W && r.lon <= E && r.lat >= S && r.lat <= N }));
    const kx = Math.cos((22 * Math.PI) / 180); // 위도 22도쯤에서 가로를 줄여 모양을 맞춘다
    return (
      <div className="sc-map">
        <svg viewBox={`${W * kx} ${-N} ${(E - W) * kx} ${N - S}`} role="group" aria-label={T.map}>
          <path d={(land as { d: string }).d} transform={`scale(${kx} 1)`} className="land" />
          {per.filter((x) => x.on).map(({ r, n, hit }) => {
            const x = r.lon * kx, y = -r.lat, rad = 0.5 + Math.sqrt(n) * 0.17;
            const side = LABEL[r.id] || 'r';
            return (
              <g key={r.id} role="button" aria-label={r.name} tabIndex={0} aria-pressed={selRegion === r.id}
                onKeyDown={activate} className={`pin${hit ? ' hit' : ''}${selRegion === r.id ? ' sel' : ''}`} onClick={() => setSelRegion(r.id)}>
                {hit && <circle cx={x} cy={y} r={rad + 1.6} className="ring" />}
                <circle cx={x} cy={y} r={rad} className="dot" />
                <text x={x} y={y + 0.32} textAnchor="middle" className="n">{n}</text>
                <text x={side === 'l' ? x - rad - 0.4 : side === 'b' ? x : x + rad + 0.4} y={side === 'b' ? y + rad + 1.2 : y + 0.35} textAnchor={side === 'l' ? 'end' : side === 'b' ? 'middle' : 'start'} className="lbl">{r.name.split(',')[0]}</text>
                <title>{`${r.name}: ${n}`}</title>
              </g>
            );
          })}
        </svg>
        <p className="sc-off">{T.offmap}: {per.filter((x) => !x.on).map(({ r, n }) => <button key={r.id} type="button" className="ak-tag" aria-pressed={selRegion === r.id} onClick={() => setSelRegion(r.id)}>{r.name} {n}</button>)}</p>
      </div>
    );
  };

  // ── 네트워크 ──
  const renderNetwork = () => {
    const comps = ev.components.filter((c) => !selC || c === selC);
    const sup = MODEL.supplies.filter((s) => s.share > 0 && affectedSites.has(s.site) && comps.includes(s.component));
    const sites = [...new Set(sup.map((s) => s.site))];
    const regs = [...new Set(sites.map((s) => SITE.get(s)!.region))];
    const prods = [...new Set(rows.filter((r) => comps.includes(r.c)).map((r) => r.product))];
    const cols = [regs, sites, comps, prods];
    const Wd = 1000, pad = 26, H = Math.max(140, Math.max(...cols.map((c) => c.length)) * 26 + pad * 2);
    const X = [70, 330, 620, 900];
    const y = (col: number, i: number) => pad + ((H - pad * 2) * (i + 0.5)) / cols[col].length;
    const pos = new globalThis.Map<string, [number, number]>();
    cols.forEach((c, ci) => c.forEach((id, i) => pos.set(`${ci}:${id}`, [X[ci], y(ci, i)])));
    const link = (a: string, b: string, hot: boolean, w: number, key: string) => { const [x1, y1] = pos.get(a)!, [x2, y2] = pos.get(b)!; const m = (x1 + x2) / 2; return <path key={key} d={`M${x1 + 6} ${y1}C${m} ${y1} ${m} ${y2} ${x2 - 6} ${y2}`} className={hot ? 'hot' : undefined} strokeWidth={w} />; };
    const hotC = (c: string) => status(c) === 'stop';
    const label = (ci: number, id: string) => (ci === 0 ? REGION.get(id)!.name.split(',')[0] : ci === 1 ? `${SITE.get(id)!.supplierName} ${id.slice(5)}` : ci === 2 ? COMP.get(id)!.name : MODEL.products.find((p) => p.id === id)!.name);
    return (
      <div className="ak-scroll"><svg className="sc-net" viewBox={`0 0 ${Wd} ${H}`} role="group" aria-label={T.nav_network}>
        {[T.h_region, T.h_site, T.h_component, T.h_product].map((h, i) => <text key={h} x={X[i]} y={12} textAnchor={i === 3 ? 'end' : i === 0 ? 'start' : 'middle'} className="head">{h}</text>)}
        <g className="links">
          {sites.map((s) => link(`0:${SITE.get(s)!.region}`, `1:${s}`, sup.some((x) => x.site === s && hotC(x.component)), 1.2, `rs${s}`))}
          {sup.map((s) => link(`1:${s.site}`, `2:${s.component}`, hotC(s.component), 1 + s.share * 2.5, s.id))}
          {rows.filter((r) => comps.includes(r.c)).map((r) => link(`2:${r.c}`, `3:${r.product}`, r.lossDays > 0, 1.4, r.c + r.product))}
        </g>
        {cols.map((c, ci) => c.map((id) => { const [x, yy] = pos.get(`${ci}:${id}`)!; const hot = ci === 2 ? hotC(id) : ci === 3 ? now.byProduct.some((p) => p.product === id) : ci === 0; return (
          <g key={ci + id} role={ci === 2 ? 'button' : undefined} tabIndex={ci === 2 ? 0 : undefined}
            aria-pressed={ci === 2 ? selC === id : undefined} onKeyDown={ci === 2 ? activate : undefined}
            className={`node${hot ? ' hot' : ''}${ci === 2 ? ' click' : ''}${selC === id ? ' sel' : ''}`} onClick={ci === 2 ? () => setSelC(selC === id ? null : id) : undefined}>
            <circle cx={x} cy={yy} r={5} /><text x={ci === 3 ? x - 10 : x + 10} y={yy + 3.5} textAnchor={ci === 3 ? 'end' : 'start'}>{label(ci, id)}</text>
          </g>
        ); }))}
      </svg></div>
    );
  };

  // ── 재고 소진 곡선 ──
  const Burn = ({ outageDays, buffer }: { outageDays: number; buffer: number }) => {
    const top = [...new globalThis.Map(ev.rows.map((r) => [r.c, r])).values()].sort((a, b) => b.loss - a.loss).slice(0, 5);
    const Wd = 640, H = 240, L = 36, B = 26, max = Math.max(outageDays + 6, 30);
    const X = (d: number) => L + (d / max) * (Wd - L - 8), Y = (v: number) => 8 + (1 - v / max) * (H - B - 8);
    return (
      <>
        <svg className="sc-burn" viewBox={`0 0 ${Wd} ${H}`} role="img" aria-label={T.burn}>
          <defs><pattern id="sc-hatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="6" /></pattern></defs>
          <rect x={X(0)} y={8} width={X(outageDays) - X(0)} height={H - B - 8} fill="url(#sc-hatch)" className="outage" />
          {[0, 10, 20, 30, 40].filter((d) => d <= max).map((d) => <g key={d}><line x1={X(d)} x2={X(d)} y1={8} y2={H - B} className="grid" /><text x={X(d)} y={H - 8} textAnchor="middle" className="tick">{fill(T.day, { n: d })}</text><line x1={L} x2={Wd - 8} y1={Y(d)} y2={Y(d)} className="grid" /><text x={L - 6} y={Y(d) + 3} textAnchor="end" className="tick">{d}</text></g>)}
          {top.map((r, i) => { const cover = r.cover + buffer; const end = Math.min(cover, max); return <g key={r.c}><path d={`M${X(0)} ${Y(Math.min(cover, max))}L${X(end)} ${Y(Math.max(0, cover - end))}L${X(max)} ${Y(0)}`} stroke={HUES[i]} className="line" />{cover < outageDays && <circle cx={X(cover)} cy={Y(0)} r={4} fill={HUES[i]} />}</g>; })}
          <line x1={X(outageDays)} x2={X(outageDays)} y1={8} y2={H - B} className="end" />
        </svg>
        <ul className="sc-legend">{top.map((r, i) => <li key={r.c}><i style={{ background: HUES[i] }} />{r.cl} <span className="ak-dim">{d1(r.cover + buffer)}</span></li>)}</ul>
      </>
    );
  };

  const crit = now.first;
  const critSite = crit && MODEL.supplies.filter((s) => s.component === crit.c && s.share > 0 && affectedSites.has(s.site)).map((s) => SITE.get(s.site)!)[0];
  const g = ev.grid[`${sim.severity}-${sim.buffer}-${sim.logistics}`];
  const simOutage = R.recovery[sim.severity] + sim.logistics;
  const shapeFor = (c: Candidate) => R.shapes.split('\n\n').filter((b) => b.includes(`ex:${c.kind}`) || (c.kind === 'AirFreight' && b.includes('ex:SpotBuy'))).join('\n\n');

  return (
    <AppShell locale={locale} theme="th-scm" brand="Chainsight" workspace="Orbis Devices" badge={T.badge} nav={nav} page={page} close={T.close} user="SC" actions={['situation', 'impact', 'network', 'simulate', 'respond'].includes(page) ? <EventPick /> : undefined}>
      {page === 'situation' && (
        <>
          <div className="sc-top">
            <section className="ak-panel"><div className="ak-panel-h"><h2>{T.map}</h2><span className="sc-key"><i className="hit" />{T.hit}<i />{T.safe}</span></div>{renderMap()}</section>
            <div className="ak-stack">
              <section className="ak-panel sc-incident"><p className="ak-fine">{T.incident}</p><h2>{T[`e_${meta.kind}`]}</h2><p>{ev.regions.map((r) => r.label).join(', ')}</p><p className="ak-dim">{fill(T.sev, { n: meta.severity })}, {fill(T.recovery, { n: R.recovery[meta.severity] })}</p></section>
              <Kpis x={now} was={ev.summary.total} />
              {crit && <section className="ak-panel sc-path"><p className="ak-fine">{T.critical}</p><ol><li>{T[`e_${meta.kind}`]}</li><li>{critSite ? REGION.get(critSite.region)!.name : ''}</li><li>{critSite ? `${critSite.supplierName} ${critSite.id}` : ''}</li><li>{crit.cl}</li><li><b>{crit.pl}</b></li></ol></section>}
            </div>
          </div>
          {selRegion && (() => { const ss = MODEL.sites.filter((s) => s.region === selRegion); return (
            <section className="ak-panel"><div className="ak-panel-h"><h2>{fill(T.sitesIn, { a: REGION.get(selRegion)!.name, n: ss.length })}</h2>{affectedRegions.has(selRegion) && <span className="ak-tag red">{T.hit}</span>}</div>
              <div className="ak-scroll"><table className="ak-table"><thead><tr><th>{T.h_site}</th><th>{T.supplier}</th><th>{T.supplies}</th></tr></thead><tbody>{ss.map((s) => { const cs = MODEL.supplies.filter((x) => x.site === s.id && x.share > 0); return <tr key={s.id}><td className="ak-mono">{s.id}</td><td>{s.supplierName}</td><td>{cs.length ? cs.map((x) => <button key={x.id} type="button" className={`ak-tag ${status(x.component) === 'stop' ? 'red' : status(x.component) === 'risk' ? 'amber' : ''}`} onClick={() => { setSelC(x.component); location.hash = '/impact'; }}>{COMP.get(x.component)!.name}</button>) : <span className="ak-dim">—</span>}</td></tr>; })}</tbody></table></div>
            </section>
          ); })()}
          <section className="ak-panel">
            <div className="ak-panel-h"><h2>{T.chain}</h2><span className="ak-fine">{fill(T.precomputed, { date: R.computed, engine: 'SPARQL' })}</span></div>
            <ol className="sc-chain">
              {([[T.h_event, 1, T[`e_${meta.kind}`]], [T.h_region, ev.regions.length, ev.regions.map((r) => r.label.split(',')[0]).join(', ')], [T.h_site, ev.sites.length, critSite ? `${critSite.supplierName} ${critSite.id}` : ''], [T.h_component, ev.components.length, crit?.cl], [T.h_product, now.byProduct.length, crit?.pl]] as const).map(([label, n, eg], i) => <li key={i}><span className="sc-hop">{label}</span><strong>{n}</strong><span className="sc-eg">{eg || '—'}</span></li>)}
            </ol>
          </section>
          <section className="ak-panel"><div className="ak-panel-h"><h2>{T.byProduct}</h2></div>
            {now.byProduct.length === 0 ? <p className="ak-empty">{T.none}</p> : <div className="ak-scroll"><table className="ak-table">
              <thead><tr><th>{T.colProduct}</th><th>{T.bottleneck}</th><th className="num">{T.stockoutDay}</th><th className="num">{T.stopDays}</th><th className="num">{T.loss}</th></tr></thead>
              <tbody>{now.byProduct.map((r) => <tr key={r.product} className="click" onClick={() => { setProduct(r.product); setSelC(r.c); location.hash = '/impact'; }}><td><button type="button" className="ak-row-action">{r.pl}</button></td><td>{r.cl} <span className="ak-dim ak-mono">{r.c}</span></td><td className="num">{fill(T.k_in, { n: d1(r.stockout) })}</td><td className="num">{fill(T.days, { n: d1(r.lossDays) })}</td><td className="num"><b>{money(r.loss)}</b></td></tr>)}</tbody>
            </table></div>}
          </section>
          <p className="ak-fine">{T.note}</p>
        </>
      )}

      {page === 'impact' && (() => {
        const mods = MODEL.modules.filter((m) => m.product === product);
        const sel = selC && COMP.get(selC);
        const r = selC ? rowOf(selC) : undefined;
        return (
          <div className="ak-cols sc-impact">
            <section className="ak-panel">
              <div className="ak-panel-h"><h2>{T.bom}</h2><div className="ak-seg" role="group">{MODEL.products.map((p) => <button key={p.id} type="button" aria-pressed={product === p.id} onClick={() => setProduct(p.id)}>{p.name}</button>)}</div></div>
              <ul className="sc-bom">
                {mods.map((m) => (
                  <li key={m.id}><p className="sc-mod">{m.name}</p>
                    <ul>{m.uses.map((c) => { const comp = COMP.get(c)!; const row = rowOf(c); const cover = row ? row.cover : comp.onHand / comp.use; const st = status(c); const scale = Math.max(outage + 6, 40); return (
                      <li key={c}><button type="button" aria-pressed={selC === c} onClick={() => setSelC(c)}>
                        <span className="sc-cn">{comp.name}<small className="ak-mono">{c}</small></span>
                        <span className="sc-cover" title={`${d1(cover)}`}><span className={st} style={{ width: `${Math.min(100, (cover / scale) * 100)}%` }} />{row && <i style={{ left: `${Math.min(100, (row.outage / scale) * 100)}%` }} />}</span>
                        <span className="sc-cd">{fill(T.days, { n: d1(cover) })}</span><Status s={st} />
                      </button></li>
                    ); })}</ul>
                  </li>
                ))}
              </ul>
            </section>
            <div className="ak-stack">
              {!sel ? <section className="ak-panel"><p className="ak-empty">{T.pick}</p></section> : (
                <>
                  <section className="ak-panel"><div className="ak-panel-h"><h2>{sel.name} <span className="ak-dim ak-mono">{sel.id}</span></h2><Status s={status(sel.id)} /></div>
                    <dl className="ak-dl sc-facts"><div><dt>{T.cover}</dt><dd>{fill(T.days, { n: d1(r ? r.cover : sel.onHand / sel.use) })}</dd></div>{r && <><div><dt>{T.affected}</dt><dd>{Math.round(r.affected * 100)}%</dd></div><div><dt>{T.outage}</dt><dd>{fill(T.days, { n: r.outage })}</dd></div><div><dt>{T.stopDays}</dt><dd>{fill(T.days, { n: d1(r.lossDays) })}</dd></div><div><dt>{T.loss}</dt><dd><b>{money(r.loss)}</b></dd></div></>}</dl>
                  </section>
                  <section className="ak-panel"><div className="ak-panel-h"><h2>{T.sourcing}</h2></div><div className="ak-scroll"><table className="ak-table">
                    <thead><tr><th>{T.h_site}</th><th>{T.h_region}</th><th className="num">{T.share}</th><th className="num">{T.lead}</th><th>{T.qualification}</th></tr></thead>
                    <tbody>{MODEL.supplies.filter((s) => s.component === sel.id).map((s) => { const site = SITE.get(s.site)!; const hit = affectedSites.has(s.site); return <tr key={s.id}><td>{site.supplierName} <span className="ak-dim ak-mono">{s.site}</span></td><td>{REGION.get(site.region)!.name.split(',')[0]} {hit && <span className="ak-tag red">{T.hit}</span>}</td><td className="num">{s.share ? `${Math.round(s.share * 100)}%` : <span className="ak-dim">{T.alternate}</span>}</td><td className="num">{fill(T.days, { n: s.lead })}</td><td><span className={`ak-tag ${s.qual === 'certified' ? 'green' : s.qual === 'pending' ? 'amber' : ''}`}>{T[`q_${s.qual}`]}</span></td></tr>; })}</tbody>
                  </table></div></section>
                </>
              )}
              <section className="ak-panel">
                <div className="ak-panel-h"><h2>{T.evidence}</h2><div className="ak-seg" role="group">{['hop1', 'hop2', 'hop3', 'hop4', 'hop5'].map((k, i) => <button key={k} type="button" aria-pressed={tab === k} onClick={() => setTab(k)}>{i + 1}</button>)}</div></div>
                <pre className="ak-code sc-q5" lang="en"><code>{ev.queries[tab].replace(/^PREFIX[^\n]*\n/gm, '')}</code></pre>
              </section>
            </div>
          </div>
        );
      })()}

      {page === 'network' && (
        <>
          <p className="ak-lede">{T.net_note}</p>
          <section className="ak-panel"><div className="ak-panel-h"><h2>{selC ? COMP.get(selC)!.name : T.nav_network}</h2>{selC && <button type="button" className="ak-btn" onClick={() => setSelC(null)}>{T.showAll}</button>}</div><div className="ak-panel-b">{renderNetwork()}</div></section>
        </>
      )}

      {page === 'simulate' && (
        <>
          <Kpis x={g} />
          <div className="ak-cols wide-r">
            <div className="ak-stack">
              <section className="ak-panel"><div className="ak-panel-h"><h2>{T.nav_simulate}</h2><button type="button" className="ak-btn" onClick={() => setSim({ severity: meta.severity, buffer: 0, logistics: 4 })}>{T.reset}</button></div>
                <div className="ak-panel-b sc-sliders">
                  {(['severity', 'buffer', 'logistics'] as const).map((k) => { const steps = R.grid[k]; return (
                    <label key={k}><span>{T[k]}<b>{k === 'severity' ? `${sim[k]} (${fill(T.days, { n: R.recovery[sim[k]] })})` : fill(T.days, { n: sim[k] })}</b></span><input type="range" min={0} max={steps.length - 1} step={1} value={steps.indexOf(sim[k])} onChange={(e) => setSim((x) => ({ ...x, [k]: steps[Number(e.target.value)] }))} /></label>
                  ); })}
                  <p className="ak-fine">{fill(T.grid_note, { n: Object.keys(ev.grid).length })}</p>
                </div>
              </section>
              <section className="ak-panel"><div className="ak-panel-h"><h2>{T.bySeverity}</h2></div>
                <div className="ak-panel-b sc-bars">{R.grid.severity.map((s) => { const v = ev.grid[`${s}-${sim.buffer}-${sim.logistics}`].total; const max = Math.max(...R.grid.severity.map((x) => ev.grid[`${x}-${sim.buffer}-${sim.logistics}`].total), 1); return <div key={s} className={s === sim.severity ? 'on' : undefined}><b>{money(v)}</b><span className="sc-bar" style={{ height: `${Math.max(2, (v / max) * 110)}px` }} /><span>{s}</span></div>; })}</div>
              </section>
            </div>
            <section className="ak-panel"><div className="ak-panel-h"><h2>{T.burn}</h2><span className="ak-fine">{T.outage}: {fill(T.days, { n: simOutage })}</span></div><div className="ak-panel-b"><Burn outageDays={simOutage} buffer={sim.buffer} /><p className="ak-fine">{T.burn_note}</p></div></section>
          </div>
        </>
      )}

      {page === 'respond' && (() => {
        const shown = cands.filter((c) => filter === 'all' || c.verdict === filter);
        const cur = cands.find((c) => c.id === selR);
        return (
          <>
            <Kpis x={now} was={ev.summary.total} />
            <div className="ak-cols sc-respond">
              <section className="ak-panel">
                <div className="ak-panel-h"><div className="ak-seg" role="group">{(['all', 'allowed', 'approval', 'blocked'] as const).map((k) => <button key={k} type="button" aria-pressed={filter === k} onClick={() => setFilter(k)}>{k === 'all' ? T.f_all : T[`v_${k}`]} {k === 'all' ? cands.length : counts[k]}</button>)}</div></div>
                <div className="ak-scroll"><table className="ak-table">
                  <thead><tr><th>{T.verdict}</th><th>{T.nav_respond}</th><th>{T.component}</th><th className="num">{T.avoided}</th><th className="num">{T.cost}</th><th /></tr></thead>
                  <tbody>{shown.map((c) => (
                    <tr key={c.id} className={`click${selR === c.id ? ' on' : ''}`} onClick={() => setSelR(c.id)}>
                      <td><span className={`ak-tag ${c.verdict === 'allowed' ? 'green' : c.verdict === 'approval' ? 'amber' : 'red'}`}>{T[`v_${c.verdict}`]}</span></td>
                      <td><button type="button" className="ak-row-action">{T[`kind_${c.kind}`]}<br /><span className="ak-dim">{detail(c)}</span></button></td><td>{c.cl}</td>
                      <td className="num">{c.avoided > 0 ? <b>{money(c.avoided)}</b> : <span className="ak-dim">$0</span>}</td><td className="num">{usd(c.cost)}</td>
                      <td onClick={(e) => e.stopPropagation()}>{isDone(c) ? <span className="ak-tag">{T.done}</span> : c.verdict === 'blocked' ? null : c.verdict === 'allowed' ? <button type="button" className="ak-btn primary" onClick={() => setDone((d) => [...d, { c, by: signed.has(c.id) ? T.by_approver : T.by_auto }])}>{T.run}</button> : c.reasons.includes('needsSignoff') ? <button type="button" className="ak-btn" onClick={() => setSigned((s) => new Set(s).add(c.id))}>{T.sign}</button> : <button type="button" className="ak-btn" onClick={() => setDone((d) => [...d, { c, by: T.by_approver }])}>{T.approve}</button>}</td>
                    </tr>
                  ))}</tbody>
                </table></div>
              </section>
              <section className="ak-panel">
                <div className="ak-panel-h"><h2>{T.policy}</h2>{cur && <span className={`ak-tag ${cur.verdict === 'allowed' ? 'green' : cur.verdict === 'approval' ? 'amber' : 'red'}`}>{T[`v_${cur.verdict}`]}</span>}</div>
                {!cur ? <p className="ak-empty">{T.pickResponse}</p> : (
                  <>
                    <div className="ak-panel-b ak-stack"><p><b>{T[`kind_${cur.kind}`]}</b>, {cur.cl}<br /><span className="ak-dim">{detail(cur)}</span></p>{cur.reasons.length > 0 && <ul className="sc-why">{cur.reasons.map((x) => <li key={x}>{T[`why_${x}`] || x}</li>)}</ul>}</div>
                    {shapeFor(cur) ? <pre className="ak-code" lang="en"><code>{shapeFor(cur)}</code></pre> : null}
                  </>
                )}
              </section>
            </div>
          </>
        );
      })()}

      {page === 'audit' && (
        <section className="ak-panel">{done.length === 0 ? <p className="ak-empty">{T.a_empty}</p> : <div className="ak-scroll"><table className="ak-table">
          <thead><tr><th className="num">{T.a_when}</th><th>{T.nav_respond}</th><th>{T.component}</th><th>{T.verdict}</th><th>{T.a_by}</th><th className="num">{T.avoided}</th><th className="num">{T.cost}</th></tr></thead>
          <tbody>{done.map((d, i) => <tr key={i}><td className="num ak-mono">DEC-{i + 1}</td><td>{T[`kind_${d.c.kind}`]}<br /><span className="ak-dim">{detail(d.c)}</span></td><td>{d.c.cl}</td><td><span className={`ak-tag ${d.c.verdict === 'allowed' ? 'green' : 'amber'}`}>{T[`v_${d.c.verdict}`]}</span></td><td>{d.by}</td><td className="num">{money(d.c.avoided)}</td><td className="num">{usd(d.c.cost)}</td></tr>)}</tbody>
        </table></div>}</section>
      )}

      {page === 'ontology' && (() => {
        const used = (t: string) => R.counts.find((c) => c.type === t)?.n ?? R.usage.find((u) => u.prop === t)?.n ?? 0;
        const own = [...ONTOLOGY.matchAll(/^(ex:\w+) (?:a owl:(Class|ObjectProperty|DatatypeProperty)|rdfs:subClassOf (\w+:\w+))/gm), ...ONTOLOGY.matchAll(/ \. (ex:\w+) (?:a owl:(Class|ObjectProperty|DatatypeProperty)|rdfs:subClassOf (\w+:\w+))/g)];
        return (
          <>
            <p className="ak-lede">{fill(T.o_note, { c: R.counts.length, t: R.triples.toLocaleString('en'), o: R.own })} <a href={`/${locale}/ontologies/coypu`}>{T.o_hub}</a></p>
            <div className="ak-cols">
              <section className="ak-panel"><div className="ak-panel-h"><h2>{T.o_borrowed}</h2><span className="ak-tag accent">CC BY 4.0</span></div><table className="ak-table">
                <thead><tr><th>{T.o_term}</th><th>{T.o_role}</th><th className="num">{T.o_used}</th></tr></thead>
                <tbody>{BORROWED.map((b) => <tr key={b.term}><td className="ak-mono"><a href={`https://schema.coypu.org/global#${b.term.slice(4)}`} target="_blank" rel="noopener noreferrer">{b.term}</a></td><td>{T[`role_${b.as}`]}</td><td className="num">{used(b.term).toLocaleString('en')}</td></tr>)}</tbody>
              </table></section>
              <section className="ak-panel"><div className="ak-panel-h"><h2>{T.o_own}</h2></div><table className="ak-table">
                <thead><tr><th>{T.o_term}</th><th className="num">{T.o_used}</th></tr></thead>
                <tbody>{[...new Set(own.map((m) => m[1]))].map((t) => <tr key={t}><td className="ak-mono">{t}</td><td className="num">{used(t).toLocaleString('en')}</td></tr>)}</tbody>
              </table><p className="ak-panel-b ak-fine">{T.o_why}</p></section>
            </div>
          </>
        );
      })()}

      {page === 'rules' && (
        <>
          <p className="ak-lede">{fill(T.precomputed, { date: R.computed, engine: R.engine })} {fill(T.ru_recovery, { v: R.recovery.slice(1).map((d, i) => `${i + 1}: ${d}`).join(', ') })}</p>
          <section className="ak-panel"><div className="ak-panel-h"><h2>{T.ru_queries}</h2></div><pre className="ak-code" lang="en"><code>{ev.queries.hop5.replace(/^PREFIX[^\n]*\n/gm, '')}</code></pre></section>
          <section className="ak-panel"><div className="ak-panel-h"><h2>{T.ru_shapes}</h2></div><pre className="ak-code" lang="en"><code>{R.shapes.replace(/^@prefix[^\n]*\n/gm, '').trim()}</code></pre></section>
        </>
      )}
    </AppShell>
  );
}
