'use client';
// 검색 결과 점검: 가상의 빵집 사이트에 붙은 Schema.org 마크업을 읽어, 검색 결과에 무엇이 나오고 무엇이 왜 빠지는지 보여 주는 앱.
import { useMemo, useState } from 'react';
import AppShell, { type NavGroup } from './AppShell';
import { useHashPage } from './CaseModal';
import { pages as makePages, SITE, TEXT, type DemoPage, type Lang } from '../../content/demos/snippet';
import { analyze, ancestors, minutes, nt, VOCAB, type Issue, type Preview, type Result } from '@/lib/snippet';

const NAV = ['results', 'pages', 'audit', 'vocab', 'triples'] as const;
const fill = (s: string, v: Record<string, string | number | undefined>) => Object.entries(v).reduce((a, [k, x]) => a.replaceAll(`{${k}}`, String(x ?? '')), s);

export default function SnippetApp({ locale }: { locale: string }) {
  const lang: Lang = locale === 'ko' ? 'ko' : 'en';
  const T = TEXT[lang] as Record<string, string>;
  const PAGES = useMemo(() => makePages(lang), [lang]);
  const [page, go] = useHashPage(NAV);
  const [markup, setMarkup] = useState<Record<string, string>>(() => Object.fromEntries(PAGES.map((p) => [p.id, p.broken])));
  const [sel, setSel] = useState('rye');
  const [mode, setMode] = useState<'plain' | 'rich' | 'fixed'>('rich');
  const results = useMemo(() => Object.fromEntries(PAGES.map((p) => [p.id, analyze(markup[p.id], p.visible)])) as Record<string, Result>, [PAGES, markup]);
  const fixedResults = useMemo(() => Object.fromEntries(PAGES.map((p) => [p.id, analyze(p.fixed, p.visible)])) as Record<string, Result>, [PAGES]);
  const all = PAGES.flatMap((p) => results[p.id].issues.map((i) => ({ ...i, page: p })));
  const errors = all.filter((i) => i.level === 'error').length, warns = all.length - errors;
  const complete = (r: Result) => r.preview.kind != null && r.preview.lost.length === 0 && r.issues.length === 0;
  const eligible = PAGES.filter((p) => p.kind !== 'Bakery');
  const say = (i: Issue) => fill(T[i.code === 'unknownProp' && i.b ? 'c_unknownPropNear' : `c_${i.code}`], { a: i.a, b: i.b });
  // 서버와 브라우저가 같은 글자를 내도록 날짜는 글자에서 바로 읽는다.
  const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const fmtDate = (d: string) => { const m = d.match(/^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}:\d{2}))?/); return !m ? d : lang === 'ko' ? `${m[1]}년 ${+m[2]}월 ${+m[3]}일${m[4] ? ` ${m[4]}` : ''}` : `${MONTHS[+m[2] - 1]} ${+m[3]}, ${m[1]}${m[4] ? `, ${m[4]}` : ''}`; };
  const open = (id: string) => { setSel(id); go('pages'); };
  const dot = (r: Result) => (r.issues.some((i) => i.level === 'error') ? 'error' : r.issues.length ? 'warn' : 'ok');

  const Card = ({ p, pv, plain }: { p: DemoPage; pv: Preview; plain?: boolean }) => (
    <article className="mk-result">
      <p className="mk-url"><span className="mk-fav" aria-hidden="true">{SITE.name[lang][0]}</span><span>{SITE.host}</span><span className="ak-dim">{p.path.split('/').filter(Boolean).join(' › ')}</span></p>
      <h3>{p.title} | {SITE.name[lang]}</h3>
      <p className="mk-desc">{p.text}</p>
      {!plain && pv.kind && (pv.rating != null || pv.price || pv.start || pv.time) && (
        <p className="mk-rich">
          {pv.rating != null && <span className="mk-stars"><span aria-hidden="true" style={{ ['--v' as string]: `${(pv.rating / 5) * 100}%` }} /> <b>{pv.rating}</b> <span className="ak-dim">({pv.count})</span></span>}
          {pv.price && <span><b>{pv.price}</b></span>}
          {pv.inStock != null && <span className={pv.inStock ? 'mk-in' : 'mk-out'}>{pv.inStock ? T.stock_in : T.stock_out}</span>}
          {pv.start && <span><b>{fmtDate(pv.start)}</b></span>}
          {pv.place && <span className="ak-dim">{pv.place}</span>}
          {pv.time && <span><b>{fill(T.min, { n: minutes(pv.time) })}</b></span>}
        </p>
      )}
    </article>
  );
  const Lost = ({ pv }: { pv: Preview }) => (pv.lost.length ? <span className="ak-tag red">{T.r_lost}: {pv.lost.map((l) => T[`lost_${l}`]).join(', ')}</span> : null);
  const Level = ({ i }: { i: Issue }) => <span className={`ak-tag ${i.level === 'error' ? 'red' : 'amber'}`}>{T[`level_${i.level}`]}</span>;
  const cur = PAGES.find((p) => p.id === sel) || PAGES[0];
  const res = results[cur.id];
  const tone = (r: Result) => ({ error: 'red', warn: 'amber', ok: '' })[dot(r)];
  const nav: NavGroup[] = [
    { items: [{ id: 'results', label: T.nav_results, icon: 'search' }, { id: 'pages', label: T.nav_pages, icon: 'doc' }, { id: 'audit', label: T.nav_audit, icon: 'alert', count: all.length }] },
    { title: T.g_ref, items: [{ id: 'vocab', label: T.nav_vocab, icon: 'book' }, { id: 'triples', label: T.nav_triples, icon: 'code' }] },
  ];

  return (
    <AppShell locale={locale} theme="th-marklint" brand="Marklint" workspace={SITE.host} badge={T.badge} nav={nav} page={page} close={T.close}
      actions={page === 'audit' || page === 'results' ? <><button type="button" className="ak-btn" onClick={() => setMarkup(Object.fromEntries(PAGES.map((p) => [p.id, p.broken])))}>{T.a_resetAll}</button><button type="button" className="ak-btn primary" onClick={() => setMarkup(Object.fromEntries(PAGES.map((p) => [p.id, p.fixed])))}>{T.a_all}</button></> : undefined}>
      {page === 'results' && (
        <>
          <dl className="ak-kpis">
            <div><dt>{T.k_pages}</dt><dd>{PAGES.length}</dd></div>
            <div className={eligible.every((p) => complete(results[p.id])) ? 'green' : undefined}><dt>{T.k_rich}</dt><dd>{eligible.filter((p) => complete(results[p.id])).length}<small> / {eligible.length}</small></dd></div>
            <div className={errors ? 'red' : undefined}><dt>{T.k_errors}</dt><dd>{errors}</dd></div>
            <div className={warns ? 'amber' : undefined}><dt>{T.k_warns}</dt><dd>{warns}</dd></div>
          </dl>
          <section className="ak-panel">
            <div className="ak-panel-h"><h2>{T.r_title}</h2><div className="ak-seg" role="group">{(['plain', 'rich', 'fixed'] as const).map((m) => <button key={m} type="button" aria-pressed={mode === m} onClick={() => setMode(m)}>{T[`r_${m}`]}</button>)}</div></div>
            <div className="mk-serp">
              {eligible.map((p) => {
                const r = (mode === 'fixed' ? fixedResults : results)[p.id];
                return (
                  <div key={p.id} className="mk-row">
                    <Card p={p} pv={r.preview} plain={mode === 'plain'} />
                    <div className="mk-side">{mode !== 'plain' && <Lost pv={r.preview} />}{mode === 'rich' && r.issues.length > 0 && <button type="button" className="ak-btn" onClick={() => open(p.id)}>{fill(T.r_see, { n: r.issues.length })}</button>}</div>
                  </div>
                );
              })}
            </div>
          </section>
          <p className="ak-fine">{T.cond}</p>
        </>
      )}

      {page === 'pages' && (
        <div className="ak-cols list">
          <section className="ak-panel"><ul className="ak-rows">
            {PAGES.map((p) => <li key={p.id}><button type="button" aria-pressed={p.id === cur.id} onClick={() => setSel(p.id)}><span className={`ak-dot ${tone(results[p.id])}`} aria-hidden="true" /><span className="t">{p.title}<small>{p.path}</small></span>{results[p.id].issues.length > 0 && <span className="ak-tag">{results[p.id].issues.length}</span>}</button></li>)}
          </ul></section>
          <div className="ak-stack">
            <div className="ak-cols wide-r">
              <div className="ak-stack">
                <section className="ak-panel"><div className="ak-panel-h"><h2>{T.p_page}</h2><span className="ak-fine">{cur.path}</span></div>
                  <div className="ak-panel-b"><h3 className="mk-h">{cur.title}</h3><p className="ak-lede">{cur.text}</p>
                    <dl className="ak-dl">
                      {cur.visible.price != null && <div><dt>{T.v_price}</dt><dd>{cur.visible.price.toLocaleString('en')}{lang === 'ko' ? '원' : ' KRW'}{cur.visible.soldOut && <> <span className="ak-tag red">{T.v_soldout}</span></>}</dd></div>}
                      {cur.visible.rating != null && <div><dt>{T.v_rating}</dt><dd>{cur.visible.rating} ({fill(T.reviews, { n: cur.visible.reviews })})</dd></div>}
                      {cur.visible.start && <div><dt>{T.v_start}</dt><dd>{fmtDate(cur.visible.start)}</dd></div>}
                      {cur.visible.place && <div><dt>{T.v_place}</dt><dd>{cur.visible.place}</dd></div>}
                    </dl>
                  </div>
                </section>
                <section className="ak-panel"><div className="ak-panel-h"><h2>{T.p_preview}</h2>{cur.kind !== 'Bakery' && <Lost pv={res.preview} />}</div><div className="ak-panel-b"><Card p={cur} pv={res.preview} plain={cur.kind === 'Bakery'} /></div></section>
              </div>
              <div className="ak-stack">
                <section className="ak-panel"><div className="ak-panel-h"><h2>{T.p_markup}</h2><div className="ak-bar-r"><button type="button" className="ak-btn" disabled={markup[cur.id] === cur.broken} onClick={() => setMarkup((m) => ({ ...m, [cur.id]: cur.broken }))}>{T.p_reset}</button><button type="button" className="ak-btn primary" disabled={markup[cur.id] === cur.fixed} onClick={() => setMarkup((m) => ({ ...m, [cur.id]: cur.fixed }))}>{T.p_fix}</button></div></div>
                  <textarea className="ak-code" spellCheck={false} lang="en" aria-label={T.p_markup} value={markup[cur.id]} onChange={(e) => setMarkup((m) => ({ ...m, [cur.id]: e.target.value }))} />
                </section>
                <section className="ak-panel"><div className="ak-panel-h"><h2>{T.p_issues}</h2><span className="ak-fine">{T.p_edit}</span></div>
                  {res.issues.length === 0 ? <p className="ak-empty">{T.p_ok}</p> : <div className="ak-scroll"><table className="ak-table"><tbody>{res.issues.map((i, n) => <tr key={n}><td><Level i={i} /></td><td className="ak-mono">{i.path || '—'}</td><td>{say(i)}</td></tr>)}</tbody></table></div>}
                </section>
              </div>
            </div>
          </div>
        </div>
      )}

      {page === 'audit' && (
        <section className="ak-panel">
          {all.length === 0 ? <p className="ak-empty">{T.a_none}</p> : (
            <div className="ak-scroll"><table className="ak-table">
              <thead><tr><th>{T.a_level}</th><th>{T.a_pages}</th><th>{T.a_where}</th><th>{T.a_code}</th></tr></thead>
              <tbody>{all.map((i, n) => <tr key={n} className="click" onClick={() => open(i.page.id)}><td><Level i={i} /></td><td><button type="button" className="ak-row-action">{i.page.title}</button></td><td className="ak-mono">{i.path}</td><td>{say(i)}</td></tr>)}</tbody>
            </table></div>
          )}
        </section>
      )}

      {page === 'vocab' && (() => {
        const used = new Map<string, { kind: 'type' | 'prop'; pages: Set<string> }>();
        for (const p of PAGES) for (const n of results[p.id].nodes) {
          if (n.type) (used.get(n.type) || used.set(n.type, { kind: 'type', pages: new Set() }).get(n.type)!).pages.add(p.title);
          for (const k of Object.keys(n.values)) (used.get(k) || used.set(k, { kind: 'prop', pages: new Set() }).get(k)!).pages.add(p.title);
        }
        const rows = [...used].sort((a, b) => a[1].kind.localeCompare(b[1].kind) * -1 || a[0].localeCompare(b[0]));
        return (
          <>
            <p className="ak-lede">{fill(T.vo_note, { date: VOCAB.retrieved, classes: Object.keys(VOCAB.classes).length, props: Object.keys(VOCAB.props).length, all: VOCAB.fileTerms.toLocaleString('en') })} <a href={`/${locale}/ontologies/schema-org`}>{T.vo_hub}</a></p>
            <section className="ak-panel"><div className="ak-scroll"><table className="ak-table">
              <thead><tr><th>{T.vo_term}</th><th>{T.vo_kind}</th><th>{T.vo_domain}</th><th className="num">{T.vo_used}</th></tr></thead>
              <tbody>{rows.map(([name, u]) => {
                const known = u.kind === 'type' ? VOCAB.classes[name] : VOCAB.props[name];
                return <tr key={name}><td className="ak-mono">{known ? <a href={`https://schema.org/${name}`} target="_blank" rel="noopener noreferrer">{name}</a> : name}</td><td>{T[`vo_${u.kind}`]}</td><td>{!known ? <span className="ak-tag red">{T.vo_unknown}</span> : <span className="ak-dim">{u.kind === 'type' ? ancestors(name).slice(1).join(' › ') : VOCAB.props[name].domain.filter((d) => VOCAB.classes[d]).slice(0, 5).join(', ')}</span>}</td><td className="num">{u.pages.size}</td></tr>;
              })}</tbody>
            </table></div></section>
          </>
        );
      })()}

      {page === 'triples' && (
        <>
          <p className="ak-lede">{fill(T.t_note, { pages: PAGES.length, count: PAGES.reduce((n, p) => n + results[p.id].triples.length, 0) })}</p>
          {PAGES.map((p) => <section key={p.id} className="ak-panel"><div className="ak-panel-h"><h2>{p.title}</h2><span className="ak-tag">{results[p.id].triples.length}</span></div><pre className="ak-code" lang="en"><code>{results[p.id].triples.map(nt).join('\n') || '—'}</code></pre></section>)}
        </>
      )}
    </AppShell>
  );
}
