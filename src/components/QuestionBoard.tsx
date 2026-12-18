'use client';
// 질문 보드 화면(/make/board). 예시 보드를 보여 주고, 내 파일을 넣으면 같은 보드를 브라우저 안에서 만든다.
// 계산과 그리기는 명령줄 도구와 같은 코드(packages/axioth/src/cq)를 쓴다. 파일은 브라우저 밖으로 나가지 않는다.
// 보드는 그림자 뿌리(shadow root) 안에 그린다: 보드의 스타일과 사이트의 스타일이 서로 섞이지 않고,
// 글꼴과 색 변수는 사이트의 것을 물려받아 한 화면처럼 보인다.
import { useCallback, useEffect, useRef, useState, type DragEvent } from 'react';
import { analyze } from '../../packages/axioth/src/cq/analyze.mjs';
import { renderBoard } from '../../packages/axioth/src/cq/board-client.js';
import { boardData, documentFromData } from '../../packages/axioth/src/cq/board-html.mjs';
import { asTurtle, questionsFromQueries } from '../../packages/axioth/src/cq/formats.mjs';
import { loadData, loadOntology, loadShapes } from '../../packages/axioth/src/cq/ontology.mjs';
import { publicMatches } from '../../packages/axioth/src/cq/public-terms.mjs';
import { termsInSparql } from '../../packages/axioth/src/cq/sparql-terms.mjs';

type S = Record<string, string>;
type Data = ReturnType<typeof boardData>;
type Role = 'questions' | 'query' | 'ontology' | 'shapes' | 'data' | 'ignore';
type Item = { path: string; name: string; text: string; role: Role };
const ROLES: Role[] = ['questions', 'query', 'ontology', 'shapes', 'data', 'ignore'];
const MAX_BYTES = 5_000_000;
const HANDOFF = 'axioth:board:handoff';
const SKIP_DIR = /(^|\/)(node_modules|\.git|\.venv|venv|dist|build|__pycache__|\.next)\//;

// 질문 파일은 id가 있는 객체들의 배열이다 ({ questions: [...] } 꼴도 받는다).
function questionsIn(text: string): unknown[] | null {
  try {
    const raw = JSON.parse(text);
    const list = Array.isArray(raw) ? raw : raw?.questions;
    return Array.isArray(list) && list.length > 0 && list.every((q) => q && typeof q === 'object' && typeof q.id === 'string') ? list : null;
  } catch { return null; }
}
// 파일 이름과 내용으로 쓰임을 어림한다. 틀리면 사용자가 고친다.
function guess(name: string, text: string, haveQuestions: boolean): Role {
  if (/\.(rq|sparql)$/i.test(name)) return 'query';
  if (/\.json$/i.test(name)) return !haveQuestions && questionsIn(text) ? 'questions' : 'ignore';
  if (/shacl#|sh:(NodeShape|PropertyShape)/.test(text)) return 'shapes';
  if (/r2rml#|rr:TriplesMap/.test(text)) return 'data';
  // RDF/XML에서 바꾼 글은 접두어 없이 온전한 IRI로 적혀 있다.
  return /owl:(Class|ObjectProperty|DatatypeProperty|Ontology)|rdfs:Class|owl#(Class|ObjectProperty|DatatypeProperty|Ontology)>/.test(text) ? 'ontology' : 'data';
}
const fill = (s: string, vars: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (_, k) => String(vars[k] ?? ''));

// 보드를 페이지 안에 그린다. 데이터가 바뀌면 다시 그린다.
function Board({ data, css }: { data: Data; css: string }) {
  const host = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = host.current;
    if (!el) return;
    const shadow = el.shadowRoot || el.attachShadow({ mode: 'open' });
    const style = document.createElement('style');
    style.textContent = css;
    const root = document.createElement('div');
    shadow.replaceChildren(style, root);
    renderBoard(root, data, { embed: true });
  }, [data, css]);
  return <div ref={host} className="qb-board" />;
}

export default function QuestionBoard({ s, lang, locale, css, tokens, client, example }: { s: S; lang: 'ko' | 'en'; locale: string; css: string; tokens: string; client: string; example: Data }) {
  const [mode, setMode] = useState<'example' | 'mine'>('example');
  // 역량 질문 화면에서 넘겨받은 것 (ADR 0014). 브라우저 저장소로 오며 서버를 거치지 않는다.
  const [handoff, setHandoff] = useState<{ purpose: string; count: number } | null>(null);
  const [auto, setAuto] = useState(false);
  const [items, setItems] = useState<Item[]>([]);
  const [skipped, setSkipped] = useState(0);
  const [built, setBuilt] = useState<{ data: Data } | { error: string } | null>(null);
  const [over, setOver] = useState(false);
  const [withPublic, setWithPublic] = useState(false);
  const [busy, setBusy] = useState(false);
  const folder = useRef<HTMLInputElement>(null);

  // 폴더 고르기는 표준 속성이 아니라서 직접 붙인다.
  useEffect(() => { folder.current?.setAttribute('webkitdirectory', ''); }, [mode]);

  const add = useCallback(async (files: File[]) => {
    const next: Item[] = [];
    let skip = 0;
    for (const f of files) {
      const path = (f as File & { webkitRelativePath?: string }).webkitRelativePath || f.name;
      if (SKIP_DIR.test(path)) continue;
      if (!/\.(json|rq|sparql|ttl|owl|rdf|nt)$/i.test(f.name) || f.size > MAX_BYTES) { skip++; continue; }
      // RDF/XML(.owl, .rdf)로 둔 온톨로지는 읽을 수 있는 꼴로 바꿔 둔다. 바꾸지 못하면 건너뛴다.
      let text = await f.text();
      try { text = await asTurtle(text, f.name); } catch { skip++; continue; }
      next.push({ path, name: f.name, text, role: 'ignore' });
    }
    setItems((old) => {
      const all = [...old.filter((o) => !next.some((n) => n.path === o.path)), ...next].sort((a, b) => a.path.localeCompare(b.path));
      let have = all.some((x) => x.role === 'questions');
      return all.map((x) => {
        if (old.includes(x)) return x;
        const role = guess(x.name, x.text, have);
        if (role === 'questions') have = true;
        return { ...x, role };
      });
    });
    setSkipped((n) => n + skip);
    setBuilt(null);
  }, []);

  const build = useCallback(async () => {
    setBusy(true);
    try {
      const of = (role: Role) => items.filter((x) => x.role === role);
      const file = of('questions')[0];
      const queries = Object.fromEntries(of('query').map((x) => [x.name, x.text]));
      // 질문 파일이 없으면 질의 파일마다 첫 주석을 질문으로 읽는다.
      const questions = file ? questionsIn(file.text) : Object.keys(queries).length ? questionsFromQueries(queries) : null;
      if (!questions) { setBuilt({ error: s.errNoQuestions }); return; }
      if (!of('ontology').length) { setBuilt({ error: s.errNoOntology }); return; }
      const named = (xs: Item[]) => xs.map((x) => ({ name: x.name, text: x.text }));
      const data = loadData(named(of('data')));
      const result = analyze({ lang, questions, queries, ontology: loadOntology(named(of('ontology'))), shapes: loadShapes(named(of('shapes')), termsInSparql), data: data.iris, dataRelations: data.relations } as Parameters<typeof analyze>[0]);
      // 켰을 때만 용어 이름을 서버에 보낸다(같은 사이트의 /api/v1/align). 그 밖의 것은 브라우저를 떠나지 않는다.
      const found = withPublic ? await publicMatches(result, { endpoint: '/api/v1/align' }) : undefined;
      setBuilt({ data: boardData(result, { lang, queries, publicMatches: found, scope: handoff?.purpose ? { purpose: handoff.purpose } : undefined }) });
    } catch (e) {
      setBuilt({ error: fill(s.errRead, { detail: e instanceof Error ? e.message : String(e) }) });
    } finally {
      setBusy(false);
    }
  }, [items, s, lang, withPublic, handoff]);

  // 넘겨받은 것이 있으면 파일 목록에 채우고 바로 보드를 만든다.
  useEffect(() => {
    try {
      const h = JSON.parse(localStorage.getItem(HANDOFF) || 'null') as { purpose?: string; count?: number; items?: Item[] } | null;
      if (!h || !Array.isArray(h.items) || !h.items.length) return;
      const ok = h.items.filter((x) => x && typeof x.name === 'string' && typeof x.text === 'string' && ROLES.includes(x.role));
      setItems(ok.map((x) => ({ path: x.name, name: x.name, text: x.text, role: x.role })));
      setHandoff({ purpose: String(h.purpose || ''), count: Number(h.count) || 0 });
      setMode('mine');
      setAuto(true);
    } catch { /* 저장소를 못 쓰면 넘겨받지 않은 것으로 본다 */ }
  }, []);
  useEffect(() => { if (auto && items.length) { setAuto(false); void build(); } }, [auto, items, build]);
  const forget = () => { try { localStorage.removeItem(HANDOFF); } catch { /* 무시 */ } setHandoff(null); setItems([]); setBuilt(null); setMode('example'); };

  const data = mode === 'example' ? example : built && 'data' in built ? built.data : null;
  // 내려받는 파일은 명령줄 도구가 만드는 것과 같은 문서다.
  const download = useRef<HTMLAnchorElement>(null);
  useEffect(() => {
    const link = download.current;
    if (!data || !link) return;
    const html = documentFromData(data, { css: tokens + css, client });
    const url = URL.createObjectURL(new Blob([html], { type: 'text/html' }));
    link.href = url;
    return () => URL.revokeObjectURL(url);
  }, [data, css, tokens, client]);

  const drop = (e: DragEvent) => { e.preventDefault(); setOver(false); void add([...e.dataTransfer.files]); };
  const ready = items.some((x) => x.role === 'questions') && items.some((x) => x.role === 'ontology');

  return (
    <div className="qb">
      <div className="qb-bar">
        {/* 예시와 내 것은 탭이 아니라 다른 상태다: 지금 무엇을 보고 있는지 글로 말하고, 바꾸는 버튼을 하나 둔다. */}
        <p className="qb-state">
          {mode === 'example' ? <span className="tag">{s.exampleTab}</span> : !handoff && <span className="tag">{s.mineTab}</span>}
          <button type="button" className={mode === 'example' ? 'btn sm' : 'btn ghost sm'} onClick={() => setMode(mode === 'example' ? 'mine' : 'example')}>{mode === 'example' ? s.useMine : s.viewExample}</button>
        </p>
        {data && <a className="qb-link" ref={download} download="question-board.html">{s.download} ↓</a>}
      </div>


      {mode === 'mine' && handoff && (
        <p className="notice" style={{ display: 'flex', gap: '6px 16px', flexWrap: 'wrap', alignItems: 'center' }}>
          <span>{fill(s.fromQuestions, { n: handoff.count })}</span>
          <a href={`/${locale}/make/questions`}>{s.backToQuestions} →</a>
          <button type="button" className="qb-link" onClick={forget}>{s.forget}</button>
        </p>
      )}
      {mode === 'mine' && (handoff ? (
        // 넘겨받았을 때는 파일 목록을 접어 두고 보드를 바로 보인다.
        <details className="qb-files">
          <summary>{fill(s.count, { n: items.filter((x) => x.role !== 'ignore').length })}</summary>
        <div className="qb-panel">

          <div className={`qb-drop${over ? ' over' : ''}`} onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={drop}>
            <strong className="qb-drop-title">{s.need}</strong>
            <label className="qb-btn primary">{s.pickFiles}<input type="file" multiple accept=".json,.rq,.sparql,.ttl,.owl,.rdf,.nt" hidden onChange={(e) => { void add([...(e.target.files || [])]); e.target.value = ''; }} /></label>
            <label className="qb-btn">{s.pickFolder}<input ref={folder} type="file" multiple hidden onChange={(e) => { void add([...(e.target.files || [])]); e.target.value = ''; }} /></label>
            <span className="muted small">{s.drop}</span>
          </div>
          <p className="muted small qb-fine">{s.formats} · {s.privacy}</p>
          {skipped > 0 && <p className="muted small" style={{ margin: '8px 0 0' }}>{fill(s.skipped, { n: skipped })}</p>}
          {items.length > 0 && (
            <>
              <details className="qb-roles" open={!ready}>
              <summary>{s.checkRoles} · {items.length}</summary>
              <div className="table-scroll" style={{ margin: '10px 0 14px', maxHeight: 300, overflowY: 'auto' }}>
                <table>
                  <thead><tr><th>{s.file}</th><th>{s.role}</th></tr></thead>
                  <tbody>{items.map((x) => (
                    <tr key={x.path}>
                      <td className="mono small">{x.path}</td>
                      <td><select className="qb-select" aria-label={`${x.path}: ${s.role}`} value={x.role} onChange={(e) => { const role = e.target.value as Role; setItems((old) => old.map((o) => (o.path === x.path ? { ...o, role } : o))); setBuilt(null); }}>
                        {ROLES.map((r) => <option key={r} value={r}>{s[`role_${r}`]}</option>)}
                      </select></td>
                    </tr>
                  ))}</tbody>
                </table>
              </div>
              </details>
              <label className="small" style={{ display: 'flex', gap: 8, alignItems: 'flex-start', margin: '0 0 14px', maxWidth: '66ch' }}>
                <input type="checkbox" checked={withPublic} onChange={(e) => { setWithPublic(e.target.checked); setBuilt(null); }} style={{ marginTop: 4 }} />
                <span>{s.withPublic} <span className="muted">{s.withPublicNote}</span></span>
              </label>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                <button type="button" className="qb-btn primary" disabled={!ready || busy} onClick={() => void build()}>{s.build}</button>
                <button type="button" className="qb-btn" onClick={() => { setItems([]); setSkipped(0); setBuilt(null); }}>{s.clear}</button>
                <span className="muted small">{fill(s.count, { n: items.filter((x) => x.role !== 'ignore').length })}</span>
              </div>
            </>
          )}
          {built && 'error' in built && <p role="alert" className="small" style={{ color: 'var(--danger)', margin: '12px 0 0' }}>{built.error}</p>}
        </div>
        </details>
      ) : (
        <div className="qb-panel">

          <div className={`qb-drop${over ? ' over' : ''}`} onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={drop}>
            <strong className="qb-drop-title">{s.need}</strong>
            <label className="qb-btn primary">{s.pickFiles}<input type="file" multiple accept=".json,.rq,.sparql,.ttl,.owl,.rdf,.nt" hidden onChange={(e) => { void add([...(e.target.files || [])]); e.target.value = ''; }} /></label>
            <label className="qb-btn">{s.pickFolder}<input ref={folder} type="file" multiple hidden onChange={(e) => { void add([...(e.target.files || [])]); e.target.value = ''; }} /></label>
            <span className="muted small">{s.drop}</span>
          </div>
          <p className="muted small qb-fine">{s.formats} · {s.privacy}</p>
          {skipped > 0 && <p className="muted small" style={{ margin: '8px 0 0' }}>{fill(s.skipped, { n: skipped })}</p>}
          {items.length > 0 && (
            <>
              <details className="qb-roles" open={!ready}>
              <summary>{s.checkRoles} · {items.length}</summary>
              <div className="table-scroll" style={{ margin: '10px 0 14px', maxHeight: 300, overflowY: 'auto' }}>
                <table>
                  <thead><tr><th>{s.file}</th><th>{s.role}</th></tr></thead>
                  <tbody>{items.map((x) => (
                    <tr key={x.path}>
                      <td className="mono small">{x.path}</td>
                      <td><select className="qb-select" aria-label={`${x.path}: ${s.role}`} value={x.role} onChange={(e) => { const role = e.target.value as Role; setItems((old) => old.map((o) => (o.path === x.path ? { ...o, role } : o))); setBuilt(null); }}>
                        {ROLES.map((r) => <option key={r} value={r}>{s[`role_${r}`]}</option>)}
                      </select></td>
                    </tr>
                  ))}</tbody>
                </table>
              </div>
              </details>
              <label className="small" style={{ display: 'flex', gap: 8, alignItems: 'flex-start', margin: '0 0 14px', maxWidth: '66ch' }}>
                <input type="checkbox" checked={withPublic} onChange={(e) => { setWithPublic(e.target.checked); setBuilt(null); }} style={{ marginTop: 4 }} />
                <span>{s.withPublic} <span className="muted">{s.withPublicNote}</span></span>
              </label>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                <button type="button" className="qb-btn primary" disabled={!ready || busy} onClick={() => void build()}>{s.build}</button>
                <button type="button" className="qb-btn" onClick={() => { setItems([]); setSkipped(0); setBuilt(null); }}>{s.clear}</button>
                <span className="muted small">{fill(s.count, { n: items.filter((x) => x.role !== 'ignore').length })}</span>
              </div>
            </>
          )}
          {built && 'error' in built && <p role="alert" className="small" style={{ color: 'var(--danger)', margin: '12px 0 0' }}>{built.error}</p>}
        </div>
      ))}

      {data && <Board data={data} css={css} />}
    </div>
  );
}
