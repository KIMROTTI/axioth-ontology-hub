'use client';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Parser } from 'n3';
import { keyOf } from '../../scripts/ingest/names.mjs';
import { axioms, consequence, designQuestions, localName, shaclShapes, type DesignGroup } from '@/lib/cqdesign';
import { lint } from '../../packages/axioth/src/cq/scope.mjs';
import { infer, makeStore, passed, runQuery, validateShacl, type Outcome, type ShaclReport } from '@/lib/rdfrun';
import { ciWorkflow } from '@/lib/cqci';
import { SAMPLE_EVENT } from '@/components/CqSamples';

type ConceptRef = { id: string; kind: 'class' | 'property'; label: string; count: number; signature: string | null; generic: boolean; terms: { slug: string; iri: string }[] };
type Tier = 'common' | 'some' | 'none';
type Question = {
  question: string; orig: string; type: string; role: 'scoping' | 'validating' | null; layer: 'abox' | 'tbox' | 'axiom' | null; tier: Tier; concepts: ConceptRef[]; together: { slug: string; name: string }[]; togetherCount: number;
  standards: { slug: string; name: string; standard: string }[]; mostReused: { slug: string; name: string; reusedBy: number } | null;
  keep: boolean; priority: '' | 'must' | 'should' | 'could'; n: number; run: number;
  /** 전문가 패널로 만든 질문이면 누가 제안·동의·반대했는지. */
  voices?: Voices;
};
// 전문가 패널. 언어 모델이 흉내 내는 관점이며 실제 사람이 아니다.
type Persona = { id: string; role: string; concerns: string };
type Draft = { persona: string; questions: { question: string; why: string }[] };
type Voices = { from: string[]; support: string[]; objections: { persona: string; reason: string }[] };
type Discussion = { personas: Persona[]; drafts: Draft[]; issues: { topic: string; positions: { persona: string; view: string }[] }[]; notes: { persona: string; says: string }[] };
type Panel = { purpose: string; personas: Persona[] };
type Source = { slug: string; name: string; prefix: string; version: string | null; iri: string | null; sha256: string | null; standard: string | null; reusedBy: number };
type Candidate = { slug: string; name: string; prefix: string; score?: number; shared?: string[]; picked: boolean };
type Plan = { purpose: string; keywords: string[]; ticket: string; ontologies: Candidate[] };
type Run = { at: string; method?: 'single' | 'panel'; language: string; count: number; promptVersion: string; model: string; keywordModel: string; temperature: number; catalogue: string; focus: string | null; avoided: number; wide: number; sources: Source[] };
type Sheet = { name: string; s: Record<string, string>; types: Record<string, string> };
type Props = { locale: string; s: Record<string, string>; types: Record<string, string>; sheets: Record<string, Sheet>; starters?: { label: string; title: string; items: { title: string; purpose: string }[] }; children?: ReactNode };
type Test = { form: string; query: string; note: string; vocab: 'draft' | 'skeleton' };
type Saved = { v: 2; lang: string; purpose: string; count: number; plan: Plan | null; questions: Question[]; runs: Run[]; design?: Record<string, string>; tests?: Record<number, Test>; mineText?: string; usePanel?: boolean; panel?: Panel | null; discussion?: Discussion | null };
const NS = 'https://example.org/my-ontology#';
const GROUPS: DesignGroup[] = ['foundational', 'metaproperty', 'relationship', 'constraint'];
const PANEL_IDS = 'ABCDE';
const PANEL_MIN = 2, PANEL_MAX = 5;
const withIds = (ps: Omit<Persona, 'id'>[]): Persona[] => ps.map((p, i) => ({ role: p.role, concerns: p.concerns, id: PANEL_IDS[i] }));

const STORE = 'axioth:cq';
const TIER_RANK = { common: 0, some: 1, none: 2 };
const PRIORITIES = ['must', 'should', 'could'] as const;
const fill = (text: string, values: Record<string, string | number>) => text.replace(/\{(\w+)\}/g, (m, k) => (k in values ? String(values[k]) : m));
const post = (body: object) => fetch('/api/cq', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
const esc = (v: string) => v.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const specific = (q: Question) => q.concepts.filter((c) => !c.generic);

// 남긴 질문에 필요한 개념을 어느 근거 온톨로지가 얼마나 갖췄는지. 흔한 이름(generic)은 빼고 센다.
// 조합은 욕심쟁이 방식으로 고른다: 아직 덮이지 않은 개념을 가장 많이 덮는 온톨로지를 차례로 더한다.
type Coverage = { slug: string; full: number; some: number; concepts: number };
function coverage(qs: Question[]): { rows: Coverage[]; total: number; combo: { slug: string; gain: number }[]; comboCovered: number } {
  const all = new Map<string, Set<string>>();
  for (const q of qs) for (const c of specific(q)) for (const t of c.terms) { if (!all.has(t.slug)) all.set(t.slug, new Set()); all.get(t.slug)!.add(c.id); }
  const ids = new Set(qs.flatMap((q) => specific(q).map((c) => c.id)));
  const rows = [...all].map(([slug, has]) => {
    let full = 0, some = 0;
    for (const q of qs) { const cs = specific(q); if (!cs.length) continue; const n = cs.filter((c) => has.has(c.id)).length; if (n === cs.length) full++; else if (n) some++; }
    return { slug, full, some, concepts: has.size };
  }).sort((a, b) => b.full - a.full || b.some - a.some || b.concepts - a.concepts);
  const covered = new Set<string>(), combo: { slug: string; gain: number }[] = [];
  while (combo.length < 4) {
    let best: [string, number] | null = null;
    for (const [slug, has] of all) { if (combo.some((x) => x.slug === slug)) continue; const gain = [...has].filter((i) => !covered.has(i)).length; if (gain > (best?.[1] ?? 0)) best = [slug, gain]; }
    if (!best) break;
    combo.push({ slug: best[0], gain: best[1] });
    for (const i of all.get(best[0])!) covered.add(i);
  }
  return { rows, total: ids.size, combo, comboCovered: covered.size };
}

// 붙여 넣은 Turtle에서 클래스와 속성의 이름을 모은다. 질문이 기대는 개념이 내 온톨로지에 이미 있는지 보는 데만 쓴다.
// 테스트 질의를 만들 때는 정의된 클래스와 속성의 IRI도 함께 쓴다.
function vocabIn(turtle: string): { names: Set<string>; terms: { iri: string; kind: 'class' | 'property'; label: string }[] } {
  const TYPE = 'http://www.w3.org/1999/02/22-rdf-syntax-ns#type';
  const DEFINES = /(#|\/)(Class|ObjectProperty|DatatypeProperty|AnnotationProperty|Property)$/;
  const LABEL = /(rdf-schema#label|core#prefLabel)$/;
  const quads = new Parser({ baseIRI: 'https://example.org/upload/' }).parse(turtle);
  const kinds = new Map<string, 'class' | 'property'>();
  for (const q of quads) if (q.predicate.value === TYPE && DEFINES.test(q.object.value) && q.subject.termType === 'NamedNode') kinds.set(q.subject.value, /Class$/.test(q.object.value) ? 'class' : 'property');
  const labels = new Map<string, string>();
  for (const q of quads) if (kinds.has(q.subject.value) && LABEL.test(q.predicate.value) && !labels.has(q.subject.value)) labels.set(q.subject.value, q.object.value);
  const names = new Set<string>();
  for (const iri of kinds.keys()) { names.add(keyOf(iri.replace(/^.*[#/]/, ''))); if (labels.has(iri)) names.add(keyOf(labels.get(iri)!)); }
  names.delete('');
  return { names, terms: [...kinds].map(([iri, kind]) => ({ iri, kind, label: labels.get(iri) || iri.replace(/^.*[#/]/, '') })) };
}

// 패널 전문가의 얼굴. 사이트의 다른 그림처럼 얇은 선의 단색으로 그리고, 실제 사람처럼 보이지 않게 모두 같은 모양으로 둔다.
// 전문가는 오른쪽 아래의 작은 색 점으로 구분한다. 선 굵기는 크기와 상관없이 같게 둬서 작게 그려도 뭉개지지 않는다.
function Avatar({ id, size = 28 }: { id: string; size?: number }) {
  const i = Math.max(0, PANEL_IDS.indexOf(id)) % 5;
  const line = { fill: 'none', stroke: 'var(--fg-2)', strokeWidth: size < 20 ? 1.1 : 1.4, strokeLinecap: 'round' as const, vectorEffect: 'non-scaling-stroke' as const };
  return (
    <svg className={`cq-av p${i}`} width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
      <circle cx="16" cy="16" r="15.25" fill="var(--bg-2)" stroke="var(--border-2)" strokeWidth="1" vectorEffect="non-scaling-stroke" />
      <circle cx="16" cy="13" r="4.6" {...line} />
      <path d="M8.2 25.4c1.1-4 4.2-6.4 7.8-6.4s6.7 2.4 7.8 6.4" {...line} />
      <circle cx="26" cy="26" r="4.4" fill="var(--av)" stroke="var(--bg)" strokeWidth="2" />
    </svg>
  );
}

// 질문 문장. 평소에는 글처럼 보이고, 누르면 그 자리에서 고친다. 내용만큼 높이를 늘려 잘리지 않게 한다.
function AutoText({ value, onChange, label, title }: { value: string; onChange: (v: string) => void; label: string; title: string }) {
  const ref = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const fit = () => { el.style.height = 'auto'; el.style.height = `${el.scrollHeight + 2}px`; };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el.parentElement || el);
    return () => ro.disconnect();
  }, [value]);
  return <textarea ref={ref} value={value} rows={1} onChange={(e) => onChange(e.target.value)} aria-label={label} title={title} spellCheck={false} />;
}

export default function CqBuilder({ locale, s, types, sheets, starters, children }: Props) {
  const [lang, setLang] = useState(locale);
  const [purpose, setPurpose] = useState('');
  const [count, setCount] = useState(15);
  const [plan, setPlan] = useState<Plan | null>(null);
  const [concepts, setConcepts] = useState<ConceptRef[]>([]);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [design, setDesign] = useState<Record<string, string>>({});
  const [runs, setRuns] = useState<Run[]>([]);
  const [busy, setBusy] = useState<'' | 'plan' | 'generate' | 'panel' | 'drafts' | 'review'>('');
  const [usePanel, setUsePanel] = useState(false);
  const [panel, setPanel] = useState<Panel | null>(null);
  const [discussion, setDiscussion] = useState<Discussion | null>(null);
  const [error, setError] = useState('');
  const [byEvidence, setByEvidence] = useState(false);
  const [focus, setFocus] = useState('');
  const [find, setFind] = useState('');
  const [found, setFound] = useState<Candidate[]>([]);
  const [mine, setMine] = useState<{ names: Set<string>; count: number; terms: { iri: string; kind: 'class' | 'property'; label: string }[] } | null>(null);
  const [mineText, setMineText] = useState('');
  const [tests, setTests] = useState<Record<number, Test>>({});
  const [testRuns, setTestRuns] = useState<Record<number, Outcome>>({});
  // 추론을 켜면 테스트 전에 RDFS·OWL RL 일부 규칙으로 트리플을 더한다. 더한 수를 보여 준다.
  const [reason, setReason] = useState(false);
  const [inferred, setInferred] = useState<number | null>(null);
  const [shacl, setShacl] = useState<ShaclReport | null>(null);
  const [checking, setChecking] = useState('');
  const [mineError, setMineError] = useState('');
  const [loaded, setLoaded] = useState(false);
  const results = useRef<HTMLDivElement>(null);
  const purposeBox = useRef<HTMLTextAreaElement>(null);
  const exportBox = useRef<HTMLElement>(null);
  const [dock, setDock] = useState(false);

  // 결과가 길어서 내보내기가 맨 아래에 있다. 결과를 보는 동안 아래쪽에 바로 가는 버튼을 띄우고, 내보내기가 화면에 들어오면 숨긴다.
  const hasResults = questions.length > 0;
  useEffect(() => {
    if (!hasResults) { setDock(false); return; }
    const check = () => {
      const r = results.current?.getBoundingClientRect(), e = exportBox.current?.getBoundingClientRect();
      setDock(!!r && !!e && r.top < window.innerHeight * 0.6 && e.top > window.innerHeight - 40);
    };
    check();
    window.addEventListener('scroll', check, { passive: true });
    window.addEventListener('resize', check);
    return () => { window.removeEventListener('scroll', check); window.removeEventListener('resize', check); };
  }, [hasResults]);

  // 위쪽 예시에서 "이 예시로 시작하기"를 누르면 그 목적을 입력란에 넣는다. 만들기는 사용자가 누른다.
  useEffect(() => {
    const take = (e: Event) => {
      const d = (e as CustomEvent<{ purpose: string; lang: string }>).detail;
      setPurpose(d.purpose);
      if (d.lang in sheets) setLang(d.lang);
      setError('');
      const box = purposeBox.current;
      box?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      box?.focus({ preventScroll: true });
    };
    window.addEventListener(SAMPLE_EVENT, take);
    return () => window.removeEventListener(SAMPLE_EVENT, take);
  }, [sheets]);
  const picked = useMemo(() => (plan ? plan.ontologies.filter((o) => o.picked).map((o) => o.slug) : []), [plan]);
  const last = runs[runs.length - 1];
  const same = !!plan && plan.purpose === purpose.trim();
  // 마지막으로 만든 뒤 근거 온톨로지 선택이 바뀌었는지.
  const dirty = !!last && [...picked].sort().join(',') !== last.sources.map((o) => o.slug).sort().join(',');

  // 작업하던 내용을 이 브라우저에 남겨 두었다가 다시 열면 이어서 쓴다. 서버에는 저장하지 않는다.
  useEffect(() => {
    try {
      const d = JSON.parse(localStorage.getItem(STORE) || 'null') as Saved | null;
      if (d?.v === 2) { setLang(d.lang in sheets ? d.lang : locale); setPurpose(d.purpose); setCount(d.count); setPlan(d.plan); setQuestions(d.questions); setRuns(d.runs); setDesign(d.design || {}); setTests(d.tests || {}); setUsePanel(!!d.usePanel); setPanel(d.panel || null); setDiscussion(d.discussion || null); if (d.mineText) { setMineText(d.mineText); readMine(d.mineText); } }
    } catch { /* 저장된 것이 없거나 읽을 수 없으면 빈 화면에서 시작한다. */ }
    setLoaded(true);
  }, [locale, sheets]);
  useEffect(() => {
    if (!loaded) return;
    try { localStorage.setItem(STORE, JSON.stringify({ v: 2, lang, purpose, count, plan, questions, runs, design, tests, mineText: mineText.length <= 200_000 ? mineText : '', usePanel, panel, discussion } satisfies Saved)); } catch { /* 저장 공간이 없어도 화면은 그대로 쓴다. */ }
  }, [loaded, lang, purpose, count, plan, questions, runs, design, tests, mineText, usePanel, panel, discussion]);

  // 고른 온톨로지가 바뀌면 그 온톨로지들이 정의한 개념을 다시 받는다. 모델은 부르지 않는다.
  const pickedKey = picked.join(',');
  useEffect(() => {
    if (!pickedKey) { setConcepts([]); return; }
    let alive = true;
    const timer = setTimeout(() => {
      post({ mode: 'ground', slugs: pickedKey.split(',') }).then((r) => (r.ok ? r.json() : Promise.reject())).then((d) => { if (alive) setConcepts(d.concepts); }).catch(() => {});
    }, 350);
    return () => { alive = false; clearTimeout(timer); };
  }, [pickedKey]);

  const fail = (code?: string) => setError(s[`err_${code}`] || s.err_upstream_error);
  const makePlan = async (): Promise<Plan | null> => {
    const res = await post({ mode: 'plan', purpose });
    const d = await res.json().catch(() => ({}));
    if (!res.ok) { fail(d.error); return null; }
    return { purpose: purpose.trim(), keywords: d.keywords, ticket: d.ticket, ontologies: d.ontologies };
  };
  // 한 번 누르면 관련 온톨로지를 찾고 곧바로 질문을 만든다. 목적이 그대로면 고른 온톨로지를 다시 쓴다.
  const draft = async () => {
    setError('');
    let p = plan;
    if (!p || p.purpose !== purpose.trim()) {
      setBusy('plan');
      try { p = await makePlan(); } catch { p = null; fail(); }
      if (!p) { setBusy(''); return; }
      setPlan(p);
      setFound([]);
      setFind('');
    }
    if (!usePanel) { await generate(false, p); return; }
    // 패널로 만들 때: 이 목적의 패널이 아직 없으면 먼저 제안받아 고칠 수 있게 보여 주고, 있으면 그 패널로 토론한다.
    if (panel?.purpose === p.purpose) await runPanel(p);
    else await proposePanel(p);
  };
  // 표가 오래되었으면 새로 받아 한 번 더 보낸다. 같은 목적이면 서버가 검색어를 다시 쓰므로 모델을 부르지 않는다.
  const withTicket = async (p: Plan, send: (ticket: string) => Promise<Response>): Promise<{ ok: boolean; d: Record<string, unknown> & { error?: string }; plan: Plan }> => {
    let res = await send(p.ticket);
    let d = await res.json().catch(() => ({}));
    if (res.status === 403 && d.error === 'expired') {
      const r = await post({ mode: 'plan', purpose: p.purpose });
      const f = await r.json().catch(() => ({}));
      if (!r.ok) return { ok: false, d: f, plan: p };
      p = { ...p, ticket: f.ticket };
      setPlan(p);
      res = await send(p.ticket);
      d = await res.json().catch(() => ({}));
    }
    return { ok: res.ok, d, plan: p };
  };
  const proposePanel = async (p: Plan) => {
    setBusy('panel');
    setError('');
    try {
      const r = await withTicket(p, (ticket) => post({ mode: 'panel', purpose: p.purpose, lang, ticket }));
      if (!r.ok) { fail(r.d.error); return; }
      setPanel({ purpose: p.purpose, personas: r.d.panel as Persona[] });
    } catch { fail(); } finally { setBusy(''); }
  };
  // 1라운드(전문가마다 따로 쓰기)와 2라운드(검토와 정리)를 차례로 부른다. 한 요청이 60초를 넘지 않도록 나누었다.
  const runPanel = async (given?: Plan | null) => {
    let p = given ?? plan;
    if (!p || !panel) return;
    const personas = withIds(panel.personas.filter((x) => x.role.trim()));
    if (personas.length < PANEL_MIN) { fail('panel_invalid'); return; }
    setBusy('drafts');
    setError('');
    try {
      const r = await withTicket(p, (ticket) => post({ mode: 'drafts', purpose, lang, count, panel: personas, ticket }));
      if (!r.ok) { fail(r.d.error); setBusy(''); return; }
      p = r.plan;
      await generate(false, p, { personas: r.d.panel as Persona[], drafts: r.d.drafts as Draft[] });
    } catch { fail(); setBusy(''); }
  };
  const generate = async (more: boolean, given?: Plan | null, fromPanel?: { personas: Persona[]; drafts: Draft[] }) => {
    const p = given ?? plan;
    if (!p) return;
    setBusy(fromPanel ? 'review' : 'generate');
    setError('');
    try {
      const slugs = p.ontologies.filter((o) => o.picked).map((o) => o.slug);
      const body = { mode: 'generate', purpose, lang, count: more ? Math.min(count, 10) : count, slugs, avoid: more ? questions.map((q) => q.question) : [], focus: more ? focus : '', ...(fromPanel ? { panel: fromPanel.personas, drafts: fromPanel.drafts } : {}) };
      let res = await post({ ...body, ticket: p.ticket });
      let d = await res.json().catch(() => ({}));
      // 표가 오래되었으면 새로 받아 한 번 더 시도한다. 고른 온톨로지는 그대로 둔다.
      if (res.status === 403 && d.error === 'expired') {
        const fresh = await makePlan();
        if (!fresh) return;
        setPlan({ ...p, ticket: fresh.ticket });
        res = await post({ ...body, ticket: fresh.ticket });
        d = await res.json().catch(() => ({}));
      }
      if (!res.ok) { fail(d.error); return; }
      const run = more ? runs.length : 0;
      const start = more ? questions.length : 0;
      const fresh: Question[] = d.questions.map((q: Omit<Question, 'keep' | 'n' | 'priority' | 'orig' | 'run'>, i: number) => ({ ...q, orig: q.question, keep: true, priority: '', n: start + i, run }));
      const entry: Run = { at: new Date().toISOString(), language: lang, count: fresh.length, ...d.record, wide: d.wide, sources: d.basis.sources };
      setQuestions(more ? [...questions, ...fresh] : fresh);
      setRuns(more ? [...runs, entry] : [entry]);
      if (d.panel && fromPanel) setDiscussion({ ...d.panel, drafts: fromPanel.drafts });
      else if (!more) setDiscussion(null);
      if (!more) requestAnimationFrame(() => results.current?.scrollIntoView({ block: 'start' }));
    } catch { fail(); } finally { setBusy(''); }
  };
  const reset = () => { setPanel(null); setDiscussion(null); setTests({}); setTestRuns({}); setShacl(null); setMineText(''); setDesign({}); setPlan(null); setQuestions([]); setRuns([]); setConcepts([]); setPurpose(''); setMine(null); setError(''); };

  const toggle = (slug: string) => setPlan((p) => p && { ...p, ontologies: p.ontologies.map((o) => (o.slug === slug ? { ...o, picked: !o.picked } : o)) });
  const lookFor = async () => {
    const r = await post({ mode: 'search', q: find });
    // 이미 고른 것은 다시 보여 주지 않는다. 목록에 있지만 고르지 않은 것은 눌러서 고를 수 있게 남긴다.
    if (r.ok) setFound(((await r.json()).ontologies as Candidate[]).filter((o) => !plan?.ontologies.some((x) => x.slug === o.slug && x.picked)));
  };
  const addSource = (o: Candidate) => {
    setPlan((p) => p && { ...p, ontologies: [{ ...(p.ontologies.find((x) => x.slug === o.slug) || o), picked: true }, ...p.ontologies.filter((x) => x.slug !== o.slug)] });
    setFound((f) => f.filter((x) => x.slug !== o.slug));
  };

  const readMine = (text: string) => {
    setMineError('');
    if (!text.trim()) { setMine(null); return; }
    try {
      const v = vocabIn(text);
      if (!v.terms.length) { setMine(null); setMineError(s.mineEmpty); return; }
      setMine({ names: v.names, count: v.terms.length, terms: v.terms });
    } catch { setMine(null); setMineError(s.mineError); }
  };
  // 검증 질문을 SPARQL 테스트로 만든다. 내 초안이 있으면 그 이름을, 없으면 Turtle 뼈대의 이름을 쓴다.
  const testable = (q: Question) => q.keep && q.question.trim() && q.role !== 'scoping';
  const skeletonVocab = () => {
    const seen = new Map<string, { iri: string; kind: 'class' | 'property'; label: string }>();
    for (const q of questions.filter(testable)) for (const c of specific(q)) seen.set(c.id, { iri: NS + localName(c.label, c.kind), kind: c.kind, label: c.label });
    for (const d of designQs) if (d.kind === 'domainRange' && design[d.id] === 'yes') for (const l of [d.d!, d.r!]) seen.set(`c:${l}`, { iri: NS + localName(l, 'class'), kind: 'class', label: l });
    return [...seen.values()];
  };
  const makeTests = async () => {
    if (!plan) return;
    const vocab: Test['vocab'] = mine?.terms.length ? 'draft' : 'skeleton';
    const vocabulary = (vocab === 'draft' ? mine!.terms : skeletonVocab()).slice(0, 120);
    const list = questions.filter(testable).slice(0, 25).map((q) => ({ n: q.n, text: q.question }));
    if (!list.length) return;
    setChecking('make');
    setError('');
    try {
      const send = (ticket: string) => post({ mode: 'tests', purpose: plan.purpose, ticket, questions: list, vocabulary });
      let res = await send(plan.ticket);
      let d = await res.json().catch(() => ({}));
      if (res.status === 403 && d.error === 'expired') {
        // 같은 목적이면 서버가 검색어를 다시 쓰므로 모델을 부르지 않고 표만 새로 받는다.
        const r = await post({ mode: 'plan', purpose: plan.purpose });
        const p = await r.json().catch(() => ({}));
        if (!r.ok) { fail(p.error); return; }
        setPlan({ ...plan, ticket: p.ticket });
        res = await send(p.ticket);
        d = await res.json().catch(() => ({}));
      }
      if (!res.ok) { fail(d.error); return; }
      setTests((t) => ({ ...t, ...Object.fromEntries((d.tests as { n: number; form: string; query: string; note: string }[]).map((x) => [x.n, { form: x.form, query: x.query, note: x.note, vocab }])) }));
      setTestRuns({});
    } catch { fail(); } finally { setChecking(''); }
  };
  const runTests = async () => {
    setChecking('run');
    try {
      const store = await makeStore(mineText);
      setInferred(reason ? infer(store) : null);
      setTestRuns(Object.fromEntries(Object.entries(tests).filter(([, t]) => t.query).map(([n, t]) => [n, runQuery(store, t.query, 5)])));
    } catch (e) {
      setTestRuns({ [-1]: { kind: 'error', message: String(e instanceof Error ? e.message : e).slice(0, 300) } });
    } finally { setChecking(''); }
  };
  const runShacl = async () => {
    setChecking('shacl');
    try { setShacl(await validateShacl(mineText, shapes().turtle)); } finally { setChecking(''); }
  };
  const missing = (q: Question) => (mine ? specific(q).filter((c) => !mine.names.has(keyOf(c.label))) : []);

  const shown = useMemo(() => (byEvidence ? [...questions].sort((a, b) => TIER_RANK[a.tier] - TIER_RANK[b.tier] || b.togetherCount - a.togetherCount || a.n - b.n) : questions), [questions, byEvidence]);
  const kept = questions.filter((q) => q.keep && q.question.trim());
  // 남긴 질문이 기대는 개념에서 설계 결정 질문을 만든다. 질문을 빼면 그 개념의 결정 질문도 빠진다.
  const designQs = useMemo(() => designQuestions(questions.filter((q) => q.keep && q.question.trim()).map(specific), design), [questions, design]);
  const answered = designQs.filter((d) => design[d.id]).length;
  const roles = { scoping: kept.filter((q) => q.role === 'scoping').length, validating: kept.filter((q) => q.role === 'validating').length };
  const dq = (o: Sheet, d: (typeof designQs)[number]) => fill(o.s[`dq_${d.kind}`], { a: d.a, b: d.b ?? '', d: d.d ?? '', r: d.r ?? '' });
  // 설계 결정 하나의 답 고르기. 고른 답이 무엇이 되는지(→ OWL 등)를 함께 보여 준다.
  const answerOf = (d: (typeof designQs)[number]) => {
    const to = design[d.id] ? consequence(d.kind, design[d.id]) : null;
    return (
      <>
        <span className="cq-dans" role="radiogroup" aria-label={dq(cur, d)}>
          {d.answers.map((a) => (
            <label key={a}><input type="radio" name={d.id} checked={design[d.id] === a} onChange={() => setDesign((x) => ({ ...x, [d.id]: a }))} />{cur.s[`ans_${a}`]}</label>
          ))}
          {design[d.id] && <button type="button" className="cq-link small" onClick={() => setDesign((x) => { const y = { ...x }; delete y[d.id]; return y; })}>{s.clear}</button>}
        </span>
        {to && <span className="mono small cq-to">→ {to}</span>}
      </>
    );
  };
  const patch = (n: number, p: Partial<Question>) => setQuestions((qs) => qs.map((q) => (q.n === n ? { ...q, ...p } : q)));
  // 패널: 지금 목적에 맞는 패널만 편집기에 보여 준다. 결과에 나오는 이름은 서버가 돌려준 패널을 따른다.
  const panelHere = usePanel && panel?.purpose === purpose.trim() ? panel : null;
  const editPersona = (i: number, p: Partial<Persona> | null) => setPanel((x) => x && { ...x, personas: p ? x.personas.map((y, k) => (k === i ? { ...y, ...p } : y)) : x.personas.filter((_, k) => k !== i) });
  const roleOf = (id: string) => discussion?.personas.find((p) => p.id === id)?.role ?? id;
  const proposers = (v: Voices) => [...new Set(v.from.map((x) => x[0]))];
  const voiceLine = (v: Voices, o: Sheet['s']) => [
    `${o.voiceFrom}: ${v.from.length ? proposers(v).map(roleOf).join(', ') : o.voiceModerator}`,
    ...(v.support.length ? [`${o.voiceSupport}: ${v.support.map(roleOf).join(', ')}`] : []),
    ...v.objections.map((x) => `${o.voiceObject}: ${roleOf(x.persona)} (${x.reason})`),
  ].join('; ');

  // 내보내는 파일은 질문을 만든 언어의 문구로 쓴다.
  const out = sheets[last?.language ?? lang] ?? sheets[locale];
  // 설계 결정 질문은 화면 언어로 보여 준다.
  const cur = sheets[locale] ?? out;
  const read = last?.sources.length ?? 0;
  const evidence = (q: Question) => (q.tier === 'none' ? out.s.tier_none : specific(q).map((c) => `${c.label} ${c.count}/${read}`).join('; '));
  const today = () => new Date().toISOString().slice(0, 10);
  const basisLine = () => fill(out.s.sheetBasis, { read, model: last?.model ?? '', date: (last?.at ?? '').slice(0, 10) });
  // ---- 질문 보드로 넘기기 (ADR 0014) ----
  // 남긴 질문을 보드와 명령줄 도구가 읽는 꼴로 만든다. 전제(asks)는 질문에 맞춘 개념에서 온다: 클래스는 from, 속성은 via.
  const boardQuestions = () => kept.map((q, i) => ({
    id: `Q${i + 1}`, question: q.question.replace(/\s+/g, ' ').trim(),
    ...(q.priority && { priority: q.priority }),
    asks: specific(q).map((c) => (c.kind === 'class' ? { from: localName(c.label, c.kind) } : { via: localName(c.label, c.kind) })),
    ...(tests[q.n]?.query ? { file: `q${i + 1}.rq` } : { implemented: false }),
  }));
  const questionsFile = () => JSON.stringify(boardQuestions(), null, 2) + '\n';
  // ---- 한 흐름으로 만들기로 넘기기 (ADR 0020) ----
  // 남긴 질문과 목적을 넘기고, 그 화면에서 점검·의미계층·질의를 이어 간다. 브라우저 저장소로만 넘긴다.
  const toFlow = () => {
    try {
      const goal = (plan?.purpose ?? purpose).replace(/\s+/g, ' ').trim();
      localStorage.setItem('axioth:flow:handoff', JSON.stringify({ purpose: goal, questions: boardQuestions().map(({ id, question, priority, asks }) => ({ id, question, priority, asks })) }));
      window.location.assign(`/${locale}/make/flow#step-2`);
    } catch { setError(s.failed ?? ''); }
  };
  // 온톨로지는 붙여 넣은 내 초안이 있으면 그것, 없으면 뼈대. 내 초안으로 넘기면 보드가 "질문은 요구하는데 초안에 없는 개념"을 보여 준다.
  const toBoard = () => {
    const role = (name: string, text: string, r: string) => ({ path: name, name, text, role: r });
    const sh = shapes();
    const items = [
      role('questions.json', questionsFile(), 'questions'),
      mineText.trim() ? role('my-ontology.ttl', mineText, 'ontology') : role('skeleton.ttl', turtle(), 'ontology'),
      ...(sh.count ? [role('shapes.ttl', sh.turtle, 'shapes')] : []),
      ...kept.flatMap((q, i) => (tests[q.n]?.query ? [role(`q${i + 1}.rq`, tests[q.n].query, 'query')] : [])),
    ];
    try {
      localStorage.setItem('axioth:board:handoff', JSON.stringify({ at: new Date().toISOString(), purpose: (plan?.purpose ?? purpose).replace(/\s+/g, ' ').trim(), count: kept.length, items }));
      window.location.assign(`/${locale === 'ko' ? 'ko' : locale}/make/board#from-questions`);
    } catch { setError(s.failed ?? ''); }
  };
  // 질문 글에서 볼 것. 보드와 같은 규칙이며 한국어와 영어 질문에서만 본다.
  const wording = useMemo(() => {
    const language = last?.language ?? lang;
    const by = new Map<number, { code: string; detail?: string }[]>();
    if (language !== 'ko' && language !== 'en') return by;
    const asked = questions.filter((q) => q.keep && q.question.trim());
    for (const x of lint(asked.map((q) => ({ id: String(q.n), question: q.question }))) as { id: string; code: string; detail?: string }[]) {
      const n = Number(x.id);
      // 겹치는 질문은 화면의 번호로 가리킨다.
      const detail = x.code === 'nearDuplicate' ? String(asked.findIndex((q) => String(q.n) === x.detail) + 1) : x.detail;
      by.set(n, [...(by.get(n) || []), { code: x.code, detail }]);
    }
    return by;
  }, [questions, last?.language, lang]);

  const save = (name: string, mime: string, text: string) => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([text], { type: mime }));
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  };
  const cell = (v: string) => v.replace(/\|/g, '\\|').replace(/\s+/g, ' ');
  const head = () => [out.s.colNo, out.s.colQuestion, out.s.colType, out.s.colEvidence, out.s.colVerdict, out.s.colImportance, out.s.colRewrite];
  const markdown = () => [
    `# ${out.s.sheetTitle}`, '',
    `- ${out.s.purpose}: ${plan?.purpose ?? purpose}`,
    `- ${basisLine()}`,
    ...(discussion ? [`- ${out.s.sheetPanel}: ${discussion.personas.map((p) => p.role).join(', ')}`] : []), '',
    `## ${out.s.sheetHow}`, '', out.s.sheetHowBody, '',
    `| ${head().join(' | ')} |`, `| ${head().map(() => '---').join(' | ')} |`,
    ...kept.map((q, i) => `| ${i + 1} | ${cell(q.question)}${q.voices ? `<br>${cell(voiceLine(q.voices, out.s))}` : ''} | ${out.types[q.type] || q.type} | ${cell(evidence(q))} |  |  |  |`), '',
    ...(discussion?.issues.length ? [`## ${out.s.issuesTitle}`, '', ...discussion.issues.flatMap((x, i) => [`${i + 1}. ${x.topic}`, ...x.positions.map((p) => `   - ${roleOf(p.persona)}: ${p.view}`)]), ''] : []),
    `## ${out.s.sheetMissing}`, '', ...[1, 2, 3, 4, 5].map((i) => `${i}. ${out.s[`ask${i}`]}`), '',
    ...(designQs.length ? [`## ${out.s.designTitle}`, '', out.s.designNote, '', ...designQs.map((d) => `- ${dq(out, d)}  ${d.answers.map((a) => `${design[d.id] === a ? '[x]' : '[ ]'} ${out.s[`ans_${a}`]}`).join('  ')}`), ''] : []),
    `## ${out.s.sheetSources}`, '', ...(last?.sources ?? []).map((o) => `- ${o.name} (${o.prefix})`), '',
    `> ${out.s.caution}`, '',
  ].join('\n');
  const csv = () => {
    const q = (v: string | number) => `"${String(v).replace(/"/g, '""')}"`;
    const rows = [[out.s.colNo, out.s.colQuestion, out.s.colType, out.s.colRole, out.s.colLayer, out.s.tierHead, out.s.colEvidence, out.s.colTogether, out.s.colPriority, out.s.colVerdict, out.s.colImportance, out.s.colRewrite],
      ...kept.map((x, i) => [i + 1, x.question, out.types[x.type] || x.type, x.role ? out.s[`role_${x.role}`] : '', x.layer ? out.s[`layer_${x.layer}`] : '', out.s[`tier_${x.tier}`], evidence(x), x.togetherCount, x.priority ? out.s[`pr_${x.priority}`] : '', '', '', ''])];
    // 엑셀이 한글을 올바로 읽도록 BOM을 붙인다.
    return '﻿' + rows.map((r) => r.map(q).join(',')).join('\r\n');
  };
  // 인쇄하거나 PDF로 저장할 수 있는 검토지. 워드프로세서에서도 열린다.
  const printable = () => `<!doctype html><html lang="${last?.language ?? lang}"><head><meta charset="utf-8"><title>${esc(out.s.sheetTitle)}</title><style>
body{font:11pt/1.5 system-ui,sans-serif;color:#111;margin:24px;max-width:1000px}h1{font-size:18pt;margin:0 0 8px}h2{font-size:12pt;margin:22px 0 6px}p,li{margin:4px 0}
table{border-collapse:collapse;width:100%;margin-top:8px}th,td{border:1px solid #888;padding:6px 8px;vertical-align:top;text-align:left;font-size:10pt}th{background:#eee}
td.w{width:13%}td.n{width:4%}.small{font-size:9pt;color:#444}@media print{body{margin:0}tr{break-inside:avoid}}
</style></head><body><h1>${esc(out.s.sheetTitle)}</h1><p><b>${esc(out.s.purpose)}:</b> ${esc(plan?.purpose ?? purpose)}</p><p class="small">${esc(basisLine())}</p>
${discussion ? `<p class="small"><b>${esc(out.s.sheetPanel)}:</b> ${esc(discussion.personas.map((p) => p.role).join(', '))}</p>` : ''}
<h2>${esc(out.s.sheetHow)}</h2><p>${esc(out.s.sheetHowBody)}</p>
<table><thead><tr>${head().map((h) => `<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>
${kept.map((q, i) => `<tr><td class="n">${i + 1}</td><td>${esc(q.question)}${q.voices ? `<br><span class="small">${esc(voiceLine(q.voices, out.s))}</span>` : ''}</td><td style="white-space:nowrap">${esc(out.types[q.type] || q.type)}</td><td class="small">${esc(evidence(q))}</td><td class="w"></td><td class="w"></td><td style="width:22%"></td></tr>`).join('\n')}
</tbody></table>${discussion?.issues.length ? `<h2>${esc(out.s.issuesTitle)}</h2><ol>${discussion.issues.map((x) => `<li>${esc(x.topic)}<ul>${x.positions.map((p) => `<li class="small">${esc(roleOf(p.persona))}: ${esc(p.view)}</li>`).join('')}</ul></li>`).join('')}</ol>` : ''}<h2>${esc(out.s.sheetMissing)}</h2><ol>${[1, 2, 3, 4, 5].map((i) => `<li>${esc(out.s[`ask${i}`])}<br><br><br></li>`).join('')}</ol>
${designQs.length ? `<h2>${esc(out.s.designTitle)}</h2><p class="small">${esc(out.s.designNote)}</p><table><tbody>${designQs.map((d) => `<tr><td>${esc(dq(out, d))}</td><td style="white-space:nowrap">${d.answers.map((a) => `${design[d.id] === a ? '&#9746;' : '&#9744;'} ${esc(out.s[`ans_${a}`])}`).join('&nbsp;&nbsp; ')}</td></tr>`).join('')}</tbody></table>` : ''}<h2>${esc(out.s.sheetSources)}</h2><p class="small">${(last?.sources ?? []).map((o) => esc(`${o.name} (${o.prefix})`)).join('; ')}</p><p class="small">${esc(out.s.caution)}</p>
<script>addEventListener('load',()=>setTimeout(()=>print(),200))</script></body></html>`;
  // 남긴 질문에 필요한 클래스와 속성의 뼈대. 기존 온톨로지의 같은 이름 용어를 재사용 후보로 적어 둔다.
  const shapes = () => {
    const ids = new Map<string, ConceptRef>();
    for (const q of kept) for (const c of specific(q)) ids.set(c.id, c);
    // 붙여 넣은 초안에 같은 이름(대소문자·복수형·구분 기호 무시)의 용어가 있으면 그 IRI로 형태를 만든다.
    const draft = new Map((mine?.terms ?? []).flatMap((t) => [[`${t.kind}:${keyOf(t.label)}`, t.iri], [`${t.kind}:${keyOf(t.iri.replace(/^.*[#/]/, ''))}`, t.iri]] as [string, string][]));
    return shaclShapes(designQs, design, (id) => { const c = ids.get(id); return c ? localName(c.label, c.kind) : undefined; }, [`${out.s.sheetTitle} — Axioth Ontology Hub, ${today()}`, `${out.s.purpose}: ${(plan?.purpose ?? purpose).replace(/\s+/g, ' ')}`], (label, kind) => draft.get(`${kind}:${keyOf(label)}`));
  };
  const sparqlFile = () => [`# ${out.s.sheetTitle} — Axioth Ontology Hub, ${today()}`, '',
    ...kept.flatMap((q, i) => { const t = tests[q.n]; return t?.query ? [`# Q${i + 1} ${q.question.replace(/\s+/g, ' ')}`, ...(t.note ? [`# ${t.note}`] : []), t.query, '', '#' + '-'.repeat(40), ''] : []; })].join('\n');
  const turtle = () => {
    const lit = (v: string) => `"${v.replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\s+/g, ' ')}"`;
    const need = new Map<string, { c: ConceptRef; qs: number[] }>();
    kept.forEach((q, i) => specific(q).forEach((c) => { const e = need.get(c.id) || { c, qs: [] }; e.qs.push(i + 1); need.set(c.id, e); }));
    const prefixOf = new Map((last?.sources ?? []).map((o) => [o.slug, o.prefix]));
    const nameOf = (id: string) => { const c = need.get(id)?.c; return c ? localName(c.label, c.kind) : undefined; };
    const ax = axioms(designQs, design, nameOf, new Set([...need.values()].map(({ c }) => localName(c.label, c.kind))));
    const entries = [...need.values()].sort((a, b) => (a.c.kind === b.c.kind ? b.qs.length - a.qs.length : a.c.kind === 'class' ? -1 : 1));
    return [
      `# ${out.s.sheetTitle} — Axioth Ontology Hub, ${today()}`,
      `# ${out.s.purpose}: ${(plan?.purpose ?? purpose).replace(/\s+/g, ' ')}`,
      '#', ...kept.map((q, i) => `# Q${i + 1}${q.priority ? ` [${q.priority}]` : ''}${q.role ? ` (${q.role}${q.layer ? `, ${q.layer}` : ''})` : ''} ${q.question.replace(/\s+/g, ' ')}`), '',
      '@prefix : <https://example.org/my-ontology#> .', '@prefix owl: <http://www.w3.org/2002/07/owl#> .', '@prefix rdf: <http://www.w3.org/1999/02/22-rdf-syntax-ns#> .', '@prefix rdfs: <http://www.w3.org/2000/01/rdf-schema#> .',
      ...(ax.usesBfo ? ['@prefix obo: <http://purl.obolibrary.org/obo/> .  # BFO: BFO_0000002 continuant, BFO_0000003 occurrent'] : []), '',
      ...entries.flatMap(({ c, qs }) => {
        const kinds = ax.types.get(c.id) || [];
        const declared = c.kind === 'class' ? ['owl:Class'] : [...new Set(kinds.length ? kinds : ['rdf:Property'])];
        const more = ax.lines.get(c.id) || [];
        return [
          `# ${c.label}: ${c.count}/${read} — ${c.terms.map((t) => prefixOf.get(t.slug) || t.slug).join(', ')}`,
          `:${localName(c.label, c.kind)} a ${declared.join(', ')} ;`,
          `  rdfs:label ${lit(c.label)} ;`,
          `  rdfs:comment ${lit(qs.map((n) => `Q${n}`).join(', '))} ;`,
          ...more.map((l) => `  ${l} ;`),
          `  rdfs:seeAlso ${c.terms.map((t) => `<${t.iri}>`).join(', ')} .`, '',
        ];
      }),
      ...ax.needClass.flatMap(([n, label]) => [`:${n} a owl:Class ; rdfs:label ${lit(label)} .`]),
      ...(ax.needClass.length ? [''] : []),
      ...ax.extra, ...(ax.extra.length ? [''] : []),
    ].join('\n');
  };
  const record = () => JSON.stringify({
    tool: 'Axioth Ontology Hub — competency question drafter', page: location.origin + location.pathname, exportedAt: new Date().toISOString(),
    purpose: plan?.purpose ?? purpose, searchTerms: plan?.keywords ?? [],
    candidateOntologies: plan?.ontologies.map((o) => ({ slug: o.slug, name: o.name, similarity: o.score ?? null, used: o.picked })) ?? [],
    runs,
    questions: questions.map((q, i) => ({
      no: i + 1, run: q.run + 1, generated: q.orig, edited: q.question !== q.orig ? q.question : null, kept: q.keep, priority: q.priority || null, type: q.type, role: q.role, checkedAgainst: q.layer, coverage: q.tier,
      concepts: q.concepts.map((c) => ({ label: c.label, kind: c.kind, definedBy: c.count, generic: c.generic, terms: c.terms })), ontologiesDefiningAll: q.togetherCount,
      panel: q.voices ? { mergedDrafts: q.voices.from, proposedBy: proposers(q.voices).map(roleOf), supportedBy: q.voices.support.map(roleOf), objections: q.voices.objections.map((x) => ({ by: roleOf(x.persona), reason: x.reason })) } : null,
    })),
    expertPanel: discussion ? {
      note: 'The experts are points of view simulated by a language model, not real people. Each wrote drafts separately; one further model call simulated their review and merged the drafts.',
      experts: discussion.personas, drafts: discussion.drafts.map((d) => ({ by: roleOf(d.persona), questions: d.questions })), notes: discussion.notes.map((n) => ({ by: roleOf(n.persona), says: n.says })),
      openIssues: discussion.issues.map((x) => ({ topic: x.topic, positions: x.positions.map((p) => ({ by: roleOf(p.persona), view: p.view })) })),
    } : null,
    sparqlTests: Object.entries(tests).map(([n, t]) => ({ question: Number(n), ...t, result: testRuns[Number(n)] ? (testRuns[Number(n)].kind === 'error' ? 'error' : passed(testRuns[Number(n)]) ? 'pass' : 'fail') : null })),
    designDecisions: designQs.map((d) => ({ group: d.group, kind: d.kind, about: [d.a, d.b].filter(Boolean), question: dq(sheets.en ?? out, d), answer: design[d.id] ?? null, becomes: design[d.id] ? consequence(d.kind, design[d.id]) : null })),
    typology: 'Keet & Khan, Discerning and Characterising Types of Competency Questions for Ontologies, arXiv:2412.13688',
    note: 'Coverage counts how many of the ontologies used define a concept by name. The link between a question and its concepts was stated by the model and checked only against the list of concepts. Neither is an expert judgement.',
  }, null, 2);

  return (
    <div className="cq">
      {/* 이 화면의 주인공. 목적을 적는 칸을 제목 바로 아래에 크게 두고, 설정과 버튼은 칸 안 아래쪽에 모은다. */}
      <form className="cq-form" aria-label={starters?.title} onSubmit={(e) => { e.preventDefault(); if (!busy) draft(); }}>
        <label className="cq-prompt"><span className="sr-only">{s.purpose}</span>
          <textarea ref={purposeBox} value={purpose} onChange={(e) => setPurpose(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); e.currentTarget.form?.requestSubmit(); } }} maxLength={500} rows={3} placeholder={s.purposePlaceholder} required minLength={10} />
        </label>
        <div className="cq-form-bar">
          <label className="cq-opt">{s.language}
            <select value={lang} onChange={(e) => setLang(e.target.value)}>{Object.entries(sheets).map(([code, v]) => <option key={code} value={code} lang={code}>{v.name}</option>)}</select>
          </label>
          <label className="cq-opt">{s.count}
            <select value={count} onChange={(e) => setCount(Number(e.target.value))}>{[10, 15, 20, 25].map((n) => <option key={n} value={n}>{n}</option>)}</select>
          </label>
          <label className="cq-opt cq-panel-toggle" title={s.panelToggleNote}>
            <input type="checkbox" checked={usePanel} onChange={(e) => setUsePanel(e.target.checked)} disabled={!!busy} />{s.panelToggle}
          </label>
          <span className={`cq-chars${purpose.length > 450 ? ' near' : ''}`} aria-live="polite">{purpose.length}/500</span>
          <button className="btn" type="submit" disabled={!!busy || purpose.trim().length < 10}>{busy ? s[{ plan: 'finding', generate: 'generating', panel: 'panelProposing', drafts: 'panelDrafting', review: 'panelDiscussing' }[busy]] : usePanel && !panelHere ? s.panelPropose : usePanel ? s.panelStart : questions.length && same ? s.regenerate : s.generate}</button>
        </div>
      </form>
      {starters && !questions.length && (
        <div className="cq-starters">
          <span>{starters.label}</span>
          {starters.items.map((x) => (
            <button key={x.title} type="button" className={purpose === x.purpose ? 'on' : undefined} onClick={() => { setPurpose(x.purpose); setLang(locale in sheets ? locale : lang); setError(''); purposeBox.current?.focus(); }}>{x.title}</button>
          ))}
        </div>
      )}
      <p className="small muted cq-privacy">{s.privacy}{(plan || questions.length > 0) && <> <button type="button" className="cq-link" onClick={reset}>{s.reset}</button></>}</p>
      {error && <p className="cq-note" role="alert">{error}</p>}

      {panelHere && (
        <details className="cq-ground cq-panel" open={!discussion || busy === 'drafts' || busy === 'review'}>
          <summary><strong>{s.panelTitle}</strong> <span className="small muted">{panelHere.personas.map((p) => p.role).filter(Boolean).join(' · ')}</span></summary>
          <p className="small muted">{s.panelNote}</p>
          <ol className="cq-personas">
            {panelHere.personas.map((p, i) => (
              <li key={i} className={busy === 'drafts' ? 'working' : undefined}>
                <Avatar id={PANEL_IDS[i]} />
                <input value={p.role} maxLength={80} onChange={(e) => editPersona(i, { role: e.target.value })} aria-label={s.panelRole} placeholder={s.panelRole} disabled={!!busy} />
                <textarea value={p.concerns} maxLength={300} rows={2} onChange={(e) => editPersona(i, { concerns: e.target.value })} aria-label={s.panelConcerns} placeholder={s.panelConcerns} disabled={!!busy} />
                <button type="button" className="cq-link small" onClick={() => editPersona(i, null)} disabled={!!busy || panelHere.personas.length <= PANEL_MIN}>{s.panelRemove}</button>
              </li>
            ))}
          </ol>
          <p className="cq-go">
            <button type="button" className="btn" disabled={!!busy || !picked.length || panelHere.personas.filter((p) => p.role.trim()).length < PANEL_MIN} onClick={() => runPanel()}>{busy === 'drafts' ? s.panelDrafting : busy === 'review' ? s.panelDiscussing : s.panelStart}</button>
            <button type="button" className="btn ghost sm" disabled={!!busy || panelHere.personas.length >= PANEL_MAX} onClick={() => setPanel((x) => x && { ...x, personas: [...x.personas, { id: '', role: '', concerns: '' }] })}>{s.panelAdd}</button>
            <button type="button" className="btn ghost sm" disabled={!!busy || !plan} onClick={() => plan && proposePanel(plan)}>{s.panelRepropose}</button>
            <span className="small muted">{s.panelCost}</span>
          </p>
        </details>
      )}

      {plan && (
        <details className="cq-ground cq-plan">
          <summary><strong>{fill(s.planTitle, { count: picked.length })}</strong> <span className="small muted">{dirty ? s.changed : s.change}</span></summary>
          <p className="small muted">{s.planNote}</p>
          <p className="small muted" lang="en">{s.keywords} {plan.keywords.join(', ')}</p>
          <ul className="cq-sources">
            {plan.ontologies.map((o) => (
              <li key={o.slug} className={o.picked ? undefined : 'off'}>
                <label><input type="checkbox" checked={o.picked} onChange={() => toggle(o.slug)} /><span lang="en">{o.name}</span></label>
                <span className="small muted" lang="en">{o.shared?.length ? o.shared.join(', ') : o.prefix}</span>
                <a className="small" href={`/${locale}/ontologies/${o.slug}`} target="_blank" rel="noopener">{s.open}</a>
              </li>
            ))}
          </ul>
          <div className="cq-add">
            <input type="search" value={find} onChange={(e) => setFind(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); lookFor(); } }} placeholder={s.addPlaceholder} aria-label={s.addPlaceholder} />
            <button type="button" className="btn ghost sm" onClick={lookFor} disabled={find.trim().length < 2}>{s.add}</button>
            {found.map((o) => <button key={o.slug} type="button" className="tag kw" onClick={() => addSource(o)} lang="en">+ {o.name}</button>)}
          </div>
          <details className="cq-ground">
            <summary>{fill(s.groundTitle, { read: picked.length })}</summary>
            <p className="small muted">{s.groundNote}</p>
            {(['class', 'property'] as const).map((kind) => (
              <div key={kind}>
                <h4>{kind === 'class' ? s.groundClasses : s.groundProperties}</h4>
                <div className="tags" lang="en">
                  {concepts.filter((c) => c.kind === kind).slice(0, 60).map((c) => <span key={c.id} className={`tag${c.generic ? ' cand' : ''}`} title={c.generic ? s.genericNote : c.signature || undefined}>{c.label}&nbsp;<span className="mono">{c.count}</span></span>)}
                </div>
              </div>
            ))}
          </details>
          <p className="cq-go">
            <button type="button" className={`btn${dirty ? '' : ' ghost'}`} disabled={!!busy || !picked.length || !same} onClick={() => generate(false)}>{busy === 'generate' ? s.generating : s.regenerateWith}</button>
            <span className="small muted">{s.regenerateNote}</span>
          </p>
        </details>
      )}

      <div ref={results} className="cq-results" aria-live="polite">
        {questions.length > 0 && last && (
          <>
            <div className="cq-bar">
              <h2>{fill(s.resultTitle, { count: questions.length })} {(roles.scoping + roles.validating > 0) && <span className="small muted cq-count">{fill(s.roleCount, roles)}</span>}</h2>
              <label className="cq-check"><input type="checkbox" checked={byEvidence} onChange={(e) => setByEvidence(e.target.checked)} />{s.sortEvidence}</label>
            </div>
            <p className="cq-note">{s.caution}</p>
            <p className="small muted cq-hint">{s.editHint} {s.roleNote}</p>
            <p className="legend cq-legend">
              <span><span className="tag ok">{s.tier_common}</span>{fill(s.tier_common_note, { count: last.wide, read })}</span>
              <span><span className="tag">{s.tier_some}</span>{s.tier_some_note}</span>
              <span><span className="tag cand">{s.tier_none}</span>{s.tier_none_note}</span>
            </p>
            <ul className="rows cq-list">
              {shown.map((q) => {
                const lack = missing(q);
                return (
                  <li key={q.n} className={q.keep ? undefined : 'off'}>
                    <div className="cq-q">
                      <input type="checkbox" checked={q.keep} onChange={(e) => patch(q.n, { keep: e.target.checked })} aria-label={s.keep} />
                      <AutoText value={q.question} onChange={(v) => patch(q.n, { question: v })} label={s.colQuestion} title={s.editHint} />
                    </div>
                    {q.keep && wording.get(q.n)?.length ? (
                      <ul className="cq-lint">{wording.get(q.n)!.map((x) => <li key={x.code}>{fill(s[`lint_${x.code}`] ?? x.code, { detail: x.detail ?? '' })}</li>)}</ul>
                    ) : null}
                    <div className="side">
                      <span className="tag">{types[q.type] || q.type}</span>
                      {q.role && <span className={`tag cq-role ${q.role}`} title={q.layer ? s[`layer_${q.layer}_note`] : undefined}>{s[`role_${q.role}`]}{q.layer ? ` · ${s[`layer_${q.layer}`]}` : ''}</span>}
                      <span className={`tag ${q.tier === 'common' ? 'ok' : q.tier === 'none' ? 'cand' : ''}`}>{s[`tier_${q.tier}`]}</span>
                      <select className="cq-pr" value={q.priority} onChange={(e) => patch(q.n, { priority: e.target.value as Question['priority'] })} aria-label={s.colPriority}>
                        <option value="">{s.pr_none}</option>
                        {PRIORITIES.map((p) => <option key={p} value={p}>{s[`pr_${p}`]}</option>)}
                      </select>
                    </div>
                    <div className="cq-evs">
                      {q.voices && discussion && (
                        <p className="small cq-ev cq-voices">
                          <span className="cq-ev-label">{s.voiceFrom}</span>
                          {q.voices.from.length ? proposers(q.voices).map((id) => <span key={id} className="tag cq-who"><Avatar id={id} size={16} />{roleOf(id)}</span>) : <span className="tag cand">{s.voiceModerator}</span>}
                          {q.voices.support.filter((id) => !proposers(q.voices!).includes(id)).length > 0 && <>
                            <span className="cq-ev-label">{s.voiceSupport}</span>
                            {q.voices.support.filter((id) => !proposers(q.voices!).includes(id)).map((id) => <span key={id} className="tag cq-who"><Avatar id={id} size={16} />{roleOf(id)}</span>)}
                          </>}
                          {q.voices.objections.map((o) => <span key={o.persona} className="cq-objection"><span className="cq-ev-label">{s.voiceObject}</span><span className="tag cand cq-who"><Avatar id={o.persona} size={16} />{roleOf(o.persona)}</span> {o.reason}</span>)}
                        </p>
                      )}
                      {q.concepts.length > 0 && (
                        <p className="small muted cq-ev">
                          <span className="cq-ev-label">{s.conceptsLabel}</span>
                          {q.concepts.map((c) => <span key={c.id} className={`tag${c.generic ? ' cand' : ''}`} lang="en" title={c.generic ? s.genericNote : c.signature || undefined}>{c.label}&nbsp;<span className="mono">{c.count}/{read}</span></span>)}
                        </p>
                      )}
                      {q.together.length > 0 && (
                        <p className="small muted cq-ev text">{fill(s.together, { count: q.togetherCount })}{' '}
                          {q.together.map((o, i) => <span key={o.slug} lang="en">{i > 0 && ', '}<a href={`/${locale}/ontologies/${o.slug}`}>{o.name}</a></span>)}
                        </p>
                      )}
                      {(q.standards.length > 0 || q.mostReused) && (
                        <p className="small muted cq-ev text">
                          {q.standards.length > 0 && <span>{s.inStandard} {q.standards.map((o, i) => <span key={o.slug} lang="en">{i > 0 && ', '}<a href={`/${locale}/ontologies/${o.slug}`}>{o.name}</a> ({o.standard})</span>)}. </span>}
                          {q.mostReused && <span>{fill(s.reused, { count: q.mostReused.reusedBy })} <a href={`/${locale}/ontologies/${q.mostReused.slug}`} lang="en">{q.mostReused.name}</a></span>}
                        </p>
                      )}
                      {mine && specific(q).length > 0 && (
                        <p className={`small cq-ev text ${lack.length ? 'cq-lack' : 'cq-have'}`}>
                          {lack.length ? <>{fill(s.mineLack, { have: specific(q).length - lack.length, total: specific(q).length })} <span lang="en">{lack.map((c) => c.label).join(', ')}</span></> : s.mineHave}
                        </p>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
            <div className="cq-more">
              <label className="small muted">{s.moreType}
                <select value={focus} onChange={(e) => setFocus(e.target.value)}><option value="">{s.moreAny}</option>{Object.entries(types).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
              </label>
              <button type="button" className="btn ghost" disabled={!!busy || !plan || !picked.length} onClick={() => generate(true)}>{busy === 'generate' ? s.generating : s.more}</button>
              <span className="small muted">{s.moreNote}</span>
            </div>

            {/* 다음: 질문을 고른 직후가 가장 가고 싶은 때다. 아래의 단계들은 필요할 때 펴서 쓴다. */}
            <div className="make-next">
              <strong>{fill(s.kept, { count: kept.length, total: questions.length })}</strong>
              <button type="button" className="btn" disabled={!kept.length} onClick={toFlow} title={s.toFlowNote}>{s.toFlow} <span aria-hidden="true">→</span></button>
              <button type="button" className="btn ghost" disabled={!kept.length} onClick={toBoard} title={s.toBoardNote}>{s.toBoard}</button>
            </div>

            {discussion && (
              <details className="cq-stage cq-discussion">
                <summary><h2>{s.discussionTitle} <span className="cq-stage-meta">{discussion.personas.map((p) => p.role).join(' · ')}</span></h2></summary>
                <p className="small muted">{s.discussionNote}</p>
                {discussion.notes.length > 0 && (
                  <ul className="cq-notes" lang={last.language}>
                    {discussion.notes.map((x, i) => <li key={i}><Avatar id={x.persona} /><div><strong>{roleOf(x.persona)}</strong><p>{x.says}</p></div></li>)}
                  </ul>
                )}
                {discussion.issues.length > 0 && (
                  <div className="cq-ask cq-issues">
                    <h3>{out.s.issuesTitle}</h3>
                    <p className="small muted">{s.issuesNote}</p>
                    <ol lang={last.language}>
                      {discussion.issues.map((x, i) => <li key={i}><strong>{x.topic}</strong><ul>{x.positions.map((p, k) => <li key={k} className="small"><span className="cq-who"><Avatar id={p.persona} size={18} />{roleOf(p.persona)}</span> {p.view}</li>)}</ul></li>)}
                    </ol>
                  </div>
                )}
                <details className="cq-ground">
                  <summary>{fill(s.draftsTitle, { count: discussion.drafts.reduce((n, d) => n + d.questions.length, 0) })}</summary>
                  {discussion.drafts.map((d) => (
                    <div key={d.persona} className="cq-draft">
                      <h4 className="cq-who"><Avatar id={d.persona} size={20} />{roleOf(d.persona)}</h4>
                      <ol lang={last.language}>{d.questions.map((q, i) => <li key={i}>{q.question}{q.why && <span className="small muted"> — {q.why}</span>}</li>)}</ol>
                    </div>
                  ))}
                </details>
              </details>
            )}

            {(() => {
              const cov = coverage(kept);
              if (!cov.rows.length) return null;
              const nameOf = (slug: string) => last.sources.find((o) => o.slug === slug)?.name ?? plan?.ontologies.find((o) => o.slug === slug)?.name ?? slug;
              return (
                <details className="cq-stage cq-rank">
                  <summary><h2>{s.rankTitle} <span className="cq-stage-meta">{fill(s.rankMeta, { count: kept.length })}</span></h2></summary>
                  <p className="small muted">{s.rankNote}</p>
                  <p className="cq-rank-combo">{fill(s.rankCombo, { have: cov.comboCovered, total: cov.total })}{' '}
                    {cov.combo.map((x, i) => <span key={x.slug}>{i > 0 && ' + '}<a href={`/${locale}/ontologies/${x.slug}`} target="_blank" rel="noopener" lang="en">{nameOf(x.slug)}</a> <span className="small muted">(+{x.gain})</span></span>)}
                  </p>
                  <div className="table-scroll">
                    <table>
                      <thead><tr><th>{s.rankOntology}</th><th>{s.rankFull}</th><th>{s.rankSome}</th><th>{s.rankConcepts}</th></tr></thead>
                      <tbody>
                        {cov.rows.slice(0, 12).map((r) => (
                          <tr key={r.slug}>
                            <td><a href={`/${locale}/ontologies/${r.slug}`} target="_blank" rel="noopener" lang="en">{nameOf(r.slug)}</a></td>
                            <td className="mono">{r.full}</td><td className="mono">{r.some}</td>
                            <td><span className="bar" style={{ width: 80 }}><i style={{ width: `${(r.concepts / Math.max(1, cov.total)) * 100}%` }} /></span> <span className="mono">{r.concepts}/{cov.total}</span></td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </details>
              );
            })()}

            {designQs.length > 0 && (
              <details className="cq-stage cq-design">
                <summary><h2>{s.designTitle} <span className="cq-stage-meta">{fill(s.designCount, { count: answered, total: designQs.length })}</span> <span className="tag">{s.optional}</span></h2></summary>
                <p className="small muted">{s.designNote}</p>
                {GROUPS.map((g) => {
                  // 상위 범주와 메타속성은 같은 클래스들에 대한 두 결정이므로 클래스마다 한 줄에 함께 묻는다.
                  if (g === 'metaproperty') return null;
                  if (g === 'foundational') {
                    const rows = designQs.filter((d) => d.kind === 'occurrent').map((o) => ({ o, r: designQs.find((d) => d.kind === 'rigid' && d.id.slice(6) === o.id.slice(10)) }));
                    if (!rows.length) return null;
                    const both = rows.flatMap(({ o, r }) => (r ? [o, r] : [o]));
                    const cell = (d: (typeof designQs)[number], head: string) => (
                      <div className="cq-dcell" title={dq(cur, d)}>
                        <span className="cq-dc-label">{head}</span>
                        {answerOf(d)}
                      </div>
                    );
                    return (
                      <details key={g} className="cq-dgroup" open>
                        <summary><strong>{s.dg_class}</strong> <span className="small muted">{fill(s.designCount, { count: both.filter((d) => design[d.id]).length, total: both.length })}</span></summary>
                        <p className="small muted">{s.dg_class_note}</p>
                        <ul className="cq-dlist cq-dclass">
                          <li className="cq-dhead" aria-hidden="true">
                            <span />
                            <span><strong>{s.dc_occurrent}</strong><br /><span className="small muted">{s.dc_occurrent_hint}</span></span>
                            <span><strong>{s.dc_rigid}</strong><br /><span className="small muted">{s.dc_rigid_hint}</span></span>
                          </li>
                          {rows.map(({ o, r }) => (
                            <li key={o.id}>
                              <strong className="cq-dname" lang="en">{o.a}</strong>
                              {cell(o, s.dc_occurrent)}
                              {r ? cell(r, s.dc_rigid) : <span />}
                            </li>
                          ))}
                        </ul>
                      </details>
                    );
                  }
                  const list = designQs.filter((d) => d.group === g);
                  if (!list.length) return null;
                  return (
                    <details key={g} className="cq-dgroup" open={g === GROUPS.find((x) => designQs.some((d) => d.group === x))}>
                      <summary><strong>{cur.s[`dg_${g}`]}</strong> <span className="small muted">{fill(s.designCount, { count: list.filter((d) => design[d.id]).length, total: list.length })}</span></summary>
                      <p className="small muted">{s[`dg_${g}_note`]}</p>
                      <ul className="cq-dlist">
                        {list.map((d) => {
                          return (
                            <li key={d.id}>
                              <span className="cq-dq">{dq(cur, d)}</span>
                              {answerOf(d)}
                            </li>
                          );
                        })}
                      </ul>
                    </details>
                  );
                })}
              </details>
            )}

            <details className="cq-stage cq-verify">
              <summary><h2>{s.mineTitle} <span className="tag">{s.optional}</span></h2></summary>
              <p className="small muted">{s.mineNote}</p>
              <textarea rows={6} spellCheck={false} value={mineText} placeholder={s.minePlaceholder} onChange={(e) => { setMineText(e.target.value); readMine(e.target.value); setTestRuns({}); setShacl(null); }} aria-label={s.mineTitle} />
              {mine && <p className="small muted">{fill(s.mineRead, { count: mine.count })}</p>}
              {mineError && <p className="small cq-lack">{mineError}</p>}
              <p className="small muted">{mine?.terms.length ? fill(s.vocabDraft, { count: mine.terms.length }) : s.vocabSkeleton} {s.testsNote}</p>
              <div className="cq-run">
                <button type="button" className="btn ghost" disabled={!!checking || !!busy || !plan || !questions.some(testable)} onClick={makeTests}>{checking === 'make' ? s.testsMaking : s.testsMake}</button>
                <button type="button" className="btn" disabled={!!checking || !Object.values(tests).some((t) => t.query) || !mineText.trim()} onClick={runTests}>{checking === 'run' ? s.testsRunning : s.testsRun}</button>
                <button type="button" className="btn" disabled={!!checking || !shapes().count || !mineText.trim()} onClick={runShacl}>{checking === 'shacl' ? s.testsRunning : s.shaclRun}</button>
                <label className="cq-reason"><input type="checkbox" checked={reason} onChange={(e) => { setReason(e.target.checked); setTestRuns({}); setInferred(null); }} /> {s.reasonToggle}</label>
              </div>
              {inferred !== null && <p className="small muted">{fill(s.reasonAdded, { count: inferred })}</p>}
              {(() => { const e = testRuns[-1]; return e?.kind === 'error' ? <p className="small cq-lack">{e.message}</p> : null; })()}
              {Object.keys(tests).length > 0 && (() => {
                const listed = kept.filter((q) => tests[q.n]);
                const ran = listed.filter((q) => testRuns[q.n]);
                const ok = ran.filter((q) => passed(testRuns[q.n])).length;
                return (
                  <>
                    {ran.length > 0 && <p className="cq-sum"><strong>{fill(s.testsSummary, { pass: ok, total: ran.length })}</strong></p>}
                    <ul className="cq-tests">
                      {listed.map((q) => {
                        const t = tests[q.n], r = testRuns[q.n];
                        const state = !t.query ? 'none' : !r ? '' : r.kind === 'error' ? 'error' : passed(r) ? 'pass' : 'fail';
                        return (
                          <li key={q.n}>
                            <div className="cq-test-head">
                              <span className="cq-test-q">Q{kept.indexOf(q) + 1}. {q.question}</span>
                              {state && <span className={`tag cq-res ${state}`}>{s[`res_${state}`]}</span>}
                            </div>
                            {t.note && <p className="small muted" lang="en">{t.note}</p>}
                            {t.query && (
                              <details>
                                <summary className="small">{s.testEdit}</summary>
                                <textarea className="mono" spellCheck={false} rows={Math.min(14, t.query.split('\n').length + 1)} value={t.query} onChange={(e) => { setTests((x) => ({ ...x, [q.n]: { ...t, query: e.target.value } })); setTestRuns((x) => { const y = { ...x }; delete y[q.n]; return y; }); }} aria-label="SPARQL" />
                              </details>
                            )}
                            {r && r.kind === 'error' && <p className="small cq-lack mono">{r.message}</p>}
                            {r && r.kind === 'ask' && <p className="small muted mono">ASK → {String(r.value)}</p>}
                            {r && r.kind === 'select' && r.total > 0 && (
                              <div className="cq-rows"><table><thead><tr>{r.vars.map((v) => <th key={v}>?{v}</th>)}</tr></thead><tbody>{r.rows.map((row, i) => <tr key={i}>{r.vars.map((v) => <td key={v}>{(row[v] ?? '').split(NS).join(':')}</td>)}</tr>)}</tbody></table>{r.total > r.rows.length && <p className="small muted">{fill(s.rowsMore, { count: r.total })}</p>}</div>
                            )}
                          </li>
                        );
                      })}
                    </ul>
                  </>
                );
              })()}
              {shacl && !('error' in shacl) && shacl.applied < shacl.shapes && (
                <p className="small cq-lack">{shacl.applied === 0 ? s.shaclNoneApplied : fill(s.shaclApplied, { applied: shacl.applied, total: shacl.shapes })} {s.shaclUnmatched} <span className="mono">{shacl.unmatched.slice(0, 8).map((i) => i.replace(NS, ':')).join(', ')}</span></p>
              )}
              {shacl && ('error' in shacl ? <p className="small cq-lack">{shacl.error}</p> : shacl.applied === 0 ? null : shacl.conforms ? <p className="cq-sum cq-have"><strong>{s.shaclConforms}</strong></p> : (
                <div className="cq-shacl">
                  <p className="cq-sum cq-lack"><strong>{fill(s.shaclViolations, { count: shacl.results.length })}</strong></p>
                  <ul>{shacl.results.map((v, i) => <li key={i} className="small"><span className="mono">{v.focus.replace(NS, ':')}</span>{v.path && <> · <span className="mono">{v.path.replace(NS, ':')}</span></>} — {v.message || v.component}{v.value && <> (<span className="mono">{v.value.replace(NS, ':')}</span>)</>}</li>)}</ul>
                </div>
              ))}
              {!shapes().count && <p className="small muted">{s.shaclNone}</p>}
            </details>

            <section ref={exportBox} id="cq-export" className="cq-stage cq-export-stage">
              <h2>{s.exportTitle} <span className="cq-stage-meta">{fill(s.kept, { count: kept.length, total: questions.length })}</span></h2>
              <p className="small muted">{s.exportNote}</p>
              <div className="cq-export">
              <button type="button" className="btn" disabled={!kept.length} onClick={() => window.open(URL.createObjectURL(new Blob([printable()], { type: 'text/html;charset=utf-8' })), '_blank')}>{s.exportPrint}</button>
              <button type="button" className="btn ghost" disabled={!kept.length} onClick={() => save('questions.json', 'application/json', questionsFile())}>{s.exportQuestions}</button>
                <details className="cq-formats">
                  <summary className="btn ghost">{s.moreFormats}</summary>
                  <div>
                  <button type="button" className="btn ghost" disabled={!kept.length} onClick={() => save('competency-questions-review.md', 'text/markdown;charset=utf-8', markdown())}>Markdown</button>
                  <button type="button" className="btn ghost" disabled={!kept.length} onClick={() => save('competency-questions.csv', 'text/csv;charset=utf-8', csv())}>CSV</button>
                  <button type="button" className="btn ghost" disabled={!kept.length} onClick={() => save('competency-questions-skeleton.ttl', 'text/turtle;charset=utf-8', turtle())}>{s.exportTurtle}</button>
                  <button type="button" className="btn ghost" disabled={!shapes().count} onClick={() => save('competency-questions-shapes.ttl', 'text/turtle;charset=utf-8', shapes().turtle)}>{s.exportShacl}</button>
                  <button type="button" className="btn ghost" disabled={!Object.values(tests).some((t) => t.query)} onClick={() => save('competency-questions-tests.rq', 'application/sparql-query;charset=utf-8', sparqlFile())}>{s.exportTests}</button>
                  <button type="button" className="btn ghost" disabled={!Object.values(tests).some((t) => t.query)} title={s.exportCiNote} onClick={() => save('competency-questions.yml', 'text/yaml;charset=utf-8', ciWorkflow(today()))}>{s.exportCi}</button>
                  <button type="button" className="btn ghost" onClick={() => save('competency-questions-record.json', 'application/json', record())}>{s.exportRecord}</button>
                  </div>
                </details>
              </div>
              <div className="cq-ask">
                <h3>{out.s.sheetMissing}</h3>
                <p className="small muted">{s.askNote}</p>
                <ol lang={last.language}>{[1, 2, 3, 4, 5].map((i) => <li key={i}>{out.s[`ask${i}`]}</li>)}</ol>
              </div>
            </section>
          </>
        )}
      </div>
      {hasResults && (
        <div className={`cq-dock${dock ? ' on' : ''}`} aria-hidden={!dock}>
          <span className="cq-dock-count">{fill(s.kept, { count: kept.length, total: questions.length })}</span>
          <button type="button" className="btn" tabIndex={dock ? 0 : -1} disabled={!kept.length} onClick={() => {
            const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
            exportBox.current?.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
          }}>
            <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d="M8 1.5v8.5m-3.5-3.5L8 10l3.5-3.5M2 10.5v2.5a1.5 1.5 0 0 0 1.5 1.5h9a1.5 1.5 0 0 0 1.5-1.5v-2.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
            {s.dockExport}
          </button>
        </div>
      )}
      {!questions.length && children}
    </div>
  );
}
