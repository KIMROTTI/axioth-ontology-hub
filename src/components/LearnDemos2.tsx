'use client';
import { useState } from 'react';

type Lang = 'ko' | 'en';
const L = <T,>(lang: Lang, ko: T, en: T) => (lang === 'ko' ? ko : en);

/* ---------- RDF와 LPG: 같은 사실을 세 가지로 그리기 ---------- */
export function ModelDemo({ lang }: { lang: Lang }) {
  const [mode, setMode] = useState<'lpg' | 'rdf' | 'rdf12'>('lpg');
  const minji = L(lang, '민지', 'Minji'), nabi = L(lang, '나비', 'Nabi');
  const modes = [
    ['lpg', L(lang, '속성 그래프 (LPG)', 'Property graph (LPG)')],
    ['rdf', L(lang, 'RDF: 관계를 점으로', 'RDF: relation as a node')],
    ['rdf12', L(lang, 'RDF 1.2: 트리플에 주석', 'RDF 1.2: annotate the triple')],
  ] as const;
  const note = {
    lpg: L(lang, '간선 KEEPS에 since 값을 바로 답니다. 점 2개, 간선 1개. 노드의 Person, Cat은 라벨입니다.', 'The value since sits directly on the KEEPS edge. Two nodes, one edge. Person and Cat are labels on the nodes.'),
    rdf: L(lang, '간선에는 값을 달 수 없어서 "키움"이라는 점을 새로 만듭니다. 점 3개와 값 1개, 화살표 3개로 늘어납니다.', 'An edge cannot hold a value, so a new node "keeping" is created. It grows to three nodes, one value and three arrows.'),
    rdf12: L(lang, '원래 트리플은 그대로 두고, 그 트리플을 가리켜 since 값을 붙입니다. 모양이 LPG와 가까워집니다.', 'The original triple stays as it is, and the value since is attached by pointing at that triple. The shape comes close to LPG.'),
  }[mode];
  const code = {
    lpg: `(minji:Person {name: "${minji}"})-[:KEEPS {since: 2021}]->(nabi:Cat {name: "${nabi}"})`,
    rdf: 'ex:keeping1 ex:keeper ex:minji ; ex:pet ex:nabi ; ex:since 2021 .',
    rdf12: 'ex:minji ex:keeps ex:nabi {| ex:since 2021 |} .',
  }[mode];
  const node = (x: number, y: number, text: string, sub?: string, w = 92) => (
    <g>
      <rect x={x - w / 2} y={y - 20} width={w} height={40} rx={20} fill="var(--bg)" stroke="var(--fg)" strokeWidth={1.5} />
      <text x={x} y={sub ? y - 1 : y + 5} textAnchor="middle" fontSize={14} fontWeight={500} fill="var(--fg)">{text}</text>
      {sub && <text x={x} y={y + 13} textAnchor="middle" fontSize={10} fill="var(--fg-2)" fontFamily="var(--mono)">{sub}</text>}
    </g>
  );
  const lit = (x: number, y: number, text: string) => (
    <g>
      <rect x={x - 30} y={y - 14} width={60} height={28} rx={4} fill="var(--bg-3)" stroke="var(--border-2)" />
      <text x={x} y={y + 5} textAnchor="middle" fontSize={13} fill="var(--fg)" fontFamily="var(--mono)">{text}</text>
    </g>
  );
  const edge = (x1: number, y1: number, x2: number, y2: number, label: string, accent = false) => (
    <g>
      <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={accent ? 'var(--accent)' : 'var(--fg-2)'} strokeWidth={1.5} strokeDasharray={accent ? '5 4' : undefined} markerEnd={`url(#md-${accent ? 'a' : 'n'})`} />
      <text x={(x1 + x2) / 2} y={(y1 + y2) / 2 - 7} textAnchor="middle" fontSize={12} fill={accent ? 'var(--accent)' : 'var(--fg-2)'} fontFamily="var(--mono)" style={{ paintOrder: 'stroke', stroke: 'var(--bg-2)', strokeWidth: 4 }}>{label}</text>
    </g>
  );
  return (
    <div className="demo">
      <h3>{L(lang, '같은 사실을 세 가지로 그려 보세요', 'Draw the same fact three ways')}</h3>
      <p className="hint">{L(lang, `"${minji}는 2021년부터 ${nabi}를 키운다"`, `"${minji} has kept ${nabi} since 2021"`)}</p>
      <div className="opts">
        {modes.map(([k, label]) => <button key={k} type="button" className="opt" aria-pressed={mode === k} onClick={() => setMode(k)}>{label}</button>)}
      </div>
      <svg viewBox="0 0 640 230" role="img" aria-label={note}>
        <defs>
          <marker id="md-n" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L10 5L0 10z" fill="var(--fg-2)" /></marker>
          <marker id="md-a" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L10 5L0 10z" fill="var(--accent)" /></marker>
        </defs>
        {mode === 'lpg' && (
          <>
            {edge(176, 110, 462, 110, ':KEEPS')}
            <rect x={270} y={122} width={100} height={26} rx={4} fill="var(--bg-3)" stroke="var(--border-2)" />
            <text x={320} y={140} textAnchor="middle" fontSize={12} fill="var(--fg)" fontFamily="var(--mono)">since: 2021</text>
            {node(130, 110, minji, ':Person')}
            {node(510, 110, nabi, ':Cat')}
          </>
        )}
        {mode === 'rdf' && (
          <>
            {edge(280, 100, 176, 150, 'ex:keeper')}
            {edge(360, 100, 464, 150, 'ex:pet')}
            {edge(320, 60, 320, 34, '')}
            <text x={356} y={52} fontSize={12} fill="var(--fg-2)" fontFamily="var(--mono)">ex:since</text>
            {lit(320, 20, '2021')}
            {node(320, 82, L(lang, '키움1', 'keeping1'), 'ex:Keeping', 104)}
            {node(130, 170, minji)}
            {node(510, 170, nabi)}
          </>
        )}
        {mode === 'rdf12' && (
          <>
            <rect x={70} y={120} width={500} height={76} rx={10} fill="none" stroke="var(--accent)" strokeDasharray="5 4" />
            {edge(176, 158, 462, 158, 'ex:keeps')}
            {edge(320, 120, 320, 66, 'ex:since', true)}
            {lit(320, 48, '2021')}
            {node(130, 158, minji)}
            {node(510, 158, nabi)}
          </>
        )}
      </svg>
      <div className="out" aria-live="polite">
        <p style={{ margin: '0 0 8px' }}>{note}</p>
        <pre className="mono" style={{ padding: '10px 12px', borderRadius: 8, overflowX: 'auto', margin: 0, fontSize: '0.8125rem' }}>{code}</pre>
      </div>
    </div>
  );
}

/* ---------- R2RML: 표의 행이 트리플이 되는 과정 ---------- */
const COL = ['#0070f3', '#e5484d', '#12a594'];
const chip = (i: number) => ({ borderBottom: `3px solid ${COL[i]}`, paddingBottom: 1 });
export function MappingDemo({ lang }: { lang: Lang }) {
  const rows = [
    { id: 1, name: L(lang, '나비', 'Nabi'), owner: 10 },
    { id: 2, name: L(lang, '초코', 'Choco'), owner: 10 },
    { id: 3, name: L(lang, '보리', 'Bori'), owner: 11 },
  ];
  const [sel, setSel] = useState(0);
  const r = rows[sel];
  return (
    <div className="demo">
      <h3>{L(lang, '행을 눌러 어떤 트리플이 되는지 보세요', 'Select a row to see the triples it becomes')}</h3>
      <p className="hint">{L(lang, '색 밑줄이 같은 것끼리 이어집니다. 열 하나가 트리플의 한 자리를 채웁니다.', 'Matching underline colours go together. Each column fills one position of a triple.')}</p>
      <div className="cols" style={{ gap: 20 }}>
        <div>
          <p className="label" style={{ margin: '0 0 6px' }}>{L(lang, '테이블 PET', 'Table PET')}</p>
          <div className="table-scroll">
            <table>
              <thead><tr><th><span style={chip(0)}>ID</span></th><th><span style={chip(1)}>NAME</span></th><th><span style={chip(2)}>OWNER_ID</span></th></tr></thead>
              <tbody>
                {rows.map((x, i) => (
                  <tr key={x.id} onClick={() => setSel(i)} style={{ cursor: 'pointer', background: i === sel ? 'var(--bg-3)' : undefined }}>
                    <td><button type="button" onClick={() => setSel(i)} aria-pressed={i === sel} style={{ border: 0, background: 'none', padding: 0, cursor: 'pointer', fontWeight: i === sel ? 600 : 400 }} className="mono">{x.id}</button></td>
                    <td>{x.name}</td>
                    <td className="mono">{x.owner}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="label" style={{ margin: '14px 0 6px' }}>{L(lang, '매핑 규칙', 'Mapping rules')}</p>
          <ul className="small" style={{ margin: 0, paddingLeft: 18 }}>
            <li><span style={chip(0)}>ID</span> → {L(lang, '주어 IRI', 'subject IRI')} <span className="mono">ex:pet/&#123;ID&#125;</span>, {L(lang, '클래스', 'class')} <span className="mono">ex:Pet</span></li>
            <li><span style={chip(1)}>NAME</span> → <span className="mono">ex:name</span></li>
            <li><span style={chip(2)}>OWNER_ID</span> → <span className="mono">ex:keptBy ex:person/&#123;OWNER_ID&#125;</span></li>
          </ul>
        </div>
        <div aria-live="polite">
          <p className="label" style={{ margin: '0 0 6px' }}>{L(lang, '만들어진 트리플', 'Generated triples')}</p>
          <div className="out" style={{ marginTop: 0 }}>
            <ul className="mono">
              <li><span style={chip(0)}>ex:pet/{r.id}</span> rdf:type ex:Pet .</li>
              <li><span style={chip(0)}>ex:pet/{r.id}</span> ex:name <span style={chip(1)}>&quot;{r.name}&quot;</span> .</li>
              <li><span style={chip(0)}>ex:pet/{r.id}</span> ex:keptBy <span style={chip(2)}>ex:person/{r.owner}</span> .</li>
            </ul>
          </div>
          <p className="small muted" style={{ marginTop: 10 }}>{L(lang, `행 3개 × 규칙 3개 = 트리플 9개. 1번과 2번 행은 같은 ex:person/10을 가리키므로 그래프에서 한 점으로 모입니다.`, `3 rows × 3 rules = 9 triples. Rows 1 and 2 both point at ex:person/10, so they meet at one node in the graph.`)}</p>
        </div>
      </div>
    </div>
  );
}

/* ---------- SHACL: 데이터를 망가뜨리고 보고서 보기 ---------- */
export function ShapeDemo({ lang }: { lang: Lang }) {
  const [noName, setNoName] = useState(false);
  const [extra, setExtra] = useState(false);
  const [city, setCity] = useState(false);
  const names = [...(noName ? [] : [L(lang, '민지', 'Minji')]), ...(extra ? [L(lang, '김민지', 'Minji Kim')] : [])];
  const data = ['ex:minji a ex:Person .', ...names.map((n) => `ex:minji ex:name "${n}" .`), `ex:minji ex:keeps ${city ? 'ex:seoul' : 'ex:nabi'} .`, 'ex:nabi a ex:Cat .   # Cat ⊂ Animal', 'ex:seoul a ex:City .'];
  const violations: { path: string; msg: string; c: string }[] = [];
  if (names.length < 1) violations.push({ path: 'ex:name', c: 'sh:minCount 1', msg: L(lang, '이름이 없습니다. 값이 1개 이상이어야 합니다.', 'No name. At least one value is required.') });
  if (names.length > 1) violations.push({ path: 'ex:name', c: 'sh:maxCount 1', msg: L(lang, `이름이 ${names.length}개입니다. 값은 1개까지만 허용됩니다.`, `${names.length} names. At most one value is allowed.`) });
  if (city) violations.push({ path: 'ex:keeps', c: 'sh:class ex:Animal', msg: L(lang, 'ex:seoul은 동물이 아닙니다.', 'ex:seoul is not an animal.') });
  const toggles = [
    [noName, setNoName, L(lang, '이름 지우기', 'Remove the name')],
    [extra, setExtra, L(lang, '이름 하나 더 넣기', 'Add a second name')],
    [city, setCity, L(lang, '도시를 "키운다"고 적기', 'Say a city is "kept"')],
  ] as const;
  return (
    <div className="demo">
      <h3>{L(lang, '데이터를 일부러 망가뜨려 보세요', 'Break the data on purpose')}</h3>
      <p className="hint">{L(lang, '형태: 사람은 이름이 정확히 하나, 키우는 대상은 동물이어야 한다.', 'Shape: a person has exactly one name, and whatever they keep must be an animal.')}</p>
      <div className="opts">
        {toggles.map(([on, set, label]) => <button key={label} type="button" className="opt" aria-pressed={on} onClick={() => set(!on)}>{label}</button>)}
      </div>
      <div className="cols" style={{ gap: 20 }}>
        <div>
          <p className="label" style={{ margin: '0 0 6px' }}>{L(lang, '데이터', 'Data')}</p>
          <pre className="mono" style={{ padding: '10px 12px', borderRadius: 8, overflowX: 'auto', margin: 0, fontSize: '0.8125rem' }}>{data.join('\n')}</pre>
        </div>
        <div aria-live="polite">
          <p className="label" style={{ margin: '0 0 6px' }}>{L(lang, '검증 보고서', 'Validation report')}</p>
          <p style={{ margin: '0 0 8px', fontWeight: 600, color: violations.length ? 'var(--warn)' : 'var(--ok)' }}>
            <span className="mono">sh:conforms {violations.length ? 'false' : 'true'}</span> {violations.length ? L(lang, `· 위반 ${violations.length}건`, `· ${violations.length} violation${violations.length > 1 ? 's' : ''}`) : L(lang, '· 형태에 맞습니다', '· conforms to the shape')}
          </p>
          <div className="out" style={{ marginTop: 0 }}>
            <ul>
              {violations.map((v) => (
                <li key={v.c} className="new">
                  <span className="mono">focusNode ex:minji · resultPath {v.path} · {v.c}</span><br />{v.msg}
                </li>
              ))}
            </ul>
          </div>
          {violations.length === 0 && <p className="small muted">{L(lang, '위 버튼을 눌러 위반을 만들어 보세요.', 'Use the buttons above to cause a violation.')}</p>}
        </div>
      </div>
    </div>
  );
}
