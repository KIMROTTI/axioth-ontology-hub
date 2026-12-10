'use client';
// Phenomatch: 환자의 증상(HPO 용어)과 참조 프로필을 용어의 상하 관계로 견줘 순위를 매긴다.
import { useMemo, useState } from 'react';
import AppShell, { type NavGroup } from './AppShell';
import { useHashPage } from './CaseModal';
import hpo from '../../content/sim/hpo-excerpt.json';
import { PATIENTS, PROFILES, TEXT } from '../../content/demos/pheno';

const TERMS = (hpo as unknown as { terms: Record<string, { l: string; p: string[] }> }).terms;
const NAV = ['match', 'profiles', 'terms'] as const;
const fill = (s: string, v: Record<string, string | number | undefined>) => Object.entries(v).reduce((a, [k, x]) => a.replaceAll(`{${k}}`, String(x ?? '')), s);
const ROOT = 'HP:0000001';
// 용어와 그 모든 상위 용어, 맨 위에서의 깊이.
const anc = new Map<string, Set<string>>();
const up = (t: string): Set<string> => { let s = anc.get(t); if (!s) { s = new Set([t]); anc.set(t, s); for (const p of TERMS[t]?.p || []) for (const a of up(p)) s.add(a); } return s; };
const depthMemo = new Map<string, number>();
const depth = (t: string): number => { if (!depthMemo.has(t)) depthMemo.set(t, t === ROOT || !(TERMS[t]?.p.length) ? 0 : 1 + Math.max(...TERMS[t].p.map(depth))); return depthMemo.get(t)!; };
const KIDS = (() => { const m = new Map<string, string[]>(); for (const [k, v] of Object.entries(TERMS)) for (const p of v.p) m.set(p, [...(m.get(p) || []), k]); return m; })();
/** 두 용어가 함께 속한 가장 구체적인 상위 용어와, 그 깊이로 낸 비슷한 정도(0~1). */
function link(a: string, b: string) {
  let best = ROOT;
  for (const x of up(a)) if (up(b).has(x) && depth(x) > depth(best)) best = x;
  return { via: best, sim: Math.max(depth(a), depth(b)) ? depth(best) / Math.max(depth(a), depth(b)) : 0 };
}
const label = (t: string) => TERMS[t]?.l || t;
const url = (t: string) => `https://hpo.jax.org/browse/term/${t}`;

export default function PhenoApp({ locale }: { locale: string }) {
  const lang = locale === 'ko' ? 'ko' : 'en';
  const T = TEXT[lang] as Record<string, string>;
  const [page] = useHashPage(NAV);
  const [patients, setPatients] = useState(() => PATIENTS.map((p) => ({ ...p, terms: p.terms.filter((t) => TERMS[t]) })));
  const [sel, setSel] = useState(patients[0].id);
  const [open, setOpen] = useState('R-01');
  const [q, setQ] = useState('');
  const [at, setAt] = useState('HP:0000118');
  const cur = patients.find((p) => p.id === sel)!;
  const profiles = useMemo(() => PROFILES.map((r) => ({ ...r, terms: r.terms.filter((t) => TERMS[t]) })), []);
  const rank = useMemo(() => profiles.map((r) => {
    const pairs = cur.terms.map((t) => { let b = { term: '', via: ROOT, sim: 0 }; for (const x of r.terms) { const l = link(t, x); if (l.sim > b.sim) b = { term: x, ...l }; } return { t, ...b }; });
    return { r, pairs, exact: cur.terms.filter((t) => r.terms.includes(t)).length, score: pairs.length ? pairs.reduce((n, p) => n + p.sim, 0) / pairs.length : 0 };
  }).sort((a, b) => b.score - a.score), [cur, profiles]);
  const hits = q.trim().length < 2 ? [] : Object.keys(TERMS).filter((t) => !cur.terms.includes(t) && depth(t) > 1 && (label(t).toLowerCase().includes(q.toLowerCase()) || t.includes(q))).slice(0, 8);
  const edit = (terms: string[]) => setPatients((ps) => ps.map((p) => (p.id === sel ? { ...p, terms } : p)));
  const detail = rank.find((x) => x.r.id === open) || rank[0];
  const nav: NavGroup[] = [{ items: [{ id: 'match', label: T.nav_match, icon: 'users' }, { id: 'profiles', label: T.nav_profiles, icon: 'doc' }, { id: 'terms', label: T.nav_terms, icon: 'tree' }] }];
  const Term = ({ t }: { t: string }) => <><span>{label(t)}</span> <a className="ak-mono" href={url(t)} target="_blank" rel="noopener noreferrer">{t}</a></>;

  return (
    <AppShell locale={locale} theme="th-pheno" brand="Phenomatch" workspace={T.product} badge={T.badge} nav={nav} page={page} close={T.close} user="DR">
      {page === 'match' && (
        <>
          <p className="ak-lede">{T.purpose}</p>
          <dl className="ak-kpis">
            <div><dt>{T.k_exact}</dt><dd>{rank.filter((x) => x.exact > 0).length}<small> {fill(T.hits, { n: '' }).trim()}</small></dd></div>
            <div className="green"><dt>{T.k_onto}</dt><dd>{rank.filter((x) => x.score >= 0.5).length}<small> {fill(T.hits, { n: '' }).trim()}</small></dd></div>
            <div><dt>{T.k_terms}</dt><dd>{Object.keys(TERMS).length}</dd></div>
          </dl>
          <div className="ak-cols list">
            <div className="ak-stack">
              <section className="ak-panel"><div className="ak-panel-h"><h2>{T.patients}</h2></div><ul className="ak-rows">{patients.map((p) => <li key={p.id}><button type="button" aria-pressed={p.id === sel} onClick={() => setSel(p.id)}><span className="t">{p.id}<small>{fill(T.age, { n: p.age })}, {p.terms.length}</small></span></button></li>)}</ul></section>
              <section className="ak-panel"><div className="ak-panel-h"><h2>{T.phenotypes}</h2></div>
                <ul className="ph-terms">{cur.terms.map((t) => <li key={t}><span><Term t={t} /></span><button type="button" className="ak-btn" onClick={() => edit(cur.terms.filter((x) => x !== t))}>{T.remove}</button></li>)}</ul>
                <div className="ak-panel-b ph-add"><input className="ak-input" value={q} onChange={(e) => setQ(e.target.value)} placeholder={T.search} aria-label={T.add} />
                  {hits.length > 0 && <ul className="ak-rows">{hits.map((t) => <li key={t}><button type="button" onClick={() => { edit([...cur.terms, t]); setQ(''); }}><span className="t">{label(t)}<small>{t}</small></span></button></li>)}</ul>}
                </div>
              </section>
            </div>
            <div className="ak-stack">
              <section className="ak-panel"><div className="ak-panel-h"><h2>{T.ranking}</h2></div>
                <div className="ak-scroll"><table className="ak-table">
                  <thead><tr><th>{T.nav_profiles}</th><th className="num">{T.exact}</th><th>{T.onto}</th></tr></thead>
                  <tbody>{rank.map((x) => <tr key={x.r.id} className={`click${x.r.id === detail.r.id ? ' on' : ''}`} onClick={() => setOpen(x.r.id)}><td>{x.r.name[lang]} <span className="ak-dim ak-mono">{x.r.id}</span></td><td className="num">{x.exact}</td><td><span className="ph-bar"><span style={{ width: `${x.score * 100}%` }} /></span> <span className="ph-pct">{Math.round(x.score * 100)}</span></td></tr>)}</tbody>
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
          <p className="ak-lede">{fill(T.terms_note, { n: Object.keys(TERMS).length })} <a href={`/${locale}/ontologies/hp`}>{T.hub}</a></p>
          <section className="ak-panel">
            <div className="ak-panel-h"><h2><Term t={at} /></h2>{at !== 'HP:0000118' && <button type="button" className="ak-btn" onClick={() => setAt('HP:0000118')}>{T.top}</button>}</div>
            <div className="ak-cols ph-tree">
              <div><p className="ak-fine">{T.parents}</p><ul className="ak-rows">{(TERMS[at]?.p || []).map((t) => <li key={t}><button type="button" onClick={() => setAt(t)}><span className="t">{label(t)}<small>{t}</small></span></button></li>)}</ul></div>
              <div><p className="ak-fine">{T.children} ({(KIDS.get(at) || []).length})</p><ul className="ak-rows">{(KIDS.get(at) || []).sort((a, b) => label(a).localeCompare(label(b))).map((t) => <li key={t}><button type="button" onClick={() => setAt(t)}><span className="t">{label(t)}<small>{t}{KIDS.get(t) ? `, ${KIDS.get(t)!.length}` : ''}</small></span></button></li>)}</ul></div>
            </div>
          </section>
        </>
      )}
    </AppShell>
  );
}
