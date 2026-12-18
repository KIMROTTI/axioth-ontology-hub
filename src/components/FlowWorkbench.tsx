'use client';
// "한 흐름으로 만들기"(/make/flow). 질문에서 시작해 점검하고, 의미계층을 만들고, 질문을 질의하는 네 단계를 한 프로젝트로 잇는다 (ADR 0020).
// 프로젝트는 이 브라우저(localStorage)에 저장하고, 파일 하나(axioth.project.json)로 내려받고 연다.
// 질의는 브라우저의 Oxigraph로 돌린다. 공개 용어 찾기만 클래스·관계 이름을 허브로 보낸다.
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import WorkspaceTransfer from './WorkspaceTransfer';
import { EXAMPLE, type FlowText } from '../../content/flow';
import {
  ancestors, boardFiles, check, className, DATATYPES, dataTurtle, emptyProject, fillGaps, gaps, isDatatype, needs, nextId, ontologyTurtle, parseProject,
  PRIORITIES, propName, queryOf, readOntology, serialize, shapesTurtle, sparqlFor, stageOf, thingId, unknownIn, unused,
  type Ask, type Cls, type Gap, type Priority, type Project, type Prop, type Question, type Run, type Stage, type Thing,
} from '@/lib/flow';
import { infer, makeStore, runQuery, validateShacl, type ShaclReport } from '@/lib/rdfrun';

const KEY = 'axioth:flow:project';
export const FLOW_HANDOFF = 'axioth:flow:handoff';
const BOARD_HANDOFF = 'axioth:board:handoff';
type Step = 1 | 2 | 3 | 4;
const STEPS: Step[] = [1, 2, 3, 4];
const fill = (s: string, v: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (_, k) => String(v[k] ?? ''));

function download(name: string, text: string, type = 'text/plain') {
  const url = URL.createObjectURL(new Blob([text], { type: `${type};charset=utf-8` }));
  const a = document.createElement('a');
  a.href = url; a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
const slug = (p: Project) => (p.title || 'project').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '') || 'project';

// 글처럼 보이다가 누르면 고치는 칸. 내용만큼 높이를 늘린다.
function Grow({ value, onChange, placeholder, className: cn, label }: { value: string; onChange: (v: string) => void; placeholder?: string; className?: string; label?: string }) {
  const ref = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const fit = () => {
      el.style.height = '0';
      el.style.height = `${el.scrollHeight + el.offsetHeight - el.clientHeight}px`;
    };
    fit();
    let width = el.clientWidth;
    const observer = new ResizeObserver(() => {
      if (el.clientWidth === width) return;
      width = el.clientWidth;
      fit();
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [value]);
  return <textarea ref={ref} rows={1} className={`fw-grow ${cn ?? ''}`} value={value} placeholder={placeholder} aria-label={label} onChange={(e) => onChange(e.target.value)} />;
}

type Results = { runs: Record<string, Run>; counts: Record<string, number>; inferred: number; shacl: ShaclReport | null; shapes: number; error?: string };

export default function FlowWorkbench({ t, lang, locale, destination, labels }: { destination: string; labels: { handoff: string; wait: string; failed: string }; t: FlowText; lang: 'ko' | 'en'; locale: string }) {
  const [p, setP] = useState<Project>(() => emptyProject(lang));
  const [step, setStep] = useState<Step>(1);
  const [loaded, setLoaded] = useState(false);
  const [handoff, setHandoff] = useState<Project | null>(null);
  const [notice, setNotice] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);

  // 저장한 프로젝트와 넘겨받은 질문을 읽는다. 처음 온 사람은 빈 프로젝트에서 시작한다.
  useEffect(() => {
    try {
      const saved = localStorage.getItem(KEY);
      const got = saved && parseProject(saved, lang);
      if (got) setP(got);
      const h = localStorage.getItem(FLOW_HANDOFF);
      if (h) { const hp = parseProject(h, lang); if (hp?.questions.length) setHandoff(hp); }
    } catch { /* 저장소를 못 쓰면 빈 프로젝트로 둔다 */ }
    const m = /^#step-([1-4])$/.exec(window.location.hash);
    if (m) setStep(Number(m[1]) as Step);
    setLoaded(true);
  }, [lang]);
  useEffect(() => {
    if (!loaded) return;
    const id = setTimeout(() => { try { localStorage.setItem(KEY, serialize(p)); } catch { /* 가득 찼으면 저장하지 않는다 */ } }, 300);
    return () => clearTimeout(id);
  }, [p, loaded]);
  const go = useCallback((s: Step) => {
    setStep(s);
    history.replaceState(null, '', `#step-${s}`);
    document.getElementById('fw-top')?.scrollIntoView({ block: 'start' });
  }, []);

  const set = (patch: Partial<Project>) => setP((x) => ({ ...x, ...patch }));
  const setQ = (id: string, patch: Partial<Question>) => setP((x) => ({ ...x, questions: x.questions.map((q) => (q.id === id ? { ...q, ...patch } : q)) }));
  const setC = (name: string, patch: Partial<Cls>) => setP((x) => ({ ...x, classes: x.classes.map((c) => (c.name === name ? { ...c, ...patch } : c)) }));
  const setPr = (name: string, patch: Partial<Prop>) => setP((x) => ({ ...x, props: x.props.map((c) => (c.name === name ? { ...c, ...patch } : c)) }));

  // ---- 계산 ----
  const active = p.questions.filter((q) => !q.held);
  const issues = useMemo(() => check(p), [p]);
  const issuesOf = (id: string) => issues.filter((i) => i.id === id);
  const need = useMemo(() => needs(p.questions), [p.questions]);
  const allGaps = useMemo(() => {
    const seen = new Map<string, Gap>();
    for (const q of active) for (const g of gaps(q, p)) seen.set(`${g.code}:${g.name}`, g);
    return [...seen.values()];
  }, [p, active]);
  const missing = allGaps.filter((g) => g.code === 'missingClass' || g.code === 'missingProp');
  const idle = useMemo(() => unused(p), [p]);

  // ---- 질의 (4단계에서, 고칠 때마다 다시) ----
  const [reason, setReason] = useState(true);
  const [res, setRes] = useState<Results | null>(null);
  const [running, setRunning] = useState(false);
  const runnable = active.filter((q) => q.ok);
  const run = useCallback(async () => {
    setRunning(true);
    try {
      const onto = ontologyTurtle(p), data = dataTurtle(p) + (p.extraData ? `\n${p.extraData}\n` : '');
      const text = `${onto}\n${data}`;
      const [plain, full] = await Promise.all([makeStore(text), makeStore(text)]);
      const inferred = reason ? infer(full) : 0;
      const runs: Record<string, Run> = {};
      for (const q of p.questions.filter((x) => !x.held && x.ok)) {
        const unknown = q.sparql ? unknownIn(q.sparql, p) : gaps(q, p).filter((g) => g.code === 'missingClass' || g.code === 'missingProp').map((g) => g.name);
        if (unknown.length) { runs[q.id] = { kind: 'skipped', unknown }; continue; }
        const query = queryOf(q, p.ns);
        const o = runQuery(full, query, 50);
        if (o.kind === 'error') { runs[q.id] = { kind: 'error', message: o.message }; continue; }
        if (o.kind !== 'select') { runs[q.id] = { kind: 'rows', vars: ['value'], rows: [{ value: o.kind === 'ask' ? String(o.value) : String(o.total) }], total: o.kind === 'ask' ? Number(o.value) : o.total, plain: 0 }; continue; }
        const b = runQuery(plain, query, 0);
        runs[q.id] = { kind: 'rows', vars: o.vars, rows: o.rows, total: o.total, plain: b.kind === 'select' ? b.total : 0 };
      }
      // 답이 없을 때 까닭을 보이려고 클래스마다 개체 수, 관계마다 연결 수를 센다(추론 뒤).
      const counts: Record<string, number> = {};
      const num = (q: string) => { const r = runQuery(full, q, 1); return r.kind === 'select' ? Number(r.rows[0]?.n ?? 0) : 0; };
      for (const c of p.classes) counts[c.name] = num(`SELECT (COUNT(DISTINCT ?x) AS ?n) WHERE { ?x a <${p.ns}${c.name}> }`);
      for (const x of p.props) counts[x.name] = num(`SELECT (COUNT(*) AS ?n) WHERE { ?s <${p.ns}${x.name}> ?o }`);
      const sh = shapesTurtle(p);
      const shacl = sh.count ? await validateShacl(text, sh.turtle) : null;
      setRes({ runs, counts, inferred, shacl, shapes: sh.count });
    } catch (e) {
      setRes({ runs: {}, counts: {}, inferred: 0, shacl: null, shapes: 0, error: String(e instanceof Error ? e.message : e).slice(0, 300) });
    } finally { setRunning(false); }
  }, [p, reason]);
  useEffect(() => {
    if (step !== 4 || !loaded) return;
    const id = setTimeout(run, 350);
    return () => clearTimeout(id);
  }, [step, run, loaded]);
  const runOf = (q: Question) => (step === 4 || res ? res?.runs[q.id] : undefined);
  const stage = (q: Question): Stage => stageOf(q, p, runOf(q));

  // ---- 단계마다 요약 ----
  const checked = active.filter((q) => q.ok).length;
  const answered = runnable.filter((q) => stage(q) === 'answered').length;
  const meta: Record<Step, string> = {
    1: fill(t.step1_meta, { n: p.questions.length }),
    2: fill(t.step2_meta, { a: checked, b: active.length }),
    3: missing.length ? fill(t.step3_meta, { n: missing.length }) : t.step3_done,
    4: fill(t.step4_meta, { a: answered, b: runnable.length }),
  };
  const done: Record<Step, boolean> = { 1: p.questions.length > 0, 2: active.length > 0 && checked === active.length, 3: active.length > 0 && !missing.length, 4: runnable.length > 0 && answered === runnable.length };

  // ---- 파일 ----
  const openFile = async (f: File) => {
    const got = parseProject(await f.text(), lang);
    if (!got) { setNotice(t.openError); return; }
    setP(got); setRes(null); setNotice(''); go(got.classes.length ? 2 : 1);
  };
  const replace = (next: Project, confirmText: string) => {
    if (serialize(p) !== serialize(emptyProject(lang)) && !window.confirm(confirmText)) return;
    setP(next); setRes(null); go(1);
  };
  const acceptHandoff = () => {
    if (!handoff) return;
    setP({ ...handoff, title: handoff.title || handoff.purpose.slice(0, 40) });
    setRes(null); setHandoff(null);
    try { localStorage.removeItem(FLOW_HANDOFF); } catch { /* */ }
    go(2);
  };
  const toBoard = () => {
    const f = boardFiles(p);
    const item = (name: string, text: string, role: string) => ({ path: name, name, text, role });
    const sh = shapesTurtle(p);
    const items = [
      item('questions.json', f.questions, 'questions'), item('ontology.ttl', ontologyTurtle(p), 'ontology'),
      ...(sh.count ? [item('shapes.ttl', sh.turtle, 'shapes')] : []),
      ...(p.things.length ? [item('data.ttl', dataTurtle(p), 'data')] : []),
      ...Object.entries(f.queries).map(([n, q]) => item(n, q, 'query')),
    ];
    localStorage.setItem(BOARD_HANDOFF, JSON.stringify({ at: new Date().toISOString(), purpose: p.purpose, count: p.questions.length, items }));
    window.location.assign(`/${locale}/make/board#from-questions`);
  };

  const stName: Record<Stage, string> = { held: t.st_held, draft: t.st_draft, checked: t.st_checked, modeled: t.st_modeled, answered: t.st_answered2, empty: t.st_empty2, error: t.st_error2 };
  const stepOfStage: Record<Stage, Step> = { held: 2, draft: 2, checked: 3, modeled: 4, answered: 4, empty: 4, error: 4 };
  const stepName = (s: Step) => t[`step${s}` as const];

  return (
    <div className="fw" id="fw-top">
      <div className="fw-bar">
        <div className="flow-stage">
          <label><span>{fill(t.stepOf, { step })}</span>
            <select aria-label={t.stageLabel} value={step} onChange={e => go(Number(e.target.value) as Step)}>
              {STEPS.map(n => <option key={n} value={n}>{n}. {stepName(n)}{done[n] ? ' ✓' : ''}</option>)}
            </select>
          </label>
        </div>
        <details className="fw-project">
          <summary className="btn ghost sm">{t.project}</summary>
          <div className="fw-project-body">
            <label>{t.titleLabel}
              <input className="fw-title" value={p.title} placeholder={t.untitled} onChange={(e) => set({ title: e.target.value })} />
            </label>
            <div className="fw-bar-actions">
              <button type="button" className="btn ghost sm" onClick={() => replace(EXAMPLE[lang], t.exampleConfirm)}>{t.example}</button>
              <button type="button" className="btn ghost sm" onClick={() => fileRef.current?.click()}>{t.open}</button>
              <button type="button" className="btn ghost sm" onClick={() => replace(emptyProject(lang), t.freshConfirm)}>{t.fresh}</button>
            </div>
          </div>
        </details>
        <input ref={fileRef} type="file" accept=".json,application/json" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) openFile(f); e.target.value = ''; }} />
      </div>
      {notice && <p className="fw-notice" role="alert">{notice}</p>}
      {handoff && (
        <div className="fw-handoff">
          <span>{fill(t.handoff, { n: handoff.questions.length })}</span>
          <button type="button" className="btn sm" onClick={acceptHandoff}>{t.handoffOpen}</button>
          <button type="button" className="btn ghost sm" onClick={() => { setHandoff(null); try { localStorage.removeItem(FLOW_HANDOFF); } catch { /* */ } }}>{t.handoffLater}</button>
        </div>
      )}

      <div className="fw-main">
        <section className="fw-work" aria-label={stepName(step)}>
          {step === 1 && <StepQuestions t={t} p={p} set={set} setQ={setQ} locale={locale} openExample={() => replace(EXAMPLE[lang], t.exampleConfirm)} />}
          {step === 2 && <StepCheck t={t} p={p} setQ={setQ} setP={setP} issuesOf={issuesOf} need={need} />}
          {step === 3 && <StepModel t={t} p={p} setP={setP} setC={setC} setPr={setPr} allGaps={allGaps} idle={idle} />}
          {step === 4 && <StepQuery t={t} p={p} setP={setP} setQ={setQ} res={res} running={running} run={run} reason={reason} setReason={setReason} runnable={runnable} goModel={() => go(3)} />}
          <div className="fw-nav">
            {step > 1 && <button type="button" className="btn ghost" onClick={() => go((step - 1) as Step)}>← {t.prev}</button>}
            {step < 4 && <button type="button" className="btn" disabled={step === 1 && !p.questions.some(q => q.text.trim())} onClick={() => go((step + 1) as Step)}>{fill(t.next, { step: stepName((step + 1) as Step) })} <span aria-hidden="true">→</span></button>}
          </div>
        </section>

        <div className="fw-secondary">
          {p.questions.length > 0 && <details className="fw-disclosure">
            <summary>{t.progress} <span>{meta[step]}</span></summary>
            <StageBar t={t} counts={countStages(p.questions.map(stage))} names={stName} />
            <ul className="fw-qlist">
              {p.questions.map((q) => {
                const st = stage(q);
                return (
                  <li key={q.id}>
                    <button type="button" onClick={() => go(stepOfStage[st])}>
                      <span className="mono">{q.id}</span>
                      <span className="fw-qtext">{q.text}</span>
                      <span className={`fw-st st-${st}`}>{stName[st]}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </details>}
          <details className="fw-disclosure" key={step === 4 ? 'final' : 'work'} open={step === 4}>
            <summary>{t.exportTitle}</summary>
            <div className="fw-exports">
              <button type="button" className="btn sm" onClick={() => download(`${slug(p)}.axioth.project.json`, serialize(p), 'application/json')}>{t.save}</button>
              <button type="button" className="btn ghost sm" onClick={() => download(`${slug(p)}.ttl`, ontologyTurtle(p), 'text/turtle')}>{t.ex_ontology}</button>
              <button type="button" className="btn ghost sm" disabled={!shapesTurtle(p).count} onClick={() => download(`${slug(p)}-shapes.ttl`, shapesTurtle(p).turtle, 'text/turtle')}>{t.ex_shapes}</button>
              <button type="button" className="btn ghost sm" disabled={!p.things.length} onClick={() => download(`${slug(p)}-data.ttl`, dataTurtle(p), 'text/turtle')}>{t.ex_data}</button>
              <button type="button" className="btn ghost sm" disabled={!p.questions.length} onClick={() => download('questions.json', boardFiles(p).questions, 'application/json')}>{t.ex_questions}</button>
              <button type="button" className="btn ghost sm" disabled={!p.questions.length} onClick={toBoard}>{t.toBoard} →</button>
            </div>
            <div className="fw-transfer">
              {loaded && <WorkspaceTransfer origin={destination} locale={locale} snapshot={() => serialize(p)} labels={labels} />}
              <p className="small muted fw-privacy">{t.privacy}</p>
            </div>
          </details>
        </div>
      </div>
    </div>
  );
}

function countStages(list: Stage[]) {
  const c: Partial<Record<Stage, number>> = {};
  for (const s of list) c[s] = (c[s] ?? 0) + 1;
  return c;
}
const ORDER: Stage[] = ['answered', 'modeled', 'empty', 'error', 'checked', 'draft', 'held'];
function StageBar({ counts, names }: { t: FlowText; counts: Partial<Record<Stage, number>>; names: Record<Stage, string> }) {
  const total = Object.values(counts).reduce((a, b) => a + (b ?? 0), 0);
  if (!total) return null;
  return (
    <>
      <div className="fw-bar-chart" role="img" aria-label={ORDER.filter((s) => counts[s]).map((s) => `${names[s]} ${counts[s]}`).join(', ')}>
        {ORDER.filter((s) => counts[s]).map((s) => <span key={s} className={`st-${s}`} style={{ flexGrow: counts[s] }} />)}
      </div>
      <ul className="fw-legend small">
        {ORDER.filter((s) => counts[s]).map((s) => <li key={s}><i className={`st-${s}`} />{names[s]} <strong>{counts[s]}</strong></li>)}
      </ul>
    </>
  );
}

const Head = ({ title, hint, children }: { title: string; hint?: string; children?: ReactNode }) => (
  <div className="fw-head">
    <div><h2>{title}</h2>{hint && <p className="small muted">{hint}</p>}</div>
    {children && <div className="fw-head-actions">{children}</div>}
  </div>
);

function PrioritySelect({ t, value, onChange }: { t: FlowText; value: Priority; onChange: (v: Priority) => void }) {
  return (
    <select className={`fw-pr pr-${value}`} value={value} aria-label={t.priority} onChange={(e) => onChange(e.target.value as Priority)}>
      {PRIORITIES.map((x) => <option key={x} value={x}>{t[`pr_${x}`]}</option>)}
    </select>
  );
}

// ---------------- 1. 질문에서 시작하기 ----------------
function StepQuestions({ t, p, set, setQ, locale, openExample }: { t: FlowText; p: Project; locale: string; set: (x: Partial<Project>) => void; setQ: (id: string, x: Partial<Question>) => void; openExample: () => void }) {
  const [draft, setDraft] = useState('');
  const [paste, setPaste] = useState<string | null>(null);
  const add = (texts: string[]) => {
    const qs = [...p.questions];
    for (const text of texts.map((x) => x.replace(/^\s*(?:[-*•]|\d+[.)])\s*/, '').trim()).filter(Boolean)) qs.push({ id: nextId(qs), text, priority: 'should', asks: [] });
    set({ questions: qs });
  };
  return (
    <>
      <Head title={t.purpose} />
      <Grow className="fw-purpose" placeholder={t.purposeHint} value={p.purpose} onChange={(v) => set({ purpose: v })} label={t.purpose} />

      <Head title={t.questions}>
        <button type="button" className="btn ghost sm" onClick={() => setPaste(paste === null ? '' : null)}>{t.paste}</button>
      </Head>
      {paste !== null && (
        <div className="fw-paste">
          <textarea rows={5} value={paste} placeholder={t.pastePlaceholder} onChange={(e) => setPaste(e.target.value)} aria-label={t.paste} />
          <button type="button" className="btn sm" disabled={!paste.trim()} onClick={() => { add(paste.split('\n')); setPaste(null); }}>{t.pasteAdd}</button>
        </div>
      )}
      {p.questions.length > 0 && <ol className="fw-qs">
        {p.questions.map((q) => (
          <li key={q.id} className={q.held ? 'held' : ''}>
            <span className="mono fw-qid">{q.id}</span>
            <Grow value={q.text} onChange={(v) => setQ(q.id, { text: v })} label={q.id} />
            {q.held ? <span className="tag">{t.heldTag}</span> : <PrioritySelect t={t} value={q.priority} onChange={(v) => setQ(q.id, { priority: v })} />}
            <button type="button" className="fw-x" aria-label={`${t.remove} ${q.id}`} onClick={() => set({ questions: p.questions.filter((x) => x.id !== q.id) })}>×</button>
          </li>
        ))}
      </ol>}
      <form className="fw-add" onSubmit={(e) => { e.preventDefault(); if (draft.trim()) { add([draft]); setDraft(''); } }}>
        <input value={draft} placeholder={t.addPlaceholder} onChange={(e) => setDraft(e.target.value)} aria-label={t.addPlaceholder} />
        <button type="submit" className="btn sm" disabled={!draft.trim()}>{t.add}</button>
      </form>

      <div className="fw-question-options">
        {!p.questions.length && <button type="button" className="btn ghost sm" onClick={openExample}>{t.example}</button>}
        <a className="btn ghost sm" href={`/${locale}/make/questions`}>{t.aiTitle}</a>
      </div>
    </>
  );
}

// ---------------- 2. 질문 점검 ----------------
function AskRow({ t, a, onChange, onRemove, idx }: { t: FlowText; a: Ask; idx: number; onChange: (a: Ask) => void; onRemove: () => void }) {
  return (
    <div className="fw-ask">
      <input list="fw-classes" value={a.from ?? ''} placeholder={t.from} aria-label={`${t.from} ${idx}`} onChange={(e) => onChange({ ...a, from: e.target.value || undefined })} onBlur={(e) => onChange({ ...a, from: className(e.target.value) || undefined })} />
      <span className="fw-arrow">—</span>
      <input list="fw-props" value={a.via ?? ''} placeholder={t.via} aria-label={`${t.via} ${idx}`} onChange={(e) => onChange({ ...a, via: e.target.value || undefined })} onBlur={(e) => onChange({ ...a, via: propName(e.target.value) || undefined })} />
      <span className="fw-arrow">→</span>
      <input list="fw-targets" value={a.to ?? ''} placeholder={t.to} aria-label={`${t.to} ${idx}`} onChange={(e) => onChange({ ...a, to: e.target.value || undefined })} onBlur={(e) => { const v = e.target.value.trim(); onChange({ ...a, to: v ? (isDatatype(v) ? v.replace(/^xsd:/, '') : className(v)) : undefined }); }} />
      <button type="button" className="fw-x" aria-label={t.remove} onClick={onRemove}>×</button>
    </div>
  );
}

function StepCheck({ t, p, setQ, setP, issuesOf, need }: { t: FlowText; p: Project; setQ: (id: string, x: Partial<Question>) => void; setP: (f: (x: Project) => Project) => void; issuesOf: (id: string) => { code: string; detail?: string }[]; need: ReturnType<typeof needs> }) {
  const active = p.questions.filter((q) => !q.held);
  const flagged = active.reduce((n, q) => n + issuesOf(q.id).length, 0);
  const classes = [...new Set([...p.classes.map((c) => c.name), ...need.filter((n) => n.kind === 'class').map((n) => n.name)])];
  const props = [...new Set([...p.props.map((c) => c.name), ...need.filter((n) => n.kind !== 'class').map((n) => n.name)])];
  const markClean = () => setP((x) => ({ ...x, questions: x.questions.map((q) => (!q.held && !issuesOf(q.id).length ? { ...q, ok: true } : q)) }));
  return (
    <>
      <datalist id="fw-classes">{classes.map((c) => <option key={c} value={c} />)}</datalist>
      <datalist id="fw-props">{props.map((c) => <option key={c} value={c} />)}</datalist>
      <datalist id="fw-targets">{[...classes, ...DATATYPES].map((c) => <option key={c} value={c} />)}</datalist>
      <Head title={t.step2} hint={fill(t.checkSummary, { n: active.length, i: flagged, ok: active.filter((q) => q.ok).length })}>
        <button type="button" className="btn ghost sm" onClick={markClean}>{t.allOk}</button>
      </Head>
      <ol className="fw-cards">
        {p.questions.map((q) => {
          const list = q.held ? [] : issuesOf(q.id);
          return (
            <li key={q.id} className={`fw-qcard${q.held ? ' held' : q.ok ? ' ok' : ''}`}>
              <div className="fw-qcard-top">
                <span className="mono fw-qid">{q.id}</span>
                <Grow value={q.text} onChange={(v) => setQ(q.id, { text: v, ok: false })} label={q.id} />
                {!q.held && <PrioritySelect t={t} value={q.priority} onChange={(v) => setQ(q.id, { priority: v })} />}
              </div>
              {!q.held && (
                <>
                  <ul className="fw-issues">
                    {list.length ? list.map((i, k) => <li key={k} className={i.code === 'noAsks' ? 'bad' : ''}>{fill((t as Record<string, string>)[`i_${i.code}`] ?? i.code, { detail: i.detail ?? '' })}</li>) : <li className="none">{t.noIssue}</li>}
                  </ul>
                  <div className="fw-asks">
                    <span className="fw-label">{t.concepts}</span>
                    {q.asks.map((a, k) => (
                      <AskRow key={k} t={t} a={a} idx={k + 1} onChange={(na) => setQ(q.id, { asks: q.asks.map((x, j) => (j === k ? na : x)) })} onRemove={() => setQ(q.id, { asks: q.asks.filter((_, j) => j !== k) })} />
                    ))}
                    <button type="button" className="linklike small" onClick={() => setQ(q.id, { asks: [...q.asks, {}] })}>{t.addAsk}</button>
                  </div>
                </>
              )}
              {q.held && <Grow className="fw-reason" value={q.reason ?? ''} placeholder={t.heldReason} onChange={(v) => setQ(q.id, { reason: v })} label={t.heldReason} />}
              <div className="fw-qcard-foot">
                {!q.held && <label className="fw-check"><input type="checkbox" checked={!!q.ok} onChange={(e) => setQ(q.id, { ok: e.target.checked })} /> {t.okLabel}</label>}
                <label className="fw-check muted"><input type="checkbox" checked={!!q.held} onChange={(e) => setQ(q.id, { held: e.target.checked, ok: false })} /> {t.held}</label>
              </div>
            </li>
          );
        })}
      </ol>
      <p className="small muted fw-hint">{t.conceptsHint}</p>

      {need.length > 0 && (
        <>
          <Head title={t.glossary} hint={t.glossaryNote} />
          <table className="fw-table">
            <thead><tr><th>{t.g_name}</th><th>{t.g_kind}</th><th>{t.g_q}</th><th>{t.g_top}</th></tr></thead>
            <tbody>
              {need.map((n) => (
                <tr key={`${n.kind}:${n.name}`}>
                  <td className="mono">{n.name}</td>
                  <td>{t[`k_${n.kind}`]}</td>
                  <td><span className="fw-count">{n.questions.length}</span> <span className="small muted">{n.questions.join(', ')}</span></td>
                  <td><span className={`fw-pr-tag pr-${n.top}`}>{t[`pr_${n.top}`]}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}
    </>
  );
}

// ---------------- 3. 의미계층 제작하기 ----------------
type Match = { prefix: string; slug: string; iri: string; label: string };
function StepModel({ t, p, setP, setC, setPr, allGaps, idle }: { t: FlowText; p: Project; setP: (f: (x: Project) => Project) => void; setC: (n: string, x: Partial<Cls>) => void; setPr: (n: string, x: Partial<Prop>) => void; allGaps: Gap[]; idle: { classes: string[]; props: string[] } }) {
  const [newC, setNewC] = useState('');
  const [newP, setNewP] = useState('');
  const [matches, setMatches] = useState<Record<string, Match[]> | null>(null);
  const [finding, setFinding] = useState(false);
  const [imp, setImp] = useState('');
  const [impMsg, setImpMsg] = useState('');
  const [copied, setCopied] = useState('');
  const missing = allGaps.filter((g) => g.code === 'missingClass' || g.code === 'missingProp');
  const mismatch = allGaps.filter((g) => g.code === 'domain' || g.code === 'range');
  const useCount = (name: string) => p.questions.filter((q) => !q.held && (q.asks.some((a) => a.from === name || a.to === name || a.via === name))).length;
  const names = p.classes.map((c) => c.name);

  // 계층 순서로 늘어놓는다: 뿌리부터, 하위는 들여서.
  const tree = useMemo(() => {
    const kids = new Map<string, Cls[]>();
    const known = new Set(names);
    const roots: Cls[] = [];
    for (const c of p.classes) {
      if (c.parent && known.has(c.parent) && c.parent !== c.name && !ancestors(c.parent, p.classes).includes(c.name)) { if (!kids.has(c.parent)) kids.set(c.parent, []); kids.get(c.parent)!.push(c); }
      else roots.push(c);
    }
    const out: { c: Cls; depth: number }[] = [];
    const walk = (c: Cls, depth: number) => { out.push({ c, depth }); for (const k of kids.get(c.name) ?? []) walk(k, depth + 1); };
    for (const r of roots) walk(r, 0);
    return out;
  }, [p.classes, names]);

  const removeClass = (name: string) => setP((x) => ({ ...x, classes: x.classes.filter((c) => c.name !== name).map((c) => (c.parent === name ? { ...c, parent: undefined } : c)) }));
  const removeProp = (name: string) => setP((x) => ({ ...x, props: x.props.filter((c) => c.name !== name).map((c) => (c.inverse === name ? { ...c, inverse: undefined } : c)) }));
  const findReuse = async () => {
    setFinding(true);
    try {
      const terms = [...p.classes.map((c) => ({ iri: c.name, label: /^[\x20-\x7e]+$/.test(c.label) ? c.label : c.name, kind: 'class' })), ...p.props.map((x) => ({ iri: x.name, label: /^[\x20-\x7e]+$/.test(x.label) ? x.label : x.name, kind: 'property' }))].slice(0, 300);
      const r = await fetch('/api/v1/align', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ terms }) });
      const d = await r.json();
      setMatches(Object.fromEntries(((d.matches ?? []) as { iri: string; candidates: Match[] }[]).map((m) => [m.iri, m.candidates.slice(0, 3).map((c) => ({ prefix: c.prefix, slug: c.slug, iri: c.iri, label: String(c.label || '').replace(/<[^>]*>/g, '') }))])));
    } catch { setMatches({}); } finally { setFinding(false); }
  };
  const doImport = async () => {
    try {
      const got = await readOntology(imp, p.lang);
      setP((x) => {
        const cs = got.classes.filter((c) => !x.classes.some((y) => y.name === c.name));
        const ps = got.props.filter((c) => !x.props.some((y) => y.name === c.name));
        setImpMsg(fill(t.imported, { c: cs.length, p: ps.length }));
        return { ...x, ns: x.classes.length || x.props.length ? x.ns : got.ns, classes: [...x.classes, ...cs], props: [...x.props, ...ps] };
      });
      setImp('');
    } catch (e) { setImpMsg(fill(t.importError, { msg: String(e instanceof Error ? e.message : e).slice(0, 160) })); }
  };
  const copy = (key: string, text: string) => { navigator.clipboard?.writeText(text).then(() => { setCopied(key); setTimeout(() => setCopied(''), 1500); }); };
  const reuseCell = (name: string, cur: string | undefined, setReuse: (v: string | undefined) => void) => {
    if (cur) return <span className="fw-reuse"><a href={cur} rel="noopener noreferrer" className="mono small">{cur.replace(/^.*[#/]/, '')}</a> <button type="button" className="linklike small" onClick={() => setReuse(undefined)}>{t.reuseDrop}</button></span>;
    const m = matches?.[name];
    if (!m?.length) return <span className="muted small">—</span>;
    return (
      <span className="fw-reuse">
        {m.map((c) => <button key={c.iri} type="button" className="tag cand" title={c.iri} onClick={() => setReuse(c.iri)}><span className="mono">{c.prefix}</span>&nbsp;{c.label || c.iri.replace(/^.*[#/]/, '')}</button>)}
      </span>
    );
  };
  const onto = ontologyTurtle(p), sh = shapesTurtle(p);
  const rangeOptions = [...names, ...DATATYPES.map((d) => `xsd:${d}`)];

  return (
    <>
      <div className={`fw-gap${missing.length ? '' : ' ok'}`}>
        <div>
          <strong>{missing.length ? fill(t.gapTitle, { n: missing.length }) : t.gapNone}</strong>
          {missing.length > 0 && (
            <ul>
              {missing.map((g) => (
                <li key={`${g.code}:${g.name}`}>
                  <span className="mono">{g.name}</span> <span className="small muted">{g.code === 'missingClass' ? t.k_class : `${g.kind === 'data' ? t.k_data : t.k_object}${g.domain ? ` · ${g.domain} → ${g.range ?? '?'}` : ''}`}</span>
                  <button type="button" className="linklike small" onClick={() => setP((x) => fillGaps(x, [g]))}>{t.gapFillOne}</button>
                </li>
              ))}
            </ul>
          )}
          {mismatch.map((g) => <p key={`${g.code}:${g.name}`} className="small fw-warn">{fill(g.code === 'domain' ? t.gapDomain : t.gapRange, { name: g.name, asked: g.asked, declared: g.declared })}</p>)}
        </div>
        {missing.length > 0 && <button type="button" className="btn sm" onClick={() => setP((x) => fillGaps(x, missing))}>{t.gapFill}</button>}
      </div>

      <Head title={t.classTree} hint={t.classHint}>
        <button type="button" className="btn ghost sm" disabled={finding || (!p.classes.length && !p.props.length)} onClick={findReuse}>{finding ? t.reuseFinding : t.reuseFind}</button>
      </Head>
      {matches && <p className="small muted">{Object.values(matches).some((m) => m.length) ? t.reuseNote : t.reuseNone}</p>}
      <div className="fw-scroll">
      <table className="fw-table fw-tree">
        <thead><tr><th>{t.c_name}</th><th>{t.c_label}</th><th>{t.c_parent}</th><th>{t.c_use}</th><th>{t.c_reuse}</th><th /></tr></thead>
        <tbody>
          {tree.map(({ c, depth }) => {
            const n = useCount(c.name);
            return (
              <tr key={c.name}>
                <td><span className="fw-indent" style={{ paddingLeft: depth * 18 }}>{depth > 0 && <span className="fw-elbow" aria-hidden="true">└</span>}<span className="mono">{c.name}</span></span></td>
                <td><input className="fw-cell" value={c.label} aria-label={`${t.c_label} ${c.name}`} onChange={(e) => setC(c.name, { label: e.target.value })} /></td>
                <td>
                  <select className="fw-cell" value={c.parent ?? ''} aria-label={`${t.c_parent} ${c.name}`} onChange={(e) => setC(c.name, { parent: e.target.value || undefined })}>
                    <option value="">{t.noParent}</option>
                    {names.filter((x) => x !== c.name && !ancestors(x, p.classes).includes(c.name)).map((x) => <option key={x} value={x}>{x}</option>)}
                  </select>
                </td>
                <td>{n ? <span className="fw-count">{n}</span> : idle.classes.includes(c.name) ? <span className="tag warn">{t.unusedTag}</span> : <span className="muted small">—</span>}</td>
                <td>{reuseCell(c.name, c.reuse, (v) => setC(c.name, { reuse: v }))}</td>
                <td><button type="button" className="fw-x" aria-label={`${t.remove} ${c.name}`} onClick={() => removeClass(c.name)}>×</button></td>
              </tr>
            );
          })}
        </tbody>
      </table>
      </div>
      <form className="fw-add" onSubmit={(e) => { e.preventDefault(); const n = className(newC); if (n && !names.includes(n)) setP((x) => ({ ...x, classes: [...x.classes, { name: n, label: newC.trim() }] })); setNewC(''); }}>
        <input value={newC} placeholder={t.newClass} onChange={(e) => setNewC(e.target.value)} aria-label={t.newClass} />
        <button type="submit" className="btn ghost sm" disabled={!className(newC)}>{t.addClass}</button>
      </form>

      <Head title={t.propTable} hint={t.propHint} />
      <div className="fw-scroll">
        <table className="fw-table fw-props">
          <thead><tr><th>{t.c_name}</th><th>{t.c_label}</th><th>{t.p_kind}</th><th>{t.p_domain}</th><th>{t.p_range}</th><th>{t.p_required}</th><th>{t.p_single}</th><th>{t.p_inverse}</th><th>{t.c_reuse}</th><th /></tr></thead>
          <tbody>
            {p.props.map((x) => (
              <tr key={x.name}>
                <td><span className="mono">{x.name}</span>{idle.props.includes(x.name) && <> <span className="tag warn">{t.unusedTag}</span></>}</td>
                <td><input className="fw-cell" value={x.label} aria-label={`${t.c_label} ${x.name}`} onChange={(e) => setPr(x.name, { label: e.target.value })} /></td>
                <td>
                  <select className="fw-cell" value={x.kind} aria-label={`${t.p_kind} ${x.name}`} onChange={(e) => setPr(x.name, { kind: e.target.value as Prop['kind'], range: undefined, inverse: undefined })}>
                    <option value="object">{t.k_object}</option><option value="data">{t.k_data}</option>
                  </select>
                </td>
                <td>
                  <select className="fw-cell" value={x.domain ?? ''} aria-label={`${t.p_domain} ${x.name}`} onChange={(e) => setPr(x.name, { domain: e.target.value || undefined })}>
                    <option value="">—</option>{names.map((n) => <option key={n} value={n}>{n}</option>)}
                  </select>
                </td>
                <td>
                  <select className="fw-cell" value={x.range ?? ''} aria-label={`${t.p_range} ${x.name}`} onChange={(e) => setPr(x.name, { range: e.target.value || undefined })}>
                    <option value="">—</option>{(x.kind === 'data' ? DATATYPES.map((d) => `xsd:${d}`) : names).map((n) => <option key={n} value={n}>{n}</option>)}
                    {x.range && !rangeOptions.includes(x.range) && <option value={x.range}>{x.range}</option>}
                  </select>
                </td>
                <td className="c"><input type="checkbox" checked={!!x.required} aria-label={`${t.p_required} ${x.name}`} onChange={(e) => setPr(x.name, { required: e.target.checked || undefined })} /></td>
                <td className="c"><input type="checkbox" checked={!!x.single} aria-label={`${t.p_single} ${x.name}`} onChange={(e) => setPr(x.name, { single: e.target.checked || undefined })} /></td>
                <td>
                  {x.kind === 'object' ? (
                    <select className="fw-cell" value={x.inverse ?? ''} aria-label={`${t.p_inverse} ${x.name}`} onChange={(e) => setPr(x.name, { inverse: e.target.value || undefined })}>
                      <option value="">—</option>{p.props.filter((y) => y.kind === 'object' && y.name !== x.name).map((y) => <option key={y.name} value={y.name}>{y.name}</option>)}
                    </select>
                  ) : <span className="muted small">—</span>}
                </td>
                <td>{reuseCell(x.name, x.reuse, (v) => setPr(x.name, { reuse: v }))}</td>
                <td><button type="button" className="fw-x" aria-label={`${t.remove} ${x.name}`} onClick={() => removeProp(x.name)}>×</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <form className="fw-add" onSubmit={(e) => { e.preventDefault(); const n = propName(newP); if (n && !p.props.some((x) => x.name === n)) setP((x) => ({ ...x, props: [...x.props, { name: n, label: newP.trim(), kind: 'object' }] })); setNewP(''); }}>
        <input value={newP} placeholder={t.newProp} onChange={(e) => setNewP(e.target.value)} aria-label={t.newProp} />
        <button type="submit" className="btn ghost sm" disabled={!propName(newP)}>{t.addProp}</button>
      </form>

      <details className="fw-fold">
        <summary>{t.turtleTitle}</summary>
        <div className="fw-fold-actions">
          <button type="button" className="btn ghost sm" onClick={() => copy('onto', onto)}>{copied === 'onto' ? t.copied : t.copy}</button>
          <button type="button" className="btn ghost sm" onClick={() => download('ontology.ttl', onto, 'text/turtle')}>{t.download}</button>
        </div>
        <pre className="fw-code"><code>{onto}</code></pre>
      </details>
      <details className="fw-fold">
        <summary>{fill(t.shapesTitle, { n: sh.count })}</summary>
        {sh.count ? <pre className="fw-code"><code>{sh.turtle}</code></pre> : <p className="small muted">{t.shaclNone}</p>}
      </details>
      <details className="fw-fold">
        <summary>{t.importTitle}</summary>
        <p className="small muted">{t.importNote}</p>
        <textarea className="fw-codein" rows={8} value={imp} onChange={(e) => setImp(e.target.value)} aria-label={t.importTitle} spellCheck={false} />
        <div className="fw-fold-actions"><button type="button" className="btn sm" disabled={!imp.trim()} onClick={doImport}>{t.importRun}</button>{impMsg && <span className="small muted">{impMsg}</span>}</div>
      </details>
    </>
  );
}

// ---------------- 4. 질문 질의하기 ----------------
const pretty = (v: string, ns: string, things: Map<string, Thing>) => {
  const m = /^"(.*)"(?:@[\w-]+|\^\^<[^>]+>)?$/s.exec(v);
  if (m) return m[1];
  const dataNs = `${ns.replace(/[#/]?$/, '')}/id/`;
  if (v.startsWith(dataNs)) { const id = v.slice(dataNs.length); return things.get(id)?.label || id; }
  if (v.startsWith(ns)) return v.slice(ns.length);
  return v.replace(/^.*[#/]/, '');
};

function StepQuery({ t, p, setP, setQ, res, running, run, reason, setReason, runnable, goModel }: {
  t: FlowText; p: Project; setP: (f: (x: Project) => Project) => void; setQ: (id: string, x: Partial<Question>) => void;
  res: Results | null; running: boolean; run: () => void; reason: boolean; setReason: (v: boolean) => void; runnable: Question[]; goModel: () => void;
}) {
  const things = useMemo(() => new Map(p.things.map((x) => [thingId(x.id), x])), [p.things]);
  // 데이터 표: 개체가 있거나 질문이 쓰는 클래스.
  const used = new Set(runnable.flatMap((q) => q.asks.flatMap((a) => [a.from, a.to]).filter((x): x is string => !!x)));
  const shown = p.classes.filter((c) => used.has(c.name) || p.things.some((x) => x.cls === c.name));
  const propsFor = (cls: string) => { const up = new Set([cls, ...ancestors(cls, p.classes)]); return p.props.filter((x) => x.domain && up.has(x.domain)); };
  const instancesOf = (cls: string) => p.things.filter((x) => x.cls === cls || ancestors(x.cls, p.classes).includes(cls));
  const setT = (id: string, patch: Partial<Thing>) => setP((x) => ({ ...x, things: x.things.map((y) => (y.id === id ? { ...y, ...patch } : y)) }));
  const addThing = (cls: string) => setP((x) => {
    const base = cls.charAt(0).toLowerCase();
    let n = 1; while (x.things.some((y) => y.id === `${base}${n}`)) n++;
    return { ...x, things: [...x.things, { id: `${base}${n}`, cls, label: '', values: {} }] };
  });

  return (
    <>
      <Head title={t.runTitle}>
        <label className="fw-check"><input type="checkbox" checked={reason} onChange={(e) => setReason(e.target.checked)} /> {t.reason}</label>
        <button type="button" className="btn ghost sm" disabled={running} onClick={run}>{running ? t.running : t.run}</button>
      </Head>
      {res?.error && <p className="fw-notice" role="alert">{res.error}</p>}
      {res && reason && res.inferred > 0 && <p className="small muted">{fill(t.inferredN, { n: res.inferred })}</p>}
      {!runnable.length && <p className="fw-empty">{t.noRunnable}</p>}
      <ol className="fw-cards">
        {runnable.map((q) => {
          const r = res?.runs[q.id];
          const kind = !r ? null : r.kind === 'skipped' ? 'skipped' : r.kind === 'error' ? 'error' : r.total > 0 ? 'answered' : 'empty';
          const byReason = r?.kind === 'rows' && reason ? r.total - r.plain : 0;
          const terms = [...new Set(q.asks.flatMap((a) => [a.from, a.via, a.to]).filter((x): x is string => !!x && !isDatatype(x)))];
          return (
            <li key={q.id} className={`fw-qcard${kind ? ` r-${kind}` : ''}`}>
              <div className="fw-qcard-top">
                <span className="mono fw-qid">{q.id}</span>
                <p className="fw-qtext-l">{q.text}</p>
                {kind && <span className={`fw-st st-${kind === 'skipped' ? 'checked' : kind}`}>{t[`st_${kind}`]}</span>}
              </div>
              {r?.kind === 'rows' && r.total > 0 && (
                <>
                  {byReason > 0 && <p className="fw-reasoned">{fill(t.byReason, { n: byReason })}</p>}
                  <div className="fw-scroll">
                    <table className="fw-table fw-answers">
                      <thead><tr>{r.vars.map((v) => <th key={v} className="mono">?{v}</th>)}</tr></thead>
                      <tbody>{r.rows.slice(0, 8).map((row, i) => <tr key={i}>{r.vars.map((v) => <td key={v}>{row[v] ? pretty(row[v], p.ns, things) : '—'}</td>)}</tr>)}</tbody>
                    </table>
                  </div>
                  {r.total > 8 && <p className="small muted">{fill(t.rowsMore, { n: r.total - 8 })}</p>}
                </>
              )}
              {r?.kind === 'rows' && r.total === 0 && res && (
                <p className="small fw-why">{t.whyEmpty} {terms.map((n) => <span key={n} className={`fw-chip${(res.counts[n] ?? 0) === 0 ? ' zero' : ''}`}>{fill(t.whyCount, { name: n, n: res.counts[n] ?? 0 })}</span>)}</p>
              )}
              {r?.kind === 'skipped' && <p className="small fw-why">{fill(t.unknownNames, { list: r.unknown.join(', ') })} <button type="button" className="linklike small" onClick={goModel}>{t.toStep3}</button></p>}
              {r?.kind === 'error' && <pre className="fw-code fw-err">{r.message}</pre>}
              <details className="fw-fold fw-q">
                <summary>{t.query} <span className="small muted">{q.sparql ? t.queryCustom : t.queryAuto}</span></summary>
                <textarea className="fw-codein" rows={Math.min(14, queryOf(q, p.ns).split('\n').length + 1)} spellCheck={false} value={queryOf(q, p.ns)} aria-label={`${t.query} ${q.id}`}
                  onChange={(e) => setQ(q.id, { sparql: e.target.value === sparqlFor(q, p.ns) ? undefined : e.target.value })} />
                {q.sparql && <button type="button" className="linklike small" onClick={() => setQ(q.id, { sparql: undefined })}>{t.queryReset}</button>}
              </details>
            </li>
          );
        })}
      </ol>

      <Head title={t.shaclTitle} />
      {!res ? null : !res.shapes ? <p className="small muted">{t.shaclNone}</p> : res.shacl && 'error' in res.shacl ? <p className="fw-notice">{res.shacl.error}</p> : res.shacl && (
        res.shacl.conforms ? <p className="fw-okline">{fill(t.shaclOk, { n: res.shapes })}</p> : (
          <>
            <p className="fw-warn">{fill(t.shaclBad, { n: res.shacl.results.length })}</p>
            <ul className="fw-viol small">
              {res.shacl.results.slice(0, 20).map((v, i) => <li key={i}><span className="mono">{pretty(v.focus, p.ns, things)}</span> · <span className="mono">{v.path ? pretty(v.path, p.ns, things) : ''}</span> · {v.component}{v.value ? ` (${pretty(v.value, p.ns, things)})` : ''}</li>)}
            </ul>
          </>
        )
      )}

      <Head title={t.dataTitle} hint={t.dataHint} />
      {shown.map((c) => {
        const cols = propsFor(c.name);
        const rows = p.things.filter((x) => x.cls === c.name);
        return (
          <div key={c.name} className="fw-data">
            <div className="fw-data-h">
              <strong>{c.label}</strong> <span className="mono small muted">{c.name}{c.parent ? ` ⊑ ${c.parent}` : ''}</span>
              <span className="small muted">{instancesOf(c.name).length !== rows.length ? `${rows.length} (+${instancesOf(c.name).length - rows.length})` : rows.length}</span>
              <button type="button" className="linklike small" onClick={() => addThing(c.name)}>{fill(t.addThing, { cls: c.label })}</button>
            </div>
            {rows.length > 0 ? (
              <div className="fw-scroll">
                <table className="fw-table fw-things">
                  <thead><tr><th>{t.t_id}</th><th>{t.t_label}</th>{cols.map((x) => <th key={x.name}>{x.label}{x.required && ' *'}</th>)}<th /></tr></thead>
                  <tbody>
                    {rows.map((x) => (
                      <tr key={x.id}>
                        <td className="mono small">{x.id}</td>
                        <td><input className="fw-cell" value={x.label ?? ''} aria-label={t.t_label} onChange={(e) => setT(x.id, { label: e.target.value })} /></td>
                        {cols.map((col) => (
                          <td key={col.name}>
                            {col.kind === 'object' ? (
                              <select className="fw-cell" value={x.values[col.name] ?? ''} aria-label={col.label} onChange={(e) => setT(x.id, { values: { ...x.values, [col.name]: e.target.value } })}>
                                <option value="">—</option>
                                {(col.range ? instancesOf(col.range) : p.things).filter((y) => y.id !== x.id).map((y) => <option key={y.id} value={y.id}>{y.label || y.id}</option>)}
                              </select>
                            ) : (
                              <input className="fw-cell" type={col.range === 'xsd:date' ? 'date' : col.range === 'xsd:integer' || col.range === 'xsd:decimal' ? 'number' : 'text'} value={x.values[col.name] ?? ''} aria-label={col.label} onChange={(e) => setT(x.id, { values: { ...x.values, [col.name]: e.target.value } })} />
                            )}
                          </td>
                        ))}
                        <td><button type="button" className="fw-x" aria-label={`${t.remove} ${x.id}`} onClick={() => setP((y) => ({ ...y, things: y.things.filter((z) => z.id !== x.id) }))}>×</button></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : <p className="small muted">{t.noThings}</p>}
          </div>
        );
      })}
      <details className="fw-fold">
        <summary>{t.extraTitle}</summary>
        <p className="small muted">{t.extraNote}</p>
        <textarea className="fw-codein" rows={6} spellCheck={false} value={p.extraData ?? ''} aria-label={t.extraTitle} onChange={(e) => setP((x) => ({ ...x, extraData: e.target.value || undefined }))} />
      </details>
    </>
  );
}
