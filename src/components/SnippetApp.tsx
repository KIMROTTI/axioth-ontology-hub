'use client';
// 검색 결과 점검: 가상의 빵집 사이트에 붙은 Schema.org 마크업을 읽어, 검색 결과에 무엇이 나오고 무엇이 왜 빠지는지 보여 주는 앱.
import { useMemo, useState } from 'react';
import CaseModal, { useHashPage } from './CaseModal';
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
    <article className="sx-result">
      <p className="sx-url"><span className="sx-fav" aria-hidden="true">{SITE.name[lang][0]}</span><span>{SITE.host}</span><span className="sx-path">{p.path.split('/').filter(Boolean).join(' › ')}</span></p>
      <h3>{p.title} · {SITE.name[lang]}</h3>
      <p className="sx-desc">{p.text}</p>
      {!plain && pv.kind && (
        <p className="sx-rich">
          {pv.rating != null && <span className="sx-stars"><span aria-hidden="true" style={{ ['--v' as string]: `${(pv.rating / 5) * 100}%` }} /> <b>{pv.rating}</b> <span className="sx-dim">{fill(T.reviews, { n: pv.count })}</span></span>}
          {pv.price && <span><b>{pv.price}</b></span>}
          {pv.inStock != null && <span className={pv.inStock ? 'sx-in' : 'sx-out'}>{pv.inStock ? T.stock_in : T.stock_out}</span>}
          {pv.start && <span><b>{fmtDate(pv.start)}</b></span>}
          {pv.place && <span className="sx-dim">{pv.place}</span>}
          {pv.time && <span><b>{fill(T.min, { n: minutes(pv.time) })}</b></span>}
        </p>
      )}
      {!plain && pv.lost.length > 0 && <p className="sx-lost">{T.r_lost}: {pv.lost.map((l) => T[`lost_${l}`]).join(', ')}</p>}
    </article>
  );

  const cur = PAGES.find((p) => p.id === sel) || PAGES[0];
  const res = results[cur.id];

  return (
    <CaseModal locale={locale} label={T.product} className="sx">
      <header className="sx-top">
        <div className="sx-brand"><span className="sx-mark" aria-hidden="true">✳</span><strong>{T.product}</strong><span className="sx-ws">{T.workspace}</span><span className="sx-badge">{T.badge}</span></div>
        <nav aria-label={T.menu}>{NAV.map((k) => <a key={k} href={`#/${k}`} aria-current={page === k ? 'page' : undefined}>{T[`nav_${k}`]}{k === 'audit' && all.length > 0 && <span className="sx-n">{all.length}</span>}</a>)}</nav>
        <a className="sx-close" href={`/${locale}/cases`} aria-label={T.close} title={T.close}><span aria-hidden="true">×</span></a>
      </header>
      <div className="sx-main">
        {page === 'results' && (
          <div className="sx-page sx-narrow">
            <h1>{T.r_title}</h1>
            <p className="sx-lede">{T.purpose}</p>
            <dl className="sx-kpi">
              <div><dt>{T.k_pages}</dt><dd>{PAGES.length}</dd></div>
              <div><dt>{T.k_rich}</dt><dd>{eligible.filter((p) => complete(results[p.id])).length}<small> / {eligible.length}</small></dd></div>
              <div><dt>{T.k_errors}</dt><dd className={errors ? 'bad' : undefined}>{errors}</dd></div>
              <div><dt>{T.k_warns}</dt><dd className={warns ? 'warn' : undefined}>{warns}</dd></div>
            </dl>
            <div className="sx-seg" role="group">{(['plain', 'rich', 'fixed'] as const).map((m) => <button key={m} type="button" aria-pressed={mode === m} onClick={() => setMode(m)}>{T[`r_${m}`]}</button>)}</div>
            <div className="sx-results">
              {eligible.map((p) => (
                <div key={p.id} className="sx-row">
                  <Card p={p} pv={(mode === 'fixed' ? fixedResults : results)[p.id].preview} plain={mode === 'plain'} />
                  <button type="button" className={`sx-open ${mode === 'rich' ? dot(results[p.id]) : ''}`} onClick={() => open(p.id)}>{mode === 'rich' && results[p.id].issues.length > 0 ? results[p.id].issues.length : '→'}<span className="sr">{p.title}</span></button>
                </div>
              ))}
            </div>
            <p className="sx-fine">{T.cond}</p>
          </div>
        )}

        {page === 'pages' && (
          <div className="sx-split">
            <ul className="sx-tree">
              {PAGES.map((p) => <li key={p.id}><button type="button" aria-pressed={p.id === cur.id} onClick={() => setSel(p.id)}><span className={`sx-dot ${dot(results[p.id])}`} aria-hidden="true" /><span className="sx-tree-t">{p.title}<small>{p.path}</small></span>{results[p.id].issues.length > 0 && <span className="sx-n">{results[p.id].issues.length}</span>}</button></li>)}
            </ul>
            <div className="sx-page">
              <h1>{cur.title}</h1>
              <p className="sx-lede"><span className="sx-mono">{SITE.host}{cur.path}</span></p>
              <div className="sx-cols">
                <section>
                  <h2>{T.p_page}</h2>
                  <div className="sx-mock">
                    <h3>{cur.title}</h3><p>{cur.text}</p>
                    <dl>
                      {cur.visible.price != null && <div><dt>{T.v_price}</dt><dd>{cur.visible.price.toLocaleString('en')}{lang === 'ko' ? '원' : ' KRW'}{cur.visible.soldOut && <em> · {T.v_soldout}</em>}</dd></div>}
                      {cur.visible.rating != null && <div><dt>{T.v_rating}</dt><dd>{cur.visible.rating} · {fill(T.reviews, { n: cur.visible.reviews })}</dd></div>}
                      {cur.visible.start && <div><dt>{T.v_start}</dt><dd>{fmtDate(cur.visible.start)}</dd></div>}
                      {cur.visible.place && <div><dt>{T.v_place}</dt><dd>{cur.visible.place}</dd></div>}
                    </dl>
                  </div>
                  <h2>{T.p_preview}</h2>
                  {cur.kind === 'Bakery' ? <Card p={cur} pv={{ kind: null, lost: [] }} plain /> : <Card p={cur} pv={res.preview} />}
                </section>
                <section>
                  <h2>{T.p_markup}</h2>
                  <textarea className="sx-code" spellCheck={false} lang="en" aria-label={T.p_markup} value={markup[cur.id]} onChange={(e) => setMarkup((m) => ({ ...m, [cur.id]: e.target.value }))} />
                  <p className="sx-acts"><button type="button" className="sx-btn" disabled={markup[cur.id] === cur.fixed} onClick={() => setMarkup((m) => ({ ...m, [cur.id]: cur.fixed }))}>{T.p_fix}</button><button type="button" className="sx-btn ghost" disabled={markup[cur.id] === cur.broken} onClick={() => setMarkup((m) => ({ ...m, [cur.id]: cur.broken }))}>{T.p_reset}</button><span className="sx-fine">{T.p_edit}</span></p>
                  <h2>{T.p_issues}</h2>
                  {res.issues.length === 0 ? <p className="sx-ok">{T.p_ok}</p> : <ul className="sx-issues">{res.issues.map((i, n) => <li key={n} className={i.level}><span className="sx-lv">{T[`level_${i.level}`]}</span><span className="sx-mono">{i.path || '—'}</span><span>{say(i)}</span></li>)}</ul>}
                </section>
              </div>
            </div>
          </div>
        )}

        {page === 'audit' && (
          <div className="sx-page">
            <h1>{T.a_title}</h1>
            <p className="sx-acts"><button type="button" className="sx-btn" onClick={() => setMarkup(Object.fromEntries(PAGES.map((p) => [p.id, p.fixed])))}>{T.a_all}</button><button type="button" className="sx-btn ghost" onClick={() => setMarkup(Object.fromEntries(PAGES.map((p) => [p.id, p.broken])))}>{T.a_resetAll}</button></p>
            {all.length === 0 ? <p className="sx-ok">{T.a_none}</p> : (
              <div className="sx-scroll"><table className="sx-table">
                <thead><tr><th /><th>{T.a_pages}</th><th>{T.a_code}</th></tr></thead>
                <tbody>{all.map((i, n) => <tr key={n} className={i.level}><td><span className="sx-lv">{T[`level_${i.level}`]}</span></td><td><button type="button" className="sx-link" onClick={() => open(i.page.id)}>{i.page.title}</button><br /><span className="sx-mono sx-dim">{i.path}</span></td><td>{say(i)}</td></tr>)}</tbody>
              </table></div>
            )}
          </div>
        )}

        {page === 'vocab' && (() => {
          const used = new Map<string, { kind: 'type' | 'prop'; pages: Set<string> }>();
          for (const p of PAGES) for (const n of results[p.id].nodes) {
            if (n.type) (used.get(n.type) || used.set(n.type, { kind: 'type', pages: new Set() }).get(n.type)!).pages.add(p.title);
            for (const k of Object.keys(n.values)) (used.get(k) || used.set(k, { kind: 'prop', pages: new Set() }).get(k)!).pages.add(p.title);
          }
          const rows = [...used].sort((a, b) => a[1].kind.localeCompare(b[1].kind) * -1 || a[0].localeCompare(b[0]));
          return (
            <div className="sx-page">
              <h1>{T.vo_title}</h1>
              <p className="sx-lede">{fill(T.vo_note, { date: VOCAB.retrieved, classes: Object.keys(VOCAB.classes).length, props: Object.keys(VOCAB.props).length, all: VOCAB.fileTerms.toLocaleString(locale) })} <a href={`/${locale}/ontologies/schema-org`}>{T.vo_hub}</a></p>
              <div className="sx-scroll"><table className="sx-table">
                <thead><tr><th>{T.vo_term}</th><th>{T.vo_kind}</th><th>{T.vo_domain}</th><th>{T.vo_used}</th></tr></thead>
                <tbody>{rows.map(([name, u]) => {
                  const known = u.kind === 'type' ? VOCAB.classes[name] : VOCAB.props[name];
                  return <tr key={name} className={known ? undefined : 'error'}><td className="sx-mono">{known ? <a href={`https://schema.org/${name}`} target="_blank" rel="noopener noreferrer">{name}</a> : name}</td><td>{T[`vo_${u.kind}`]}</td><td className="sx-mono sx-dim">{!known ? T.vo_unknown : u.kind === 'type' ? ancestors(name).slice(1).join(' ⊑ ') : VOCAB.props[name].domain.filter((d) => VOCAB.classes[d]).slice(0, 5).join(', ')}</td><td>{u.pages.size}</td></tr>;
                })}</tbody>
              </table></div>
            </div>
          );
        })()}

        {page === 'triples' && (
          <div className="sx-page">
            <h1>{T.t_title}</h1>
            <p className="sx-lede">{fill(T.t_note, { pages: PAGES.length, count: PAGES.reduce((n, p) => n + results[p.id].triples.length, 0) })}</p>
            {PAGES.map((p) => <section key={p.id}><h2>{p.title} <span className="sx-dim sx-mono">{results[p.id].triples.length}</span></h2><pre className="sx-pre" lang="en"><code>{results[p.id].triples.map(nt).join('\n') || '—'}</code></pre></section>)}
          </div>
        )}
      </div>
    </CaseModal>
  );
}
