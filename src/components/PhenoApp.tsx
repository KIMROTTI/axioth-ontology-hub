'use client';
// Phenomatch: 환자의 증상(HPO 용어)과 참조 프로필을 용어의 상하 관계로 견줘 순위를 매긴다.
import { useEffect, useMemo, useState } from 'react';
import AppShell, { type NavGroup } from './AppShell';
import { useHashPage } from './CaseModal';
import hpo from '../../content/sim/hpo-excerpt.json';
import { PATIENTS, PROFILES, TEXT } from '../../content/demos/pheno';

// 처음에는 발췌본(시나리오 용어와 그 상위·이웃)으로 시작하고, 찾기·둘러보기·더하기를 하면 허브 데이터베이스에서 더 불러와 붙인다.
type Terms = Record<string, { l: string; p: string[]; k?: number }>;
const EXCERPT = hpo as unknown as { total: number; terms: Terms };
const OBO = 'http://purl.obolibrary.org/obo/';
const toIri = (t: string) => OBO + t.replace(':', '_');
const toCurie = (x: string) => (x.startsWith(OBO + 'HP_') ? x.slice(OBO.length).replace('_', ':') : null);
const API = '/api/terms/hp/tree';
const getJson = <T,>(u: string) => fetch(u).then((r) => (r.ok ? (r.json() as Promise<T>) : null)).catch(() => null);
const NAV = ['clinic', 'match', 'profiles', 'terms'] as const;
const fill = (s: string, v: Record<string, string | number | undefined>) => Object.entries(v).reduce((a, [k, x]) => a.replaceAll(`{${k}}`, String(x ?? '')), s);
const ROOT = 'HP:0000001';
// 지금 가진 용어로 계산하는 도구: 용어와 그 모든 상위 용어, 맨 위에서의 깊이, 하위 목록, 비슷한 정도.
function tools(TERMS: Terms) {
  const anc = new Map<string, Set<string>>();
  const up = (t: string): Set<string> => { let s = anc.get(t); if (!s) { s = new Set([t]); anc.set(t, s); for (const p of TERMS[t]?.p || []) for (const a of up(p)) s.add(a); } return s; };
  const depthMemo = new Map<string, number>();
  const depth = (t: string): number => { if (!depthMemo.has(t)) { depthMemo.set(t, 0); depthMemo.set(t, t === ROOT || !(TERMS[t]?.p.length) ? 0 : 1 + Math.max(...TERMS[t].p.map(depth))); } return depthMemo.get(t)!; };
  const kids = new Map<string, string[]>();
  for (const [k, v] of Object.entries(TERMS)) for (const p of v.p) kids.set(p, [...(kids.get(p) || []), k]);
  /** 두 용어가 함께 속한 가장 구체적인 상위 용어와, 그 깊이로 낸 비슷한 정도(0~1). */
  const link = (a: string, b: string) => {
    let best = ROOT;
    for (const x of up(a)) if (up(b).has(x) && depth(x) > depth(best)) best = x;
    return { via: best, sim: Math.max(depth(a), depth(b)) ? depth(best) / Math.max(depth(a), depth(b)) : 0 };
  };
  return { up, depth, kids, link, label: (t: string) => TERMS[t]?.l || t };
}
const url = (t: string) => `https://hpo.jax.org/browse/term/${t}`;

export default function PhenoApp({ locale }: { locale: string }) {
  const lang = locale === 'ko' ? 'ko' : 'en';
  const T = TEXT[lang] as Record<string, string>;
  const [page, go] = useHashPage(NAV);
  const [reviewed, setReviewed] = useState<Record<string, boolean>>({});
  const [TERMS, setTerms] = useState<Terms>(EXCERPT.terms);
  const { depth, kids: KIDS, link, label } = useMemo(() => tools(TERMS), [TERMS]);
  const merge = (add: Terms) => setTerms((cur) => { const n = { ...cur }; for (const [k, v] of Object.entries(add)) n[k] = { ...n[k], ...v, p: v.p.length || !n[k] ? v.p : n[k].p }; return n; });
  const [patients, setPatients] = useState(() => PATIENTS.map((p) => ({ ...p, terms: p.terms.filter((t) => EXCERPT.terms[t]) })));
  const [sel, setSel] = useState(patients[0].id);
  const [open, setOpen] = useState('R-01');
  const [q, setQ] = useState('');
  const [at, setAt] = useState('HP:0000118');
  const cur = patients.find((p) => p.id === sel)!;
  const profiles = useMemo(() => PROFILES.map((r) => ({ ...r, terms: r.terms.filter((t) => EXCERPT.terms[t]) })), []);
  const rankFor = (terms: string[]) => profiles.map((r) => {
    const pairs = terms.map((t) => { let b = { term: '', via: ROOT, sim: 0 }; for (const x of r.terms) { const l = link(t, x); if (l.sim > b.sim) b = { term: x, ...l }; } return { t, ...b }; });
    return { r, pairs, exact: terms.filter((t) => r.terms.includes(t)).length, score: pairs.length ? pairs.reduce((n, p) => n + p.sim, 0) / pairs.length : 0 };
  }).sort((a, b) => b.score - a.score);
  const rank = useMemo(() => rankFor(cur.terms), [cur, profiles, link]); // eslint-disable-line react-hooks/exhaustive-deps
  // 대시보드: 환자마다 같은 용어로만 찾았을 때와 상하 관계로 찾았을 때의 첫 후보.
  const cases = useMemo(() => patients.map((p) => { const r = rankFor(p.terms); return { p, top: r[0], exactTop: r.filter((x) => x.exact > 0).sort((a, b) => b.exact - a.exact)[0] || null }; }), [patients, profiles, link]); // eslint-disable-line react-hooks/exhaustive-deps
  const vias = useMemo(() => { const m = new Map<string, number>(); for (const c of cases) if (c.top) for (const x of c.top.pairs) if (x.term && x.t !== x.term && depth(x.via) > 1) m.set(x.via, (m.get(x.via) || 0) + 1); return [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6); }, [cases, depth]);
  // 찾기: 가진 용어에서 먼저, 그다음 데이터베이스의 HPO 전체에서.
  const local = q.trim().length < 2 ? [] : Object.keys(TERMS).filter((t) => !cur.terms.includes(t) && depth(t) > 1 && (label(t).toLowerCase().includes(q.toLowerCase()) || t.includes(q))).slice(0, 8);
  const [remote, setRemote] = useState<{ q: string; items: { t: string; l: string }[] }>({ q: '', items: [] });
  useEffect(() => {
    const s = q.trim();
    if (s.length < 2) return;
    let live = true;
    const h = setTimeout(() => {
      getJson<{ items: { iri: string; label: string | null; deprecated: boolean }[] }>(`${API}?q=${encodeURIComponent(s)}`).then((d) => {
        if (!live || !d) return;
        setRemote({ q: s, items: d.items.filter((x) => !x.deprecated).flatMap((x) => { const t = toCurie(x.iri); return t ? [{ t, l: x.label || t }] : []; }) });
      });
    }, 250);
    return () => { live = false; clearTimeout(h); };
  }, [q]);
  const hits = [...local.map((t) => ({ t, l: label(t) })), ...(remote.q === q.trim() ? remote.items : []).filter((x) => !local.includes(x.t) && !cur.terms.includes(x.t))].slice(0, 10);
  const edit = (terms: string[]) => setPatients((ps) => ps.map((p) => (p.id === sel ? { ...p, terms } : p)));
  // 더하기: 아직 상위 계통을 모르는 용어면 데이터베이스에서 모든 상위 용어를 불러온 뒤 더한다(그래야 비슷한 정도를 계산할 수 있다).
  const [adding, setAdding] = useState<string | null>(null);
  const addTerm = async (t: string, l: string) => {
    setQ('');
    if (!TERMS[t]?.p.length && t !== ROOT) {
      setAdding(t);
      const d = await getJson<{ lineage: { iri: string; label: string | null; parents: string[] }[] }>(`${API}?up=${encodeURIComponent(toIri(t))}`);
      setAdding(null);
      const add: Terms = { [t]: { l, p: [] } };
      for (const x of d?.lineage || []) { const c = toCurie(x.iri); if (c) add[c] = { l: x.label || c, p: x.parents.flatMap((p) => toCurie(p) || []) }; }
      merge(add);
    }
    edit([...cur.terms, t]);
  };
  // 둘러보기: 고른 용어의 하위를 아직 다 갖고 있지 않으면 데이터베이스에서 불러온다.
  useEffect(() => {
    const want = TERMS[at]?.k;
    if (page !== 'terms' || want == null || (KIDS.get(at) || []).length >= want) return;
    let live = true;
    getJson<{ items: { iri: string; label: string | null; kids: number; deprecated: boolean }[] }>(`${API}?kind=class&parent=${encodeURIComponent(toIri(at))}`).then((d) => {
      if (!live || !d) return;
      const add: Terms = {};
      for (const x of d.items) { const c = toCurie(x.iri); if (c && !x.deprecated) add[c] = { l: x.label || c, p: TERMS[c]?.p.length ? [...new Set([...TERMS[c].p, at])] : [at], k: x.kids }; }
      merge(add);
    });
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [at, page]);
  const detail = rank.find((x) => x.r.id === open) || rank[0];
  const nav: NavGroup[] = [{ items: [{ id: 'clinic', label: T.nav_clinic, icon: 'chart', count: patients.filter((p) => !reviewed[p.id]).length }, { id: 'match', label: T.nav_match, icon: 'users' }, { id: 'profiles', label: T.nav_profiles, icon: 'doc' }, { id: 'terms', label: T.nav_terms, icon: 'tree' }] }];
  const Term = ({ t }: { t: string }) => <><span>{label(t)}</span> <a className="ak-mono" href={url(t)} target="_blank" rel="noopener noreferrer">{t}</a></>;

  return (
    <AppShell locale={locale} theme="th-pheno" brand="Phenomatch" workspace={T.product} badge={T.badge} nav={nav} page={page} close={T.close} user="DR">
      {page === 'clinic' && (
        <>
          <dl className="ak-kpis">
            <div className={patients.some((p) => !reviewed[p.id]) ? 'amber' : 'green'}><dt>{T.k_waiting}</dt><dd>{patients.filter((p) => !reviewed[p.id]).length}<small> / {patients.length}</small></dd></div>
            <div><dt>{T.k_exact}</dt><dd>{cases.filter((c) => c.exactTop).length}<small> / {patients.length}</small></dd></div>
            <div className="green"><dt>{T.k_onto}</dt><dd>{cases.filter((c) => c.top && c.top.score > 0).length}<small> / {patients.length}</small></dd></div>
            <div><dt>{T.k_terms}</dt><dd>{EXCERPT.total.toLocaleString(locale)}</dd></div>
          </dl>
          <section className="ak-panel">
            <div className="ak-panel-h"><h2>{T.queue}</h2><span className="fb-onto">{T.o_isa}</span></div>
            <div className="ak-scroll"><table className="ak-table fb-tbl">
              <thead><tr><th>{T.patients}</th><th>{T.phenotypes}</th><th>{T.c_exact}</th><th>{T.c_onto}</th><th>{T.c_status}</th></tr></thead>
              <tbody>{cases.map((c) => (
                <tr key={c.p.id} className="click" onClick={() => { setSel(c.p.id); if (c.top) setOpen(c.top.r.id); go('match'); }}>
                  <td className="pf-nw"><button type="button" className="ak-row-action"><b>{c.p.id}</b><br /><span className="ak-dim small">{fill(T.age, { n: c.p.age })}</span></button></td>
                  <td lang="en">{c.p.terms.map((t) => <span key={t} className="fb-q">{label(t)}</span>)}</td>
                  <td>{c.exactTop ? c.exactTop.r.name[lang] : <span className="ak-dim">{T.c_nothing}</span>}</td>
                  <td>{c.top && c.top.score > 0 ? <><b>{c.top.r.name[lang]}</b><span className="ph-bar"><span style={{ width: `${c.top.score * 100}%` }} /></span><span className="ak-dim small">{Math.round(c.top.score * 100)}</span></> : <span className="ak-dim">{T.c_nothing}</span>}</td>
                  <td>{reviewed[c.p.id] ? <span className="ak-tag green">{T.st_done}</span> : <span className="ak-tag amber">{T.st_wait}</span>}</td>
                </tr>
              ))}</tbody>
            </table></div>
          </section>
          <section className="ak-panel">
            <div className="ak-panel-h"><h2>{T.vias}</h2><span className="fb-onto">{T.o_lca}</span></div>
            {vias.length === 0 ? <p className="ak-empty">{T.none}</p> : <table className="ak-table"><tbody>{vias.map(([v, n]) => <tr key={v}><td lang="en"><Term t={v} /></td><td className="ak-dim small">{fill(T.depth, { n: depth(v) })}</td><td className="num"><b>{n}</b></td></tr>)}</tbody></table>}
          </section>
          <p className="ak-fine">{T.sample}</p>
        </>
      )}

      {page === 'match' && (
        <>
          <div className="ak-cols list">
            <div className="ak-stack">
              <section className="ak-panel"><div className="ak-panel-h"><h2>{T.patients}</h2></div><ul className="ak-rows">{patients.map((p) => <li key={p.id}><button type="button" aria-pressed={p.id === sel} onClick={() => setSel(p.id)}><span className="t">{p.id}<small>{fill(T.age, { n: p.age })}, {p.terms.length}</small></span></button></li>)}</ul></section>
              <section className="ak-panel"><div className="ak-panel-h"><h2>{T.phenotypes}</h2></div>
                <ul className="ph-terms">{cur.terms.map((t) => <li key={t}><span><Term t={t} /></span><button type="button" className="ak-btn" onClick={() => edit(cur.terms.filter((x) => x !== t))}>{T.remove}</button></li>)}</ul>
                <div className="ak-panel-b ph-add"><input className="ak-input" value={q} onChange={(e) => setQ(e.target.value)} placeholder={T.search} aria-label={T.add} />
                  {adding && <p className="ak-fine">{fill(T.loading, { t: adding })}</p>}
                  {hits.length > 0 && <ul className="ak-rows">{hits.map((h) => <li key={h.t}><button type="button" onClick={() => addTerm(h.t, h.l)}><span className="t">{h.l}<small>{h.t}</small></span></button></li>)}</ul>}
                </div>
              </section>
            </div>
            <div className="ak-stack">
              <section className="ak-panel"><div className="ak-panel-h"><h2>{T.ranking} · {cur.id}</h2><span className="fb-onto">{T.o_isa}</span><button type="button" className={`ak-btn${reviewed[cur.id] ? '' : ' primary'}`} onClick={() => setReviewed((r) => ({ ...r, [cur.id]: !r[cur.id] }))}>{reviewed[cur.id] ? T.st_done : T.mark}</button></div>
                <div className="ak-scroll"><table className="ak-table">
                  <thead><tr><th>{T.nav_profiles}</th><th className="num">{T.exact}</th><th>{T.onto}</th></tr></thead>
                  <tbody>{rank.map((x) => <tr key={x.r.id} className={`click${x.r.id === detail.r.id ? ' on' : ''}`} onClick={() => setOpen(x.r.id)}><td><button type="button" className="ak-row-action">{x.r.name[lang]} <span className="ak-dim ak-mono">{x.r.id}</span></button></td><td className="num">{x.exact}</td><td><span className="ph-bar"><span style={{ width: `${x.score * 100}%` }} /></span> <span className="ph-pct">{Math.round(x.score * 100)}</span></td></tr>)}</tbody>
                </table></div>
              </section>
              <section className="ak-panel"><div className="ak-panel-h"><h2>{T.why}</h2><span className="ak-fine">{detail.r.name[lang]}</span></div>
                <div className="ak-scroll"><table className="ak-table">
                  <thead><tr><th>{T.patientTerm}</th><th>{T.profileTerm}</th><th>{T.common}</th><th className="num">{T.score}</th></tr></thead>
                  <tbody>{detail.pairs.map((p) => <tr key={p.t}><td><Term t={p.t} /></td><td>{p.term ? <Term t={p.term} /> : <span className="ak-dim">{T.none}</span>}</td><td>{!p.term ? '' : p.t === p.term ? <span className="ak-tag green">{T.same}</span> : depth(p.via) <= 1 ? <span className="ak-dim">{label(p.via)}</span> : <span className="ak-tag accent">{label(p.via)}</span>}</td><td className="num">{Math.round(p.sim * 100)}</td></tr>)}</tbody>
                </table></div>
              </section>
            </div>
          </div>
          <p className="ak-fine">{T.sample}</p>
        </>
      )}
      {page === 'profiles' && (
        <div className="ak-cols">{profiles.map((r) => <section key={r.id} className="ak-panel"><div className="ak-panel-h"><h2>{r.name[lang]}</h2><span className="ak-mono ak-dim">{r.id}</span></div><ul className="ph-terms">{r.terms.map((t) => <li key={t}><span><Term t={t} /></span></li>)}</ul></section>)}</div>
      )}
      {page === 'terms' && (
        <>
          <p className="ak-lede">{fill(T.terms_note, { n: EXCERPT.total.toLocaleString(locale) })} <a href={`/${locale}/ontologies/hp`}>{T.hub}</a></p>
          <section className="ak-panel">
            <div className="ak-panel-h"><h2><Term t={at} /></h2>{at !== 'HP:0000118' && <button type="button" className="ak-btn" onClick={() => setAt('HP:0000118')}>{T.top}</button>}</div>
            <div className="ak-cols ph-tree">
              <div><p className="ak-fine">{T.parents}</p><ul className="ak-rows">{(TERMS[at]?.p || []).map((t) => <li key={t}><button type="button" onClick={() => setAt(t)}><span className="t">{label(t)}<small>{t}</small></span></button></li>)}</ul></div>
              <div><p className="ak-fine">{T.children} ({(TERMS[at]?.k ?? (KIDS.get(at) || []).length).toLocaleString(locale)})</p><ul className="ak-rows">{(KIDS.get(at) || []).sort((a, b) => label(a).localeCompare(label(b))).map((t) => <li key={t}><button type="button" onClick={() => setAt(t)}><span className="t">{label(t)}<small>{t}{TERMS[t]?.k ? `, ${TERMS[t].k}` : KIDS.get(t) ? `, ${KIDS.get(t)!.length}` : ''}</small></span></button></li>)}</ul></div>
            </div>
          </section>
        </>
      )}
    </AppShell>
  );
}
