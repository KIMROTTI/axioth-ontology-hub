'use client';
import { useMemo, useState } from 'react';

type Lang = 'ko' | 'en';
type Triple = [string, string, string];

// 학습용 예시 데이터. 식별자는 언어와 무관하고 표시 이름만 언어별로 둔다.
const NAMES: Record<string, Record<Lang, string>> = {
  nabi: { ko: '나비', en: 'Nabi' }, minji: { ko: '민지', en: 'Minji' }, seoul: { ko: '서울', en: 'Seoul' },
  Cat: { ko: '고양이', en: 'Cat' }, Mammal: { ko: '포유류', en: 'Mammal' }, Animal: { ko: '동물', en: 'Animal' }, Person: { ko: '사람', en: 'Person' }, City: { ko: '도시', en: 'City' },
  type: { ko: '종류이다', en: 'is a' }, subClassOf: { ko: '하위 클래스이다', en: 'subclass of' }, keeps: { ko: '키운다', en: 'keeps' }, livesIn: { ko: '산다', en: 'lives in' },
  domain: { ko: '정의역', en: 'domain' }, range: { ko: '치역', en: 'range' },
};
const TERM: Record<string, string> = { type: 'rdf:type', subClassOf: 'rdfs:subClassOf', keeps: 'ex:keeps', livesIn: 'ex:livesIn', domain: 'rdfs:domain', range: 'rdfs:range' };
const FACTS: Triple[] = [['nabi', 'type', 'Cat'], ['minji', 'keeps', 'nabi'], ['minji', 'livesIn', 'seoul'], ['seoul', 'type', 'City']];
const SCHEMA: Triple[] = [['Cat', 'subClassOf', 'Mammal'], ['Mammal', 'subClassOf', 'Animal'], ['keeps', 'domain', 'Person'], ['keeps', 'range', 'Animal']];
const POS: Record<string, [number, number]> = { minji: [110, 210], nabi: [330, 210], seoul: [110, 60], City: [330, 60], Cat: [530, 210], Mammal: [530, 120], Animal: [530, 35], Person: [110, 300] };
const CLASSES = new Set(['Cat', 'Mammal', 'Animal', 'Person', 'City']);
const key = (t: Triple) => t.join('|');
const n = (id: string, lang: Lang) => NAMES[id]?.[lang] ?? id;

const UI = {
  ko: {
    t1: '문장을 눌러 그래프에 더해 보세요', h1: '문장 하나가 화살표 하나가 됩니다. 같은 이름은 같은 점으로 모입니다.', count: '트리플 {n}개',
    t2: '규칙을 켜고 새로 알게 되는 사실을 보세요', h2: '아래 사실은 누구도 직접 적지 않았습니다. 설계도에 적힌 규칙에서 따라 나옵니다.',
    r1: '하위 클래스 규칙: 고양이는 포유류, 포유류는 동물', r2: '정의역 규칙: 키우는 주체는 사람', r3: '치역 규칙: 키워지는 대상은 동물',
    given: '적어 둔 사실', inferred: '추론된 사실', nothing: '규칙을 켜면 여기에 나타납니다.',
    t3: '빈칸이 있는 문장으로 질문하기', h3: '?x 자리에 들어갈 수 있는 것을 그래프에서 찾습니다. 이것이 SPARQL 질의의 기본 동작입니다.',
    pred: '서술어', obj: '목적어', withInf: '추론된 사실도 포함', results: '결과', noResults: '일치하는 것이 없습니다. 추론을 켜 보세요.', solid: '실선: 적어 둔 사실', dashed: '점선(파랑): 추론된 사실',
  },
  en: {
    t1: 'Select sentences to add them to the graph', h1: 'Each sentence becomes one arrow. The same name always lands on the same node.', count: '{n} triples',
    t2: 'Turn on rules and watch new facts appear', h2: 'Nobody wrote the facts below. They follow from rules stated in the ontology.',
    r1: 'Subclass rule: a cat is a mammal, a mammal is an animal', r2: 'Domain rule: whoever keeps something is a person', r3: 'Range rule: whatever is kept is an animal',
    given: 'Stated facts', inferred: 'Inferred facts', nothing: 'Turn on a rule to see results here.',
    t3: 'Ask with a sentence that has a blank', h3: 'The graph is searched for everything that fits in place of ?x. This is the core of a SPARQL query.',
    pred: 'Predicate', obj: 'Object', withInf: 'Include inferred facts', results: 'Results', noResults: 'Nothing matches. Try including inferred facts.', solid: 'Solid: stated facts', dashed: 'Dashed (blue): inferred facts',
  },
};

function infer(rules: { sub: boolean; dom: boolean; rng: boolean }): Triple[] {
  const all = new Map<string, Triple>([...FACTS, ...SCHEMA].map((t) => [key(t), t]));
  const derived = new Map<string, Triple>();
  for (let changed = true; changed; ) {
    changed = false;
    const cur = [...all.values()];
    const add = (t: Triple) => { if (!all.has(key(t))) { all.set(key(t), t); derived.set(key(t), t); changed = true; } };
    for (const [s, p, o] of cur) {
      if (rules.sub && p === 'type') for (const [c, q, d] of cur) if (q === 'subClassOf' && c === o) add([s, 'type', d]);
      if (rules.dom) for (const [prop, q, c] of cur) if (q === 'domain' && prop === p) add([s, 'type', c]);
      if (rules.rng) for (const [prop, q, c] of cur) if (q === 'range' && prop === p) add([o, 'type', c]);
    }
  }
  return [...derived.values()];
}

function Graph({ triples, inferred = [], lang }: { triples: Triple[]; inferred?: Triple[]; lang: Lang }) {
  const used = new Set<string>();
  for (const [s, , o] of [...triples, ...inferred]) { used.add(s); used.add(o); }
  const edge = ([s, p, o]: Triple, i: number, inf: boolean) => {
    const a = POS[s], b = POS[o];
    if (!a || !b) return null;
    const dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy) || 1;
    const bend = inf ? 26 : 0;
    const mx = (a[0] + b[0]) / 2 - (dy / len) * bend, my = (a[1] + b[1]) / 2 + (dx / len) * bend;
    const ex = b[0] - (dx / len) * 38, ey = b[1] - (dy / len) * 22;
    return (
      <g key={(inf ? 'i' : 'f') + i}>
        <path d={`M${a[0]} ${a[1]} Q${mx} ${my} ${ex} ${ey}`} fill="none" stroke={inf ? 'var(--accent)' : 'var(--fg-2)'} strokeWidth={1.5} strokeDasharray={inf ? '5 4' : undefined} markerEnd={`url(#${inf ? 'la-y' : 'la-w'})`} />
        <text x={mx} y={my - 5} textAnchor="middle" fontSize={12} fill={inf ? 'var(--accent)' : 'var(--fg-2)'} style={{ paintOrder: 'stroke', stroke: 'var(--bg-2)', strokeWidth: 4 }}>{n(p, lang)}</text>
      </g>
    );
  };
  return (
    <svg viewBox="0 0 640 335" role="img" aria-label={[...triples, ...inferred].map(([s, p, o]) => `${n(s, lang)} ${n(p, lang)} ${n(o, lang)}`).join('; ')}>
      <defs>
        <marker id="la-w" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L10 5L0 10z" fill="var(--fg-2)" /></marker>
        <marker id="la-y" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L10 5L0 10z" fill="var(--accent)" /></marker>
      </defs>
      {triples.map((t, i) => edge(t, i, false))}
      {inferred.map((t, i) => edge(t, i, true))}
      {[...used].filter((id) => POS[id]).map((id) => {
        const [x, y] = POS[id];
        const cls = CLASSES.has(id);
        return (
          <g key={id}>
            <rect x={x - 38} y={y - 16} width={76} height={32} rx={cls ? 6 : 16} fill={cls ? 'var(--fg)' : 'var(--bg)'} stroke="var(--fg)" strokeWidth={1.5} />
            <text x={x} y={y + 5} textAnchor="middle" fontSize={14} fontWeight={500} fill={cls ? 'var(--bg)' : 'var(--fg)'}>{n(id, lang)}</text>
          </g>
        );
      })}
    </svg>
  );
}

const sentence = ([s, p, o]: Triple, lang: Lang) => `${n(s, lang)} — ${n(p, lang)} → ${n(o, lang)}`;

export function TripleDemo({ lang }: { lang: Lang }) {
  const u = UI[lang];
  const options = [...FACTS, SCHEMA[0], SCHEMA[1]];
  const [on, setOn] = useState<Set<string>>(new Set([key(FACTS[0])]));
  const chosen = options.filter((t) => on.has(key(t)));
  return (
    <div className="demo">
      <h3>{u.t1}</h3>
      <p className="hint">{u.h1}</p>
      <div className="opts">
        {options.map((t) => (
          <button key={key(t)} type="button" className="opt" aria-pressed={on.has(key(t))}
            onClick={() => setOn((prev) => { const next = new Set(prev); if (next.has(key(t))) next.delete(key(t)); else next.add(key(t)); return next; })}>
            {sentence(t, lang)}
          </button>
        ))}
      </div>
      <Graph triples={chosen} lang={lang} />
      <p className="out small muted">{u.count.replace('{n}', String(chosen.length))}</p>
    </div>
  );
}

export function InferenceDemo({ lang }: { lang: Lang }) {
  const u = UI[lang];
  const [rules, setRules] = useState({ sub: false, dom: false, rng: false });
  const derived = useMemo(() => infer(rules), [rules]);
  const base = [...FACTS, SCHEMA[0], SCHEMA[1]];
  return (
    <div className="demo">
      <h3>{u.t2}</h3>
      <p className="hint">{u.h2}</p>
      <div className="opts">
        {([['sub', u.r1], ['dom', u.r2], ['rng', u.r3]] as const).map(([k, label]) => (
          <button key={k} type="button" className="opt" aria-pressed={rules[k]} onClick={() => setRules((r) => ({ ...r, [k]: !r[k] }))}>{label}</button>
        ))}
      </div>
      <Graph triples={base} inferred={derived} lang={lang} />
      <p className="small muted" style={{ margin: '8px 0 0' }}>{u.solid} · {u.dashed}</p>
      <div className="out" aria-live="polite">
        <strong>{u.inferred}</strong>
        {derived.length === 0 ? <p className="muted">{u.nothing}</p> : <ul>{derived.map((t) => <li key={key(t)} className="new">{sentence(t, lang)}</li>)}</ul>}
      </div>
    </div>
  );
}

export function QueryDemo({ lang }: { lang: Lang }) {
  const u = UI[lang];
  const [pred, setPred] = useState('type');
  const [obj, setObj] = useState('Animal');
  const [withInf, setWithInf] = useState(false);
  const data = useMemo(() => [...FACTS, ...(withInf ? infer({ sub: true, dom: true, rng: true }) : [])], [withInf]);
  const objects = pred === 'type' ? ['Cat', 'Mammal', 'Animal', 'Person', 'City'] : pred === 'keeps' ? ['nabi'] : ['seoul'];
  const o = objects.includes(obj) ? obj : objects[0];
  const results = data.filter(([, p, oo]) => p === pred && oo === o).map(([s]) => s);
  return (
    <div className="demo">
      <h3>{u.t3}</h3>
      <p className="hint">{u.h3}</p>
      <div className="opts" style={{ alignItems: 'center' }}>
        <span className="mono">?x</span>
        <label><span className="sr">{u.pred}</span>
          <select value={pred} onChange={(e) => setPred(e.target.value)}>{['type', 'keeps', 'livesIn'].map((p) => <option key={p} value={p}>{n(p, lang)}</option>)}</select>
        </label>
        <label><span className="sr">{u.obj}</span>
          <select value={o} onChange={(e) => setObj(e.target.value)}>{objects.map((x) => <option key={x} value={x}>{n(x, lang)}</option>)}</select>
        </label>
        <label className="small"><input type="checkbox" checked={withInf} onChange={(e) => setWithInf(e.target.checked)} /> {u.withInf}</label>
      </div>
      <pre style={{ padding: '12px 14px', borderRadius: 8, overflowX: 'auto', margin: 0, fontSize: '0.875rem' }} className="mono">{`SELECT ?x WHERE {\n  ?x ${TERM[pred]} ex:${o} .\n}`}</pre>
      <div className="out" aria-live="polite">
        <strong>{u.results}</strong>
        {results.length ? <ul>{results.map((r) => <li key={r}>?x = {n(r, lang)}</li>)}</ul> : <p className="muted">{u.noResults}</p>}
      </div>
    </div>
  );
}
