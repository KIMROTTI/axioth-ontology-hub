'use client';
import { createContext, Fragment, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { WALK_LITERAL_DY, WALK_POS, WALKS, type Walk } from '../../content/walks';
import { changedLines, filesAt, infer, isLiteral, parseTurtle, runQuery, short, tkey, tokens, TYPE, validate, type FileId, type QueryResult, type Report, type T3 } from '@/lib/walk';

type Lang = 'ko' | 'en';
const UI = {
  ko: {
    step: '따라 쓰기', prev: '이전 단계', next: '다음 단계', start: '시작 상태', panel: '따라 쓰는 코드와 결과',
    result: '이 파일을 읽은 결과', empty: '아직 트리플이 없습니다.', triples: '트리플 {n}개', inferred: '추론 {n}개',
    same: '그래프는 달라지지 않았습니다.', carried: '시작할 때의 파일입니다.', blank: '빈 파일에서 시작합니다.', typing: '적는 중…',
    noCode: '코드는 그대로', rows: '질의 결과', noRows: '일치하는 것이 없습니다.', legend: '파랑: 이번 단계에서 생긴 것 · 점선: 추론',
    hide: '접기', show: '코드와 결과 펼치기', show1: '여기까지 보기',
    yes: '참 (true)', no: '거짓 (false)',
    check: '형태 검사 보고', pass: '모두 통과했습니다 (sh:conforms true).', fail: '위반 {n}건',
  },
  en: {
    step: 'Code along', prev: 'Previous step', next: 'Next step', start: 'Starting state', panel: 'Code and its result',
    result: 'What this file says', empty: 'No triples yet.', triples: '{n} triples', inferred: '{n} inferred',
    same: 'The graph did not change.', carried: 'The file at the start.', blank: 'Starting from an empty file.', typing: 'Writing…',
    noCode: 'Code unchanged', rows: 'Query results', noRows: 'Nothing matches.', legend: 'Blue: new in this step · Dashed: inferred',
    hide: 'Collapse', show: 'Show code and result', show1: 'Show this state',
    yes: 'true', no: 'false',
    check: 'Validation report', pass: 'Everything conforms (sh:conforms true).', fail: '{n} violations',
  },
};
const FILE_NAME: Record<FileId, string> = { data: 'data.ttl', shapes: 'shapes.ttl', query: 'query.rq' };
const inline = (s: string) => s.split('`').map((part, i) => (i % 2 ? <code key={i}>{part}</code> : <Fragment key={i}>{part}</Fragment>));

/** 한 단계가 끝난 뒤의 상태. 인덱스 0이 시작 상태(-1)다. */
type State = {
  files: Record<FileId, string>; file: FileId; changed: number[]; marked: number[];
  triples: T3[]; inferred: T3[]; fresh: Set<string>; freshNodes: Set<string>; query: QueryResult | null; report: Report | null; error?: string;
};
function buildStates(walk: Walk): State[] {
  const out: State[] = [];
  for (let i = -1; i < walk.steps.length; i++) {
    const step = walk.steps[i], prev = out[out.length - 1];
    const files = filesAt(walk, i);
    const file: FileId = step?.file ?? 'data';
    const parsed = parseTurtle(files.data);
    const inferred = infer(parsed.triples, step?.infer ?? []);
    const before = new Set(prev ? [...prev.triples, ...prev.inferred].map(tkey) : []);
    const nodesBefore = new Set(prev ? [...prev.triples, ...prev.inferred].flatMap(([s, , o]) => [s, o]) : []);
    const all = [...parsed.triples, ...inferred];
    const lines = files[file].split('\n');
    out.push({
      files, file, triples: parsed.triples, inferred, error: parsed.error,
      changed: prev ? changedLines(prev.files[file], files[file]) : [],
      marked: (step?.mark ?? []).length ? lines.flatMap((l, n) => (step!.mark!.some((m) => l.includes(m)) ? [n] : [])) : [],
      fresh: new Set(prev ? all.map(tkey).filter((k) => !before.has(k)) : []),
      freshNodes: new Set(prev ? all.flatMap(([s, , o]) => [s, o]).filter((n) => !nodesBefore.has(n)) : []),
      query: files.query ? runQuery(files.query, all) : null,
      report: validate(files.shapes, parsed.triples),
    });
  }
  return out;
}

type Ctx = { walk: Walk; lang: Lang; active: number; states: State[]; go: (i: number) => void };
const WalkCtx = createContext<Ctx | null>(null);

/* ---------- 그래프: 그 시점의 트리플을 고정된 자리에 그린다 ---------- */
const textWidth = (s: string) => [...s].reduce((w, ch) => w + (ch.charCodeAt(0) > 0x2e7f ? 11.5 : 6.7), 0);
/** 점의 자리. 아는 점은 정해 둔 자리에, 리터럴은 주어 아래에, 나머지는 빈 칸에 차례로 둔다. */
function layout(triples: T3[], fixedPos: Record<string, [number, number]>): Map<string, [number, number]> {
  const pos = new Map<string, [number, number]>();
  let spare = 0;
  const place = (id: string, from?: string) => {
    if (pos.has(id)) return;
    const fixed = fixedPos[short(id)];
    if (fixed) pos.set(id, fixed);
    else if (isLiteral(id) && from && pos.has(from)) pos.set(id, [pos.get(from)![0], pos.get(from)![1] + WALK_LITERAL_DY]);
    else pos.set(id, [300 + (spare % 2) * 90, 250 + Math.floor(spare++ / 2) * 44]);
  };
  for (const [s] of triples) place(s);
  for (const [s, , o] of triples) place(o, s);
  return pos;
}
/** 그래프에 그릴 트리플. quiet 인 수업에서는 속성에 대한 선언(주어가 서술어로 쓰이는 것)을 빼서 데이터만 남긴다. */
function drawn<X extends T3>(triples: X[], walk: Walk): X[] {
  if (!walk.quiet) return triples;
  const preds = new Set(triples.map((t) => t[1]));
  return triples.filter((t) => !preds.has(t[0]));
}
/** 한 수업의 모든 단계에 나오는 점을 담는 세로 범위. 단계마다 같은 범위를 써서 그림이 흔들리지 않게 한다. */
function viewBox(states: State[], walk: Walk): string {
  const ys = states.flatMap((s) => [...layout(drawn([...s.triples, ...s.inferred], walk), walk.pos ?? WALK_POS).values()].map(([, y]) => y));
  if (!ys.length) return '0 0 440 330';
  const top = Math.max(0, Math.min(...ys) - 26), bottom = Math.max(...ys) + 26;
  return `0 ${top} 440 ${Math.max(120, bottom - top)}`;
}
function Graph({ state, lang, view, walk }: { state: State; lang: Lang; view: string; walk: Walk }) {
  const u = UI[lang];
  const keep = new Set(drawn([...state.triples, ...state.inferred], walk).map(tkey));
  const all = [...state.triples.map((t) => ({ t, inf: false })), ...state.inferred.map((t) => ({ t, inf: true }))].filter((x) => keep.has(tkey(x.t)));
  const classes = new Set<string>(), props = new Set<string>();
  for (const { t: [s, p, o] } of all) {
    if (p === TYPE) classes.add(o);
    if (p.endsWith('#subClassOf')) { classes.add(s); classes.add(o); }
    if (p.endsWith('#domain') || p.endsWith('#range')) { props.add(s); classes.add(o); }
  }
  const pos = layout(all.map((x) => x.t), walk.pos ?? WALK_POS);
  const pts = [...pos.values()];
  const center: [number, number] = pts.length ? [pts.reduce((n, q) => n + q[0], 0) / pts.length, pts.reduce((n, q) => n + q[1], 0) / pts.length] : [220, 165];
  const size = (id: string): [number, number] => [Math.max(46, textWidth(short(id)) + 20) / 2, 13];
  const matched = new Set(state.query?.rows.flatMap((r) => Object.values(r)) ?? []);
  const failed = new Set(state.report?.results.flatMap((r) => [r.focus, ...(r.value ? [r.value] : [])]) ?? []);

  const edge = ({ t, inf }: { t: T3; inf: boolean }) => {
    const [s, p, o] = t, a = pos.get(s)!, b = pos.get(o)!;
    const dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy) || 1;
    // 다른 점을 가로지르는 화살표는 크게 휘어서 피한다.
    const blocked = [...pos].some(([id, c]) => {
      if (id === s || id === o) return false;
      const k = ((c[0] - a[0]) * dx + (c[1] - a[1]) * dy) / (len * len);
      return k > 0.1 && k < 0.9 && Math.hypot(a[0] + k * dx - c[0], a[1] + k * dy - c[1]) < 26;
    });
    // 휘는 방향은 그림의 가운데 쪽으로 잡아 화살표가 그림 밖으로 나가지 않게 한다.
    const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2, nx = -dy / len, ny = dx / len;
    const side = Math.hypot(mx + nx - center[0], my + ny - center[1]) <= Math.hypot(mx - nx - center[0], my - ny - center[1]) ? 1 : -1;
    const bend = (blocked ? 58 : inf ? 20 : 0) * side;
    const cx = mx + nx * bend * 2, cy = my + ny * bend * 2;
    const ex = b[0] - cx, ey = b[1] - cy, el = Math.hypot(ex, ey) || 1, [hw, hh] = size(o);
    const out = Math.min(hw / Math.abs(ex / el || 1e-9), hh / Math.abs(ey / el || 1e-9)) + 3;
    const x2 = b[0] - (ex / el) * out, y2 = b[1] - (ey / el) * out;
    // 추론 화살표의 이름표는 조금 앞쪽에 두어, 같은 두 점을 잇는 적어 둔 화살표의 이름표와 겹치지 않게 한다.
    const k = inf ? 0.32 : 0.5;
    const lx = (1 - k) ** 2 * a[0] + 2 * (1 - k) * k * cx + k * k * x2, ly = (1 - k) ** 2 * a[1] + 2 * (1 - k) * k * cy + k * k * y2;
    const fresh = state.fresh.has(tkey(t)), hot = fresh || inf;
    return (
      <g key={(inf ? 'i ' : 's ') + tkey(t)} className={fresh ? 'wk-fresh' : undefined} opacity={inf && !fresh ? 0.75 : 1}>
        <path d={`M${a[0]} ${a[1]} Q${cx} ${cy} ${x2} ${y2}`} fill="none" stroke={hot ? 'var(--accent)' : 'var(--fg-3)'} strokeWidth={fresh ? 2 : 1.4} strokeDasharray={inf ? '5 4' : undefined} markerEnd={`url(#wk-${hot ? 'a' : 'n'})`} />
        <text x={lx} y={ly + 4} textAnchor="middle" fontSize={10.5} fill={hot ? 'var(--accent)' : 'var(--fg-2)'} style={{ paintOrder: 'stroke', stroke: 'var(--bg-2)', strokeWidth: 5, strokeLinejoin: 'round' }}>{short(p, true)}</text>
      </g>
    );
  };
  const label = all.map(({ t: [s, p, o], inf }) => `${short(s)} ${short(p, true)} ${short(o)}${inf ? ` (${u.inferred.replace('{n}', '').trim()})` : ''}`).join('; ');
  return (
    <svg className="wk-graph" viewBox={view} role="img" aria-label={label || u.empty}>
      <defs>
        <marker id="wk-n" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L10 5L0 10z" fill="var(--fg-3)" /></marker>
        <marker id="wk-a" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M0 0L10 5L0 10z" fill="var(--accent)" /></marker>
      </defs>
      {all.length === 0 && <text x={220} y={Number(view.split(' ')[1]) + Number(view.split(' ')[3]) / 2 + 4} textAnchor="middle" fontSize={13} fill="var(--fg-3)" style={{ fontFamily: 'var(--sans)' }}>{u.empty}</text>}
      {all.map(edge)}
      {[...pos].map(([id, [x, y]]) => {
        const [hw, hh] = size(id), lit = isLiteral(id), cls = classes.has(id), bad = failed.has(id), fresh = state.freshNodes.has(id) && !bad, hit = matched.has(id) && !bad;
        return (
          <g key={id} className={fresh ? 'wk-fresh' : undefined}>
            {(fresh || hit || bad) && <rect x={x - hw - 4} y={y - hh - 4} width={hw * 2 + 8} height={hh * 2 + 8} rx={lit ? 7 : cls ? 9 : hh + 4} fill={bad ? 'var(--warn-soft)' : hit ? 'var(--accent-soft)' : 'none'} stroke={bad ? 'var(--warn)' : 'var(--accent)'} strokeWidth={1.5} />}
            <rect x={x - hw} y={y - hh} width={hw * 2} height={hh * 2} rx={lit ? 3 : cls ? 5 : hh} fill={lit ? 'var(--bg-3)' : cls ? 'var(--fg)' : 'var(--bg)'} stroke={lit ? 'var(--border-2)' : 'var(--fg)'} strokeWidth={1.4} strokeDasharray={props.has(id) ? '3 3' : undefined} />
            <text x={x} y={y + 4} textAnchor="middle" fontSize={11} fill={cls ? 'var(--bg)' : 'var(--fg)'}>{short(id)}</text>
          </g>
        );
      })}
    </svg>
  );
}

/* ---------- 코드: 달라진 줄은 한 글자씩 적히는 것처럼 보여 준다 ---------- */
function Code({ text, changed, marked, typed }: { text: string; changed: number[]; marked: number[]; typed: number | null }) {
  const box = useRef<HTMLPreElement>(null), focus = useRef<HTMLSpanElement>(null);
  const lines = text ? text.split('\n') : [];
  // 달라진 줄을 차례로 typed 글자만큼 드러낸다. 커서는 아직 다 적지 못한 첫 줄에 있고, 그 뒤의 줄은 아직 없다.
  let left = typed ?? 0, caret = -1;
  const shown = lines.map((line, n) => {
    if (typed === null || !changed.includes(n)) return line;
    if (caret >= 0) return null;
    const take = Math.min(line.length, left);
    left -= take;
    if (take < line.length) caret = n;
    return line.slice(0, take);
  });
  const target = typed === null ? (changed.length ? changed[changed.length - 1] : marked[0] ?? -1) : caret;
  useEffect(() => {
    const b = box.current, f = focus.current;
    if (b && f) b.scrollTop = Math.max(0, f.offsetTop - b.clientHeight * 0.6);
    else if (b && target < 0) b.scrollTop = 0;
  }, [target, text, typed === null]);
  return (
    <pre className="wk-code" ref={box} tabIndex={0}>
      <code>
        {shown.map((line, n) => line !== null && (
          <span key={n} ref={n === target ? focus : undefined} className={`wk-line${changed.includes(n) ? ' new' : ''}${marked.includes(n) ? ' mark' : ''}`}>
            <i aria-hidden="true">{n + 1}</i>
            <span>{tokens(line).map((tk, k) => (tk.cls ? <b key={k} className={`tk-${tk.cls}`}>{tk.text}</b> : <Fragment key={k}>{tk.text}</Fragment>))}{typed !== null && n === caret && <em className="wk-caret" />}</span>
          </span>
        ))}
      </code>
    </pre>
  );
}

/** 현재 단계를 가르는 기준선의 높이. 좁은 화면에서는 패널이 아래를 덮으므로 위쪽에 둔다. */
const midline = () => window.innerHeight * (window.matchMedia('(max-width: 980px)').matches ? 0.3 : 0.5);

/* ---------- 틀: 본문 왼쪽, 오른쪽에 붙어 따라오는 패널 ---------- */
export function CodeAlong({ slug, lang, children }: { slug: string; lang: Lang; children: ReactNode }) {
  const u = UI[lang];
  const walk = WALKS[lang][slug];
  const states = useMemo(() => buildStates(walk), [walk]);
  const view = useMemo(() => viewBox(states, walk), [states, walk]);
  const total = walk.steps.length;
  const [st, setSt] = useState<{ active: number; typed: number | null }>({ active: -1, typed: null });
  const [tab, setTab] = useState<{ at: number; file: FileId } | null>(null);
  const [open, setOpen] = useState(true);
  const body = useRef<HTMLDivElement>(null), fromScroll = useRef(-1), activeRef = useRef(-1), hold = useRef(0);

  const chars = useCallback((i: number) => { const s = states[i + 1]; const lines = s.files[s.file].split('\n'); return s.changed.reduce((n, l) => n + lines[l].length, 0); }, [states]);
  const move = useCallback((next: number) => {
    const cur = activeRef.current;
    if (next === cur || next < -1 || next >= total) return;
    activeRef.current = next;
    const animate = next === cur + 1 && chars(next) > 0 && !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    setSt({ active: next, typed: animate ? 0 : null });
  }, [chars, total]);

  // 한 단계 앞으로 갈 때만 타이핑한다. 끝나면 결과가 새 상태로 바뀐다.
  useEffect(() => {
    if (st.typed !== 0) return;
    const n = chars(st.active), started = performance.now(), duration = Math.min(1300, 220 + n * 16);
    let raf = requestAnimationFrame(function tick(now) {
      const k = Math.min(1, (now - started) / duration);
      setSt((s) => (s.active !== st.active ? s : { active: s.active, typed: k < 1 ? Math.max(1, Math.floor(k * n)) : null }));
      if (k < 1) raf = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [st.active]);

  // 스크롤 위치에서 현재 단계를 정한다. 기준선은 화면 가운데이고, 문서의 맨 위·맨 아래에서는 끝까지 닿도록 옮긴다.
  useEffect(() => {
    let raf = 0;
    const measure = () => {
      raf = 0;
      const cards = body.current?.querySelectorAll<HTMLElement>('[data-walk-step]');
      if (!cards) return;
      const vh = window.innerHeight, y = window.scrollY, rest = document.documentElement.scrollHeight - vh - y;
      const line = Math.max(Math.min(midline(), y), vh - Math.max(0, rest));
      let d = -1;
      cards.forEach((c) => { if (c.getBoundingClientRect().top < line) d = Number(c.dataset.walkStep); });
      // 버튼으로 옮겨 가는 동안에는 기준만 맞춰 두고 단계를 바꾸지 않는다. 그 뒤로는 값이 달라질 때만 따른다.
      if (performance.now() < hold.current) fromScroll.current = d;
      else if (d !== fromScroll.current) { fromScroll.current = d; move(d); }
    };
    const onScroll = () => { if (!raf) raf = requestAnimationFrame(measure); };
    measure();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => { window.removeEventListener('scroll', onScroll); window.removeEventListener('resize', onScroll); cancelAnimationFrame(raf); };
  }, [move]);

  const go = useCallback((i: number) => {
    move(i);
    const el = body.current?.querySelector<HTMLElement>(`[data-walk-step="${Math.max(0, i)}"]`);
    if (!el) return;
    hold.current = performance.now() + 900;
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    // 단계 카드의 윗부분이 기준선 조금 위에 오게 한다. 시작 상태로 돌아갈 때는 첫 카드가 기준선 아래로 내려가게 한다.
    const top = el.getBoundingClientRect().top + window.scrollY - midline() + (i < 0 ? -el.offsetHeight : 70);
    window.scrollTo({ top: Math.max(0, top), behavior: calm ? 'auto' : 'smooth' });
  }, [move]);

  const { active, typed } = st;
  const cur = states[active + 1];
  // 적는 동안에는 이전 결과를 유지하되, 지난 단계의 강조는 지운다.
  const shown = useMemo(() => (typed === null ? cur : { ...states[active], fresh: new Set<string>(), freshNodes: new Set<string>() }), [typed === null, cur, states, active]);
  const file = tab?.at === active ? tab.file : cur.file;
  const own = file === cur.file;
  const step = walk.steps[active];
  const added = [...shown.triples, ...shown.inferred].filter((t) => shown.fresh.has(tkey(t)));
  const stated = new Set(shown.triples.map(tkey));
  const ctx = useMemo(() => ({ walk, lang, active, states, go }), [walk, lang, active, states, go]);

  return (
    <WalkCtx.Provider value={ctx}>
      <div className="along">
        <div ref={body} className="along-body">{children}</div>
        <aside className={`wk${open ? '' : ' shut'}`} aria-label={u.panel} lang={lang}>
          <div className="wk-bar">
            <div className="wk-tabs" role="tablist">
              {(['data', 'shapes', 'query'] as FileId[]).filter((f) => f === 'data' || states.some((x) => x.files[f])).map((f) => (
                <button key={f} type="button" role="tab" aria-selected={file === f} onClick={() => setTab({ at: active, file: f })}>{FILE_NAME[f]}</button>
              ))}
            </div>
            <span className="wk-count">{active < 0 ? u.start : `${active + 1} / ${total}`}</span>
            <button type="button" className="wk-nav" aria-label={u.prev} disabled={active < 0} onClick={() => go(active - 1)}>←</button>
            <button type="button" className="wk-nav" aria-label={u.next} disabled={active >= total - 1} onClick={() => go(active + 1)}>→</button>
            <button type="button" className="wk-fold" aria-expanded={open} onClick={() => setOpen((o) => !o)}>{open ? u.hide : u.show}</button>
          </div>
          <div className="wk-main">
            <p className="wk-now" aria-live="polite">
              {step ? <><span>{u.step} {active + 1}</span> {step.title}</> : <span>{cur.files.data || cur.files.query || cur.files.shapes ? u.carried : u.blank}</span>}
            </p>
            <Code text={cur.files[file]} changed={own ? cur.changed : []} marked={own ? cur.marked : []} typed={own ? typed : null} />
            <div className="wk-result">
              <p className="wk-head"><span>{u.result}</span><span>{typed !== null ? u.typing : `${u.triples.replace('{n}', String(shown.triples.length))}${shown.inferred.length ? ` · ${u.inferred.replace('{n}', String(shown.inferred.length))}` : ''}`}</span></p>
              <Graph state={shown} lang={lang} view={view} walk={walk} />
              {shown.error && <p className="wk-err">{shown.error}</p>}
              {shown.query && (
                <div className="wk-rows">
                  <p className="wk-head"><span>{u.rows}</span><span>{shown.query.ask !== undefined ? 'ASK' : (shown.query.triples ?? shown.query.rows).length}</span></p>
                  {shown.query.error ? <p className="wk-err">{shown.query.error}</p>
                    : shown.query.ask !== undefined ? <p className={shown.query.ask ? 'wk-pass' : 'wk-none'}>{shown.query.ask ? u.yes : u.no}</p>
                    : shown.query.triples ? (shown.query.triples.length
                      ? <ul className="wk-diff">{shown.query.triples.map((t) => <li key={tkey(t)} className="add"><b>+</b>{short(t[0])} {short(t[1], true)} {short(t[2])}</li>)}</ul>
                      : <p className="wk-none">{u.noRows}</p>)
                    : shown.query.rows.length ? (
                      <table><thead><tr>{shown.query.vars.map((v) => <th key={v}>{v}</th>)}</tr></thead><tbody>{shown.query.rows.map((r, n) => <tr key={n}>{shown.query!.vars.map((v) => <td key={v}>{r[v] ? short(r[v]) : ''}</td>)}</tr>)}</tbody></table>
                    ) : <p className="wk-none">{u.noRows}</p>}
                </div>
              )}
              {shown.report && (
                <div className="wk-rows">
                  <p className="wk-head"><span>{u.check}</span><span>{shown.report.conforms ? '✓' : u.fail.replace('{n}', String(shown.report.results.length))}</span></p>
                  {shown.report.error ? <p className="wk-err">{shown.report.error}</p> : shown.report.conforms ? <p className="wk-pass">{u.pass}</p> : (
                    <ul className="wk-bad">{shown.report.results.map((r, n) => <li key={n}><b>✗</b>{short(r.focus)} · {short(r.path)}{r.value ? ` ${short(r.value)}` : ''} · {r.rule}</li>)}</ul>
                  )}
                </div>
              )}
              {active >= 0 && typed === null && (
                <ul className="wk-diff">
                  {added.length === 0 && !shown.query && !shown.report && <li className="none">{u.same}</li>}
                  {added.map((t) => <li key={tkey(t)} className={stated.has(tkey(t)) ? 'add' : 'inf'}><b>{stated.has(tkey(t)) ? '+' : '⇒'}</b>{short(t[0])} {short(t[1], true)} {short(t[2])}</li>)}
                </ul>
              )}
              <p className="wk-legend">{u.legend}</p>
            </div>
          </div>
        </aside>
      </div>
    </WalkCtx.Provider>
  );
}

/** 본문 안의 한 단계. 패널이 없어도(좁은 화면, 스크립트 없음) 읽을 수 있게 적을 줄과 설명을 그대로 담는다. */
export function WalkStepCard({ i }: { i: number }) {
  const ctx = useContext(WalkCtx);
  if (!ctx) return null;
  const { walk, lang, active, states, go } = ctx;
  const u = UI[lang], step = walk.steps[i], s = states[i + 1];
  if (!step) return null;
  const lines = s.files[s.file].split('\n');
  const code = s.changed.map((n) => lines[n]).join('\n');
  return (
    <div className={`wstep${active === i ? ' on' : active > i ? ' done' : ''}`} data-walk-step={i} aria-current={active === i ? 'step' : undefined}>
      <button type="button" className="wstep-head" onClick={() => go(i)} title={u.show1}>
        <span className="wstep-n">{u.step} {i + 1}</span>
        <strong>{step.title}</strong>
        <span className="wstep-file">{code ? FILE_NAME[s.file] : u.noCode}</span>
      </button>
      {code && <pre><code>{code.split('\n').map((line, n) => <Fragment key={n}>{tokens(line).map((tk, k) => (tk.cls ? <b key={k} className={`tk-${tk.cls}`}>{tk.text}</b> : <Fragment key={k}>{tk.text}</Fragment>))}{'\n'}</Fragment>)}</code></pre>}
      <p>{inline(step.note)}</p>
    </div>
  );
}
