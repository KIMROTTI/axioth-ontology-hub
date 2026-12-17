'use client';
import { keyOf } from '../../scripts/ingest/names.mjs';
import { parseProject, ontologyTurtle, dataTurtle } from '@/lib/flow';
import Link from 'next/link';
import { Parser, type N3Quad } from 'n3';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { extract } from '../../scripts/ingest/extract.mjs';
import { BASE_PREFIXES, ConvertTab, QueryTab, termsToTurtle, SparqlTab } from './LabTools';
import TermGraph from './TermGraph';
import type { Term } from '@/lib/catalog';
import { analyzeTerms, ClassTree, termLabel, type TermViews } from '@/lib/termviews';

import type { IriCheck } from '@/lib/iricheck';
import { checkQuality, type QualityCheck } from '@/lib/quality';
import { buildDoc } from '@/lib/docgen';
type S = Record<string, string>;
type Hub = { reuse: { ns: string; count: number; slug: string; name: string; prefix: string }[]; check?: IriCheck[]; ontologies: { slug: string; name: string; prefix: string; score: number; shared: string[]; reused: boolean }[]; publications: { slug: string; title: string; year: number | null; score: number; shared: string[] }[] };
type Result = {
  triples: number; classes: number; properties: number; ownNs: string;
  header: { ontologyIri: string; title: string | null; versionInfo: string | null; versionIri: string | null; license: string | null } | null;
  views: TermViews; namespaces: Map<string, { count: number; examples: string[] }>; text: string;
  // 외부 용어 확인용: 네임스페이스마다 파일이 가져다 쓴 용어의 지역 이름 (파일이 직접 정의한 것은 뺀다).
  external: Record<string, string[]>;
  quality: QualityCheck[];
  // 문서 내보내기에 쓰는 원래 추출 결과.
  extracted: { classes: Term[]; properties: Term[]; header: Parameters<typeof buildDoc>[2] };
};
const CORE = ['http://www.w3.org/1999/02/22-rdf-syntax-ns#', 'http://www.w3.org/2000/01/rdf-schema#', 'http://www.w3.org/2002/07/owl#', 'http://www.w3.org/2001/XMLSchema#'];
// OBO 용어는 접두어까지를 네임스페이스로 본다 (…/obo/BFO_0000001 → …/obo/BFO_).
const nsOf = (iri: string) => iri.match(/^http:\/\/purl\.obolibrary\.org\/obo\/[A-Za-z]+_/)?.[0] ?? iri.replace(/[^#/]*$/, '');

export const SAMPLE = `@prefix ex:   <https://example.org/shelter#> .
@prefix owl:  <http://www.w3.org/2002/07/owl#> .
@prefix rdfs: <http://www.w3.org/2000/01/rdf-schema#> .
@prefix xsd:  <http://www.w3.org/2001/XMLSchema#> .
@prefix dcterms: <http://purl.org/dc/terms/> .
@prefix foaf: <http://xmlns.com/foaf/0.1/> .
@prefix org:  <http://www.w3.org/ns/org#> .
@prefix prov: <http://www.w3.org/ns/prov#> .
@prefix time: <http://www.w3.org/2006/time#> .

<https://example.org/shelter> a owl:Ontology ;
    dcterms:title "Animal Shelter Ontology"@en ;
    dcterms:description "Animals in a shelter, the people who adopt them, and the adoption process."@en ;
    owl:versionInfo "0.1" ;
    dcterms:license <https://creativecommons.org/licenses/by/4.0/> .

ex:Animal a owl:Class ; rdfs:label "Animal"@en, "동물"@ko ; rdfs:comment "A living animal cared for by a shelter."@en .
ex:Cat a owl:Class ; rdfs:subClassOf ex:Animal ; rdfs:label "Cat"@en, "고양이"@ko .
ex:Dog a owl:Class ; rdfs:subClassOf ex:Animal ; rdfs:label "Dog"@en, "개"@ko ; owl:disjointWith ex:Cat .
ex:Kitten a owl:Class ; rdfs:subClassOf ex:Cat ; rdfs:label "Kitten"@en .
ex:Shelter a owl:Class ; rdfs:subClassOf org:Organization ; rdfs:label "Shelter"@en, "보호소"@ko ; rdfs:comment "An organisation that houses animals until they are adopted."@en .
ex:Adoption a owl:Class ; rdfs:subClassOf prov:Activity ; rdfs:label "Adoption"@en, "입양"@ko ; rdfs:comment "The activity by which a person takes responsibility for an animal."@en .
ex:HealthCheck a owl:Class ; rdfs:subClassOf prov:Activity ; rdfs:label "Health check"@en .
ex:Vaccination a owl:Class ; rdfs:subClassOf ex:HealthCheck ; rdfs:label "Vaccination"@en .

ex:housedIn a owl:ObjectProperty ; rdfs:domain ex:Animal ; rdfs:range ex:Shelter ; rdfs:label "housed in"@en .
ex:adoptedBy a owl:ObjectProperty ; rdfs:domain ex:Animal ; rdfs:range foaf:Person ; rdfs:label "adopted by"@en .
ex:adoptedAnimal a owl:ObjectProperty ; rdfs:domain ex:Adoption ; rdfs:range ex:Animal ; rdfs:label "adopted animal"@en .
ex:adopter a owl:ObjectProperty ; rdfs:subPropertyOf prov:wasAssociatedWith ; rdfs:domain ex:Adoption ; rdfs:range foaf:Person ; rdfs:label "adopter"@en .
ex:checked a owl:ObjectProperty ; rdfs:domain ex:HealthCheck ; rdfs:range ex:Animal ; rdfs:label "checked"@en .
ex:arrivedAt a owl:ObjectProperty ; rdfs:domain ex:Animal ; rdfs:range time:Instant ; rdfs:label "arrived at"@en .
ex:chipNumber a owl:DatatypeProperty ; rdfs:domain ex:Animal ; rdfs:range xsd:string ; rdfs:label "chip number"@en .
`;

// 접두어 선언까지 함께 받기 위해 콜백 방식으로 파싱한다.
function parseAll(text: string): Promise<{ quads: N3Quad[]; prefixes: Record<string, string> }> {
  return new Promise((resolve, reject) => {
    const quads: N3Quad[] = [];
    new Parser({ baseIRI: 'https://example.org/upload/' }).parse(text, (err, quad, prefixes) => {
      if (err) reject(err);
      else if (quad) quads.push(quad);
      else resolve({ quads, prefixes: { ...BASE_PREFIXES, ...(prefixes || {}) } });
    });
  });
}

function analyze(quads: N3Quad[], locale: string): Result | { triples: number } {
  const ex = extract(quads, '') as { classes: Term[]; properties: Term[]; header: Result['header'] & { imports: string[] } | null; tripleCount: number };
  const terms = [...ex.classes, ...ex.properties];
  if (!terms.length) return { triples: quads.length };
  // 자체 네임스페이스: 정의된 용어가 가장 많이 속한 네임스페이스로 추정한다.
  const count = new Map<string, number>();
  for (const t of terms) count.set(nsOf(t.iri), (count.get(nsOf(t.iri)) || 0) + 1);
  const ownNs = [...count].sort((a, b) => b[1] - a[1])[0][0];
  for (const t of terms) t.own = t.iri.startsWith(ownNs);
  // 다른 네임스페이스의 용어를 얼마나 쓰는지 센다 (RDF·RDFS·OWL·XSD는 모든 파일이 쓰므로 뺀다).
  const used = new Map<string, Set<string>>();
  for (const q of quads) for (const term of [q.subject, q.predicate, q.object]) {
    if (term.termType !== 'NamedNode') continue;
    const ns = nsOf(term.value);
    if (!ns || ns === ownNs || CORE.includes(ns) || !/^https?:/.test(ns) || ns === term.value) continue;
    if (!used.has(ns)) used.set(ns, new Set());
    used.get(ns)!.add(term.value);
  }
  const namespaces = new Map([...used].map(([ns, set]) => [ns, { count: set.size, examples: [...set].slice(0, 4).map((i) => i.slice(ns.length)) }]));
  const defined = new Set(terms.map((t) => t.iri));
  const external = Object.fromEntries([...used].slice(0, 100).map(([ns, set]) => [ns, [...set].filter((i) => !defined.has(i)).slice(0, 400).map((i) => i.slice(ns.length))]));
  const own = terms.filter((t) => t.own && !t.deprecated);
  return {
    triples: quads.length, ownNs, header: ex.header, namespaces, external,
    quality: checkQuality(ex.classes, ex.properties, ex.header, quads, ownNs),
    extracted: { classes: ex.classes, properties: ex.properties, header: ex.header },
    classes: ex.classes.filter((c) => c.own && !c.deprecated).length, properties: ex.properties.filter((p) => p.own && !p.deprecated).length,
    views: analyzeTerms(ex, locale),
    text: [ex.header?.title, (ex.header as { description?: string } | null)?.description, ...own.slice(0, 400).map((t) => `${t.label} ${t.label} ${(t.comment || '').slice(0, 200)}`)].filter(Boolean).join(' '),
  };
}

type Tab = 'analyze' | 'query' | 'sparql' | 'convert';
// 품질 점검 결과. 통과한 항목은 짧게, 걸린 항목은 수와 예시를 보여 준다.
function QualityReport({ checks, locale, s }: { checks: QualityCheck[]; locale: string; s: S }) {
  const passed = checks.filter((c) => !c.count).length;
  const n = (v: number) => v.toLocaleString(locale);
  return (
    <section className="section" style={{ paddingTop: 48 }} id="quality">
      <h2>{s.qaTitle} <span className="small muted qa-score">{s.qaPassed.replace('{pass}', n(passed)).replace('{total}', n(checks.length))}</span></h2>
      <p className="section-note">{s.qaNote}</p>
      <ul className="qa-list">
        {checks.map((c) => (
          <li key={c.id} className={c.count ? 'warn' : 'ok'}>
            <span className="qa-mark" aria-hidden="true">{c.count ? '!' : '✓'}</span>
            <div>
              <strong>{s[`qa_${c.id}`]}</strong>{' '}
              <span className="small muted">{c.count ? (c.id === 'header' ? s.qaMissing.replace('{list}', c.examples.join(', ')) : s.qaCount.replace('{count}', n(c.count)).replace('{total}', n(c.total))) : s.qaOk}</span>
              {c.count > 0 && c.id !== 'header' && <p className="mono small qa-ex" lang="en">{c.examples.join(', ')}{c.count > c.examples.length ? ', …' : ''}</p>}
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

// 정렬 후보: 내 용어와 이름이 같은 허브 온톨로지의 용어. 사람이 고른 것만 SSSOM(매핑 표준 형식)으로 내보낸다.
type AlignCand = { slug: string; prefix: string; name: string; namespace: string; iri: string; label: string; comment: string | null };
type AlignMatch = { iri: string; label: string; kind: 'class' | 'property'; candidates: AlignCand[] };
const PREDICATES = ['skos:closeMatch', 'skos:exactMatch', 'skos:broadMatch', 'skos:narrowMatch'] as const;
function AlignPanel({ res, s, localOnly }: { res: Result; s: S; localOnly: boolean }) {
  const [state, setState] = useState<'idle' | 'loading' | 'error' | AlignMatch[]>('idle');
  const [pick, setPick] = useState<Record<string, string>>({});
  const own = [...res.extracted.classes.map((x) => ({ x, kind: 'class' as const })), ...res.extracted.properties.map((x) => ({ x, kind: 'property' as const }))]
    .filter(({ x }) => x.iri.startsWith(res.ownNs) && !x.deprecated);
  const [fileError, setFileError] = useState('');
  async function compare(file?: File) {
    if (!file) return;
    setFileError('');
    setPick({});
    setState('loading');
    try {
      if (file.size > 8 * 1024 * 1024) throw new Error(s.errorLarge);
      const { quads } = await parseAll(await file.text());
      const ref = extract(quads, '') as { classes: Term[]; properties: Term[] };
      const index = new Map<string, AlignCand[]>();
      const namespaces = new Map<string, string>();
      const keys = (x: Term) => [...new Set([keyOf(x.label || ''), keyOf(x.iri.replace(/^.*[#/]/, ''))])].filter(k => k.length >= 3);
      for (const [kind, terms] of [['class', ref.classes], ['property', ref.properties]] as const) {
        for (const x of terms) {
          if (x.deprecated || !/^https?:/.test(x.iri)) continue;
          const ns = nsOf(x.iri);
          if (!namespaces.has(ns)) namespaces.set(ns, 'ref' + (namespaces.size + 1));
          for (const key of keys(x)) {
            const id = kind + ':' + key;
            const list = index.get(id) || [];
            if (list.length < 4) list.push({ slug: '', name: file.name, prefix: namespaces.get(ns)!, namespace: ns,
              iri: x.iri, label: x.label || '', comment: x.comment || null });
            index.set(id, list);
          }
        }
      }
      setState(own.slice(0, 300).flatMap(({x, kind}) => {
        const hits = keys(x).flatMap(key => index.get(kind + ':' + key) || []).filter(c => c.iri !== x.iri);
        const candidates = [...new Set(hits)].slice(0, 3);
        return candidates.length ? [{ iri: x.iri, label: x.label || '', kind, candidates }] : [];
      }));
    } catch {
      setFileError(file.size > 8 * 1024 * 1024 ? s.errorLarge : s.loadError);
      setState('idle');
    }
  }
  const find = () => {
    setState('loading');
    fetch('/api/align', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ ns: res.ownNs, terms: own.slice(0, 300).map(({ x, kind }) => ({ iri: x.iri, label: x.label, kind })) }) })
      .then((r) => (r.ok ? r.json() : Promise.reject())).then((d) => setState(d.matches)).catch(() => setState('error'));
  };
  const chosen = Array.isArray(state) ? state.flatMap((m) => m.candidates.filter((c) => pick[`${m.iri} ${c.iri}`]).map((c) => ({ m, c, p: pick[`${m.iri} ${c.iri}`] }))) : [];
  const exportSssom = () => {
    const clean = (p: string) => p.replace(/[^A-Za-z0-9_]/g, '_') || 'ns';
    const prefixes = new Map<string, string>([['skos', 'http://www.w3.org/2004/02/skos/core#'], ['semapv', 'https://w3id.org/semapv/vocab/'], ['me', res.ownNs]]);
    const curie = (iri: string, prefix: string, ns: string) => { if (ns && iri.startsWith(ns)) { prefixes.set(prefix, ns); return `${prefix}:${iri.slice(ns.length)}`; } return iri; };
    const rows = chosen.map(({ m, c, p }) => [curie(m.iri, 'me', res.ownNs), m.label, p, curie(c.iri, clean(c.prefix), c.namespace), c.label, 'semapv:LexicalMatching', `same name; reviewed by hand in the Axioth Ontology Hub lab; ${c.name}`]);
    const date = new Date().toISOString().slice(0, 10);
    const tsv = [
      '# curie_map:', ...[...prefixes].map(([k, v]) => `#   ${k}: ${v}`),
      `# mapping_set_id: https://example.org/mappings/${date}`,
      '# license: https://w3id.org/sssom/license/unspecified',
      `# mapping_date: ${date}`,
      ['subject_id', 'subject_label', 'predicate_id', 'object_id', 'object_label', 'mapping_justification', 'comment'].join('\t'),
      ...rows.map((r) => r.map((v) => String(v).replace(/[\t\n]+/g, ' ')).join('\t')), '',
    ].join('\n');
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([tsv], { type: 'text/tab-separated-values;charset=utf-8' })); a.download = 'mappings.sssom.tsv'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };
  if (!own.length) return null;
  return (
    <section className="section" style={{ paddingTop: 48 }} id="align">
      <h2>{localOnly ? s.local : s.alTitle}</h2>
      {localOnly ? <>
        <label className="btn ghost">{s.local}<input className="sr" type="file" disabled={state === 'loading'} accept=".ttl,.trig,.nt,.nq,.n3" onChange={e => { compare(e.target.files?.[0]); e.target.value = ''; }} /></label>
        {fileError && <p role="alert">{fileError}</p>}
      </> : <>
      <p className="section-note">{s.alNote}</p>
      {state === 'idle' && <button type="button" className="btn ghost" onClick={find}>{s.alFind.replace('{count}', String(Math.min(own.length, 300)))}</button>}
      </>}
      {state === 'loading' && <p className="muted">{s.alLoading}</p>}
      {state === 'error' && <p className="notice warn">{s.hubError}</p>}
      {Array.isArray(state) && (state.length === 0 ? <p className="empty">{localOnly ? s.localNone : s.alNone}</p> : (
        <>
          <div className="table-scroll" style={{ marginTop: 12 }}>
            <table className="align-table">
              <thead><tr><th>{s.alMine}</th><th>{s.alCandidate}</th><th>{s.alRelation}</th></tr></thead>
              <tbody>
                {state.flatMap((m) => m.candidates.map((c, i) => (
                  <tr key={m.iri + c.iri}>
                    {i === 0 && <td rowSpan={m.candidates.length} lang="en"><strong>{m.label}</strong><br /><span className="mono small muted">{m.iri.slice(res.ownNs.length)}</span></td>}
                    <td lang="en"><a href={c.iri} rel="noopener noreferrer" className="mono">{c.prefix}:{c.iri.startsWith(c.namespace) ? c.iri.slice(c.namespace.length) : c.label}</a> <span className="small muted">{c.name}</span>{c.comment && <><br /><span className="small">{c.comment}</span></>}</td>
                    <td>
                      <select value={pick[`${m.iri} ${c.iri}`] || ''} onChange={(e) => setPick((p) => ({ ...p, [`${m.iri} ${c.iri}`]: e.target.value }))} aria-label={s.alRelation}>
                        <option value="">{s.alSkip}</option>
                        {PREDICATES.map((p) => <option key={p} value={p}>{p}</option>)}
                      </select>
                    </td>
                  </tr>
                )))}
              </tbody>
            </table>
          </div>
          <p className="lab-doc"><button type="button" className="btn" disabled={!chosen.length} onClick={exportSssom}>{s.alExport.replace('{count}', String(chosen.length))}</button><span className="small muted">{s.alExportNote}</span></p>
        </>
      ))}
    </section>
  );
}

// 외부 용어 확인 결과. 없다고 확실히 말할 수 있는 것(전체 목록이 있는 온톨로지)과, 허브가 가진 일부 목록에서 못 찾은 것을 나눠 보여 준다.
function IriReport({ check, locale, s }: { check: IriCheck[]; locale: string; s: S }) {
  const checked = check.reduce((n, c) => n + c.checked, 0);
  const bad = check.filter((c) => c.missing.length);
  const sure = bad.filter((c) => c.complete), unsure = bad.filter((c) => !c.complete);
  const name = (c: IriCheck, local: string) => (c.prefix ? `${c.prefix}:${local}` : c.ns + local);
  const row = (c: IriCheck) => c.missing.map((m) => (
    <li key={c.ns + m.local}>
      <code>{name(c, m.local)}</code>{' '}
      <span className="small muted">
        {m.deprecated ? s.iriDeprecated : (c.complete ? s.iriMissing : s.iriNotListed).replace('{name}', c.name)}
        {m.suggest && <> {s.iriSuggest.split('{term}')[0]}<code>{name(c, m.suggest)}</code>{s.iriSuggest.split('{term}')[1]}</>}
      </span>
    </li>
  ));
  return (
    <div className="iri-check">
      <h3>{s.iriTitle}</h3>
      <p className="small muted">{s.iriNote}</p>
      {!bad.length ? (
        <p className="iri-ok">{s.iriAllFound.replace('{count}', checked.toLocaleString(locale))}</p>
      ) : (
        <>
          {sure.length > 0 && <ul className="iri-list bad" lang="en">{sure.map(row)}</ul>}
          {unsure.length > 0 && <ul className="iri-list maybe" lang="en">{unsure.map(row)}</ul>}
          <p className="small muted">{s.iriSummary.replace('{count}', checked.toLocaleString(locale)).replace('{bad}', bad.reduce((n, c) => n + c.missing.length, 0).toLocaleString(locale))}</p>
        </>
      )}
    </div>
  );
}

// 허브에 있는 유명한 온톨로지를 바로 불러와 보는 버튼. 이름은 원래 표기 그대로 둔다.
const HUB_STARTERS = [['prov-o', 'PROV-O'], ['foaf', 'FOAF'], ['skos', 'SKOS'], ['sosa', 'SOSA']] as const;

// 공유 링크에 붙여 넣은 파일을 담는다: deflate로 줄여 base64url로. '#' 뒤에 두므로 서버로 가지 않는다.
const SHARE_MAX = 12000;
const toB64 = (u: Uint8Array) => btoa(String.fromCharCode(...u)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const fromB64 = (s: string) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
async function pack(text: string) { return toB64(new Uint8Array(await new Response(new Blob([text]).stream().pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer())); }
async function unpack(code: string) { return new Response(new Blob([fromB64(code)]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text(); }

export default function LabAnalyzer({ localOnly = false, locale, s, autoSample, load: loadSlug, url: loadUrlParam, initialTab, children }: { localOnly?: boolean; locale: string; s: S; autoSample?: boolean; load?: string; url?: string; initialTab?: string; children?: ReactNode }) {
  const [parsed, setParsed] = useState<{ quads: N3Quad[]; prefixes: Record<string, string> } | null>(null);
  const [tab, setTab] = useState<Tab>(initialTab === 'query' || initialTab === 'sparql' || initialTab === 'convert' ? initialTab : 'analyze');
  const [noTerms, setNoTerms] = useState<number | null>(null);
  const [loaded, setLoaded] = useState<string | null>(null);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [res, setRes] = useState<Result | null>(null);
  const [hub, setHub] = useState<Hub | 'loading' | 'error' | null>(null);
  const [over, setOver] = useState(false);
  // 공유 링크를 만들 때 쓰는 출처: URL로 불러온 파일, 허브에서 불러온 온톨로지.
  const [fromUrl, setFromUrl] = useState<string | null>(null);
  const [hubSlug, setHubSlug] = useState<string | null>(null);
  const [shareMsg, setShareMsg] = useState<string | null>(null);
  const out = useRef<HTMLDivElement>(null);

  const run = (value: string) => {
    setError(null); setRes(null); setHub(null); setParsed(null); setNoTerms(null);
    const v = value.trim();
    if (!v) { setError(s.errorEmpty); return; }
    if (v.length > 8 * 1024 * 1024) { setError(s.errorLarge); return; }
    if (/^<\?xml|^<rdf:RDF|^<!DOCTYPE/i.test(v)) { setError(s.errorXml); return; }
    setBusy(true);
    // 버튼 상태가 먼저 그려지도록 한 박자 뒤에 파싱한다.
    setTimeout(async () => {
      try {
        const p = await parseAll(v);
        setParsed(p);
        const r = analyze(p.quads, locale);
        if (!('views' in r)) { setNoTerms(r.triples); return; }
        setRes(r);
        if (localOnly) return;
        setHub('loading');
        try {
          const resp = await fetch('/api/lab', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ namespaces: Object.fromEntries([...r.namespaces].map(([ns, x]) => [ns, x.count])), terms: r.external, text: r.text }) });
          if (!resp.ok) throw new Error();
          setHub(await resp.json());
        } catch { setHub('error'); }
      } catch (e) {
        const err = e as { message?: string; context?: { line?: number } };
        const line = err.context?.line ?? Number(err.message?.match(/line (\d+)/)?.[1]) ?? 0;
        setError(s.errorParse.replace('{line}', String(line || '?')).replace('{message}', String(err.message || '').slice(0, 200)));
      } finally { setBusy(false); }
    }, 30);
  };
  const forget = () => { setLoaded(null); setFromUrl(null); setHubSlug(null); setShareMsg(null); };
  async function load(file?: File) {
    if (!file) return;
    forget();
    setParsed(null); setRes(null); setNoTerms(null); setHub(null); setText('');
    if (file.size > 8 * 1024 * 1024) return setError(s.errorLarge);
    try {
      let value = await file.text();
      if (/\.json$/i.test(file.name)) {
        const raw = JSON.parse(value);
        const project = parseProject(value, locale === 'ko' ? 'ko' : 'en');
        if (!project || raw.format !== 'axioth.project' || raw.version !== 1) throw new Error();
        value = ontologyTurtle(project) + '\n' + dataTurtle(project);
      }
      setText(value);
      run(value);
    } catch { setError(/\.json$/i.test(file.name) ? s.jsonError : s.loadError); }
  }
  // 공개된 파일을 URL로 불러온다. 다른 사이트는 브라우저에서 직접 받을 수 없는 경우가 많아 이 사이트 서버를 거친다.
  const loadUrl = (u: string) => {
    forget(); setError(null); setBusy(true);
    fetch('/api/fetch', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ url: u }) })
      .then(async (r) => { const d = await r.json(); if (!r.ok) throw new Error(d.error || 'unreachable'); return d as { text: string }; })
      .then((d) => { setBusy(false); setText(d.text); setFromUrl(u); run(d.text); })
      .catch((e: Error) => { setBusy(false); setError(s.urlError.replace('{reason}', s[`urlWhy_${e.message}`] || s.urlWhy_unreachable)); });
  };
  const share = async () => {
    const base = `${location.origin}/${locale}/make/check`;
    const q = new URLSearchParams();
    if (tab !== 'analyze') q.set('tab', tab);
    let link: string | null = null;
    if (fromUrl) { q.set('url', fromUrl); link = `${base}?${q}`; }
    else if (hubSlug) { q.set('load', hubSlug); link = `${base}?${q}`; }
    else {
      const code = await pack(text);
      if (code.length <= SHARE_MAX) link = `${base}${q.size ? `?${q}` : ''}#ttl=${code}`;
    }
    if (!link) { setShareMsg(s.shareTooLong); return; }
    try { await navigator.clipboard.writeText(link); setShareMsg(s.shareCopied); } catch { setShareMsg(link); }
  };
  // 허브의 온톨로지를 불러온다: 추출해 둔 용어 정보로 Turtle을 다시 만들어 같은 흐름으로 분석한다.
  const loadHub = (slug: string) => {
    setError(null);
    forget();
    fetch(`/api/terms/${slug}`).then((r) => (r.ok ? r.json() : Promise.reject())).then(async (d) => { const ttl = await termsToTurtle(d); setLoaded(d.name); setHubSlug(slug); setText(ttl); run(ttl); }).catch(() => setError(s.loadError));
  };
  useEffect(() => {
    const shared = location.hash.startsWith('#ttl=') ? location.hash.slice(5) : null;
    if (!localOnly && loadSlug) {
      loadHub(loadSlug);
    } else if (!localOnly && loadUrlParam) {
      loadUrl(loadUrlParam);
    } else if (shared) {
      unpack(shared).then((t) => { setText(t); run(t); }).catch(() => setError(s.shareBroken));
    } else if (autoSample) { setText(SAMPLE); run(SAMPLE); }
    /* eslint-disable-next-line */
  }, []);

  const h = res?.header;
  const matched = hub && typeof hub === 'object' ? new Set(hub.reuse.map((r) => r.ns)) : new Set<string>();
  const unmatched = res ? [...res.namespaces].filter(([ns]) => !matched.has(ns)).sort((a, b) => b[1].count - a[1].count) : [];
  const max = hub && typeof hub === 'object' ? Math.max(0.0001, hub.ontologies[0]?.score ?? 0, hub.publications[0]?.score ?? 0) : 1;
  return (
    <>
      {/* 이 화면의 주인공. 붙여 넣는 칸을 제목 바로 아래에 크게 두고, 파일 고르기와 분석 버튼은 칸 안 아래쪽에 모은다. 칸 전체에 파일을 끌어다 놓을 수 있다. */}
      <form
        className={`lab-input${over ? ' over' : ''}`} onSubmit={(e) => { e.preventDefault(); const v = text.trim(); if (!localOnly && /^https?:\/\/\S+$/.test(v)) loadUrl(v); else run(text); }}
        onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setOver(false); }}
        onDrop={(e) => { e.preventDefault(); setOver(false); load(e.dataTransfer.files[0]); }}
      >
        <label className="sr-only" htmlFor="lab-text">{s.input}</label>
        <textarea
          id="lab-text" lang="en" spellCheck={false} value={text} placeholder={localOnly ? s.input : `${s.input}\n${s.urlTip}\n\n${s.placeholder}`}
          onChange={(e) => { setText(e.target.value); forget(); }}
          onKeyDown={(e) => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); e.currentTarget.form?.requestSubmit(); } }}
        />
        <div className="lab-input-bar">
          <label className="btn ghost sm" style={{ cursor: 'pointer' }}>{s.file}<input type="file" accept=".ttl,.trig,.nt,.nq,.n3,.json,text/turtle" className="sr" onChange={(e) => load(e.target.files?.[0])} /></label>
          <span className="small muted lab-drop">{s.drop}</span>
          <button className="btn" type="submit" disabled={busy || !text.trim()}>{busy ? s.analyzing : initialTab && initialTab !== 'analyze' ? s.openData : s.analyze}</button>
        </div>
      </form>
      {!parsed && (
        <div className="cq-starters">
          <span>{s.starters}</span>
          <button type="button" onClick={() => { setLoaded(null); setText(SAMPLE); run(SAMPLE); }}>{s.sampleChip}</button>
          {!localOnly && HUB_STARTERS.map(([slug, name]) => <button key={slug} type="button" lang="en" onClick={() => loadHub(slug)}>{name}</button>)}
        </div>
      )}
      {!localOnly && <p className="small muted cq-privacy">{s.privacy}</p>}

      <div ref={out} aria-live="polite">
        {error && <p className="notice warn" style={{ marginTop: 20 }}>{error}</p>}
        {loaded && parsed && <p className="notice" style={{ marginTop: 20 }}>{s.loadedFrom.replace('{name}', loaded)}</p>}
        {fromUrl && parsed && <p className="notice" style={{ marginTop: 20 }}>{s.loadedUrl.split('{url}')[0]}<a href={fromUrl} rel="noopener noreferrer" className="mono" style={{ wordBreak: 'break-all' }}>{fromUrl}</a>{s.loadedUrl.split('{url}')[1]}</p>}
        {parsed && (
          <div className="lab-share">
            <button type="button" className="btn ghost sm" onClick={share}>{s.share}</button>
            {shareMsg && <span className="small muted" aria-live="polite" style={{ wordBreak: 'break-all' }}>{shareMsg}</span>}
          </div>
        )}
        {parsed && (
          <nav className="tabs" style={{ marginTop: 12 }}>
            {([['analyze', s.tabAnalyze], ['query', s.tabQuery], ['sparql', s.tabSparql], ['convert', s.tabConvert]] as const).map(([k, label]) => (
              <a key={k} role="button" tabIndex={0} aria-current={tab === k ? 'page' : undefined} style={{ cursor: 'pointer' }} onClick={() => setTab(k)} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setTab(k); } }}>{label}</a>
            ))}
          </nav>
        )}
        {parsed && tab === 'query' && <QueryTab quads={parsed.quads} prefixes={parsed.prefixes} s={s} />}
        {parsed && tab === 'sparql' && <SparqlTab quads={parsed.quads} prefixes={parsed.prefixes} s={s} />}
        {parsed && tab === 'convert' && <ConvertTab quads={parsed.quads} prefixes={parsed.prefixes} s={s} />}
        {tab === 'analyze' && noTerms !== null && <p className="notice warn" style={{ marginTop: 20 }}>{s.noTerms.replace('{count}', noTerms.toLocaleString(locale))}</p>}
        {tab === 'analyze' && res && (
          <>
            <section className="section" style={{ paddingTop: 40 }}>
              <h2>{s.result}</h2>
              <dl className="figures" style={{ marginTop: 14 }}>
                <div><dt>{s.classes}</dt><dd>{res.classes.toLocaleString(locale)}</dd></div>
                <div><dt>{s.properties}</dt><dd>{res.properties.toLocaleString(locale)}</dd></div>
                <div><dt>{s.triples}</dt><dd>{res.triples.toLocaleString(locale)}</dd></div>
                <div><dt>{s.reuse}</dt><dd>{hub && typeof hub === 'object' ? hub.reuse.length : localOnly ? '—' : '…'}</dd></div>
              </dl>
              <p className="small muted" style={{ marginTop: 8 }}>{s.figNote}</p>
              <p className="lab-doc">
                <button type="button" className="btn ghost sm" onClick={() => {
                  const html = buildDoc(res.extracted.classes, res.extracted.properties, res.extracted.header, res.ownNs, parsed?.prefixes ?? {}, new Date().toISOString().slice(0, 10));
                  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([html], { type: 'text/html;charset=utf-8' })); a.download = 'ontology-documentation.html'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
                }}>{s.docExport}</button>
                <span className="small muted">{s.docNote}</span>
              </p>
              <dl className="titleblock">
                <div className="wide"><dt>{s.ownNs}</dt><dd className="mono">{res.ownNs}</dd></div>
                <div><dt>{s.titleField}</dt><dd lang="en">{h?.title || <span className="muted">{s.unregistered}</span>}</dd></div>
                <div><dt>{s.ontologyIri}</dt><dd className="mono small">{h?.ontologyIri || <span className="muted">{s.unregistered}</span>}</dd></div>
                <div><dt>{s.version}</dt><dd>{h?.versionInfo || h?.versionIri || <span className="muted">{s.unregistered}</span>}</dd></div>
                <div><dt>{s.license}</dt><dd className="small">{h?.license || <span className="muted">{s.licenseUnknown}</span>}</dd></div>
              </dl>
            </section>

            {!loaded && <QualityReport checks={res.quality} locale={locale} s={s} />}
            {!loaded && <AlignPanel localOnly={localOnly} key={res.triples + res.ownNs} res={res} s={s} />}

            <section className="section" style={{ paddingTop: 48 }}>
              <h2>{s.reading}</h2>
              <div className="cols" style={{ marginTop: 16 }}>
                <div>
                  {res.views.reading.hubs.length > 0 && <><h3>{s.hubs}</h3><p className="small muted">{s.hubsNote}</p><div className="chips">{res.views.reading.hubs.map((x) => <span className="chip" key={x.iri}>{termLabel(x, locale).text}</span>)}</div></>}
                  {res.views.reading.roots.length > 0 && <><h3 style={{ marginTop: 20 }}>{s.roots}</h3><p className="small muted">{s.rootsNote}</p><div className="chips">{res.views.reading.roots.map((x) => <span className="chip" key={x.iri}>{termLabel(x, locale).text}</span>)}</div></>}
                </div>
                {res.views.reading.stmts.length > 0 && (
                  <div>
                    <h3>{s.statements}</h3>
                    <p className="small muted">{s.statementsNote}</p>
                    <ul className="stmts">{res.views.reading.stmts.map((x, i) => <li className="stmt" key={i}><span className="n">{x.s}</span><span className="p">{x.p}</span><span className="n">{x.o}</span></li>)}</ul>
                  </div>
                )}
              </div>
            </section>

            {res.views.tree.length > 0 && (
              <section className="section" style={{ paddingTop: 48 }}>
                <h2>{s.tree}</h2>
                <p className="section-note">{s.treeNote}</p>
                <ClassTree tree={res.views.tree} more={(n) => s.treeMore.replace('{count}', String(n))} />
              </section>
            )}

            {res.views.graph.nodes.length > 0 && (
              <section className="section" style={{ paddingTop: 48 }}>
                <h2>{s.graph}</h2>
                <p className="section-note">{s.graphNote}</p>
                <TermGraph key={res.triples + res.ownNs} nodes={res.views.graph.nodes} links={res.views.graph.links} unions={res.views.graph.unions} free={res.views.graph.free} strings={Object.fromEntries(Object.entries(s).filter(([k]) => k.startsWith('graph_')).map(([k, v]) => [k.slice(6), v]))} />
              </section>
            )}

            {!localOnly && <section className="section" style={{ paddingTop: 48 }}>
              <h2>{s.contact}</h2>
              <p className="section-note">{s.contactNote}</p>
              {hub === 'loading' && <p className="muted">{s.comparing}</p>}
              {hub === 'error' && <p className="notice warn">{s.hubError}</p>}
              {hub && typeof hub === 'object' && (
                <>
                  <h3 style={{ marginTop: 18 }}>{s.reuse}</h3>
                  <p className="small muted">{s.reuseNote}</p>
                  {hub.reuse.length === 0 ? <p className="empty">{s.reuseNone}</p> : (
                    <div className="table-scroll">
                      <table>
                        <thead><tr><th>{s.colOntology}</th><th>{s.usedTerms}</th></tr></thead>
                        <tbody>
                          {hub.reuse.map((r) => (
                            <tr key={r.ns}>
                              <td><Link href={`/${locale}/ontologies/${r.slug}`} lang="en">{r.name}</Link><span className="prefix">{r.prefix}</span><br /><span className="mono small muted">{r.ns}</span></td>
                              <td><span className="mono">{r.count}</span> <span className="mono small muted">{res.namespaces.get(r.ns)?.examples.join(', ')}</span></td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                  {hub.check && hub.check.length > 0 && <IriReport check={hub.check} locale={locale} s={s} />}
                  {unmatched.length > 0 && (
                    <details style={{ marginTop: 10 }}>
                      <summary>{s.unmatched} ({unmatched.length})</summary>
                      <ul className="small mono" style={{ margin: '6px 0 0', paddingLeft: 18 }}>{unmatched.slice(0, 40).map(([ns, x]) => <li key={ns}>{ns} <span className="muted">{x.count}</span></li>)}</ul>
                    </details>
                  )}
                  <p className="notice warn" style={{ marginTop: 28 }}>{s.caution}</p>
                  <div className="cols">
                    <div>
                      <h3>{s.simOntologies}</h3>
                      <ul className="rows" style={{ marginTop: 10 }}>
                        {hub.ontologies.map((o) => (
                          <li key={o.slug}>
                            <div><Link href={`/${locale}/ontologies/${o.slug}`} lang="en">{o.name}</Link><span className="prefix">{o.prefix}</span>{o.reused && <span className="tag ok" style={{ marginLeft: 8 }}>{s.alreadyUsed}</span>}<br /><span className="small muted">{s.shared} <span className="mono" lang="en">{o.shared.join(', ')}</span></span></div>
                            <div className="side"><span className="bar" style={{ width: 80 }}><i style={{ width: `${(o.score / max) * 100}%` }} /></span><span className="mono">{o.score.toFixed(2)}</span></div>
                          </li>
                        ))}
                      </ul>
                    </div>
                    {hub.publications.length > 0 && (
                      <div>
                        <h3>{s.simPublications}</h3>
                        <ul className="rows" style={{ marginTop: 10 }}>
                          {hub.publications.map((p) => (
                            <li key={p.slug}>
                              <div><Link href={`/${locale}/publications/${p.slug}`} lang="en">{p.title}</Link><br /><span className="small muted">{p.year ? `${p.year} · ` : ''}{s.shared} <span className="mono" lang="en">{p.shared.join(', ')}</span></span></div>
                              <div className="side"><span className="mono">{p.score.toFixed(2)}</span></div>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                </>
              )}
            </section>}
          </>
        )}
      </div>
      {!localOnly && !parsed && !busy && children}
    </>
  );
}
