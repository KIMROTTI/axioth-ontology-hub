'use client';
// Factbase: 도서관·문학관이 함께 쓰는 인물·작품 전거 데이터를 다루는 앱. 이 도메인에서 온톨로지가 하는 일을 화면마다 하나씩 쓴다.
// 이름과 별칭(rdfs:label, skos:altLabel)으로 들어온 레코드를 항목에 대조하고, 엇갈리는 값은 순위(wikibase:rank)와 출처(prov:wasDerivedFrom)를 붙여 나란히 남기고,
// 시대마다 다른 사실은 한정자(pq:)로 적고, 분류는 상위 클래스 사슬(P2*)로 질의하고, 속성에 적힌 제약으로 잘못을 찾는다.
// 사실을 적는 틀은 허브가 수집한 Wikibase 시스템 온톨로지의 것이다. 값은 사용자가 바꾸므로 브라우저에서 바로 계산한다.
import { useMemo, useState } from 'react';
import AppShell, { type NavGroup } from './AppShell';
import { useHashPage } from './CaseModal';
import { INCOMING, ITEMS, PROPS, SOURCES, TEXT, type Incoming, type Item, type Lang3, type Quals, type Rank, type Statement, type Value } from '../../content/demos/factbase';

const NAV = ['dashboard', 'reconcile', 'checks', 'items', 'query', 'rdf', 'history'] as const;
const fill = (s: string, v: Record<string, string | number | undefined>) => Object.entries(v).reduce((a, [k, x]) => a.replaceAll(`{${k}}`, String(x ?? '')), s);
const LANGS: Lang3[] = ['ko', 'en', 'ja'];
const LANG_NAME = { ko: { ko: '한국어', en: '영어', ja: '일본어' }, en: { ko: 'Korean', en: 'English', ja: 'Japanese' } };
const EDITION = { ko: '한국어판', en: 'English edition', ja: '日本語版' };
const RANKS: Rank[] = ['preferred', 'normal', 'deprecated'];
const rankOf = (s: Statement): Rank => s.rank || 'normal';
const raw = (v: Value) => ('item' in v ? v.item : 'time' in v ? v.time : v.text);
const yearOf = (s?: string) => (s ? parseInt(s, 10) : NaN);
/** 시점(연도)에 맞는 진술인지: 시작·끝 한정자가 있으면 그 사이에 드는지 본다. */
const validAt = (s: Statement, year?: number) => !year || ((!s.q?.start || yearOf(s.q.start) <= year) && (!s.q?.end || year < yearOf(s.q.end)));
/** 속성 하나에서 쓰는 진술: 폐기한 것과 시점에 맞지 않는 것은 빼고, 우선 순위가 있으면 그것만. */
const best = (sts: Statement[], p: string, year?: number) => { const live = sts.filter((s) => s.p === p && rankOf(s) !== 'deprecated' && validAt(s, year)); const pref = live.filter((s) => rankOf(s) === 'preferred'); return pref.length ? pref : live; };

type Edit = { kind: 'applied'; rec: string; item: string; n: number } | { kind: 'created'; item: string } | { kind: 'rank'; item: string; p: string; v: Value; rank: Rank };
type Break = { rule: 'valueType' | 'single' | 'after'; item: string; p: string; idx: number[]; detail: string };
type Effect = { p: string; v: Value | null; kind: 'ref' | 'new' | 'conflict' | 'unknown'; idx?: number; other?: Value };

export default function FactbaseApp({ locale }: { locale: string }) {
  const lang = locale === 'ko' ? 'ko' : 'en';
  const T = TEXT[lang] as Record<string, string>;
  const [page, go] = useHashPage(NAV);
  const [items, setItems] = useState<Item[]>(ITEMS);
  const [sel, setSel] = useState('F22');
  const [edits, setEdits] = useState<Edit[]>([]);
  // 반영한 레코드: 어느 항목에 붙였고, 그때 무엇이 바뀌었는지.
  const [done, setDone] = useState<Record<string, { item: string; fx: Effect[] }>>({});
  const [asOf, setAsOf] = useState('');
  const [qmode, setQmode] = useState<'work' | 'occ'>('work');
  const [qcls, setQcls] = useState('F4');
  const [qsub, setQsub] = useState(true);
  const [year, setYear] = useState(1930);
  const byId = useMemo(() => new Map(items.map((i) => [i.id, i])), [items]);
  const name = (id: string, l: Lang3 = lang) => byId.get(id)?.label[l] ?? id;
  const show = (v: Value, l: Lang3 = lang) => ('item' in v ? name(v.item, l) : raw(v));
  const src = (s: string) => SOURCES[s][lang];
  const vals = (id: string, p: string) => best(byId.get(id)?.statements || [], p).map((s) => s.v);
  const ids = (id: string, p: string) => vals(id, p).flatMap((v) => ('item' in v ? [v.item] : []));
  /** 클래스와 그 위의 클래스 모두(상위 클래스 P2를 따라 올라간다). */
  const up = (c: string): string[] => { const out = [c]; for (let i = 0; i < out.length; i++) for (const s of ids(out[i], 'P2')) if (!out.includes(s)) out.push(s); return out; };
  /** 항목이 클래스에 드는지: 종류(P1)에서 상위 클래스 사슬을 따라 올라간다. */
  const isA = (id: string, cls: string) => ids(id, 'P1').some((c) => up(c).includes(cls));
  const typeOf = (id: string) => ids(id, 'P1')[0] || '';

  const update = (id: string, fn: (s: Statement[]) => Statement[]) => setItems((xs) => xs.map((i) => (i.id === id ? { ...i, statements: fn(i.statements) } : i)));
  const log = (e: Edit) => setEdits((x) => [e, ...x]);
  const setRank = (id: string, idx: number, rank: Rank, reason?: Quals['reason']) => {
    const s = byId.get(id)!.statements[idx];
    update(id, (xs) => xs.map((x, i) => (i === idx ? { ...x, rank, q: { ...x.q, reason: rank === 'deprecated' ? reason : undefined } } : x)));
    log({ kind: 'rank', item: id, p: s.p, v: s.v, rank });
  };

  // 제약 위반. 제약은 속성에 적힌 데이터이고, 쓰이는 진술(가장 높은 순위)만 본다.
  const breaks = useMemo(() => {
    const out: Break[] = [];
    for (const it of items) for (const [p, def] of Object.entries(PROPS)) {
      const live = best(it.statements, p);
      if (!live.length) continue;
      const at = (s: Statement) => it.statements.indexOf(s);
      for (const c of def.constraints || []) {
        if (c.type === 'valueType') for (const s of live) if ('item' in s.v && !isA(s.v.item, c.cls)) out.push({ rule: 'valueType', item: it.id, p, idx: [at(s)], detail: fill(T.d_valueType, { v: name(s.v.item), got: name(typeOf(s.v.item)) }) });
        if (c.type === 'single' && live.length > 1) out.push({ rule: 'single', item: it.id, p, idx: live.map(at), detail: fill(T.d_single, { n: live.length, vals: live.map((s) => show(s.v)).join(', ') }) });
        if (c.type === 'after') { const b = best(it.statements, c.p)[0]; if (b) for (const s of live) if (raw(s.v) <= raw(b.v)) out.push({ rule: 'after', item: it.id, p, idx: [at(s)], detail: fill(T.d_after, { a: `${PROPS[c.p].label[lang]} ${raw(b.v)}`, b: `${PROPS[p].label[lang]} ${raw(s.v)}` }) }); }
      }
    }
    // 값 하나를 가리키는 위반을 먼저: 그것을 고치면 '값은 하나' 위반도 함께 풀리는 일이 많다.
    const order = { valueType: 0, after: 1, single: 2 };
    return out.sort((a, b) => order[a.rule] - order[b.rule]);
  }, [items]); // eslint-disable-line react-hooks/exhaustive-deps

  // 레코드 대조: 세 언어의 이름과 별칭으로 항목을 찾고, 값마다 무엇이 바뀌는지 미리 셈한다.
  const findByName = (n: string): { id: string; how: string } | null => {
    for (const it of items) { const l = LANGS.find((x) => it.label[x] === n); if (l) return { id: it.id, how: fill(T.by_label, { lang: LANG_NAME[lang][l] }) }; }
    for (const it of items) if (it.aliases?.includes(n)) return { id: it.id, how: `${T.by_alias} “${n}”` };
    return null;
  };
  const resolve = (p: string, v: string): Value | null => { const k = PROPS[p].kind; if (k === 'time') return { time: v }; if (k === 'text') return { text: v }; const f = findByName(v); return f ? { item: f.id } : null; };
  const effects = (r: Incoming, id: string | undefined): Effect[] => r.fields.map((f) => {
    const v = resolve(f.p, f.v);
    if (!v) return { p: f.p, v, kind: 'unknown' };
    const sts = id ? byId.get(id)!.statements : [];
    const same = sts.findIndex((s) => s.p === f.p && rankOf(s) !== 'deprecated' && raw(s.v) === raw(v));
    if (same >= 0) return { p: f.p, v, kind: 'ref', idx: same };
    // 값이 하나여야 하는 속성에서만 엇갈림이다. 직업처럼 여러 값을 갖는 속성은 새 진술로 더한다.
    const single = PROPS[f.p].constraints?.some((c) => c.type === 'single');
    const other = single ? sts.find((s) => s.p === f.p && rankOf(s) !== 'deprecated') : undefined;
    return other ? { p: f.p, v, kind: 'conflict', other: other.v } : { p: f.p, v, kind: 'new' };
  });
  const queue = INCOMING.filter((r) => !done[r.id]);
  const applyRec = (r: Incoming) => {
    const m = findByName(r.name);
    let id = m?.id;
    if (!id && r.create) {
      id = 'F50';
      const it: Item = { id, label: r.create.label, statements: [{ p: 'P1', v: { item: r.create.cls }, refs: [r.source] }] };
      setItems((xs) => [...xs, it]);
      log({ kind: 'created', item: id });
    }
    if (!id) return;
    const target = id;
    const fx = effects(r, m?.id);
    update(target, (xs) => {
      let out = xs.map((s, i) => (fx.some((e) => e.kind === 'ref' && e.idx === i) && !s.refs?.includes(r.source) ? { ...s, refs: [...(s.refs || []), r.source] } : s));
      for (const e of fx) if (e.v && (e.kind === 'new' || e.kind === 'conflict')) out = [...out, { p: e.p, v: e.v, refs: [r.source] }];
      return out;
    });
    setDone((d) => ({ ...d, [r.id]: { item: target, fx } }));
    log({ kind: 'applied', rec: r.id, item: target, n: fx.length });
  };

  const people = items.filter((i) => isA(i.id, 'F1'));
  const works = items.filter((i) => isA(i.id, 'F4'));
  const statements = items.flatMap((i) => i.statements);
  const sourced = statements.filter((s) => s.refs?.length).length;
  const cur = byId.get(sel) || items[0];
  const breakIdx = (id: string) => new Set(breaks.filter((b) => b.item === id).flatMap((b) => b.idx));

  const nav: NavGroup[] = [
    { title: T.g_work, items: [{ id: 'dashboard', label: T.nav_dash, icon: 'chart' }, { id: 'reconcile', label: T.nav_reconcile, icon: 'link', count: queue.length }, { id: 'checks', label: T.nav_checks, icon: 'alert', count: breaks.length }] },
    { title: T.g_data, items: [{ id: 'items', label: T.nav_items, icon: 'db' }, { id: 'query', label: T.nav_query, icon: 'search' }, { id: 'rdf', label: T.nav_rdf, icon: 'code' }, { id: 'history', label: T.nav_history, icon: 'list' }] },
  ];
  const open = (id: string) => { setSel(id); go('items'); };
  const Onto = ({ k }: { k: string }) => <span className="fb-onto" title={T.onto}>{T[`o_${k}`]}</span>;
  const Refs = ({ s }: { s: Statement }) => <span className="fb-refs">{(s.refs || []).map((r) => <span key={r} className={`fb-src s-${r}`} title={src(r)}>{SOURCES[r].short}</span>)}</span>;
  const qualText = (q?: Quals) => !q ? [] : [q.start && fill(T.q_start, { v: q.start }), q.end && fill(T.q_end, { v: q.end }), q.point && fill(T.q_point, { v: q.point }), q.calendar && T[`q_cal_${q.calendar}`], q.work && fill(T.q_work, { v: name(q.work) }), q.reason && T[`q_reason_${q.reason}`]].filter(Boolean) as string[];
  const editText = (e: Edit) => e.kind === 'applied' ? fill(T.h_applied, { rec: e.rec, item: name(e.item), n: e.n }) : e.kind === 'created' ? fill(T.h_created, { item: name(e.item) }) : fill(T.h_rank, { item: name(e.item), prop: PROPS[e.p].label[lang], v: show(e.v), rank: T[`rank_${e.rank}`] });

  // 출처별 진술: 폐기했거나 제약을 어긴 진술(빨강), 다른 출처와 값이 엇갈리는 진술(주황).
  const bySource = Object.keys(SOURCES).map((sid) => {
    let n = 0, bad = 0, mixed = 0;
    for (const it of items) { const bi = breaks.filter((b) => b.item === it.id); it.statements.forEach((s, i) => {
      if (!s.refs?.includes(sid)) return; n++;
      if (rankOf(s) === 'deprecated' || bi.some((b) => b.rule !== 'single' && b.idx.includes(i))) bad++;
      else if (bi.some((b) => b.rule === 'single' && b.idx.includes(i))) mixed++;
    }); }
    return { sid, n, bad, mixed };
  });
  const maxN = Math.max(...bySource.map((s) => s.n));

  const RecRow = ({ r, compact }: { r: Incoming; compact?: boolean }) => {
    const m = findByName(r.name);
    const appliedTo = done[r.id]?.item;
    const fx = done[r.id]?.fx || effects(r, m?.id);
    return (
      <tr>
        <td className="pf-nw"><span className={`fb-src s-${r.source}`} title={src(r.source)}>{SOURCES[r.source].short}</span> <span className="ak-mono ak-dim small">{r.id}</span></td>
        <td><b lang={r.lang}>{r.name}</b>{!compact && <span className="fb-fields">{r.fields.map((f, i) => <span key={i}>{PROPS[f.p].label[lang]} <span lang={PROPS[f.p].kind === 'item' ? r.lang : undefined}>{f.v}</span></span>)}</span>}</td>
        <td>{appliedTo ? <button type="button" className="linklike" onClick={() => open(appliedTo)}>{name(appliedTo)}</button> : m ? <><button type="button" className="linklike" onClick={() => open(m.id)}>{name(m.id)}</button><br /><span className="ak-dim small">{m.how}</span></> : <span className="ak-tag">{T.new_item}</span>}</td>
        {!compact && <td><ul className="fb-fx">{fx.map((e, i) => <li key={i}><span className={`fb-fxk k-${e.kind}`}>{e.kind === 'ref' ? T.eff_ref : e.kind === 'conflict' ? T.eff_conflict : T.eff_new}</span> {PROPS[e.p].label[lang]}{e.v && <> {show(e.v)}</>}{e.other && <span className="ak-dim"> ≠ {show(e.other)}</span>}</li>)}</ul></td>}
        <td className="num pf-nw">{appliedTo ? <span className="ak-tag green">{T.applied}</span> : <button type="button" className="ak-btn primary" onClick={() => applyRec(r)}>{m ? T.apply : T.create}</button>}</td>
      </tr>
    );
  };

  const BreakRow = ({ b, compact }: { b: Break; compact?: boolean }) => {
    const it = byId.get(b.item)!;
    return (
      <tr>
        <td><span className={`ak-tag ${b.rule === 'single' ? 'amber' : 'red'}`}>{PROPS[b.p].label[lang]}</span>{!compact && <><br /><span className="ak-dim small">{ruleText(b)}</span></>}</td>
        <td><button type="button" className="linklike" onClick={() => open(b.item)}>{it.label[lang]}</button></td>
        <td>{compact ? b.detail : (
          <ul className="fb-fix">{b.idx.map((i) => { const s = it.statements[i]; return (
            <li key={i}><span className="fb-v">{show(s.v)}</span> <Refs s={s} />
              <span className="fb-acts">{b.rule === 'single' && <button type="button" className="ak-btn" onClick={() => setRank(b.item, i, 'preferred')}>{T.prefer}</button>}
                <button type="button" className="ak-btn" onClick={() => setRank(b.item, i, 'deprecated', b.rule === 'valueType' ? 'mapping' : 'typo')}>{b.rule === 'valueType' ? T.deprecate_mapping : T.deprecate_typo}</button></span></li>
          ); })}</ul>
        )}</td>
      </tr>
    );
  };
  const ruleText = (b: Break) => { const c = PROPS[b.p].constraints!.find((x) => x.type === b.rule)!; return c.type === 'valueType' ? fill(T.ct_valueType, { cls: name(c.cls) }) : c.type === 'after' ? fill(T.ct_after, { p: PROPS[c.p].label[lang] }) : T.ct_single; };

  // 질의: 상위 클래스 사슬을 따라 내려가는지에 따라 결과가 달라진다.
  const roots = { work: 'F4', occ: 'F40' } as const;
  const tree = (root: string, depth = 0): { id: string; depth: number }[] => [{ id: root, depth }, ...items.filter((i) => ids(i.id, 'P2').includes(root)).flatMap((c) => tree(c.id, depth + 1))];
  const classes = tree(roots[qmode]);
  const hits = (cls: string, sub: boolean) => qmode === 'work'
    ? items.filter((i) => ids(i.id, 'P1').some((c) => (sub ? up(c).includes(cls) : c === cls)))
    : items.filter((i) => ids(i.id, 'P10').some((c) => (sub ? up(c).includes(cls) : c === cls)));
  const found = hits(qcls, qsub);
  const qp = qmode === 'work' ? 'P1' : 'P10';
  const sparql = `SELECT ?item ?itemLabel WHERE {\n  ?item fbt:${qp}${qsub ? '/fbt:P2*' : ''} fb:${qcls} .   # ${PROPS[qp].label[lang]}: ${name(qcls)}${qsub ? ' +' : ''}\n  SERVICE wikibase:label { bd:serviceParam wikibase:language "${lang},en,ja" . }\n}`;
  const seoul = byId.get('F11')!;
  const seoulAt = best(seoul.statements, 'P12', year);
  const sparqlYear = `SELECT ?name WHERE {\n  fb:F11 fbp:P12 ?st .\n  ?st fbps:P12 ?name .\n  OPTIONAL { ?st fbq:start ?s }\n  OPTIONAL { ?st fbq:end ?e }\n  FILTER((!BOUND(?s) || ?s <= ${year}) && (!BOUND(?e) || ${year} < ?e))\n}`;

  const yr = asOf ? parseInt(asOf, 10) : undefined;
  const group = (it: Item) => (isA(it.id, 'F1') ? 0 : isA(it.id, 'F4') ? 1 : isA(it.id, 'F2') || isA(it.id, 'F3') ? 2 : 3);
  const groupName = [T.g_people, T.g_works, T.g_places, T.g_classes];

  const rdf = (it: Item) => {
    const o = (v: Value) => ('item' in v ? `fb:${v.item}` : 'time' in v ? `"${v.time}"^^xsd:dateTime` : `"${v.text}"@ko`);
    const L = [`fb:${it.id} a wikibase:Item ;`, ...LANGS.map((l, i) => `  rdfs:label "${it.label[l]}"@${l} ${i === 2 && !it.aliases?.length ? '.' : ';'}`)];
    if (it.aliases?.length) L.push(`  skos:altLabel ${it.aliases.map((a) => `"${a}"`).join(', ')} .`);
    L.push('');
    for (const p of [...new Set(it.statements.map((s) => s.p))]) for (const s of best(it.statements, p)) L.push(`fb:${it.id} fbt:${p} ${o(s.v)} .`);
    L.push('');
    it.statements.forEach((s, i) => {
      const n = `fbs:${it.id}-${i + 1}`, q = s.q || {};
      L.push(`fb:${it.id} fbp:${s.p} ${n} .`, `${n} a wikibase:Statement${best(it.statements, s.p).includes(s) ? ', wikibase:BestRank' : ''} ;`, `  fbps:${s.p} ${o(s.v)} ;`);
      for (const [k, v] of Object.entries(q)) if (v) L.push(`  fbq:${k} ${k === 'work' ? `fb:${v}` : `"${v}"`} ;`);
      for (const r of s.refs || []) L.push(`  prov:wasDerivedFrom fbr:${r} ;`);
      L.push(`  wikibase:rank wikibase:${rankOf(s)[0].toUpperCase()}${rankOf(s).slice(1)}Rank .`, '');
    });
    return L.join('\n');
  };

  return (
    <AppShell locale={locale} theme="th-factbase" brand="Factbase" workspace={T.product} badge={T.badge} nav={nav} page={page} close={T.close}>
      {page === 'dashboard' && (
        <>
          <p className="pf-shift">{T.domain}</p>
          <dl className="ak-kpis fb-kpis">
            <div><dt>{T.k_items}</dt><dd>{items.length} <small>{fill(T.k_items_sub, { p: people.length, w: works.length })}</small></dd></div>
            <div><dt>{T.k_statements}</dt><dd>{statements.length} <small>{fill(T.k_sourced_sub, { pct: Math.round((sourced / statements.length) * 100) })}</small></dd></div>
            <div className={breaks.length ? 'red' : 'green'}><dt>{T.k_breaks}</dt><dd>{breaks.length}</dd></div>
            <div className={queue.length ? 'amber' : 'green'}><dt>{T.k_queue}</dt><dd>{queue.length} <small>/ {INCOMING.length}</small></dd></div>
          </dl>
          <div className="pf-dash">
            <section className="ak-panel">
              <div className="ak-panel-h"><h2>{T.queue}</h2><Onto k="reconcile" /><button type="button" className="linklike" onClick={() => go('reconcile')}>{T.all}</button></div>
              {queue.length === 0 ? <p className="ak-empty">{T.rc_empty}</p> : <div className="ak-scroll"><table className="ak-table fb-tbl"><thead><tr><th>{T.rc_source}</th><th>{T.rc_record}</th><th>{T.rc_match}</th><th /></tr></thead><tbody>{queue.slice(0, 4).map((r) => <RecRow key={r.id} r={r} compact />)}</tbody></table></div>}
            </section>
            <section className="ak-panel">
              <div className="ak-panel-h"><h2>{T.by_source}</h2><Onto k="ref" /></div>
              <div className="ak-panel-b fb-bars">
                {bySource.map((s) => (
                  <div key={s.sid}><p><b>{src(s.sid)}</b><span className="ak-dim">{fill(T.src_n, { n: s.n })}</span></p>
                    <span className="fb-bar" style={{ width: `${(s.n / maxN) * 100}%` }}><i className="ok" style={{ flex: s.n - s.bad - s.mixed }} />{s.mixed > 0 && <i className="mixed" style={{ flex: s.mixed }} />}{s.bad > 0 && <i className="bad" style={{ flex: s.bad }} />}</span>
                    {(s.bad > 0 || s.mixed > 0) && <p className="ak-fine">{[s.bad && fill(T.src_bad, { n: s.bad }), s.mixed && fill(T.src_mixed, { n: s.mixed })].filter(Boolean).join(' · ')}</p>}
                  </div>
                ))}
              </div>
            </section>
          </div>
          <div className="pf-dash">
            <section className="ak-panel">
              <div className="ak-panel-h"><h2>{T.breaks}</h2><Onto k="constraint" /><button type="button" className="linklike" onClick={() => go('checks')}>{T.all}</button></div>
              {breaks.length === 0 ? <p className="ak-empty">{T.c_ok}</p> : <div className="ak-scroll"><table className="ak-table fb-tbl"><thead><tr><th>{T.prop}</th><th>{T.c_item}</th><th>{T.c_detail}</th></tr></thead><tbody>{breaks.map((b, i) => <BreakRow key={i} b={b} compact />)}</tbody></table></div>}
            </section>
            <section className="ak-panel">
              <div className="ak-panel-h"><h2>{T.recent}</h2></div>
              {edits.length === 0 ? <p className="ak-empty">{T.h_empty}</p> : <ul className="fb-log">{edits.slice(0, 6).map((e, i) => <li key={i}>{editText(e)}</li>)}</ul>}
            </section>
          </div>
          <p className="ak-fine">{T.sample}</p>
        </>
      )}

      {page === 'reconcile' && (
        <section className="ak-panel">
          <div className="ak-panel-h"><h2>{T.queue}</h2><Onto k="reconcile" /></div>
          <div className="ak-scroll"><table className="ak-table fb-tbl"><thead><tr><th>{T.rc_source}</th><th>{T.rc_record}</th><th>{T.rc_match}</th><th>{T.rc_effect}</th><th /></tr></thead>
            <tbody>{INCOMING.map((r) => <RecRow key={r.id} r={r} />)}</tbody></table></div>
        </section>
      )}

      {page === 'checks' && (
        <>
          <section className="ak-panel">
            <div className="ak-panel-h"><h2>{T.breaks}</h2><Onto k="rank" /></div>
            {breaks.length === 0 ? <p className="ak-empty">{T.c_ok}</p> : <div className="ak-scroll"><table className="ak-table fb-tbl"><thead><tr><th>{T.c_rule}</th><th>{T.c_item}</th><th>{T.c_values}</th></tr></thead><tbody>{breaks.map((b, i) => <BreakRow key={i} b={b} />)}</tbody></table></div>}
          </section>
          <section className="ak-panel">
            <div className="ak-panel-h"><h2>{T.c_defs}</h2><Onto k="constraint" /></div>
            <table className="ak-table"><tbody>{Object.entries(PROPS).filter(([, d]) => d.constraints).map(([p, d]) => (
              <tr key={p}><td className="pf-nw">{d.label[lang]} <span className="ak-mono ak-dim small">{p}</span></td><td>{d.constraints!.map((c, i) => <span key={i} className="ak-tag">{c.type === 'valueType' ? fill(T.ct_valueType, { cls: name(c.cls) }) : c.type === 'after' ? fill(T.ct_after, { p: PROPS[c.p].label[lang] }) : T.ct_single}</span>)}</td></tr>
            ))}</tbody></table>
          </section>
        </>
      )}

      {page === 'items' && (
        <div className="ak-cols list">
          <section className="ak-panel fb-list">{[0, 1, 2, 3].map((g) => (
            <div key={g}><p className="ak-group-t">{groupName[g]}</p><ul className="ak-rows">{items.filter((i) => group(i) === g).map((i) => (
              <li key={i.id}><button type="button" aria-pressed={i.id === cur.id} onClick={() => setSel(i.id)}><span className={`ak-dot ${breaks.some((b) => b.item === i.id) ? 'red' : 'gray'}`} aria-hidden="true" /><span className="t">{i.label[lang]}<small>{i.id} · {name(typeOf(i.id))}</small></span></button></li>
            ))}</ul></div>
          ))}</section>
          <div className="ak-stack">
            <section className="ak-panel">
              <div className="ak-panel-h"><h2>{cur.label[lang]} <span className="ak-dim ak-mono">{cur.id}</span></h2>
                <label className="fb-asof">{T.asof} <input className="ak-input" inputMode="numeric" placeholder={T.asof_all} value={asOf} onChange={(e) => setAsOf(e.target.value.replace(/\D/g, '').slice(0, 4))} /></label></div>
              <dl className="ak-dl ak-panel-b fb-names">
                <div><dt>{T.labels} <span className="fb-onto">rdfs:label</span></dt><dd>{LANGS.map((l) => <span key={l} className="fb-name" lang={l}><small>{l}</small>{cur.label[l]}</span>)}</dd></div>
                <div><dt>{T.aliases} <span className="fb-onto">skos:altLabel</span></dt><dd>{cur.aliases?.length ? cur.aliases.map((a) => <span key={a} className="fb-name">{a}</span>) : <span className="ak-dim">{T.none}</span>}</dd></div>
              </dl>
              {cur.statements.length === 0 ? <p className="ak-empty">{T.none}</p> : (
                <div className="ak-scroll"><table className="ak-table fb-st">
                  <thead><tr><th>{T.prop}</th><th>{T.value}</th><th>{T.quals}</th><th>{T.refs}</th><th>{T.rank}</th></tr></thead>
                  <tbody>{cur.statements.map((s, i) => { const off = !validAt(s, yr); const bad = breakIdx(cur.id).has(i); return (
                    <tr key={i} className={[rankOf(s) === 'deprecated' && 'fb-dep', off && 'fb-off'].filter(Boolean).join(' ') || undefined}>
                      <td className="pf-nw">{PROPS[s.p].label[lang]} <span className="ak-dim ak-mono small">{s.p}</span></td>
                      <td><span className="fb-v">{'item' in s.v ? <button type="button" className="linklike" onClick={() => setSel((s.v as { item: string }).item)}>{show(s.v)}</button> : show(s.v)}</span>{bad && <span className="ak-dot red" title={T.k_breaks} />}{off && <span className="ak-dim small"> {T.notValid}</span>}</td>
                      <td>{qualText(s.q).map((q) => <span key={q} className="fb-q">{q}</span>)}</td>
                      <td><Refs s={s} /></td>
                      <td><select className="ak-input" value={rankOf(s)} aria-label={T.rank} onChange={(e) => setRank(cur.id, i, e.target.value as Rank)}>{RANKS.map((r) => <option key={r} value={r}>{T[`rank_${r}`]}</option>)}</select></td>
                    </tr>
                  ); })}</tbody>
                </table></div>
              )}
              <p className="ak-panel-b ak-fine">{T.best}</p>
            </section>
            <section className="ak-panel">
              <div className="ak-panel-h"><h2>{T.infobox}</h2>{yr ? <span className="ak-tag">{fill(T.asof_y, { y: yr })}</span> : null}</div>
              <div className="fb-boxes">{LANGS.map((l) => (
                <article key={l} lang={l}><p className="fb-ed">{EDITION[l]}</p><h3>{cur.label[l]}</h3>
                  <dl className="ak-dl">{[...new Set(cur.statements.map((s) => s.p))].filter((p) => p !== 'P2').flatMap((p) => best(cur.statements, p, yr)).map((s, i) => <div key={i}><dt>{PROPS[s.p].label[l]}</dt><dd>{show(s.v, l)}{s.q?.point ? ` (${s.q.point})` : ''}</dd></div>)}</dl></article>
              ))}</div>
            </section>
            <section className="ak-panel"><div className="ak-panel-h"><h2>{T.usedBy}</h2></div>
              {(() => { const refs = items.flatMap((it) => it.statements.filter((s) => 'item' in s.v && s.v.item === cur.id && rankOf(s) !== 'deprecated').map((s) => ({ it, s }))); return refs.length === 0 ? <p className="ak-empty">{T.none}</p> : <table className="ak-table"><tbody>{refs.map(({ it, s }, i) => <tr key={i} className="click" onClick={() => setSel(it.id)}><td><button type="button" className="ak-row-action">{it.label[lang]}</button></td><td className="ak-dim">{PROPS[s.p].label[lang]}</td><td>{cur.label[lang]}</td></tr>)}</tbody></table>; })()}
            </section>
          </div>
        </div>
      )}

      {page === 'query' && (
        <>
          <div className="ak-cols wide-r">
            <section className="ak-panel">
              <div className="ak-panel-h"><h2>{T.q_path}</h2><Onto k="sub" /></div>
              <div className="ak-panel-b fb-q-form">
                <div className="fb-seg" role="group" aria-label={T.q_cls}>{(['work', 'occ'] as const).map((m) => <button key={m} type="button" aria-pressed={qmode === m} onClick={() => { setQmode(m); setQcls(roots[m]); }}>{T[`q_cls_${m}`]}</button>)}</div>
                <ul className="fb-tree">{classes.map((c) => (
                  <li key={c.id} style={{ paddingLeft: c.depth * 20 }}><button type="button" aria-pressed={qcls === c.id} className={qsub && up(c.id).includes(qcls) ? 'in' : undefined} onClick={() => setQcls(c.id)}>{c.depth > 0 && <span className="fb-elbow" aria-hidden="true">└</span>}{name(c.id)} <span className="ak-mono ak-dim small">{c.id}</span><span className="fb-n">{hits(c.id, false).length}</span></button></li>
                ))}</ul>
                <label className="fb-check"><input type="checkbox" checked={qsub} onChange={(e) => setQsub(e.target.checked)} /> {T.q_sub}</label>
              </div>
            </section>
            <div className="ak-stack">
              <section className="ak-panel">
                <div className="ak-panel-h"><h2>{fill(T.q_results, { n: found.length })}</h2><span className="ak-fine">{fill(T.q_compare, { a: hits(qcls, false).length, b: hits(qcls, true).length })}</span></div>
                {found.length === 0 ? <p className="ak-empty">{T.none}</p> : <table className="ak-table"><tbody>{found.map((it) => <tr key={it.id} className="click" onClick={() => open(it.id)}><td><button type="button" className="ak-row-action">{it.label[lang]}</button></td><td className="ak-dim">{(qmode === 'work' ? ids(it.id, 'P1') : ids(it.id, 'P10')).map((c) => name(c)).join(', ')}</td><td className="ak-dim">{qmode === 'work' ? ids(it.id, 'P4').map((a) => name(a)).join(', ') : ''}</td></tr>)}</tbody></table>}
              </section>
              <section className="ak-panel"><div className="ak-panel-h"><h2>{T.q_text}</h2></div><pre className="ak-code" lang="en"><code>{sparql}</code></pre></section>
            </div>
          </div>
          <div className="ak-cols wide-r">
            <section className="ak-panel">
              <div className="ak-panel-h"><h2>{T.q_time}</h2><Onto k="qual" /></div>
              <div className="ak-panel-b">
                <label className="fb-range">{fill(T.q_year, { y: year })}<input type="range" min={1890} max={2020} value={year} onChange={(e) => setYear(+e.target.value)} /></label>
                <p className="fb-answer">{seoulAt.map((s) => show(s.v)).join(', ')}</p>
                <ol className="fb-era">{seoul.statements.filter((s) => s.p === 'P12').map((s, i) => <li key={i} className={seoulAt.includes(s) ? 'on' : undefined}><b>{show(s.v)}</b> <span className="ak-dim small">{qualText(s.q).join(' · ')}</span></li>)}</ol>
              </div>
            </section>
            <section className="ak-panel"><div className="ak-panel-h"><h2>{T.q_text}</h2></div><pre className="ak-code" lang="en"><code>{sparqlYear}</code></pre></section>
          </div>
        </>
      )}

      {page === 'rdf' && (
        <div className="ak-cols list">
          <section className="ak-panel"><ul className="ak-rows">{items.filter((i) => i.statements.length > 0).map((i) => <li key={i.id}><button type="button" aria-pressed={i.id === cur.id} onClick={() => setSel(i.id)}><span className="t">{i.label[lang]}<small>{i.id}</small></span></button></li>)}</ul></section>
          <section className="ak-panel"><div className="ak-panel-h"><h2>{cur.label[lang]} <span className="ak-dim ak-mono">{cur.id}</span></h2><a className="linklike" href={`/${locale}/ontologies/wikibase`}>{T.rdf_hub}</a></div><p className="ak-panel-b ak-fine">{T.rdf_note}</p><pre className="ak-code" lang="en"><code>{rdf(cur)}</code></pre></section>
        </div>
      )}

      {page === 'history' && (
        <section className="ak-panel">{edits.length === 0 ? <p className="ak-empty">{T.h_empty}</p> : <table className="ak-table"><tbody>{edits.map((e, i) => <tr key={i}><td className="ak-dim num" style={{ width: 48 }}>{edits.length - i}</td><td>{editText(e)}</td></tr>)}</tbody></table>}</section>
      )}
    </AppShell>
  );
}
