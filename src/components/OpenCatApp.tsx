'use client';
// OpenCat: 세 포털의 데이터셋 목록을 DCAT로 모으는 카탈로그 운영 화면.
// 칸 이름은 DCAT·Dublin Core 용어에, 주제와 라이선스 값은 공통 어휘에 맞추고(값 대응표 = skos:exactMatch), 검색은 언어마다 이름이 붙은 SKOS 개념으로 하며,
// DCAT-AP의 필수·권장 칸으로 점검한다. 대응표를 더하면 다시 수집한 것처럼 바로 계산한다.
import { useMemo, useState } from 'react';
import AppShell, { type NavGroup } from './AppShell';
import { useHashPage } from './CaseModal';
import { CONCEPTS, FILETYPE_URI, LICENCES, PORTALS, TARGET, TEXT, THEME_URI, THEMES, type Portal } from '../../content/demos/opencat';

const NAV = ['dashboard', 'search', 'portals', 'quality', 'export'] as const;
const fill = (s: string, v: Record<string, string | number | undefined>) => Object.entries(v).reduce((a, [k, x]) => a.replaceAll(`{${k}}`, String(x ?? '')), s);
type Kind = 'required' | 'date' | 'themeMiss' | 'licenceMiss';
type Issue = { kind: Kind; a: string; field: string };
type Dataset = { id: string; portal: Portal; raw: Record<string, string>; title: string; description: string; issued: string | null; theme: string | null; licence: string | null; format: string; concepts: string[]; issues: Issue[] };
type Extra = Record<string, { themes: Record<string, string>; licences: Record<string, string> }>;
const LEVEL: Record<Kind, 'mandatory' | 'recommended' | 'optional'> = { required: 'mandatory', themeMiss: 'recommended', licenceMiss: 'recommended', date: 'optional' };

function readDate(v: string, how: Portal['date']): string | null {
  const m = how === 'iso' ? v.match(/^(\d{4})-(\d{2})-(\d{2})$/) : v.match(/^(\d{2})[./](\d{2})[./](\d{4})$/);
  if (!m) return null;
  const [y, mo, d] = how === 'iso' ? [m[1], m[2], m[3]] : how === 'dmy' ? [m[3], m[2], m[1]] : [m[3], m[1], m[2]];
  const days = new Date(Date.UTC(+y, +mo, 0)).getUTCDate();
  return +mo >= 1 && +mo <= 12 && +d >= 1 && +d <= days ? `${y}-${mo}-${d}` : null;
}
const norm = (s: string) => s.toLowerCase().normalize('NFC');
const labelsOf = (c: (typeof CONCEPTS)[number]) => [...Object.values(c.pref), ...c.alt];
/** 데이터셋 제목과 설명에 개념의 어느 언어 이름이든 들어 있으면 그 개념을 단다. */
const conceptsFor = (text: string) => CONCEPTS.filter((c) => labelsOf(c).some((l) => norm(text).includes(norm(l)))).map((c) => c.id);
function harvest(p: Portal, extra: Extra[string]): Dataset[] {
  return p.records.map((raw, i) => {
    const g = (k: string) => raw[p.fields[k]] ?? '';
    const issues: Issue[] = [];
    for (const t of TARGET) if (t.level === 'mandatory' && !g(t.key)) issues.push({ kind: 'required', a: t.term, field: t.key });
    const issued = readDate(g('issued'), p.date); if (!issued) issues.push({ kind: 'date', a: g('issued'), field: 'issued' });
    const theme = p.themes[g('theme')] ?? extra.themes[g('theme')] ?? null; if (!theme) issues.push({ kind: 'themeMiss', a: g('theme'), field: 'theme' });
    const licence = p.licences[g('licence')] ?? extra.licences[g('licence')] ?? null; if (!licence) issues.push({ kind: 'licenceMiss', a: g('licence'), field: 'licence' });
    return { id: `${p.id}-${i + 1}`, portal: p, raw, title: g('title'), description: g('description'), issued, theme, licence, format: g('format').toUpperCase(), concepts: conceptsFor(`${g('title')} ${g('description')}`), issues };
  });
}

export default function OpenCatApp({ locale }: { locale: string }) {
  const lang = locale === 'ko' ? 'ko' : 'en';
  const T = TEXT[lang] as Record<string, string>;
  const [page, go] = useHashPage(NAV);
  const [extra, setExtra] = useState<Extra>(() => Object.fromEntries(PORTALS.map((p) => [p.id, { themes: {}, licences: {} }])));
  const [reported, setReported] = useState<Record<string, boolean>>({});
  const [log, setLog] = useState<string[]>([]);
  const [sel, setSel] = useState(PORTALS[1].id);
  const [selDs, setSelDs] = useState('nordia-1');
  const [q, setQ] = useState(lang === 'ko' ? '버스 정류장' : 'bus stop');
  const [theme, setTheme] = useState('');
  const [pick, setPick] = useState<Record<string, string>>({});
  const all = useMemo(() => PORTALS.flatMap((p) => harvest(p, extra[p.id])), [extra]);
  const pname = (p: Portal) => p.name[lang];
  const issueKey = (d: Dataset, i: Issue) => `${d.id}:${i.field}`;
  const issues = all.flatMap((d) => d.issues.map((i) => ({ ...i, d }))).filter((x) => !reported[issueKey(x.d, x)]);
  const reportedList = all.flatMap((d) => d.issues.map((i) => ({ ...i, d }))).filter((x) => reported[issueKey(x.d, x)]);
  const conformant = (d: Dataset) => !d.issues.some((i) => LEVEL[i.kind] !== 'optional');
  const score = (p: Portal) => { const ds = all.filter((d) => d.portal.id === p.id); const checks = ds.length * 4; const bad = ds.reduce((n, d) => n + d.issues.length, 0); return Math.round(((checks - bad) / checks) * 100); };

  // 개념 검색: 질의가 어느 언어의 이름(prefLabel)이나 다른 이름(altLabel)과 맞으면 그 개념이 달린 데이터셋을 모두 낸다.
  const hitConcepts = q.trim() ? CONCEPTS.filter((c) => labelsOf(c).some((l) => norm(l).includes(norm(q.trim())) || norm(q.trim()).includes(norm(l)))) : [];
  const textHits = (d: Dataset) => !!q.trim() && norm(`${d.title} ${d.description}`).includes(norm(q.trim()));
  const found = all.filter((d) => (!theme || d.theme === theme) && (!q.trim() || textHits(d) || d.concepts.some((c) => hitConcepts.some((h) => h.id === c))));
  const textOnly = all.filter((d) => textHits(d)).length;

  const addMap = (p: Portal, kind: 'themes' | 'licences', v: string, to: string) => {
    if (!to) return;
    setExtra((e) => ({ ...e, [p.id]: { ...e[p.id], [kind]: { ...e[p.id][kind], [v]: to } } }));
    setLog((l) => [fill(T.log_map, { portal: pname(p), v, to: kind === 'themes' ? THEMES[to][lang] : to }), ...l]);
  };
  const report = (d: Dataset, i: Issue) => { setReported((r) => ({ ...r, [issueKey(d, i)]: true })); setLog((l) => [fill(T.log_report, { portal: pname(d.portal), ds: d.title }), ...l]); };

  const nav: NavGroup[] = [{ items: [{ id: 'dashboard', label: T.nav_dash, icon: 'chart' }, { id: 'search', label: T.nav_search, icon: 'search' }, { id: 'portals', label: T.nav_portals, icon: 'globe' }, { id: 'quality', label: T.nav_quality, icon: 'check', count: issues.length }, { id: 'export', label: T.nav_export, icon: 'code' }] }];
  const Onto = ({ k }: { k: string }) => <span className="fb-onto">{T[`onto_${k}`]}</span>;
  const ThemeTag = ({ d }: { d: Dataset }) => (d.theme ? <span className="ak-tag accent">{THEMES[d.theme][lang]}</span> : <span className="ak-tag">{T.unmapped}</span>);
  const Table = ({ rows }: { rows: Dataset[] }) => (
    <div className="ak-scroll"><table className="ak-table fb-tbl">
      <thead><tr><th>{T.title}</th><th>{T.portal}</th><th>{T.theme}</th><th>{T.issued}</th><th>{T.licence}</th><th>{T.format}</th></tr></thead>
      <tbody>{rows.map((d) => <tr key={d.id} className="click" onClick={() => { setSelDs(d.id); go('export'); }}><td><button type="button" className="ak-row-action"><span lang={d.portal.lang}>{d.title}</span><br /><span className="ak-dim small" lang={d.portal.lang}>{d.description}</span></button></td><td className="pf-nw">{pname(d.portal)} <span className="oc-lang">{d.portal.lang}</span></td><td><ThemeTag d={d} /></td><td className="ak-mono pf-nw">{d.issued ?? <span className="ak-tag">{T.unmapped}</span>}</td><td className="pf-nw">{d.licence ?? <span className="ak-tag">{T.unmapped}</span>}</td><td className="ak-mono">{d.format}</td></tr>)}</tbody>
    </table></div>
  );
  const IssueRow = ({ x, compact }: { x: Issue & { d: Dataset }; compact?: boolean }) => {
    const k = issueKey(x.d, x); const p = x.d.portal;
    const mapKind = x.kind === 'themeMiss' ? 'themes' : x.kind === 'licenceMiss' ? 'licences' : null;
    const opts = mapKind === 'themes' ? Object.entries(THEMES).map(([c, v]) => [c, v[lang]]) : Object.keys(LICENCES).map((l) => [l, l]);
    return (
      <tr>
        <td><span className={`ak-tag ${LEVEL[x.kind] === 'mandatory' ? 'red' : LEVEL[x.kind] === 'recommended' ? 'amber' : ''}`}>{T[x.kind]}</span>{!compact && <><br /><span className="ak-dim small">{T.level} {T[`lv_${LEVEL[x.kind]}`]} · <span className="ak-mono">{TARGET.find((t) => t.key === x.field)!.term}</span></span></>}</td>
        <td><span lang={p.lang}>{x.d.title}</span><br /><span className="ak-dim small">{pname(p)}</span></td>
        <td className="ak-mono" lang={p.lang}>{x.kind !== 'required' && x.a ? `"${x.a}"` : '—'}</td>
        {!compact && <td className="num pf-nw">{mapKind ? (
          <span className="oc-fix"><select className="ak-input" aria-label={T.fix_pick} value={pick[k] || ''} onChange={(e) => setPick((s) => ({ ...s, [k]: e.target.value }))}><option value="">{T.fix_pick}</option>{opts.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
            <button type="button" className="ak-btn primary" disabled={!pick[k]} onClick={() => addMap(p, mapKind, x.a, pick[k])}>{T.fix_map}</button></span>
        ) : <button type="button" className="ak-btn" onClick={() => report(x.d, x)}>{T.fix_report}</button>}</td>}
      </tr>
    );
  };

  const portalSets = (p: Portal) => all.filter((d) => d.portal.id === p.id);
  const themeRows = [...Object.keys(THEMES), ''].map((t) => ({ t, by: PORTALS.map((p) => portalSets(p).filter((d) => (d.theme ?? '') === t).length) }));
  const maxTheme = Math.max(...themeRows.map((r) => r.by.reduce((a, b) => a + b, 0)));
  const cur = PORTALS.find((p) => p.id === sel)!;
  const curSets = portalSets(cur);
  const ds = all.find((d) => d.id === selDs) || all[0];

  const ttl = (d: Dataset) => {
    const L = [`@prefix dcat: <http://www.w3.org/ns/dcat#> .`, `@prefix dct: <http://purl.org/dc/terms/> .`, '', `<https://opencat.example/dataset/${d.id}> a dcat:Dataset ;`, `  dct:title "${d.title}"@${d.portal.lang} ;`];
    if (d.description) L.push(`  dct:description "${d.description}"@${d.portal.lang} ;`);
    if (d.issued) L.push(`  dct:issued "${d.issued}"^^xsd:date ;`);
    if (d.theme) L.push(`  dcat:theme <${THEME_URI}${d.theme}> ;`);
    for (const c of d.concepts) L.push(`  dct:subject <https://opencat.example/concept/${c}> ;`);
    L.push(`  dct:publisher <https://opencat.example/portal/${d.portal.id}> ;`, `  dcat:distribution [`, `    a dcat:Distribution ;`, `    dct:format <${FILETYPE_URI}${d.format}> ;`);
    if (d.licence) L.push(`    dct:license <${LICENCES[d.licence]}> ;`);
    L[L.length - 1] = L[L.length - 1].replace(/ ;$/, '');
    L.push('  ] .');
    return L.join('\n');
  };

  return (
    <AppShell locale={locale} theme="th-opencat" layout="top" brand="OpenCat" workspace={T.product} badge={T.badge} nav={nav} page={page} close={T.close} user="EU">
      {page === 'dashboard' && (
        <>
          <dl className="ak-kpis">
            <div><dt>{T.k_datasets}</dt><dd>{all.length} <small>{fill(T.k_sub_portals, { n: PORTALS.length })}</small></dd></div>
            <div className={all.filter(conformant).length === all.length ? 'green' : ''}><dt>{T.k_conform}</dt><dd>{all.filter(conformant).length}<small> / {all.length}</small></dd></div>
            <div><dt>{T.k_findable}</dt><dd>{all.filter((d) => d.theme).length}<small> / {all.length}</small></dd></div>
            <div className={issues.length ? 'amber' : 'green'}><dt>{T.k_issues}</dt><dd>{issues.length}</dd></div>
          </dl>
          <section className="ak-panel">
            <div className="ak-panel-h"><h2>{T.harvest}</h2><Onto k="dcat" /></div>
            <div className="ak-scroll"><table className="ak-table">
              <thead><tr><th>{T.h_portal}</th><th>{T.h_lang}</th><th className="num">{T.h_records}</th><th>{T.h_fields}</th><th>{T.h_score}</th><th className="num">{T.h_issues}</th><th>{T.h_last}</th></tr></thead>
              <tbody>{PORTALS.map((p) => { const s = score(p); const n = issues.filter((x) => x.d.portal.id === p.id).length; return (
                <tr key={p.id} className="click" onClick={() => { setSel(p.id); go('portals'); }}><td><button type="button" className="ak-row-action"><b>{pname(p)}</b></button></td><td><span className="oc-lang">{p.lang}</span></td><td className="num">{p.records.length}</td><td>{Object.keys(p.fields).length} / {TARGET.length}</td>
                  <td><span className="oc-score"><span className="pf-meter"><span style={{ width: `${s}%`, background: s === 100 ? 'var(--green)' : s >= 85 ? 'var(--a)' : 'var(--amber)' }} /></span><b>{s}%</b></span></td>
                  <td className="num">{n ? <span className="ak-tag amber">{n}</span> : <span className="ak-tag green">0</span>}</td><td className="ak-mono ak-dim">{p.harvested}</td></tr>
              ); })}</tbody>
            </table></div>
          </section>
          <div className="pf-dash">
            <section className="ak-panel">
              <div className="ak-panel-h"><h2>{T.open_issues}</h2><Onto k="shacl" /><button type="button" className="linklike" onClick={() => go('quality')}>{T.all}</button></div>
              {issues.length === 0 ? <p className="ak-empty">{T.ok}</p> : <div className="ak-scroll"><table className="ak-table fb-tbl"><thead><tr><th>{T.i_kind}</th><th>{T.i_dataset}</th><th>{T.i_value}</th></tr></thead><tbody>{issues.map((x, i) => <IssueRow key={i} x={x} compact />)}</tbody></table></div>}
            </section>
            <section className="ak-panel">
              <div className="ak-panel-h"><h2>{T.by_theme}</h2><span className="oc-legend">{PORTALS.map((p, i) => <span key={p.id}><i className={`oc-c${i}`} />{pname(p)}</span>)}</span></div>
              <div className="ak-panel-b oc-themes">{themeRows.map((r) => { const n = r.by.reduce((a, b) => a + b, 0); return (
                <div key={r.t || 'none'}><span className={r.t ? undefined : 'ak-dim'}>{r.t ? THEMES[r.t][lang] : T.unthemed}</span><span className="oc-bar" style={{ width: `${(n / maxTheme) * 100}%` }}>{r.by.map((v, i) => v > 0 && <i key={i} className={`oc-c${i}`} style={{ flex: v }} />)}</span><b>{n}</b></div>
              ); })}</div>
            </section>
          </div>
          {log.length > 0 && <section className="ak-panel"><div className="ak-panel-h"><h2>{T.log}</h2></div><ul className="fb-log">{log.slice(0, 5).map((l, i) => <li key={i}>{l}</li>)}</ul></section>}
          <p className="ak-fine">{T.note}</p>
        </>
      )}

      {page === 'search' && (
        <>
          <section className="ak-panel">
            <div className="ak-panel-b oc-search">
              <input className="ak-input" value={q} onChange={(e) => setQ(e.target.value)} placeholder={T.q} aria-label={T.q} />
              <span className="ak-fine">{T.q_try}</span>{(lang === 'ko' ? ['버스 정류장', '대기질', '병원', '학생'] : ['bus stop', 'air quality', 'Krankenhaus', 'escolar']).map((x) => <button key={x} type="button" className="ak-tag" onClick={() => setQ(x)}>{x}</button>)}
              <div className="ak-seg" role="group" aria-label={T.theme}><button type="button" aria-pressed={!theme} onClick={() => setTheme('')}>{T.any}</button>{Object.entries(THEMES).map(([k, v]) => <button key={k} type="button" aria-pressed={theme === k} onClick={() => setTheme(k)}>{v[lang]}</button>)}</div>
            </div>
          </section>
          {hitConcepts.length > 0 && (
            <section className="ak-panel">
              <div className="ak-panel-h"><h2>{T.concept}</h2><Onto k="skos" /><span className="ak-fine">{fill(T.text_hit, { a: textOnly, b: found.length })}</span></div>
              <div className="oc-concepts">{hitConcepts.map((c) => (
                <div key={c.id}><p><b>{c.pref[lang]}</b> <span className="ak-mono ak-dim small">concept/{c.id}</span> <span className="ak-tag accent">{THEMES[c.theme][lang]}</span></p>
                  <p className="fb-names">{(['ko', 'en', 'es', 'de'] as const).map((l) => <span key={l} className="fb-name" lang={l}><small>{l}</small>{c.pref[l]}</span>)}{c.alt.map((a) => <span key={a} className="fb-name oc-alt">{a}</span>)}</p></div>
              ))}</div>
            </section>
          )}
          <section className="ak-panel"><div className="ak-panel-h"><h2>{fill(T.results, { n: found.length })}</h2></div>{found.length === 0 ? <p className="ak-empty">{T.none}</p> : <Table rows={found} />}</section>
        </>
      )}

      {page === 'portals' && (
        <div className="ak-cols list">
          <section className="ak-panel"><ul className="ak-rows">{PORTALS.map((p) => <li key={p.id}><button type="button" aria-pressed={p.id === sel} onClick={() => setSel(p.id)}><span className="t">{pname(p)}<small>{p.lang} · {p.records.length} · {score(p)}%</small></span></button></li>)}</ul></section>
          <div className="ak-stack">
            <section className="ak-panel">
              <div className="ak-panel-h"><h2>{T.mapping}</h2><Onto k="dcat" /></div>
              <div className="ak-scroll"><table className="ak-table">
                <thead><tr><th>{T.theirs}</th><th>{T.ours}</th><th>{T.level}</th><th>{T.sample}</th><th>{T.mapped}</th></tr></thead>
                <tbody>{TARGET.map((t) => { const d = curSets[0]; const raw = d.raw[cur.fields[t.key]]; const v = t.key === 'theme' ? (d.theme ? `${THEMES[d.theme][lang]} (${d.theme})` : null) : t.key === 'issued' ? d.issued : t.key === 'licence' ? d.licence : raw; return (
                  <tr key={t.key}><td className="ak-mono">{cur.fields[t.key]}</td><td className="ak-mono">{t.term}</td><td><span className={`ak-tag ${t.level === 'mandatory' ? 'red' : t.level === 'recommended' ? 'amber' : ''}`}>{T[`lv_${t.level}`]}</span></td><td lang={cur.lang}>{raw}</td><td>{v ?? <span className="ak-tag">{T.unmapped}</span>}</td></tr>
                ); })}</tbody>
              </table></div>
            </section>
            <section className="ak-panel">
              <div className="ak-panel-h"><h2>{T.values}</h2><Onto k="vocab" /></div>
              <table className="ak-table"><thead><tr><th>{T.v_theirs}</th><th>{T.v_ours}</th></tr></thead>
                <tbody>
                  {Object.entries({ ...cur.themes, ...extra[cur.id].themes }).map(([v, c]) => <tr key={'t' + v}><td lang={cur.lang}>{v}</td><td><span className="ak-tag accent">{THEMES[c][lang]}</span> <span className="ak-mono ak-dim small">data-theme/{c}</span>{extra[cur.id].themes[v] && <span className="ak-tag green">{T.fixed}</span>}</td></tr>)}
                  {Object.entries({ ...cur.licences, ...extra[cur.id].licences }).map(([v, c]) => <tr key={'l' + v}><td lang={cur.lang}>{v}</td><td>{c} <span className="ak-mono ak-dim small">{LICENCES[c].replace('https://', '')}</span>{extra[cur.id].licences[v] && <span className="ak-tag green">{T.fixed}</span>}</td></tr>)}
                </tbody></table>
            </section>
            <section className="ak-panel"><Table rows={curSets} /></section>
          </div>
        </div>
      )}

      {page === 'quality' && (
        <>
          <section className="ak-panel">
            <div className="ak-panel-h"><h2>{T.open_issues}</h2><Onto k="shacl" /></div>
            {issues.length === 0 ? <p className="ak-empty">{T.ok}</p> : <div className="ak-scroll"><table className="ak-table fb-tbl"><thead><tr><th>{T.i_kind}</th><th>{T.i_dataset}</th><th>{T.i_value}</th><th className="num">{T.i_fix}</th></tr></thead><tbody>{issues.map((x) => <IssueRow key={issueKey(x.d, x)} x={x} />)}</tbody></table></div>}
          </section>
          {reportedList.length > 0 && <section className="ak-panel"><div className="ak-panel-h"><h2>{T.reported}</h2></div><table className="ak-table"><tbody>{reportedList.map((x) => <tr key={issueKey(x.d, x)}><td><span className="ak-tag">{T[x.kind]}</span></td><td lang={x.d.portal.lang}>{x.d.title}</td><td className="ak-dim">{pname(x.d.portal)}</td></tr>)}</tbody></table></section>}
        </>
      )}

      {page === 'export' && (
        <div className="ak-cols list">
          <section className="ak-panel"><ul className="ak-rows">{all.map((d) => <li key={d.id}><button type="button" aria-pressed={d.id === ds.id} onClick={() => setSelDs(d.id)}><span className={`ak-dot ${conformant(d) ? '' : 'amber'}`} aria-hidden="true" /><span className="t"><span lang={d.portal.lang}>{d.title}</span><small>{pname(d.portal)}</small></span></button></li>)}</ul></section>
          <section className="ak-panel"><div className="ak-panel-h"><h2 lang={ds.portal.lang}>{ds.title}</h2><a className="linklike" href={`/${locale}/ontologies/dcat`}>{T.ex_hub}</a></div><p className="ak-panel-b ak-fine">{T.ex_note}</p><pre className="ak-code" lang="en"><code>{ttl(ds)}</code></pre></section>
        </div>
      )}
    </AppShell>
  );
}
