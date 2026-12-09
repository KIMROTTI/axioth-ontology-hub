'use client';
// 질문 보드 화면(/make/board). 예시 보드를 보여 주고, 내 파일을 넣으면 같은 보드를 브라우저 안에서 만든다.
// 계산과 문서 짜기는 명령줄 도구와 같은 코드(packages/axioth/src/cq)를 쓴다. 파일은 브라우저 밖으로 나가지 않는다.
import { useCallback, useEffect, useMemo, useRef, useState, type DragEvent } from 'react';
import { analyze } from '../../packages/axioth/src/cq/analyze.mjs';
import { boardDocument } from '../../packages/axioth/src/cq/board-html.mjs';
import { loadData, loadOntology, loadShapes } from '../../packages/axioth/src/cq/ontology.mjs';
import { publicMatches } from '../../packages/axioth/src/cq/public-terms.mjs';
import { termsInSparql } from '../../packages/axioth/src/cq/sparql-terms.mjs';

type S = Record<string, string>;
type Role = 'questions' | 'query' | 'ontology' | 'shapes' | 'data' | 'ignore';
type Item = { path: string; name: string; text: string; role: Role };
const ROLES: Role[] = ['questions', 'query', 'ontology', 'shapes', 'data', 'ignore'];
const MAX_BYTES = 5_000_000;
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
  return /owl:(Class|ObjectProperty|DatatypeProperty|Ontology)|rdfs:Class/.test(text) ? 'ontology' : 'data';
}
const fill = (s: string, vars: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (_, k) => String(vars[k] ?? ''));

export default function QuestionBoard({ s, lang, css, client, example }: { s: S; lang: 'ko' | 'en'; css: string; client: string; example: string }) {
  const [mode, setMode] = useState<'example' | 'mine'>('example');
  const [items, setItems] = useState<Item[]>([]);
  const [skipped, setSkipped] = useState(0);
  const [built, setBuilt] = useState<{ html: string } | { error: string } | null>(null);
  const [over, setOver] = useState(false);
  const [withPublic, setWithPublic] = useState(false);
  const [busy, setBusy] = useState(false);
  const frame = useRef<HTMLIFrameElement>(null);
  const folder = useRef<HTMLInputElement>(null);

  // 폴더 고르기는 표준 속성이 아니라서 직접 붙인다.
  useEffect(() => { folder.current?.setAttribute('webkitdirectory', ''); }, [mode]);

  const add = useCallback(async (files: File[]) => {
    const next: Item[] = [];
    let skip = 0;
    for (const f of files) {
      const path = (f as File & { webkitRelativePath?: string }).webkitRelativePath || f.name;
      if (SKIP_DIR.test(path)) continue;
      if (!/\.(json|rq|sparql|ttl)$/i.test(f.name) || f.size > MAX_BYTES) { skip++; continue; }
      next.push({ path, name: f.name, text: await f.text(), role: 'ignore' });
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
      const questions = file && questionsIn(file.text);
      if (!questions) { setBuilt({ error: s.errNoQuestions }); return; }
      if (!of('ontology').length) { setBuilt({ error: s.errNoOntology }); return; }
      const named = (xs: Item[]) => xs.map((x) => ({ name: x.name, text: x.text }));
      const queries = Object.fromEntries(of('query').map((x) => [x.name, x.text]));
      const data = loadData(named(of('data')));
      const result = analyze({ questions, queries, ontology: loadOntology(named(of('ontology'))), shapes: loadShapes(named(of('shapes')), termsInSparql), data: data.iris, dataRelations: data.relations } as Parameters<typeof analyze>[0]);
      // 켰을 때만 용어 이름을 서버에 보낸다(같은 사이트의 /api/v1/align). 그 밖의 것은 브라우저를 떠나지 않는다.
      const found = withPublic ? await publicMatches(result, { endpoint: '/api/v1/align' }) : undefined;
      setBuilt({ html: boardDocument(result, { css, client, lang, queries, publicMatches: found }) });
    } catch (e) {
      setBuilt({ error: fill(s.errRead, { detail: e instanceof Error ? e.message : String(e) }) });
    } finally {
      setBusy(false);
    }
  }, [items, s, css, client, lang, withPublic]);

  const html = mode === 'example' ? example : built && 'html' in built ? built.html : null;
  const download = useMemo(() => (html ? URL.createObjectURL(new Blob([html], { type: 'text/html' })) : null), [html]);
  useEffect(() => () => { if (download) URL.revokeObjectURL(download); }, [download]);

  // 보드는 틀(iframe) 안에 그린다. 안의 높이에 맞춰 틀을 늘려 스크롤이 두 겹이 되지 않게 한다.
  // 서버가 그린 틀은 화면이 붙기 전에 이미 다 읽혔을 수 있으므로, load 사건만 기다리지 않고 지금 상태도 본다.
  useEffect(() => {
    const el = frame.current;
    if (!el) return;
    let watch: ResizeObserver | undefined;
    const fit = () => {
      const doc = el.contentDocument;
      if (!doc?.documentElement || !doc.body) return;
      // 본문의 높이를 잰다. 문서 전체의 높이는 틀보다 작아지지 않아서, 탭을 바꿔 내용이 줄어도 틀이 줄지 않는다.
      const size = () => { el.style.height = `${Math.ceil(doc.body.getBoundingClientRect().height) + 2}px`; };
      size();
      watch?.disconnect();
      watch = new ResizeObserver(size);
      watch.observe(doc.body);
    };
    if (el.contentDocument?.readyState === 'complete') fit();
    el.addEventListener('load', fit);
    return () => { el.removeEventListener('load', fit); watch?.disconnect(); };
  }, [html]);

  const drop = (e: DragEvent) => { e.preventDefault(); setOver(false); void add([...e.dataTransfer.files]); };
  const ready = items.some((x) => x.role === 'questions') && items.some((x) => x.role === 'ontology');

  return (
    <div className="qb">
      <div className="use-tabs" role="tablist" style={{ margin: '4px 0 16px' }}>
        {(['example', 'mine'] as const).map((m) => <button key={m} type="button" role="tab" aria-selected={mode === m} className={mode === m ? 'on' : ''} onClick={() => setMode(m)}>{m === 'example' ? s.exampleTab : s.mineTab}</button>)}
      </div>

      {mode === 'example' && <p className="muted" style={{ margin: '0 0 12px' }}>{s.exampleNote}</p>}

      {mode === 'mine' && (
        <div>
          <p style={{ margin: '0 0 4px' }}>{s.need}</p>
          <p className="muted small" style={{ margin: '0 0 12px' }}>{s.privacy}</p>
          <div className={`qb-drop${over ? ' over' : ''}`} onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={drop}>
            <label className="btn ghost">{s.pickFiles}<input type="file" multiple accept=".json,.rq,.sparql,.ttl" hidden onChange={(e) => { void add([...(e.target.files || [])]); e.target.value = ''; }} /></label>
            <label className="btn ghost">{s.pickFolder}<input ref={folder} type="file" multiple hidden onChange={(e) => { void add([...(e.target.files || [])]); e.target.value = ''; }} /></label>
            <span className="muted small">{s.drop}</span>
          </div>
          {skipped > 0 && <p className="muted small">{fill(s.skipped, { n: skipped })}</p>}
          {items.length > 0 && (
            <>
              <div className="table-scroll" style={{ margin: '12px 0', maxHeight: 320, overflowY: 'auto' }}>
                <table>
                  <thead><tr><th>{s.file}</th><th>{s.role}</th></tr></thead>
                  <tbody>{items.map((x) => (
                    <tr key={x.path}>
                      <td className="mono small">{x.path}</td>
                      <td><select aria-label={`${x.path}: ${s.role}`} value={x.role} onChange={(e) => { const role = e.target.value as Role; setItems((old) => old.map((o) => (o.path === x.path ? { ...o, role } : o))); setBuilt(null); }}>
                        {ROLES.map((r) => <option key={r} value={r}>{s[`role_${r}`]}</option>)}
                      </select></td>
                    </tr>
                  ))}</tbody>
                </table>
              </div>
              <label className="small" style={{ display: 'flex', gap: 8, alignItems: 'flex-start', margin: '0 0 12px', maxWidth: '66ch' }}>
                <input type="checkbox" checked={withPublic} onChange={(e) => { setWithPublic(e.target.checked); setBuilt(null); }} style={{ marginTop: 4 }} />
                <span>{s.withPublic} <span className="muted">{s.withPublicNote}</span></span>
              </label>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                <button type="button" className="btn" disabled={!ready || busy} onClick={() => void build()}>{s.build}</button>
                <button type="button" className="btn ghost" onClick={() => { setItems([]); setSkipped(0); setBuilt(null); }}>{s.clear}</button>
                <span className="muted small">{fill(s.count, { n: items.filter((x) => x.role !== 'ignore').length })}</span>
              </div>
            </>
          )}
          {built && 'error' in built && <p role="alert" style={{ color: 'var(--warn)', margin: '12px 0 0' }}>{built.error}</p>}
        </div>
      )}

      {html && (
        <>
          {download && <p style={{ margin: '16px 0 8px' }}><a className="btn ghost" href={download} download="question-board.html">{s.download}</a></p>}
          <iframe ref={frame} key={mode + html.length} className="qb-frame" title={s.boardFrame} srcDoc={html} />
        </>
      )}
    </div>
  );
}
