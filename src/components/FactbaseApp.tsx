'use client';
// Factbase: 사실을 항목과 속성으로 한 번 적어 두면 여러 언어의 문서가 같이 쓰고, 질의하고, 규칙으로 점검하는 공개 지식 그래프의 원리를 보여 주는 앱.
import { useMemo, useState } from 'react';
import AppShell, { type NavGroup } from './AppShell';
import { useHashPage } from './CaseModal';
import { FIX, ITEMS, PROPS, TEXT, type Item, type Lang3, type Statement, type Value } from '../../content/demos/factbase';

const NAV = ['items', 'query', 'checks', 'history'] as const;
const fill = (s: string, v: Record<string, string | number | undefined>) => Object.entries(v).reduce((a, [k, x]) => a.replaceAll(`{${k}}`, String(x ?? '')), s);
type Cond = { p: string; v: string };
type Edit = { kind: 'changed' | 'added' | 'removed'; item: string; p: string; a?: Value; b?: Value };
const LANGS: Lang3[] = ['ko', 'en', 'ja'];
const EDITION = { ko: '한국어판', en: 'English edition', ja: '日本語版' };

export default function FactbaseApp({ locale }: { locale: string }) {
  const lang = locale === 'ko' ? 'ko' : 'en';
  const T = TEXT[lang] as Record<string, string>;
  const [page] = useHashPage(NAV);
  const [items, setItems] = useState<Item[]>(ITEMS);
  const [sel, setSel] = useState('F22');
  const [edits, setEdits] = useState<Edit[]>([]);
  const [conds, setConds] = useState<Cond[]>([{ p: 'P1', v: 'F1' }, { p: 'P2', v: 'F10' }]);
  const byId = useMemo(() => new Map(items.map((i) => [i.id, i])), [items]);
  const name = (id: string, l: Lang3 = lang) => byId.get(id)?.label[l] ?? id;
  const show = (v: Value, l: Lang3 = lang) => ('item' in v ? name(v.item, l) : v.text);
  const raw = (v: Value) => ('item' in v ? v.item : v.text);
  const vals = (it: Item | undefined, p: string) => (it?.statements || []).filter((s) => s.p === p).map((s) => s.v);
  const typeOf = (id: string) => { const v = vals(byId.get(id), 'P1')[0]; return v && 'item' in v ? v.item : ''; };

  const update = (id: string, fn: (s: Statement[]) => Statement[], e: Edit) => { setItems((xs) => xs.map((i) => (i.id === id ? { ...i, statements: fn(i.statements) } : i))); setEdits((x) => [e, ...x]); };
  const setValue = (id: string, idx: number, v: Value) => { const old = byId.get(id)!.statements[idx]; if (raw(old.v) === raw(v)) return; update(id, (s) => s.map((x, i) => (i === idx ? { ...x, v } : x)), { kind: 'changed', item: id, p: old.p, a: old.v, b: v }); };

  // 규칙 넷. 데이터에 적힌 사실만 보고 판단한다.
  const breaks = useMemo(() => {
    const out: { rule: string; item: string; a: string; b?: string }[] = [];
    for (const it of items) {
      const b = vals(it, 'P5'), d = vals(it, 'P6');
      if (b.length > 1) out.push({ rule: 'single', item: it.id, a: String(b.length) });
      if (b[0] && d[0] && raw(d[0]) <= raw(b[0])) out.push({ rule: 'order', item: it.id, a: raw(b[0]), b: raw(d[0]) });
      for (const a of vals(it, 'P4')) if ('item' in a && typeOf(a.item) !== 'F1') out.push({ rule: 'author', item: it.id, a: name(a.item), b: name(typeOf(a.item)) });
      for (const c of vals(it, 'P3')) if ('item' in c && typeOf(c.item) !== 'F2') out.push({ rule: 'capital', item: it.id, a: name(c.item), b: name(typeOf(c.item)) });
    }
    return out;
  }, [items]); // eslint-disable-line react-hooks/exhaustive-deps
  const fixAll = () => { for (const [id, sts] of Object.entries(FIX)) for (const st of sts) { const idx = byId.get(id)!.statements.findIndex((s) => s.p === st.p); if (idx >= 0) setValue(id, idx, st.v); } };
  const found = items.filter((it) => conds.every((c) => vals(it, c.p).some((v) => !c.v || raw(v) === c.v)));
  const sparql = `SELECT ?item WHERE {\n${conds.map((c) => `  ?item fb:${c.p} ${c.v ? (PROPS[c.p].kind === 'item' ? `fb:${c.v}` : `"${c.v}"`) : '?any'} .   # ${PROPS[c.p].label[lang]}${c.v && PROPS[c.p].kind === 'item' ? ` = ${name(c.v)}` : ''}`).join('\n')}\n}`;
  const cur = byId.get(sel) || items[0];
  const facts = items.reduce((n, i) => n + i.statements.length, 0);
  const itemOptions = items.map((i) => <option key={i.id} value={i.id}>{i.label[lang]}</option>);
  const nav: NavGroup[] = [{ items: [{ id: 'items', label: T.nav_items, icon: 'db' }, { id: 'query', label: T.nav_query, icon: 'search' }, { id: 'checks', label: T.nav_checks, icon: 'alert', count: breaks.length }, { id: 'history', label: T.nav_history, icon: 'list' }] }];

  return (
    <AppShell locale={locale} theme="th-factbase" layout="top" brand="Factbase" workspace={T.product} badge={T.badge} nav={nav} page={page} close={T.close}
      actions={page === 'checks' && breaks.length > 0 ? <button type="button" className="ak-btn primary" onClick={fixAll}>{T.c_fix}</button> : undefined}>
      {page === 'items' && (
        <>
          <p className="ak-lede">{T.purpose}</p>
          <dl className="ak-kpis">
            <div><dt>{T.k_items}</dt><dd>{items.length}</dd></div><div><dt>{T.k_facts}</dt><dd>{facts}</dd></div>
            <div className={breaks.length ? 'red' : 'green'}><dt>{T.k_bad}</dt><dd>{breaks.length}</dd></div><div><dt>{T.k_edits}</dt><dd>{edits.length}</dd></div>
          </dl>
          <div className="ak-cols list">
            <section className="ak-panel"><ul className="ak-rows">{items.map((i) => <li key={i.id}><button type="button" aria-pressed={i.id === cur.id} onClick={() => setSel(i.id)}><span className={`ak-dot ${breaks.some((b) => b.item === i.id) ? 'red' : 'gray'}`} aria-hidden="true" /><span className="t">{i.label[lang]}<small>{i.id}{typeOf(i.id) ? `, ${name(typeOf(i.id))}` : ''}</small></span></button></li>)}</ul></section>
            <div className="ak-stack">
              <section className="ak-panel">
                <div className="ak-panel-h"><h2>{cur.label[lang]} <span className="ak-dim ak-mono">{cur.id}</span></h2><span className="ak-fine">{LANGS.filter((l) => l !== lang).map((l) => cur.label[l]).join(', ')}</span></div>
                {cur.statements.length === 0 ? <p className="ak-empty">{T.none}</p> : (
                  <div className="ak-scroll"><table className="ak-table">
                    <thead><tr><th>{T.prop}</th><th>{T.value}</th><th /></tr></thead>
                    <tbody>{cur.statements.map((st, i) => (
                      <tr key={i}><td>{PROPS[st.p].label[lang]} <span className="ak-dim ak-mono">{st.p}</span></td>
                        <td>{'item' in st.v ? <select className="ak-input" value={st.v.item} aria-label={PROPS[st.p].label[lang]} onChange={(e) => setValue(cur.id, i, { item: e.target.value })}>{itemOptions}</select> : <input className="ak-input" defaultValue={st.v.text} key={st.v.text} aria-label={PROPS[st.p].label[lang]} onBlur={(e) => setValue(cur.id, i, { text: e.target.value.trim() })} onKeyDown={(e) => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur(); }} />}</td>
                        <td className="num"><button type="button" className="ak-btn" onClick={() => update(cur.id, (s) => s.filter((_, n) => n !== i), { kind: 'removed', item: cur.id, p: st.p, a: st.v })}>{T.remove}</button></td></tr>
                    ))}</tbody>
                  </table></div>
                )}
              </section>
              <section className="ak-panel">
                <div className="ak-panel-h"><h2>{T.infobox}</h2><span className="ak-fine">{T.infoboxNote}</span></div>
                <div className="fb-boxes">{LANGS.map((l) => (
                  <article key={l} lang={l}><p className="fb-ed">{EDITION[l]}</p><h3>{cur.label[l]}</h3>
                    <dl className="ak-dl">{cur.statements.map((st, i) => <div key={i}><dt>{PROPS[st.p].label[l]}</dt><dd>{show(st.v, l)}</dd></div>)}</dl></article>
                ))}</div>
              </section>
              <section className="ak-panel"><div className="ak-panel-h"><h2>{T.usedBy}</h2></div>
                {(() => { const refs = items.flatMap((it) => it.statements.filter((s) => 'item' in s.v && s.v.item === cur.id).map((s) => ({ it, s }))); return refs.length === 0 ? <p className="ak-empty">{T.none}</p> : <table className="ak-table"><tbody>{refs.map(({ it, s }, i) => <tr key={i} className="click" onClick={() => setSel(it.id)}><td>{it.label[lang]}</td><td className="ak-dim">{PROPS[s.p].label[lang]}</td><td>{cur.label[lang]}</td></tr>)}</tbody></table>; })()}
              </section>
            </div>
          </div>
          <p className="ak-fine">{T.sample}</p>
        </>
      )}

      {page === 'query' && (
        <div className="ak-cols">
          <div className="ak-stack">
            <section className="ak-panel"><div className="ak-panel-h"><h2>{T.q_title}</h2><button type="button" className="ak-btn" onClick={() => setConds((c) => [...c, { p: 'P7', v: '' }])}>{T.q_and}</button></div>
              <div className="ak-panel-b fb-conds">{conds.map((c, i) => (
                <div key={i}>
                  <select className="ak-input" aria-label={T.q_where} value={c.p} onChange={(e) => setConds((x) => x.map((y, n) => (n === i ? { p: e.target.value, v: '' } : y)))}>{Object.entries(PROPS).map(([id, p]) => <option key={id} value={id}>{p.label[lang]}</option>)}</select>
                  {PROPS[c.p].kind === 'item' ? <select className="ak-input" aria-label={T.q_is} value={c.v} onChange={(e) => setConds((x) => x.map((y, n) => (n === i ? { ...y, v: e.target.value } : y)))}><option value="">{T.q_any}</option>{itemOptions}</select> : <input className="ak-input" aria-label={T.q_is} placeholder={T.q_any} value={c.v} onChange={(e) => setConds((x) => x.map((y, n) => (n === i ? { ...y, v: e.target.value } : y)))} />}
                  <button type="button" className="ak-btn" disabled={conds.length === 1} onClick={() => setConds((x) => x.filter((_, n) => n !== i))}>{T.remove}</button>
                </div>
              ))}</div>
            </section>
            <section className="ak-panel"><div className="ak-panel-h"><h2>{T.q_text}</h2></div><pre className="ak-code" lang="en"><code>{sparql}</code></pre></section>
          </div>
          <section className="ak-panel"><div className="ak-panel-h"><h2>{fill(T.q_results, { n: found.length })}</h2></div>
            {found.length === 0 ? <p className="ak-empty">{T.none}</p> : <table className="ak-table"><tbody>{found.map((it) => <tr key={it.id} className="click" onClick={() => { setSel(it.id); location.hash = '/items'; }}><td>{it.label[lang]}</td><td className="ak-mono ak-dim">{it.id}</td><td className="ak-dim">{name(typeOf(it.id))}</td></tr>)}</tbody></table>}
          </section>
        </div>
      )}

      {page === 'checks' && (
        <>
          <p className="ak-lede">{fill(T.c_title, { total: 4, bad: new Set(breaks.map((b) => b.rule)).size })}</p>
          <section className="ak-panel"><div className="ak-scroll"><table className="ak-table">
            <thead><tr><th>{T.c_rule}</th><th>{T.c_item}</th><th>{T.c_detail}</th></tr></thead>
            <tbody>{(['order', 'author', 'capital', 'single'] as const).flatMap((r) => { const bs = breaks.filter((b) => b.rule === r); return bs.length ? bs.map((b, i) => <tr key={r + i} className="click" onClick={() => { setSel(b.item); location.hash = '/items'; }}><td><span className="ak-tag red">{T[`r_${r}`]}</span></td><td>{name(b.item)}</td><td>{fill(T[`d_${r}`], { a: b.a, b: b.b })}</td></tr>) : [<tr key={r}><td><span className="ak-tag green">{T[`r_${r}`]}</span></td><td className="ak-dim" colSpan={2}>{T.c_ok}</td></tr>]; })}</tbody>
          </table></div></section>
        </>
      )}

      {page === 'history' && (
        <section className="ak-panel">{edits.length === 0 ? <p className="ak-empty">{T.h_empty}</p> : <table className="ak-table"><tbody>{edits.map((e, i) => <tr key={i}><td className="ak-dim num" style={{ width: 48 }}>{edits.length - i}</td><td>{fill(T[`h_${e.kind}`], { item: name(e.item), prop: PROPS[e.p].label[lang], a: e.a ? show(e.a) : '', b: e.b ? show(e.b) : '' })}</td></tr>)}</tbody></table>}</section>
      )}
    </AppShell>
  );
}
