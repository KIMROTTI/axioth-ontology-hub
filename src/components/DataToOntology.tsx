'use client';
// 데이터로 온톨로지 만들기: DDL과 샘플 INSERT를 붙여 넣으면 온톨로지 초안, R2RML 매핑, 샘플 RDF를 만들고 테스트까지 돌린다.
// 해석과 생성, 테스트는 모두 브라우저에서 한다. 서버로는 재사용 후보를 찾을 때 이름만, 다듬기를 할 때 스키마(이름·타입·주석)만 보낸다.
import { useEffect, useMemo, useRef, useState } from 'react';
import TermGraph, { type TLink, type TNode } from './TermGraph';
import { parseDdl, type Schema } from '@axioth/core/ddl';
import { buildDraft, draftTests, ontologyTurtle, r2rmlTurtle, sampleTriples, SAMPLE_DDL, REUSE_CLASS, propIssues, type Brings, type DClass, type DProp, type Draft, type DTest, type PropIssue, type Reuse } from '@axioth/core/draft';
import { makeStore, runQuery, type Outcome } from '@/lib/rdfrun';
import { adviseDraft, applyAdvice, type Advice } from '@/lib/advise';
import { FOUNDATION_NAME } from '@/lib/foundation-names';

type S = Record<string, string>;
type Cand = { iri: string; label: string; ontology: string; prefix: string; definition: string | null; reusedBy: number } & Brings;
type TestResult = { test: DTest; ok: boolean; n: number; rows: Record<string, string>[] };

const toB64 = (u: Uint8Array) => btoa(String.fromCharCode(...u)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
async function pack(text: string) { return toB64(new Uint8Array(await new Response(new Blob([text]).stream().pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer())); }
const download = (name: string, text: string, type = 'text/turtle') => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); };
// 기능이 쓰이는지 알기 위한 익명 집계(src/lib/signal.ts). 사건 이름만 보낸다.
const ping = (e: string) => { fetch('/api/signal', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ e }), keepalive: true }).catch(() => {}); };
const validName = (s: string) => /^[\p{L}_][\p{L}\p{N}_-]*$/u.test(s);

export default function DataToOntology({ s, locale }: { s: S; locale: string }) {
  const f = (k: string, v: Record<string, string | number>) => Object.entries(v).reduce((a, [x, y]) => a.replaceAll(`{${x}}`, String(y)), s[k] ?? k);
  const [sql, setSql] = useState('');
  const [ns, setNs] = useState('https://example.org/myonto#');
  const [title, setTitle] = useState('');
  const [schema, setSchema] = useState<Schema | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [cands, setCands] = useState<Record<string, Cand[]>>({});
  const [busy, setBusy] = useState<'' | 'reuse' | 'refine' | 'test'>('');
  const [msg, setMsg] = useState<string | null>(null);
  const [tab, setTab] = useState<'onto' | 'map' | 'data' | 'tests'>('tests');
  const [results, setResults] = useState<TestResult[] | null>(null);
  const [query, setQuery] = useState('');
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const storeRef = useRef<Awaited<ReturnType<typeof makeStore>> | null>(null);

  // 예시를 고르면 상태가 바뀌기 전에 초안을 만들므로, 네임스페이스와 제목을 직접 넘긴다.
  const make = (text = sql, nsNow = ns, titleNow = title) => {
    const sc = parseDdl(text);
    setSchema(sc);
    setMsg(null); setResults(null); setOutcome(null); setCands({});
    if (!sc.tables.length) { setDraft(null); setMsg(s.noTables); return; }
    const d = buildDraft(sc, nsNow);
    setDraft(d);
    setTitle(titleNow || s.defaultTitle);
  };
  const update = (fn: (d: Draft) => Draft) => setDraft((d) => (d ? fn(d) : d));
  // 초안이 바뀔 때마다 샘플 데이터로 테스트를 다시 돌린다.
  useEffect(() => { if (draft) runTests(draft); }, [draft]); // eslint-disable-line react-hooks/exhaustive-deps
  const setClass = (id: string, patch: Partial<DClass>) => update((d) => ({ ...d, classes: d.classes.map((c) => (c.id === id ? { ...c, ...patch } : c)) }));
  const setProp = (id: string, patch: Partial<DProp>) => update((d) => ({ ...d, props: d.props.map((p) => (p.id === id ? { ...p, ...patch } : p)) }));

  const outputs = useMemo(() => {
    if (!draft) return null;
    const date = new Date().toISOString().slice(0, 10);
    return { onto: ontologyTurtle(draft, title || s.defaultTitle, date, locale), map: r2rmlTurtle(draft), data: sampleTriples(draft) };
  }, [draft, title, s.defaultTitle, locale]);

  async function runTests(d: Draft) {
    setBusy('test');
    try {
      const store = await makeStore(ontologyTurtle(d, 'draft', '2026-01-01'));
      const nt = sampleTriples(d);
      if (nt) store.load(nt, { format: 'application/n-triples' });
      storeRef.current = store;
      setResults(draftTests(d).map((test) => {
        const o = runQuery(store, test.sparql, 20);
        const rows = o.kind === 'select' ? o.rows : [];
        const n = test.kind === 'count' ? Number(rows[0]?.n ?? 0) : o.kind === 'select' ? o.total : 0;
        return { test, ok: test.expect === 'some' ? n > 0 : n === 0, n, rows };
      }));
    } catch { setResults([]); }
    setBusy('');
  }
  const runCustom = () => { if (storeRef.current && query.trim()) setOutcome(runQuery(storeRef.current, query, 100)); };

  const items = (d: Draft) => [
    ...d.classes.filter((c) => c.include).map((c) => ({ id: c.id, kind: 'class' as const, name: c.name, table: c.table, comment: c.comment })),
    ...d.props.filter((p) => p.include).map((p) => ({ id: p.id, kind: p.kind, name: p.name, table: p.table, columns: p.columns, range: p.range, comment: p.comment, type: d.tables.find((t) => t.name === p.table)?.columns.find((c) => c.name === p.columns[0])?.type })),
  ];
  async function findReuse() {
    if (!draft) return;
    setBusy('reuse'); setMsg(null); ping('reuse_find');
    try {
      const r = await fetch('/api/draft', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ mode: 'reuse', items: items(draft).map(({ id, kind, name, table }) => ({ id, kind, name, table })) }) });
      const j = await r.json();
      if (!r.ok) setMsg(s[`err_${j.error}`] || s.err_upstream_error);
      else { setCands(j.candidates || {}); const n = Object.values(j.candidates || {}).filter((x) => (x as Cand[]).length).length; setMsg(f('reuseFound', { count: n })); }
    } catch { setMsg(s.err_upstream_error); }
    setBusy('');
  }
  async function refine() {
    if (!draft) return;
    setBusy('refine'); setMsg(null);
    try {
      const r = await fetch('/api/draft', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ mode: 'refine', lang: locale, context: title, items: items(draft) }) });
      const j = await r.json();
      if (!r.ok) { setMsg(s[`err_${j.error}`] || s.err_upstream_error); setBusy(''); return; }
      const by = new Map<string, { name: string; label: string; localLabel: string; definition: string }>((j.items || []).map((x: { id: string }) => [x.id, x]));
      update((d) => {
        const rename = new Map<string, string>();
        const classes = d.classes.map((c) => { const x = by.get(c.id); if (!x) return c; const name = validName(x.name) ? x.name : c.name; rename.set(c.id, name); return { ...c, name, label: x.label || c.label, labelKo: locale !== 'en' && x.localLabel && x.localLabel !== x.label ? x.localLabel : c.labelKo, comment: c.comment || x.definition || null }; });
        const props = d.props.map((p) => { const x = by.get(p.id); if (!x) return p; return { ...p, name: validName(x.name) ? x.name : p.name, label: x.label || p.label, labelKo: locale !== 'en' && x.localLabel && x.localLabel !== x.label ? x.localLabel : p.labelKo, comment: p.comment || x.definition || null }; });
        return { ...d, classes, props };
      });
      setMsg(s.refined);
    } catch { setMsg(s.err_upstream_error); }
    setBusy('');
  }
  async function openInLab() {
    if (!outputs) return;
    const code = await pack(`${outputs.onto}\n# ---- ${s.sampleData} ----\n${outputs.data}`);
    window.open(`/${locale}/make/check#ttl=${code}`, '_blank', 'noopener');
  }

  // 그림: 클래스를 상자로, 값 속성을 상자 안 줄로, 객체 속성을 선으로.
  const graph = useMemo(() => {
    if (!draft) return null;
    const live = draft.classes.filter((c) => c.include);
    const nodes: TNode[] = live.map((c) => ({ id: c.id, label: c.name, lang: 'en', comment: c.comment, own: true, attrs: draft.props.filter((p) => p.include && p.kind === 'data' && p.domain === c.id).map((p) => ({ label: p.name, type: p.codeList ? `→ ${p.codeList.scheme}` : p.unit ? `${p.range} (${p.unit.label})` : p.range })) }));
    const ids = new Set(live.map((c) => c.id));
    const links: TLink[] = draft.props.filter((p) => p.include && p.kind === 'object' && ids.has(p.domain) && ids.has(p.range)).map((p) => ({ s: p.domain, t: p.range, kind: 'prop', label: p.name }));
    for (const c of live) if (c.reuse) { nodes.push({ id: c.reuse.iri, label: `${c.reuse.label}`, lang: 'en', comment: null, own: false }); links.push({ s: c.id, t: c.reuse.iri, kind: c.reuse.rel === 'sub' ? 'sub' : 'prop', label: REUSE_CLASS[c.reuse.rel].split(':')[1] }); }
    return { nodes, links };
  }, [draft]);
  const advice = useMemo(() => (draft ? adviseDraft(draft) : []), [draft]);
  const toggleAdvice = (a: Advice) => update((d) => applyAdvice(d, a, !a.applied));
  const applyAll = () => update((d) => advice.filter((a) => a.applicable && !a.applied).reduce((x, a) => applyAdvice(x, a, true), d));
  // 하위 클래스·같은 것으로 들인 용어가 기대는 상위 온톨로지. 둘 이상이면 최상위 범주가 서로 어긋날 수 있다.
  // 가까운 것(closeMatch)은 뜻을 들이지 않으므로 세지 않는다. 기반을 모르는 용어도 세지 않는다(경고는 충돌이 보일 때만).
  const committed = useMemo(() => {
    const by = new Map<string, string[]>();
    if (!draft) return by;
    for (const x of [...draft.classes, ...draft.props]) if (x.include && x.reuse && x.reuse.rel !== 'close') for (const f of x.reuse.foundations || []) by.set(f, [...(by.get(f) || []), x.reuse.label]);
    return by;
  }, [draft]);
  const clashes = (fs?: string[]) => !!fs?.length && committed.size > 0 && !fs.some((f) => committed.has(f));
  const fdNames = (fs?: string[]) => (fs || []).map((f) => FOUNDATION_NAME[f] || f).join(', ');
  // 하위 속성·같은 속성으로 들인 속성이 내 클래스를 다른 클래스로 추론하게 만드는 곳.
  const issues = useMemo(() => (draft ? draft.props.filter((p) => p.include && p.reuse && p.reuse.rel !== 'close').flatMap((p) => propIssues(draft, p, p.reuse)) : []), [draft]);
  const issueText = (i: PropIssue) => f(`issue_${i.kind}`, { prop: i.prop, cls: i.cls, to: i.to });
  const upperWarn = committed.size > 1, inferWarn = issues.length > 0;
  useEffect(() => { if (upperWarn) ping('warn_upper_shown'); }, [upperWarn]);
  useEffect(() => { if (inferWarn) ping('warn_infer_shown'); }, [inferWarn]);
  const chainText = (b: Brings) => (b.up?.length ? `${b.up.map((h) => h.label).join(' → ')}${b.top ? ` (${FOUNDATION_NAME[b.top] || b.top})` : ''}` : '');
  const gs = useMemo(() => Object.fromEntries(Object.entries(s).filter(([k]) => k.startsWith('graph_')).map(([k, v]) => [k.slice(6), v])), [s]);

  const ReuseChips = ({ id, kind, current, onPick, prop }: { id: string; kind: 'class' | 'prop'; current?: Reuse | null; onPick: (r: Reuse | null) => void; prop?: DProp }) => {
    const list = cands[id] || [];
    if (!list.length && !current) return null;
    const fdTag = (fs?: string[], other = false) => (fs?.length ? <span className={`dt-fd${other ? ' clash' : ''}`} title={other ? s.fdOther : s.fdTagHint}>{fdNames(fs)}</span> : null);
    const pick = (c: Cand, rel: Reuse['rel'], warned = false) => {
      ping(`reuse_pick_${rel}`);
      if (rel === 'close' && (warned || upperWarn || inferWarn)) ping('close_after_warn');
      onPick({ iri: c.iri, label: `${c.prefix}:${c.label}`, ontology: c.ontology, rel, foundations: c.foundations, up: c.up, top: c.top, domain: c.domain, range: c.range });
    };
    const mine = current && current.rel !== 'close' && prop && draft ? propIssues(draft, prop, current) : [];
    return (
      <div className="dt-reuse">
        {current && <span className="dt-chosen">{{ eq: '≡', sub: '⊑', close: '≈' }[current.rel]} <a href={current.iri} target="_blank" rel="noopener noreferrer" lang="en">{current.label}</a> <span className="muted">({current.ontology})</span> {current.rel !== 'close' && fdTag(current.foundations, committed.size > 1)} <button type="button" className="linklike" onClick={() => onPick(null)}>{s.reuseClear}</button></span>}
        {current && current.rel !== 'close' && chainText(current) && <span className="dt-up small muted">{kind === 'class' ? s.upLine : s.upLineProp} <span lang="en">{chainText(current)}</span></span>}
        {mine.length > 0 && <span className="dt-issue small">{mine.map(issueText).join(' ')} {s.issueFix}</span>}
        {!current && list.slice(0, 2).map((c) => {
          const risky = prop && draft ? propIssues(draft, prop, c) : [];
          return (
            <span key={c.iri + c.ontology} className="dt-cand" title={[c.definition, chainText(c) && `${kind === 'class' ? s.upLine : s.upLineProp} ${chainText(c)}`].filter(Boolean).join('\n') || undefined}>
              <a href={c.iri} target="_blank" rel="noopener noreferrer" lang="en"><span className="mono">{c.prefix}:</span>{c.label}</a>
              {fdTag(c.foundations, clashes(c.foundations))}
              {risky.length > 0 && <span className="dt-fd clash" title={risky.map(issueText).join('\n')}>{s.inferTag}</span>}
              <button type="button" title={s.reuseCloseHint} onClick={() => pick(c, 'close', risky.length > 0 || clashes(c.foundations))}>{s.reuseClose}</button>
              <button type="button" onClick={() => pick(c, 'sub')}>{kind === 'class' ? s.reuseSub : s.reuseSubProp}</button>
              <button type="button" onClick={() => pick(c, 'eq')}>{s.reuseEq}</button>
            </span>
          );
        })}
      </div>
    );
  };

  const passedN = results?.filter((r) => r.ok).length ?? 0;
  return (
    <div className="dt">
      <section className="dt-step">
        <h2><span className="dt-n">1</span>{s.step1}</h2>
        <p className="small muted">{s.step1Note}</p>
        <div className="dt-samples"><span className="small muted">{s.samples}</span>{(['label', 'shop'] as const).map((k) => <button key={k} type="button" className="chip" onClick={() => { setSql(SAMPLE_DDL[k]); setNs(`https://example.org/${k}#`); make(SAMPLE_DDL[k], `https://example.org/${k}#`, s[`sample_${k}`]); }}>{s[`sample_${k}`]}</button>)}</div>
        <textarea className="dt-sql mono" value={sql} onChange={(e) => setSql(e.target.value)} spellCheck={false} placeholder={s.placeholder} aria-label={s.step1} />
        <div className="dt-opts">
          <label>{s.modelName}<input value={title} onChange={(e) => setTitle(e.target.value)} placeholder={s.defaultTitle} /></label>
          <label>{s.namespace}<input className="mono" value={ns} onChange={(e) => { setNs(e.target.value); if (draft) update((d) => ({ ...d, ns: e.target.value })); }} /></label>
          <button type="button" className="btn" onClick={() => make()} disabled={!sql.trim()}>{s.make}</button>
        </div>
        {schema && schema.warnings.length > 0 && <p className="small muted">{f('skipped', { count: schema.warnings.length })} <span className="mono">{schema.warnings.slice(0, 3).join(' · ')}</span></p>}
        {msg && !draft && <p className="notice">{msg}</p>}
      </section>

      {draft && outputs && (
        <>
          <section className="dt-step">
            <h2><span className="dt-n">2</span>{s.step2}</h2>
            <p className="small muted">{f('summary', { tables: draft.tables.length, classes: draft.classes.length, props: draft.props.length, links: draft.props.filter((p) => p.join).length, reified: draft.classes.filter((c) => c.reified).length })}</p>
            <div className="dt-actions">
              <button type="button" className="btn ghost" onClick={findReuse} disabled={!!busy}>{busy === 'reuse' ? s.working : s.findReuse}</button>
              <button type="button" className="btn ghost" onClick={refine} disabled={!!busy}>{busy === 'refine' ? s.working : s.refine}</button>
              <span className="small muted">{s.privacy}</span>
            </div>
            {msg && <p className="small dt-msg" aria-live="polite">{msg}</p>}
            {committed.size > 1 && (
              <p className="notice" role="status">
                {f('fdClash', { list: [...committed].map(([fd, labels]) => `${FOUNDATION_NAME[fd] || fd} (${labels.join(', ')})`).join(' · ') })}{' '}
                <a href={`/${locale}/learn/design-and-upper`} target="_blank" rel="noopener noreferrer">{s.fdLearn}</a>
              </p>
            )}
            {issues.length > 0 && (
              <div className="notice" role="status">
                <p style={{ margin: 0 }}>{s.issuesTitle}</p>
                <ul style={{ margin: '6px 0 0', paddingLeft: 18 }}>{issues.map((i) => <li key={i.prop + i.kind}>{issueText(i)}</li>)}</ul>
                <p style={{ margin: '6px 0 0' }}>{s.issueFix}</p>
              </div>
            )}
            <div className="dt-advice">
              <div className="dt-advice-head"><h3>{s.adv_title}</h3>{advice.some((a) => a.applicable && !a.applied) && <button type="button" className="btn ghost sm" onClick={applyAll}>{s.adv_applyAll}</button>}</div>
              <p className="small muted">{advice.length ? s.adv_note : s.adv_none}</p>
              <ul>
                {advice.map((a) => (
                  <li key={a.id} className={a.applied ? 'done' : undefined}>
                    <span className={`dt-adv-kind ${a.kind}`}>{s[`adv_kind_${a.kind}`]}</span>
                    <div>
                      <strong>{f(`adv_${a.kind}`, a.params)}</strong>
                      <p className="small muted">{s[`adv_${a.kind}_why`]}</p>
                      {a.pattern && <a className="small" href={`/${locale}/blog/ontology-design-patterns#${a.pattern}`} target="_blank" rel="noopener noreferrer">{s.adv_pattern} →</a>}
                    </div>
                    {a.applicable && <button type="button" className={`btn sm ${a.applied ? 'ghost' : ''}`} onClick={() => toggleAdvice(a)}>{a.applied ? s.adv_undo : s.adv_apply}</button>}
                  </li>
                ))}
              </ul>
            </div>
            {graph && graph.nodes.length > 0 && <TermGraph key={draft.classes.map((c) => c.name + c.include).join() + Object.keys(cands).length} nodes={graph.nodes} links={graph.links} strings={gs} />}
            <div className="dt-classes">
              {draft.classes.map((c) => (
                <details key={c.id} className={`dt-class${c.include ? '' : ' off'}`} open={draft.classes.length <= 6}>
                  <summary>
                    <input type="checkbox" checked={c.include} onChange={(e) => setClass(c.id, { include: e.target.checked })} aria-label={s.include} onClick={(e) => e.stopPropagation()} />
                    <input className="dt-name mono" value={c.name} onChange={(e) => validName(e.target.value) && setClass(c.id, { name: e.target.value })} onClick={(e) => e.stopPropagation()} aria-label={s.className} />
                    <span className="small muted mono">{c.table}{c.reified ? ` · ${s.reifiedTag}` : ''}</span>
                  </summary>
                  <div className="dt-class-body">
                    <label className="small">{s.labelField}<input value={c.label} onChange={(e) => setClass(c.id, { label: e.target.value })} /></label>
                    {c.labelKo != null && <label className="small">{s.localLabel}<input value={c.labelKo} onChange={(e) => setClass(c.id, { labelKo: e.target.value })} /></label>}
                    <label className="small">{s.definition}<input value={c.comment || ''} onChange={(e) => setClass(c.id, { comment: e.target.value || null })} /></label>
                    <ReuseChips id={c.id} kind="class" current={c.reuse} onPick={(r) => setClass(c.id, { reuse: r })} />
                    <table className="dt-props">
                      <tbody>
                        {draft.props.filter((p) => p.domain === c.id).map((p) => (
                          <tr key={p.id} className={p.include ? undefined : 'off'}>
                            <td><input type="checkbox" checked={p.include} onChange={(e) => setProp(p.id, { include: e.target.checked })} aria-label={s.include} /></td>
                            <td><input className="dt-name mono" value={p.name} onChange={(e) => validName(e.target.value) && setProp(p.id, { name: e.target.value })} aria-label={s.propName} /></td>
                            <td className="small mono muted dt-nowrap">{p.codeList ? `→ skos:Concept` : p.kind === 'data' ? `xsd:${p.range}` : `→ ${draft.classes.find((x) => x.id === p.range)?.name}`}{p.unit ? ` · ${p.unit.label}` : ''}{c.keys?.includes(p.name) ? ` · ${s.keyTag}` : ''}</td>
                            <td className="small muted mono">{p.columns.join(', ')}{p.join ? ` · ${s.linkTag}` : ''}</td>
                            <td><ReuseChips id={p.id} kind="prop" prop={p} current={p.reuse} onPick={(r) => setProp(p.id, { reuse: r })} /></td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </details>
              ))}
            </div>
            {draft.notes.length > 0 && <ul className="small muted">{draft.notes.map((n) => { const [k, v] = n.split(':'); return <li key={n}>{f(`note_${k}`, { name: v })}</li>; })}</ul>}
          </section>

          <section className="dt-step">
            <h2><span className="dt-n">3</span>{s.step3}</h2>
            <div className="ms-tabs" role="tablist">
              {(['tests', 'onto', 'map', 'data'] as const).map((k) => (
                <button key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => setTab(k)}>
                  {s[`tab_${k}`]}{k === 'tests' && results && <span className={`ms-count${passedN === results.length ? ' dim' : ''}`}>{passedN}/{results.length}</span>}
                </button>
              ))}
            </div>
            {tab === 'tests' && (
              <div className="dt-tests">
                <p className="small muted">{f('testsNote', { triples: outputs.data.split('\n').filter(Boolean).length })}</p>
                {results && results.length === 0 && <p className="small muted">{s.noRows}</p>}
                <ul className="qa-list">
                  {results?.map((r) => (
                    <li key={r.test.id} className={r.ok ? 'ok' : 'warn'}>
                      <span className="qa-mark" aria-hidden="true">{r.ok ? '✓' : '!'}</span>
                      <div>
                        <strong>{f(`test_${r.test.kind}`, { title: r.test.title, n: r.n })}</strong>
                        {!r.ok && r.test.kind === 'dangling' && <p className="small">{s.danglingHelp} <span className="mono">{r.rows.slice(0, 3).map((x) => x.o?.replace(/^.*\//, '…/')).join(', ')}</span></p>}
                        {r.test.kind === 'join' && r.rows.length > 0 && <p className="small muted mono">{Object.values(r.rows[0]).map((v) => String(v).replace(/^https?:\/\/[^ ]*\//, '')).join(' · ')}</p>}
                        <details><summary className="small">SPARQL</summary><pre className="mono small"><code>{r.test.sparql}</code></pre><button type="button" className="linklike small" onClick={() => setQuery(r.test.sparql)}>{s.editQuery}</button></details>
                      </div>
                    </li>
                  ))}
                </ul>
                <h3>{s.ownQuery}</h3>
                <textarea className="dt-sql mono" style={{ minHeight: 120 }} value={query} onChange={(e) => setQuery(e.target.value)} placeholder={`PREFIX : <${draft.ns}>\nSELECT ?s ?p ?o WHERE { ?s ?p ?o } LIMIT 20`} spellCheck={false} />
                <p><button type="button" className="btn ghost sm" onClick={runCustom}>{s.run}</button></p>
                {outcome && (outcome.kind === 'error' ? <p className="notice warn">{outcome.message}</p> : outcome.kind === 'select' ? (
                  <div className="table-scroll"><table><thead><tr>{outcome.vars.map((v) => <th key={v}>{v}</th>)}</tr></thead><tbody>{outcome.rows.map((r, i) => <tr key={i}>{outcome.vars.map((v) => <td key={v} className="mono small">{r[v]}</td>)}</tr>)}</tbody></table></div>
                ) : outcome.kind === 'ask' ? <p>{String(outcome.value)}</p> : <pre className="mono small">{outcome.ntriples}</pre>)}
              </div>
            )}
            {tab !== 'tests' && (
              <div className="dt-out">
                <div className="dt-out-bar">
                  <span className="small muted">{s[`out_${tab}`]}</span>
                  <button type="button" className="btn ghost sm" onClick={() => navigator.clipboard?.writeText(outputs[tab])}>{s.copy}</button>
                  <button type="button" className="btn ghost sm" onClick={() => download(tab === 'onto' ? 'ontology.ttl' : tab === 'map' ? 'mapping.r2rml.ttl' : 'sample-data.nt', outputs[tab], tab === 'data' ? 'application/n-triples' : 'text/turtle')}>{s.download}</button>
                </div>
                <pre className="lab-code mono" lang="en"><code>{outputs[tab] || s.noRows}</code></pre>
              </div>
            )}
            <p className="dt-actions"><button type="button" className="btn" onClick={openInLab}>{s.openLab}</button><span className="small muted">{s.openLabNote}</span></p>
          </section>
        </>
      )}
    </div>
  );
}
