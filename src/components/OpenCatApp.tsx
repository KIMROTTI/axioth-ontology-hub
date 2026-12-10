'use client';
// OpenCat: 포털마다 다르게 적힌 데이터셋 목록을 DCAT 용어에 맞춰 한곳에서 찾게 하고, 맞추다 드러난 빈틈을 보여 준다.
import { useMemo, useState } from 'react';
import AppShell, { type NavGroup } from './AppShell';
import { useHashPage } from './CaseModal';
import { LICENCES, PORTALS, TARGET, TEXT, THEMES, type Portal } from '../../content/demos/opencat';

const NAV = ['search', 'portals', 'quality'] as const;
const fill = (s: string, v: Record<string, string | number | undefined>) => Object.entries(v).reduce((a, [k, x]) => a.replaceAll(`{${k}}`, String(x ?? '')), s);
type Dataset = { portal: Portal; raw: Record<string, string>; title: string; description: string; issued: string | null; theme: string | null; licence: string | null; format: string; issues: { kind: 'required' | 'date' | 'themeMiss' | 'licenceMiss'; a: string }[] };
function readDate(v: string, how: Portal['date']): string | null {
  const m = how === 'iso' ? v.match(/^(\d{4})-(\d{2})-(\d{2})$/) : v.match(/^(\d{2})[./](\d{2})[./](\d{4})$/);
  if (!m) return null;
  const [y, mo, d] = how === 'iso' ? [m[1], m[2], m[3]] : how === 'dmy' ? [m[3], m[2], m[1]] : [m[3], m[1], m[2]];
  const days = new Date(Date.UTC(+y, +mo, 0)).getUTCDate();
  return +mo >= 1 && +mo <= 12 && +d >= 1 && +d <= days ? `${y}-${mo}-${d}` : null;
}
function harvest(p: Portal, mapped: boolean): Dataset[] {
  return p.records.map((raw) => {
    const g = (k: string) => raw[p.fields[k]] ?? '';
    const issues: Dataset['issues'] = [];
    const ds: Dataset = { portal: p, raw, title: g('title'), description: g('description'), issued: null, theme: null, licence: null, format: g('format').toUpperCase(), issues };
    if (!mapped) return ds;
    for (const t of TARGET) if (t.required && !g(t.key)) issues.push({ kind: 'required', a: t.term });
    ds.issued = readDate(g('issued'), p.date); if (!ds.issued) issues.push({ kind: 'date', a: g('issued') });
    ds.theme = p.themes[g('theme')] ?? null; if (!ds.theme) issues.push({ kind: 'themeMiss', a: g('theme') });
    ds.licence = p.licences[g('licence')] ?? null; if (!ds.licence) issues.push({ kind: 'licenceMiss', a: g('licence') });
    return ds;
  });
}

export default function OpenCatApp({ locale }: { locale: string }) {
  const lang = locale === 'ko' ? 'ko' : 'en';
  const T = TEXT[lang] as Record<string, string>;
  const [page] = useHashPage(NAV);
  const [on, setOn] = useState<Record<string, boolean>>(() => Object.fromEntries(PORTALS.map((p) => [p.id, true])));
  const [sel, setSel] = useState(PORTALS[1].id);
  const [q, setQ] = useState(''); const [theme, setTheme] = useState('TRAN'); const [licence, setLicence] = useState('');
  const all = useMemo(() => PORTALS.flatMap((p) => harvest(p, on[p.id])), [on]);
  const found = all.filter((d) => (!theme || d.theme === theme) && (!licence || d.licence === licence) && (!q || `${d.title} ${d.description}`.toLowerCase().includes(q.toLowerCase())));
  const issues = all.flatMap((d) => d.issues.map((i) => ({ ...i, d })));
  const cur = PORTALS.find((p) => p.id === sel)!;
  const curSets = all.filter((d) => d.portal.id === sel);
  const nav: NavGroup[] = [{ items: [{ id: 'search', label: T.nav_search, icon: 'search' }, { id: 'portals', label: T.nav_portals, icon: 'globe' }, { id: 'quality', label: T.nav_quality, icon: 'check', count: issues.length }] }];
  const Table = ({ rows }: { rows: Dataset[] }) => (
    <div className="ak-scroll"><table className="ak-table">
      <thead><tr><th>{T.title}</th><th>{T.portal}</th><th>{T.theme}</th><th>{T.issued}</th><th>{T.licence}</th><th>{T.format}</th></tr></thead>
      <tbody>{rows.map((d, i) => <tr key={i}><td>{d.title}<br /><span className="ak-dim">{d.description}</span></td><td>{d.portal.name[lang]}</td><td>{d.theme ? <span className="ak-tag accent">{THEMES[d.theme][lang]}</span> : <span className="ak-tag">{T.unmapped}</span>}</td><td className="ak-mono">{d.issued ?? <span className="ak-tag">{T.unmapped}</span>}</td><td>{d.licence ?? <span className="ak-tag">{T.unmapped}</span>}</td><td className="ak-mono">{d.format}</td></tr>)}</tbody>
    </table></div>
  );
  return (
    <AppShell locale={locale} theme="th-opencat" layout="top" brand="OpenCat" workspace={T.product} badge={T.badge} nav={nav} page={page} close={T.close} user="EU">
      {page === 'search' && (
        <>
          <p className="ak-lede">{T.purpose}</p>
          <dl className="ak-kpis">
            <div><dt>{T.k_datasets}</dt><dd>{all.length}</dd></div><div><dt>{T.k_portals}</dt><dd>{PORTALS.filter((p) => on[p.id]).length}<small> / {PORTALS.length}</small></dd></div>
            <div><dt>{T.k_findable}</dt><dd>{all.filter((d) => d.theme).length}<small> / {all.length}</small></dd></div><div className={issues.length ? 'amber' : 'green'}><dt>{T.k_issues}</dt><dd>{issues.length}</dd></div>
          </dl>
          <section className="ak-panel">
            <div className="ak-panel-h oc-filters">
              <input className="ak-input" value={q} onChange={(e) => setQ(e.target.value)} placeholder={T.q} aria-label={T.q} />
              <div className="ak-seg" role="group" aria-label={T.theme}><button type="button" aria-pressed={!theme} onClick={() => setTheme('')}>{T.all}</button>{Object.entries(THEMES).map(([k, v]) => <button key={k} type="button" aria-pressed={theme === k} onClick={() => setTheme(k)}>{v[lang]}</button>)}</div>
              <select className="ak-input" value={licence} onChange={(e) => setLicence(e.target.value)} aria-label={T.licence}><option value="">{T.licence}: {T.all}</option>{Object.keys(LICENCES).map((l) => <option key={l}>{l}</option>)}</select>
              <span className="ak-fine">{fill(T.results, { n: found.length })}</span>
            </div>
            {found.length === 0 ? <p className="ak-empty">{T.none}</p> : <Table rows={found} />}
          </section>
          <p className="ak-fine">{T.note}</p>
        </>
      )}
      {page === 'portals' && (
        <div className="ak-cols list">
          <section className="ak-panel"><ul className="ak-rows">{PORTALS.map((p) => <li key={p.id}><button type="button" aria-pressed={p.id === sel} onClick={() => setSel(p.id)}><span className={`ak-dot ${on[p.id] ? '' : 'gray'}`} aria-hidden="true" /><span className="t">{p.name[lang]}<small>{p.records.length}</small></span></button></li>)}</ul></section>
          <div className="ak-stack">
            <section className="ak-panel">
              <div className="ak-panel-h"><h2>{T.mapping}</h2><div className="ak-seg" role="group"><button type="button" aria-pressed={on[sel]} onClick={() => setOn((o) => ({ ...o, [sel]: true }))}>{T.on}</button><button type="button" aria-pressed={!on[sel]} onClick={() => setOn((o) => ({ ...o, [sel]: false }))}>{T.off}</button></div></div>
              <div className="ak-scroll"><table className="ak-table">
                <thead><tr><th>{T.theirs}</th><th>{T.ours}</th><th>{T.sample}</th><th>{T.mapped}</th></tr></thead>
                <tbody>{TARGET.map((t) => { const d = curSets[0]; const v = d[t.key as 'title']; return <tr key={t.key}><td className="ak-mono">{cur.fields[t.key]}</td><td className="ak-mono">{t.term}</td><td>{d.raw[cur.fields[t.key]]}</td><td>{!on[sel] && !['title', 'description', 'format'].includes(t.key) ? <span className="ak-tag">{T.unmapped}</span> : t.key === 'theme' && d.theme ? THEMES[d.theme][lang] : v ?? <span className="ak-tag amber">{T.unmapped}</span>}</td></tr>; })}</tbody>
              </table></div>
              {!on[sel] && <p className="ak-panel-b ak-fine">{T.offNote}</p>}
            </section>
            <section className="ak-panel"><Table rows={curSets} /></section>
          </div>
        </div>
      )}
      {page === 'quality' && (
        <section className="ak-panel">{issues.length === 0 ? <p className="ak-empty">{T.ok}</p> : (
          <div className="ak-scroll"><table className="ak-table">
            <thead><tr><th>{T.i_level}</th><th>{T.portal}</th><th>{T.i_dataset}</th><th>{T.i_what}</th></tr></thead>
            <tbody>{issues.map((i, n) => <tr key={n}><td><span className={`ak-tag ${i.kind === 'required' ? 'red' : 'amber'}`}>{T[i.kind]}</span></td><td>{i.d.portal.name[lang]}</td><td>{i.d.title}</td><td>{fill(i.kind === 'required' ? T.d_required : T.d_value, { a: i.a })}</td></tr>)}</tbody>
          </table></div>
        )}</section>
      )}
    </AppShell>
  );
}
