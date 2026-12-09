'use client';
import { DataFactory, Store, Writer, type N3Quad, type N3Term } from 'n3';
import { useEffect, useMemo, useState } from 'react';
import { infer, makeStore, runQuery, type Outcome, type Store as OxStore } from '@/lib/rdfrun';

type S = Record<string, string>;
const { namedNode } = DataFactory;
const RDF = 'http://www.w3.org/1999/02/22-rdf-syntax-ns#', RDFS = 'http://www.w3.org/2000/01/rdf-schema#', OWL = 'http://www.w3.org/2002/07/owl#';
export const BASE_PREFIXES: Record<string, string> = { rdf: RDF, rdfs: RDFS, owl: OWL, xsd: 'http://www.w3.org/2001/XMLSchema#', skos: 'http://www.w3.org/2004/02/skos/core#' };

function useNames(prefixes: Record<string, string>) {
  return useMemo(() => {
    const all = Object.entries({ ...BASE_PREFIXES, ...prefixes }).filter(([, ns]) => ns).sort((a, b) => b[1].length - a[1].length);
    const shorten = (iri: string) => { const hit = all.find(([, ns]) => iri.startsWith(ns) && !/[/#]/.test(iri.slice(ns.length))); return hit ? `${hit[0]}:${iri.slice(hit[1].length)}` : `<${iri}>`; };
    // 입력: 접두어 표기(prov:Entity), <IRI>, 맨 IRI를 받는다. 빈칸이나 ?로 시작하면 변수다.
    const expand = (v: string): N3Term | null | 'bad' => {
      const x = v.trim();
      if (!x || x.startsWith('?')) return null;
      if (/^<.+>$/.test(x)) return namedNode(x.slice(1, -1));
      if (/^https?:\/\//.test(x)) return namedNode(x);
      const m = x.match(/^([A-Za-z][\w.-]*)?:(.*)$/);
      const hit = m && all.find(([p]) => p === (m[1] || ''));
      return hit ? namedNode(hit[1] + m![2]) : 'bad';
    };
    return { shorten, expand };
  }, [prefixes]);
}

/* ---------- 질문하기: 빈칸이 있는 트리플 패턴으로 저장소를 검색한다 ---------- */
export function QueryTab({ quads, prefixes, s }: { quads: N3Quad[]; prefixes: Record<string, string>; s: S }) {
  const { shorten, expand } = useNames(prefixes);
  const store = useMemo(() => new Store(quads), [quads]);
  const [subj, setSubj] = useState('');
  const [pred, setPred] = useState('rdfs:subClassOf');
  const [obj, setObj] = useState('');
  const info = useMemo(() => {
    const pc = new Map<string, number>(), parents = new Map<string, number>(), subjects = new Set<string>();
    for (const q of quads) {
      pc.set(q.predicate.value, (pc.get(q.predicate.value) || 0) + 1);
      if (q.subject.termType === 'NamedNode') subjects.add(q.subject.value);
      if (q.predicate.value === RDFS + 'subClassOf' && q.object.termType === 'NamedNode') parents.set(q.object.value, (parents.get(q.object.value) || 0) + 1);
    }
    const hub = [...parents].sort((a, b) => b[1] - a[1])[0]?.[0] || [...subjects][0] || null;
    return { predicates: [...pc].sort((a, b) => b[1] - a[1]).slice(0, 60), subjects: [...subjects].slice(0, 400), hub };
  }, [quads]);
  useEffect(() => { setSubj(''); setObj(''); setPred(info.predicates.some(([p]) => p === RDFS + 'subClassOf') ? 'rdfs:subClassOf' : ''); }, [info]);

  const st = expand(subj), pt = expand(pred), ot = expand(obj);
  const bad = st === 'bad' || pt === 'bad' || ot === 'bad';
  const results = useMemo(() => (bad ? [] : store.getQuads(st as N3Term | null, pt as N3Term | null, ot as N3Term | null, null)), [store, subj, pred, obj, bad]); // eslint-disable-line
  const hubName = info.hub ? shorten(info.hub) : '';
  const presets: [string, string, string, string][] = [
    [s.qAllClasses, '', 'rdf:type', 'owl:Class'],
    [s.qAllSub, '', 'rdfs:subClassOf', ''],
    ...(info.hub ? ([[s.qSubOf.replace('{term}', hubName), '', 'rdfs:subClassOf', hubName], [s.qAbout.replace('{term}', hubName), hubName, '', ''], [s.qDomain.replace('{term}', hubName), '', 'rdfs:domain', hubName], [s.qPointing.replace('{term}', hubName), '', '', hubName]] as [string, string, string, string][]) : []),
  ];
  const v = (x: string, name: string) => (x.trim() && !x.trim().startsWith('?') ? x.trim() : `?${name}`);
  const term = (t: N3Term, role: 's' | 'o') =>
    t.termType === 'NamedNode' ? (
      <button type="button" className="term" title={s.qFollow} onClick={() => { setSubj(shorten(t.value)); setPred(''); setObj(''); }}>{shorten(t.value)}</button>
    ) : t.termType === 'Literal' ? <span lang={t.language || undefined}>&quot;{t.value.length > 160 ? t.value.slice(0, 160) + '…' : t.value}&quot;{t.language && <span className="muted">@{t.language}</span>}</span> : <span className="muted">{role === 's' ? '_:' : '[ ]'}{t.value.slice(0, 12)}</span>;
  return (
    <section className="section" style={{ paddingTop: 36 }}>
      <h2>{s.qTitle}</h2>
      <p className="section-note">{s.qNote}</p>
      <div className="tags" style={{ marginBottom: 14 }}>{presets.map(([label, a, b, c]) => <button key={label} type="button" className="tag kw" onClick={() => { setSubj(a); setPred(b); setObj(c); }}>{label}</button>)}</div>
      <div className="pattern">
        <label><span className="label">{s.qSubject}</span><input list="lab-subjects" value={subj} onChange={(e) => setSubj(e.target.value)} placeholder="?s" spellCheck={false} /></label>
        <label><span className="label">{s.qPredicate}</span>
          <select value={pred} onChange={(e) => setPred(e.target.value)}>
            <option value="">?p ({s.qAny})</option>
            {info.predicates.map(([p, n]) => <option key={p} value={shorten(p)}>{shorten(p)} ({n})</option>)}
          </select>
        </label>
        <label><span className="label">{s.qObject}</span><input list="lab-subjects" value={obj} onChange={(e) => setObj(e.target.value)} placeholder="?o" spellCheck={false} /></label>
        <button type="button" className="btn ghost" onClick={() => { setSubj(''); setPred(''); setObj(''); }}>{s.qReset}</button>
        <datalist id="lab-subjects">{info.subjects.map((i) => <option key={i} value={shorten(i)} />)}</datalist>
      </div>
      <pre className="mono lab-code">{`SELECT * WHERE {\n  ${v(subj, 's')} ${v(pred, 'p')} ${v(obj, 'o')} .\n}`}</pre>
      <div aria-live="polite">
        {bad ? <p className="notice warn">{s.qBad}</p> : (
          <>
            <p className="small muted" style={{ margin: '12px 0 8px' }}>{s.qCount.replace('{count}', results.length.toLocaleString()).replace('{total}', store.size.toLocaleString())}{results.length > 200 ? ` ${s.qLimit}` : ''}</p>
            {results.length === 0 ? <p className="empty">{s.qNone}</p> : (
              <div className="table-scroll" style={{ maxHeight: 520, overflowY: 'auto' }}>
                <table className="mono triples">
                  <thead><tr><th>{s.qSubject}</th><th>{s.qPredicate}</th><th>{s.qObject}</th></tr></thead>
                  <tbody>{results.slice(0, 200).map((q, i) => <tr key={i}><td>{term(q.subject, 's')}</td><td>{term(q.predicate, 's')}</td><td>{term(q.object, 'o')}</td></tr>)}</tbody>
                </table>
              </div>
            )}
          </>
        )}
      </div>
    </section>
  );
}

/* ---------- 형식 변환: 같은 트리플을 다른 표기법으로 적는다 ---------- */
const FORMATS = [['Turtle', 'ttl'], ['N-Triples', 'nt'], ['TriG', 'trig'], ['N-Quads', 'nq']] as const;
export function ConvertTab({ quads, prefixes, s }: { quads: N3Quad[]; prefixes: Record<string, string>; s: S }) {
  const [format, setFormat] = useState<(typeof FORMATS)[number][0]>('N-Triples');
  const [out, setOut] = useState('');
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    const usable = Object.fromEntries(Object.entries(prefixes).filter(([p, ns]) => p && ns));
    const w = new Writer({ format, prefixes: format === 'Turtle' || format === 'TriG' ? usable : undefined });
    w.addQuads(quads);
    w.end((err, result) => setOut(err ? String(err.message) : result));
    setCopied(false);
  }, [quads, prefixes, format]);
  const ext = FORMATS.find((f) => f[0] === format)![1];
  const download = () => {
    const url = URL.createObjectURL(new Blob([out], { type: 'text/plain;charset=utf-8' }));
    const a = Object.assign(document.createElement('a'), { href: url, download: `ontology.${ext}` });
    a.click();
    URL.revokeObjectURL(url);
  };
  return (
    <section className="section" style={{ paddingTop: 36 }}>
      <h2>{s.cTitle}</h2>
      <p className="section-note">{s.cNote}</p>
      <div className="tabs" role="group" aria-label={s.cFormat}>
        {FORMATS.map(([f]) => <a key={f} role="button" tabIndex={0} aria-current={f === format ? 'page' : undefined} onClick={() => setFormat(f)} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setFormat(f); } }} style={{ cursor: 'pointer' }}>{f}</a>)}
      </div>
      <p className="small muted" style={{ margin: '12px 0 8px' }} aria-live="polite">{s.cSame.replace('{count}', quads.length.toLocaleString()).replace('{lines}', out.split('\n').length.toLocaleString()).replace('{chars}', out.length.toLocaleString())}</p>
      <textarea className="lab-out mono" readOnly value={out} spellCheck={false} aria-label={format} />
      <div className="actions" style={{ marginTop: 10 }}>
        <button type="button" className="btn" onClick={() => { navigator.clipboard?.writeText(out).then(() => setCopied(true)).catch(() => setCopied(false)); }}>{copied ? s.cCopied : s.cCopy}</button>
        <button type="button" className="btn ghost" onClick={download}>{s.cDownload.replace('{ext}', ext)}</button>
      </div>
      <p className="small muted" style={{ marginTop: 10 }}>{s.cUnsupported}</p>
    </section>
  );
}

// 허브가 추출해 둔 용어 정보에서 Turtle을 다시 만든다 (원본 파일 전체가 아니라 클래스·속성의 핵심 사실만).
type HubTerm = { iri: string; label: string; labels?: Record<string, string>; comment: string | null; parents?: string[]; kind?: string; domain?: string[]; range?: string[]; own?: boolean };
export function termsToTurtle(d: { prefix: string; namespace: string; classes: HubTerm[]; properties: HubTerm[] }): Promise<string> {
  const { literal, quad } = DataFactory;
  const quads: N3Quad[] = [];
  const add = (sub: string, p: string, o: N3Term) => quads.push(quad(namedNode(sub), namedNode(p), o));
  const describe = (t: HubTerm) => {
    const labels = Object.entries(t.labels || {}).filter(([l]) => l !== 'und');
    if (labels.length) for (const [lang, text] of labels) add(t.iri, RDFS + 'label', literal(text, lang));
    else add(t.iri, RDFS + 'label', literal(t.label));
    if (t.comment) add(t.iri, RDFS + 'comment', literal(t.comment, 'en'));
  };
  for (const c of d.classes) {
    if (!c.own) continue;
    add(c.iri, RDF + 'type', namedNode(OWL + 'Class'));
    describe(c);
    for (const p of c.parents || []) add(c.iri, RDFS + 'subClassOf', namedNode(p));
  }
  const KIND: Record<string, string> = { object: OWL + 'ObjectProperty', datatype: OWL + 'DatatypeProperty', annotation: OWL + 'AnnotationProperty', property: RDF + 'Property' };
  for (const p of d.properties) {
    if (!p.own) continue;
    add(p.iri, RDF + 'type', namedNode(KIND[p.kind || 'property'] || RDF + 'Property'));
    describe(p);
    for (const x of p.domain || []) add(p.iri, RDFS + 'domain', namedNode(x));
    for (const x of p.range || []) add(p.iri, RDFS + 'range', namedNode(x));
    for (const x of p.parents || []) add(p.iri, RDFS + 'subPropertyOf', namedNode(x));
  }
  const safe = /^[A-Za-z][\w-]*$/.test(d.prefix) ? d.prefix.toLowerCase() : 'ns';
  return new Promise((resolve, reject) => {
    const w = new Writer({ format: 'Turtle', prefixes: { [safe]: d.namespace, rdf: RDF, rdfs: RDFS, owl: OWL } });
    w.addQuads(quads);
    w.end((err, result) => (err ? reject(err) : resolve(result)));
  });
}

/* ---------- SPARQL: 파일 전체를 브라우저 안의 SPARQL 1.1 엔진(Oxigraph)에 담아 질의한다 ---------- */
const EXAMPLES: [string, (p: string) => string][] = [
  ['classes', (p) => `${p}SELECT ?class ?label (COUNT(?sub) AS ?subclasses) WHERE {\n  ?class a owl:Class .\n  OPTIONAL { ?class rdfs:label ?label }\n  OPTIONAL { ?sub rdfs:subClassOf ?class }\n}\nGROUP BY ?class ?label\nORDER BY DESC(?subclasses)\nLIMIT 20`],
  ['properties', (p) => `${p}SELECT ?property ?domain ?range WHERE {\n  ?property a ?kind .\n  VALUES ?kind { owl:ObjectProperty owl:DatatypeProperty rdf:Property }\n  OPTIONAL { ?property rdfs:domain ?domain }\n  OPTIONAL { ?property rdfs:range ?range }\n}\nLIMIT 50`],
  ['ancestors', (p) => `${p}SELECT ?class (COUNT(DISTINCT ?ancestor) AS ?depth) WHERE {\n  ?class rdfs:subClassOf+ ?ancestor .\n  FILTER(isIRI(?ancestor))\n}\nGROUP BY ?class\nORDER BY DESC(?depth)\nLIMIT 20`],
  ['unlabelled', (p) => `${p}ASK {\n  ?class a owl:Class .\n  FILTER(isIRI(?class))\n  FILTER NOT EXISTS { ?class rdfs:label ?label }\n}`],
];
export function SparqlTab({ quads, prefixes, s }: { quads: N3Quad[]; prefixes: Record<string, string>; s: S }) {
  const { shorten } = useNames(prefixes);
  const header = useMemo(() => Object.entries({ ...BASE_PREFIXES, ...prefixes }).filter(([p, ns]) => p && ns).map(([p, ns]) => `PREFIX ${p}: <${ns}>`).join('\n') + '\n\n', [prefixes]);
  const [query, setQuery] = useState(() => EXAMPLES[0][1](header));
  const [store, setStore] = useState<OxStore | null>(null);
  const [reason, setReason] = useState(false);
  const [inferred, setInferred] = useState<number | null>(null);
  const [loadError, setLoadError] = useState('');
  const [out, setOut] = useState<Outcome | null>(null);
  const [running, setRunning] = useState(false);
  // 파일이 바뀌면 저장소를 새로 만든다. N-Quads로 적어 넘기면 접두어와 기준 IRI 문제가 생기지 않는다.
  useEffect(() => {
    let alive = true;
    setStore(null); setOut(null); setLoadError(''); setInferred(null);
    const w = new Writer({ format: 'N-Quads' });
    w.addQuads(quads);
    w.end((err, nq) => {
      if (err) { setLoadError(String(err.message)); return; }
      makeStore(nq, 'application/n-quads').then((st) => { if (!alive) return; if (reason) setInferred(infer(st)); setStore(st); }).catch((e) => { if (alive) setLoadError(String(e?.message || e)); });
    });
    return () => { alive = false; };
  }, [quads, reason]);
  useEffect(() => { setQuery(EXAMPLES[0][1](header)); }, [header]);
  const run = () => { if (!store) return; setRunning(true); setTimeout(() => { setOut(runQuery(store, query, 200)); setRunning(false); }, 0); };
  // IRI만 접두어로 줄이고, 리터럴·빈 노드·수는 그대로 보여 준다.
  const cell = (v: string) => (v.startsWith('"') || v.startsWith('_:') || !/^[a-z][\w+.-]*:/i.test(v) ? v : shorten(v));
  return (
    <section className="section" style={{ paddingTop: 36 }}>
      <h2>{s.sTitle}</h2>
      <p className="section-note">{s.sNote}</p>
      <div className="tabs" role="group" aria-label={s.sExamples}>
        {EXAMPLES.map(([k, f]) => <a key={k} role="button" tabIndex={0} onClick={() => setQuery(f(header))} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setQuery(f(header)); } }}>{s[`sEx_${k}`]}</a>)}
      </div>
      <textarea className="lab-out mono lab-sparql" value={query} onChange={(e) => setQuery(e.target.value)} onKeyDown={(e) => { if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') { e.preventDefault(); run(); } }} spellCheck={false} aria-label="SPARQL" />
      <div className="actions" style={{ marginTop: 10, alignItems: 'center' }}>
        <button type="button" className="btn" disabled={!store || running} onClick={run}>{!store && !loadError ? s.sLoading : running ? s.sRunning : s.sRun}</button>
        <span className="small muted">{s.sShortcut}</span>
        <label className="cq-reason"><input type="checkbox" checked={reason} onChange={(e) => setReason(e.target.checked)} /> {s.reasonToggle}</label>
      </div>
      {inferred !== null && <p className="small muted">{s.reasonAdded.replace('{count}', inferred.toLocaleString())}</p>}
      {loadError && <p className="notice warn" role="alert">{loadError}</p>}
      <div aria-live="polite">
        {out?.kind === 'error' && <p className="notice warn mono" role="alert">{out.message}</p>}
        {out?.kind === 'ask' && <p className="lab-ask"><strong>ASK → {String(out.value)}</strong> <span className="small muted">{out.ms} ms</span></p>}
        {out?.kind === 'select' && (
          <>
            <p className="small muted" style={{ margin: '14px 0 6px' }}>{s.sRows.replace('{count}', out.total.toLocaleString())}{out.total > out.rows.length ? ' ' + s.sShown.replace('{count}', String(out.rows.length)) : ''} · {out.ms} ms</p>
            {out.total > 0 && <div className="lab-table"><table><thead><tr>{out.vars.map((v) => <th key={v}>?{v}</th>)}</tr></thead><tbody>{out.rows.map((r, i) => <tr key={i}>{out.vars.map((v) => <td key={v} className="mono">{r[v] ? cell(r[v]) : ''}</td>)}</tr>)}</tbody></table></div>}
          </>
        )}
        {out?.kind === 'graph' && (
          <>
            <p className="small muted" style={{ margin: '14px 0 6px' }}>{s.sTriples.replace('{count}', out.total.toLocaleString())} · {out.ms} ms</p>
            <textarea className="lab-out mono" readOnly value={out.ntriples} spellCheck={false} aria-label="N-Triples" />
          </>
        )}
      </div>
      <p className="small muted" style={{ marginTop: 10 }}>{s.sLimits}</p>
    </section>
  );
}
