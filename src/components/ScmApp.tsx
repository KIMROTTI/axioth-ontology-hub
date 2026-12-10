'use client';
// Chainsight: 사건이 공급망을 타고 어디까지 번지는지 SPARQL로 계산하고, 대응안을 SHACL로 걸러 실행 이력까지 남기는 앱.
import { useEffect, useMemo, useRef, useState } from 'react';
import AppShell, { type NavGroup } from './AppShell';
import { useHashPage } from './CaseModal';
import { TEXT } from '../../content/demos/scm';
import { applyAll, EVENTS, EX, impact, loadStore, MODEL, ONTOLOGY, record, RECOVERY, REGIONS, responses, search, SHAPES, type Candidate, type EventId, type Impact, type Params } from '@/lib/scm';
import type { Store } from '@/lib/rdfrun';

const NAV = ['situation', 'impact', 'simulate', 'respond', 'audit', 'ontology', 'rules', 'compare'] as const;
const fill = (s: string, v: Record<string, string | number | undefined>) => Object.entries(v).reduce((a, [k, x]) => a.replaceAll(`{${k}}`, String(x ?? '')), s);
const money = (m: number) => (m >= 1000 ? `$${(m / 1000).toFixed(2)}B` : `$${m.toFixed(m < 10 ? 1 : 0)}M`);
const usd = (v: number) => (v >= 1e6 ? `$${(v / 1e6).toFixed(1)}M` : v ? `$${Math.round(v / 1000)}K` : '$0');
const d1 = (v: number) => (Math.round(v * 10) / 10).toFixed(1);

export default function ScmApp({ locale }: { locale: string }) {
  const lang = locale === 'ko' ? 'ko' : 'en';
  const T = TEXT[lang] as Record<string, string>;
  const [page] = useHashPage(NAV);
  const store = useRef<Store | null>(null);
  const [ready, setReady] = useState<'no' | 'yes' | 'failed'>('no');
  const [size, setSize] = useState({ total: 0, ontology: 0 });
  const [p, setP] = useState<Params>({ event: 'EVT-TW-EQ', severity: 4, buffer: 0, logistics: 4 });
  const [done, setDone] = useState<{ c: Candidate; by: string }[]>([]);
  const [signed, setSigned] = useState<Set<string>>(new Set());
  const [cands, setCands] = useState<Candidate[]>([]);
  const [selC, setSelC] = useState<string | null>(null);
  const [tab, setTab] = useState<'hop1' | 'hop2' | 'hop3' | 'hop4' | 'hop5'>('hop5');
  const [question, setQuestion] = useState<string>(T.c_default);
  useEffect(() => { loadStore().then((r) => { store.current = r.store; setSize({ total: r.store.size, ontology: r.ontology }); setReady('yes'); }).catch(() => setReady('failed')); }, []);
  const base: Impact | null = useMemo(() => (ready === 'yes' ? impact(store.current!, p) : null), [ready, p]);
  const im: Impact | null = useMemo(() => (ready === 'yes' ? impact(store.current!, p, applyAll(done.map((d) => d.c))) : null), [ready, p, done]);
  useEffect(() => { let live = true; if (base) responses(base, p, signed).then((r) => { if (live) setCands(r.list); }); return () => { live = false; }; }, [base, p, signed]);
  const bySeverity = useMemo(() => (ready === 'yes' ? [1, 2, 3, 4, 5].map((s) => impact(store.current!, { ...p, severity: s }, applyAll(done.map((d) => d.c))).total) : []), [ready, p, done]);

  const ev = EVENTS.find((e) => e.id === p.event)!;
  const setEvent = (id: EventId) => { setP({ event: id, severity: EVENTS.find((e) => e.id === id)!.severity, buffer: 0, logistics: 4 }); setDone([]); setSigned(new Set()); setSelC(null); };
  const exec = (c: Candidate, by: string) => { record(store.current!, c, done.length + 1, by); setDone((d) => [...d, { c, by }]); setSize((s) => ({ ...s, total: store.current!.size })); };
  const isDone = (c: Candidate) => done.some((d) => d.c.id === c.id);
  const counts = { allowed: cands.filter((c) => c.verdict === 'allowed').length, approval: cands.filter((c) => c.verdict === 'approval').length, blocked: cands.filter((c) => c.verdict === 'blocked').length };
  const nav: NavGroup[] = [
    { title: T.g_ops, items: [{ id: 'situation', label: T.nav_situation, icon: 'home' }, { id: 'impact', label: T.nav_impact, icon: 'link' }, { id: 'simulate', label: T.nav_simulate, icon: 'chart' }, { id: 'respond', label: T.nav_respond, icon: 'check', count: counts.allowed + counts.approval }, { id: 'audit', label: T.nav_audit, icon: 'list' }] },
    { title: T.g_model, items: [{ id: 'ontology', label: T.nav_ontology, icon: 'tree' }, { id: 'rules', label: T.nav_rules, icon: 'code' }, { id: 'compare', label: T.nav_compare, icon: 'search' }] },
  ];
  const EventPick = () => <select className="ak-input" value={p.event} aria-label={T.event} onChange={(e) => setEvent(e.target.value as EventId)}>{EVENTS.map((e) => <option key={e.id} value={e.id}>{T[`e_${e.kind}`]}</option>)}</select>;
  const Sliders = () => (
    <div className="sc-sliders">
      {([['severity', 1, 5, T.severity, String(p.severity)], ['buffer', 0, 20, T.buffer, fill(T.days, { n: p.buffer })], ['logistics', 0, 14, T.logistics, fill(T.days, { n: p.logistics })]] as const).map(([k, min, max, label, shown]) => (
        <label key={k}><span>{label}<b>{shown}</b></span><input type="range" min={min} max={max} value={p[k]} onChange={(e) => setP((x) => ({ ...x, [k]: Number(e.target.value) }))} /></label>
      ))}
    </div>
  );
  const Kpis = ({ x }: { x: Impact }) => (
    <dl className="ak-kpis">
      <div className={x.firstStockout ? 'red' : 'green'}><dt>{T.k_stockout}</dt><dd>{x.firstStockout ? fill(T.k_in, { n: d1(x.firstStockout.cover) }) : '—'}<small><br />{x.firstStockout ? x.firstStockout.cl : T.k_stockout_none}</small></dd></div>
      <div className={x.total ? 'red' : 'green'}><dt>{T.k_loss}</dt><dd>{money(x.total)}{done.length > 0 && base && <small><br />{money(base.total)} → {fill(T.k_after, { n: done.length })}</small>}</dd></div>
      <div><dt>{T.k_products}</dt><dd>{x.byProduct.length}<small> / {MODEL.products.length}</small></dd></div>
      <div><dt>{T.k_sites}</dt><dd>{x.sites.length}<small> / {MODEL.sites.length}</small></dd></div>
    </dl>
  );
  const detail = (c: Candidate) => c.kind === 'SwitchSupplier' || c.kind === 'QualificationWaiver' ? fill(T.d_switch, { a: c.targetLabel, b: c.lead, c: T[`q_${c.qual}`] }) : c.kind === 'SpotBuy' ? fill(T.d_days, { a: c.days }) : c.kind === 'AirFreight' ? fill(T.d_air, { a: c.days }) : c.kind === 'Reallocate' ? fill(T.d_donor, { a: c.donor, b: c.days, c: c.donorAfter }) : T.d_prio;

  if (ready !== 'yes' || !im || !base) return <AppShell locale={locale} theme="th-scm" brand="Chainsight" workspace="Orbis Devices" badge={T.badge} nav={nav} page={page} close={T.close} user="SC"><p className="ak-empty">{ready === 'failed' ? T.failed : T.loading}</p></AppShell>;

  const comps = [...new Map(im.rows.map((r) => [r.c, r])).values()].map((r) => ({ ...r, products: im.rows.filter((x) => x.c === r.c).map((x) => x.pl), loss: Math.max(...im.rows.filter((x) => x.c === r.c).map((x) => x.loss)) })).sort((a, b) => b.loss - a.loss || a.cover - b.cover);
  const crit = im.firstStockout;
  const critSite = crit && MODEL.supplies.filter((s) => s.component === crit.c && s.share > 0).map((s) => im.sites.find((x) => x.id === s.site)).find(Boolean);
  const max = Math.max(...bySeverity, 1);

  return (
    <AppShell locale={locale} theme="th-scm" brand="Chainsight" workspace="Orbis Devices" badge={T.badge} nav={nav} page={page} close={T.close} user="SC" actions={['situation', 'impact', 'simulate', 'respond'].includes(page) ? <EventPick /> : undefined}>
      {page === 'situation' && (
        <>
          <p className="ak-lede">{T.purpose}</p>
          <Kpis x={im} />
          <section className="ak-panel">
            <div className="ak-panel-h"><h2>{T.chain}</h2><span className="ak-fine">{fill(T.computed, { n: 5, ms: im.ms.toFixed(0) })}</span></div>
            <ol className="sc-chain">
              {([[T.h_event, 1, T[`e_${ev.kind}`]], [T.h_region, im.regions.length, im.regions.map((r) => r.label).join(', ')], [T.h_site, im.sites.length, critSite?.label], [T.h_component, im.components.length, crit?.cl], [T.h_product, im.byProduct.length, crit?.pl]] as const).map(([label, n, eg], i) => (
                <li key={i}><span className="sc-hop">{label}</span><strong>{n}</strong><span className="sc-eg">{eg || '—'}</span></li>
              ))}
            </ol>
            {crit && <p className="sc-crit"><span className="ak-tag red">{T.critical}</span> {T[`e_${ev.kind}`]} › {critSite ? REGIONS.find((r) => r.id === critSite.region)!.name : ''} › {critSite?.label} › {crit.cl} › {crit.pl}</p>}
          </section>
          <section className="ak-panel"><div className="ak-panel-h"><h2>{T.byProduct}</h2></div>
            {im.byProduct.length === 0 ? <p className="ak-empty">{T.none}</p> : <div className="ak-scroll"><table className="ak-table">
              <thead><tr><th>{T.colProduct}</th><th>{T.bottleneck}</th><th className="num">{T.stockoutDay}</th><th className="num">{T.stopDays}</th><th className="num">{T.loss}</th></tr></thead>
              <tbody>{im.byProduct.map((r) => <tr key={r.product} className="click" onClick={() => { setSelC(r.c); location.hash = '/impact'; }}><td>{r.pl}</td><td>{r.cl} <span className="ak-dim ak-mono">{r.c}</span></td><td className="num">{fill(T.k_in, { n: d1(r.stockout) })}</td><td className="num">{fill(T.days, { n: d1(r.lossDays) })}</td><td className="num"><b>{money(r.loss)}</b></td></tr>)}</tbody>
            </table></div>}
          </section>
          <p className="ak-fine">{T.note}</p>
        </>
      )}

      {page === 'impact' && (
        <>
          <section className="ak-panel"><div className="ak-scroll"><table className="ak-table">
            <thead><tr><th>{T.component}</th><th className="num">{T.affected}</th><th className="num">{T.cover}</th><th className="num">{T.outage}</th><th className="num">{T.stopDays}</th><th>{T.usedBy}</th><th className="num">{T.loss}</th></tr></thead>
            <tbody>{comps.map((r) => <tr key={r.c} className={`click${selC === r.c ? ' on' : ''}`} onClick={() => setSelC(r.c)}><td>{r.cl} <span className="ak-dim ak-mono">{r.c}</span></td><td className="num">{Math.round(r.affected * 100)}%</td><td className="num">{d1(r.cover)}</td><td className="num">{r.outage}</td><td className="num">{r.lossDays > 0 ? <span className="ak-tag red">{d1(r.lossDays)}</span> : <span className="ak-dim">0</span>}</td><td className="ak-dim">{r.products.join(', ')}</td><td className="num">{r.loss > 0 ? <b>{money(r.loss)}</b> : <span className="ak-dim">$0</span>}</td></tr>)}</tbody>
          </table></div></section>
          <section className="ak-panel">
            <div className="ak-panel-h"><h2>{T.evidence}</h2><div className="ak-seg" role="group">{(['hop1', 'hop2', 'hop3', 'hop4', 'hop5'] as const).map((k, i) => <button key={k} type="button" aria-pressed={tab === k} onClick={() => setTab(k)}>{i + 1}. {[T.h_region, T.h_site, T.h_component, T.h_product, T.loss][i]}</button>)}</div></div>
            <pre className="ak-code" lang="en"><code>{im.q[tab].replace(/^PREFIX[^\n]*\n/gm, '')}</code></pre>
            <p className="ak-panel-b ak-fine">{fill(T.rows, { n: [im.regions.length, im.sites.length, im.components.length, new Set(im.rows.map((r) => r.c + r.product)).size, im.rows.length][Number(tab.slice(3)) - 1] })}</p>
          </section>
        </>
      )}

      {page === 'simulate' && (
        <>
          <p className="ak-lede">{T.sim_note}</p>
          <Kpis x={im} />
          <div className="ak-cols">
            <section className="ak-panel"><div className="ak-panel-h"><h2>{T.nav_simulate}</h2><button type="button" className="ak-btn" onClick={() => setP((x) => ({ ...x, severity: ev.severity, buffer: 0, logistics: 4 }))}>{T.reset}</button></div><div className="ak-panel-b"><Sliders /></div></section>
            <section className="ak-panel"><div className="ak-panel-h"><h2>{T.bySeverity}</h2></div>
              <div className="ak-panel-b sc-bars">{bySeverity.map((v, i) => <div key={i} className={i + 1 === p.severity ? 'on' : undefined}><span className="sc-bar" style={{ height: `${Math.max(2, (v / max) * 120)}px` }} /><b>{money(v)}</b><span>{i + 1}{i + 1 === p.severity ? `, ${T.current}` : ''}</span><span className="ak-dim">{fill(T.days, { n: RECOVERY[i + 1] })}</span></div>)}</div>
            </section>
          </div>
        </>
      )}

      {page === 'respond' && (
        <>
          <Kpis x={im} />
          <p className="ak-lede">{fill(T.r_summary, { total: cands.length, ...counts })}</p>
          <section className="ak-panel"><div className="ak-scroll"><table className="ak-table">
            <thead><tr><th>{T.verdict}</th><th>{T.nav_respond}</th><th>{T.component}</th><th>{T.detail}</th><th className="num">{T.avoided}</th><th className="num">{T.cost}</th><th>{T.action}</th></tr></thead>
            <tbody>{cands.map((c) => (
              <tr key={c.id}>
                <td><span className={`ak-tag ${c.verdict === 'allowed' ? 'green' : c.verdict === 'approval' ? 'amber' : 'red'}`}>{T[`v_${c.verdict}`]}</span></td>
                <td>{T[`kind_${c.kind}`]}</td><td>{c.cl}</td>
                <td>{detail(c)}{c.reasons.length > 0 && <><br /><span className="ak-dim">{c.reasons.map((r) => T[`why_${r}`] || r).join(', ')}</span></>}</td>
                <td className="num">{c.avoided > 0 ? <b>{money(c.avoided)}</b> : <span className="ak-dim">$0</span>}</td><td className="num">{usd(c.cost)}</td>
                <td>{isDone(c) ? <span className="ak-tag">{T.done}</span> : c.verdict === 'blocked' ? <span className="ak-dim">—</span> : c.verdict === 'allowed' ? <button type="button" className="ak-btn primary" onClick={() => exec(c, T.by_auto)}>{T.run}</button> : c.reasons.includes('needsSignoff') && c.reasons.length === 1 ? <button type="button" className="ak-btn" onClick={() => setSigned((s) => new Set(s).add(c.id))}>{T.sign}</button> : <button type="button" className="ak-btn" onClick={() => exec(c, T.by_approver)}>{T.approve}</button>}</td>
              </tr>
            ))}</tbody>
          </table></div></section>
        </>
      )}

      {page === 'audit' && (
        <>
          <p className="ak-lede">{fill(T.a_graph, { n: done.length })}</p>
          <section className="ak-panel">{done.length === 0 ? <p className="ak-empty">{T.a_empty}</p> : <div className="ak-scroll"><table className="ak-table">
            <thead><tr><th className="num">{T.a_when}</th><th>{T.nav_respond}</th><th>{T.component}</th><th>{T.verdict}</th><th>{T.a_by}</th><th className="num">{T.avoided}</th><th className="num">{T.cost}</th></tr></thead>
            <tbody>{done.map((d, i) => <tr key={i}><td className="num ak-mono">DEC-{i + 1}</td><td>{T[`kind_${d.c.kind}`]}<br /><span className="ak-dim">{detail(d.c)}</span></td><td>{d.c.cl}</td><td><span className={`ak-tag ${d.c.verdict === 'allowed' ? 'green' : 'amber'}`}>{T[`v_${d.c.verdict}`]}</span></td><td>{d.by}</td><td className="num">{money(d.c.avoided)}</td><td className="num">{usd(d.c.cost)}</td></tr>)}</tbody>
          </table></div>}</section>
        </>
      )}

      {page === 'ontology' && (() => {
        const rows = store.current!.query(`PREFIX ex: <${EX}> SELECT ?t (COUNT(?x) AS ?n) WHERE { ?x a ?t . FILTER(STRSTARTS(STR(?t), "${EX}")) } GROUP BY ?t ORDER BY DESC(?n)`) as Map<string, { value: string }>[];
        const props = [...ONTOLOGY.matchAll(/ex:(\w+) a owl:(Object|Datatype)Property(, owl:TransitiveProperty)?(?: ;[^.]*?rdfs:domain ex:(\w+))?(?: ;[^.]*?rdfs:range (\w+:\w+))?/g)];
        return (
          <>
            <p className="ak-lede">{fill(T.o_note, { c: (ONTOLOGY.match(/a owl:Class/g) || []).length, t: size.total.toLocaleString('en'), o: size.ontology })}</p>
            <div className="ak-cols">
              <section className="ak-panel"><table className="ak-table"><thead><tr><th>{T.o_class}</th><th className="num">{T.o_count}</th></tr></thead><tbody>{rows.map((r) => <tr key={r.get('t')!.value}><td className="ak-mono">ex:{r.get('t')!.value.replace(EX, '')}</td><td className="num">{Number(r.get('n')!.value).toLocaleString('en')}</td></tr>)}</tbody></table></section>
              <section className="ak-panel"><div className="ak-scroll"><table className="ak-table"><thead><tr><th>{T.o_prop}</th><th>{T.o_from}</th><th>{T.o_to}</th></tr></thead><tbody>{props.map((m) => <tr key={m[1]}><td className="ak-mono">ex:{m[1]}{m[3] && <> <span className="ak-tag accent">{T.o_transitive}</span></>}</td><td className="ak-mono ak-dim">{m[4] ? `ex:${m[4]}` : ''}</td><td className="ak-mono ak-dim">{m[5] || ''}</td></tr>)}</tbody></table></div></section>
            </div>
          </>
        );
      })()}

      {page === 'rules' && (
        <>
          <p className="ak-lede">{fill(T.ru_recovery, { v: RECOVERY.slice(1).map((d, i) => `${i + 1}: ${d}`).join(', ') })}</p>
          <section className="ak-panel"><div className="ak-panel-h"><h2>{T.ru_queries}</h2></div><pre className="ak-code" lang="en"><code>{im.q.hop5.replace(/^PREFIX[^\n]*\n/gm, '')}</code></pre></section>
          <section className="ak-panel"><div className="ak-panel-h"><h2>{T.ru_shapes}</h2></div><pre className="ak-code" lang="en"><code>{SHAPES.replace(/^@prefix[^\n]*\n/gm, '').trim()}</code></pre></section>
        </>
      )}

      {page === 'compare' && (() => {
        const found = search(question);
        return (
          <>
            <section className="ak-panel"><div className="ak-panel-b sc-q"><label htmlFor="sc-q">{T.c_q}</label><input id="sc-q" className="ak-input" value={question} onChange={(e) => setQuestion(e.target.value)} /></div></section>
            <div className="ak-cols">
              <section className="ak-panel"><div className="ak-panel-h"><h2>{T.c_search}</h2></div>
                <div className="ak-panel-b ak-stack">{found.map(({ n }) => <div key={n.id} lang="en"><b>{n.title}</b><p className="ak-dim">{n.text}</p></div>)}<p className="ak-fine">{fill(T.c_search_note, { n: found.length })}</p></div>
              </section>
              <section className="ak-panel"><div className="ak-panel-h"><h2>{T.c_reason}</h2><EventPick /></div>
                <div className="ak-panel-b ak-stack">
                  {base.firstStockout ? <><p><b>{fill(T.c_a1, { a: d1(base.firstStockout.cover), b: base.firstStockout.cl })}</b></p><p>{fill(T.c_a2, { a: base.byProduct.length, b: money(base.total) })}</p><p>{fill(T.c_a3, { a: cands.length, b: counts.blocked })}</p></> : <p>{T.none}</p>}
                  <p className="ak-fine">{fill(T.computed, { n: 5, ms: base.ms.toFixed(0) })}</p>
                </div>
              </section>
            </div>
          </>
        );
      })()}
    </AppShell>
  );
}
