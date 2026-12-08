// RDF 쿼드에서 클래스·속성·온톨로지 헤더를 뽑는다. 수집 배치와 브라우저(실험실)가 같은 코드를 쓴다.
export const NS = {
  rdf: 'http://www.w3.org/1999/02/22-rdf-syntax-ns#',
  rdfs: 'http://www.w3.org/2000/01/rdf-schema#',
  owl: 'http://www.w3.org/2002/07/owl#',
  skos: 'http://www.w3.org/2004/02/skos/core#',
  dct: 'http://purl.org/dc/terms/',
  dc: 'http://purl.org/dc/elements/1.1/',
  schema: 'https://schema.org/',
  schemaHttp: 'http://schema.org/',
  cc: 'http://creativecommons.org/ns#',
};
const CLASS_TYPES = new Set([NS.owl + 'Class', NS.rdfs + 'Class']);
const PROP_TYPES = {
  [NS.owl + 'ObjectProperty']: 'object',
  [NS.owl + 'DatatypeProperty']: 'datatype',
  [NS.owl + 'AnnotationProperty']: 'annotation',
  [NS.rdf + 'Property']: 'property',
};
const LANGS = ['en', 'ko', 'ja', 'zh'];
export const localName = (iri) => iri.replace(/^.*[#/]/, '') || iri;

/** 글이나 IRI에 적힌 DOI를 찾아 소문자로 돌려준다. 문장 끝의 구두점과 짝이 맞지 않는 닫는 괄호는 뗀다. */
export function findDois(text) {
  const out = new Set();
  let src = String(text || '');
  if (/10\.\d{4,9}%2f/i.test(src)) { try { src = decodeURIComponent(src); } catch { /* 그대로 쓴다 */ } }
  for (const m of src.matchAll(/\b10\.\d{4,9}\/[^\s"'<>\\^`{|}]+/g)) {
    let d = m[0];
    for (let prev = ''; prev !== d; ) {
      prev = d;
      d = d.replace(/[.,;:!?*]+$/, '');
      for (const [open, close] of ['()', '[]']) if (d.endsWith(close) && d.split(open).length < d.split(close).length) d = d.slice(0, -1);
    }
    if (/\/./.test(d)) out.add(d.toLowerCase());
  }
  return [...out];
}
// 온톨로지 헤더에서 문헌을 가리키는 속성. 온톨로지 자신의 식별자(DOI)나 설명문은 인용이 아니므로 읽지 않는다.
const CITE_PREDS = [
  NS.dct + 'bibliographicCitation', NS.dct + 'references', NS.dct + 'isReferencedBy', NS.dct + 'source', NS.dc + 'source',
  NS.rdfs + 'seeAlso', NS.schema + 'citation', NS.schemaHttp + 'citation',
];
const CITO = 'http://purl.org/spar/cito/';

export function extract(quads, namespace) {
  const bySubj = new Map();
  for (const q of quads) {
    const k = q.subject.value;
    if (!bySubj.has(k)) bySubj.set(k, []);
    bySubj.get(k).push(q);
  }
  const objs = (s, ...preds) => (bySubj.get(s) || []).filter((q) => preds.includes(q.predicate.value)).map((q) => q.object);
  const texts = (s, ...preds) => {
    const out = {};
    for (const p of preds) {
      for (const o of objs(s, p)) {
        if (o.termType !== 'Literal') continue;
        const lang = (o.language || '').toLowerCase().split('-')[0] || 'und';
        if (!(lang in out) && o.value.trim()) out[lang] = o.value.trim().replace(/\s+/g, ' ');
      }
    }
    return out;
  };
  // 같은 것을 가리키는 다른 이름(동의어): oboInOwl:hasExactSynonym, skos:altLabel. 영어와 언어 표시 없는 것만, 6개까지.
  // 라벨과 다른 이름으로 찾을 때 쓴다(FoodOn의 green tea (powdered)는 동의어가 matcha).
  const synonymsOf = (s, label) => {
    const out = [];
    for (const o of objs(s, 'http://www.geneontology.org/formats/oboInOwl#hasExactSynonym', NS.skos + 'altLabel')) {
      const lang = (o.language || '').toLowerCase().split('-')[0];
      const v = o.termType === 'Literal' && (!lang || lang === 'en') ? o.value.trim().replace(/\s+/g, ' ') : '';
      if (v && v.length <= 120 && v.toLowerCase() !== (label || '').toLowerCase() && !out.some((x) => x.toLowerCase() === v.toLowerCase())) out.push(v);
      if (out.length >= 6) break;
    }
    return out;
  };
  const pick = (m) => m.en ?? m.und ?? Object.values(m)[0] ?? null;
  const keepLangs = (m) => Object.fromEntries(Object.entries(m).filter(([l]) => LANGS.includes(l) || l === 'und'));
  // 빈 노드의 owl:unionOf 목록을 IRI 집합으로 펼친다.
  const expand = (term, depth = 0) => {
    if (term.termType === 'NamedNode') return [term.value];
    if (term.termType !== 'BlankNode' || depth > 3) return [];
    const out = [];
    for (const u of objs(term.value, NS.owl + 'unionOf')) {
      let node = u;
      let guard = 0;
      while (node && node.termType === 'BlankNode' && guard++ < 200) {
        for (const f of objs(node.value, NS.rdf + 'first')) out.push(...expand(f, depth + 1));
        node = objs(node.value, NS.rdf + 'rest')[0];
      }
    }
    return out;
  };
  const iris = (s, ...preds) => [...new Set(objs(s, ...preds).flatMap((o) => expand(o)))];
  // 제약(owl:Restriction)으로 적힌 클래스 사이의 관계를 모은다.
  // 예: C rdfs:subClassOf [ owl:onProperty P ; owl:someValuesFrom D ]  →  [P, D, '∃']
  // 세 번째 값은 제약의 종류: ∃(someValuesFrom), ∀(allValuesFrom), ≥n·≤n·=n(개수 제약이 걸린 onClass).
  // 값의 종류(문자열·숫자)를 가리키는 제약은 클래스 사이의 관계가 아니므로 뺀다.
  const notClass = (iri) => iri.startsWith('http://www.w3.org/2001/XMLSchema#') || iri === NS.rdfs + 'Literal';
  const restrictionsOf = (s) => {
    const out = new Map();
    const walk = (b, depth) => {
      if (depth > 4) return;
      for (const p of objs(b, NS.owl + 'onProperty')) {
        if (p.termType !== 'NamedNode') continue;
        const num = (k) => objs(b, NS.owl + k)[0]?.value;
        const card = num('qualifiedCardinality') != null ? `=${num('qualifiedCardinality')}` : num('minQualifiedCardinality') != null ? `≥${num('minQualifiedCardinality')}` : num('maxQualifiedCardinality') != null ? `≤${num('maxQualifiedCardinality')}` : '';
        for (const [k, q] of [['someValuesFrom', '∃'], ['allValuesFrom', '∀'], ['onClass', card]])
          for (const t of objs(b, NS.owl + k)) for (const iri of expand(t)) if (!notClass(iri) && out.size < 40) out.set(`${p.value}|${iri}|${q}`, q ? [p.value, iri, q] : [p.value, iri]);
      }
      for (const k of ['intersectionOf', 'unionOf'])
        for (const l of objs(b, NS.owl + k)) {
          let node = l, guard = 0;
          while (node && node.termType === 'BlankNode' && guard++ < 100) {
            for (const f of objs(node.value, NS.rdf + 'first')) if (f.termType === 'BlankNode') walk(f.value, depth + 1);
            node = objs(node.value, NS.rdf + 'rest')[0];
          }
        }
    };
    for (const o of objs(s, NS.rdfs + 'subClassOf', NS.owl + 'equivalentClass')) if (o.termType === 'BlankNode') walk(o.value, 0);
    return [...out.values()];
  };

  const classes = [];
  const properties = [];
  const seen = new Set();
  for (const [s, qs] of bySubj) {
    if (qs[0].subject.termType !== 'NamedNode' || seen.has(s)) continue;
    const types = qs.filter((q) => q.predicate.value === NS.rdf + 'type').map((q) => q.object.value);
    const isClass = types.some((t) => CLASS_TYPES.has(t));
    const propKind = types.map((t) => PROP_TYPES[t]).filter(Boolean).sort((a) => (a === 'property' ? 1 : -1))[0];
    if (!isClass && !propKind) continue;
    seen.add(s);
    const labels = texts(s, NS.rdfs + 'label', NS.skos + 'prefLabel');
    const comments = texts(s, 'http://purl.obolibrary.org/obo/IAO_0000115', NS.skos + 'definition', NS.rdfs + 'comment', NS.dct + 'description');
    const base = {
      iri: s,
      own: s.startsWith(namespace),
      label: pick(labels) || localName(s),
      labels: keepLangs(labels),
      comment: (pick(comments) || '').slice(0, 600) || null,
      deprecated: objs(s, NS.owl + 'deprecated').some((o) => o.value === 'true') || undefined,
    };
    const syn = synonymsOf(s, base.label);
    if (syn.length) base.synonyms = syn;
    if (isClass) { const rel = restrictionsOf(s); classes.push({ ...base, parents: iris(s, NS.rdfs + 'subClassOf'), ...(rel.length ? { rel } : {}) }); }
    else
      properties.push({
        ...base,
        kind: propKind,
        domain: iris(s, NS.rdfs + 'domain', NS.schema + 'domainIncludes', NS.schemaHttp + 'domainIncludes'),
        // rdfs:domain을 이름 있는 클래스로 둘 이상 적으면 교집합(모두에 속함)이다. 그 밖에 여럿이면 unionOf나 domainIncludes에서 온 합집합이다.
        ...(objs(s, NS.rdfs + 'domain').filter((o) => o.termType === 'NamedNode').length > 1 ? { domainAnd: true } : {}),
        range: iris(s, NS.rdfs + 'range', NS.schema + 'rangeIncludes', NS.schemaHttp + 'rangeIncludes'),
        // domainIncludes·rangeIncludes만 있으면 권장 사용처일 뿐 추론에 쓰이지 않는다. 화면이 "추론된다"고 말하지 않도록 따로 적는다.
        ...(!objs(s, NS.rdfs + 'domain').length && iris(s, NS.schema + 'domainIncludes', NS.schemaHttp + 'domainIncludes').length ? { domainLoose: true } : {}),
        ...(!objs(s, NS.rdfs + 'range').length && iris(s, NS.schema + 'rangeIncludes', NS.schemaHttp + 'rangeIncludes').length ? { rangeLoose: true } : {}),
        parents: iris(s, NS.rdfs + 'subPropertyOf'),
      });
  }
  // 헤더가 문헌을 가리키는 속성으로 적은 DOI. 값이 빈 노드면 그 노드에 적힌 값까지 한 단계 읽는다.
  const citationsOf = (s) => {
    const out = new Map();
    for (const q of bySubj.get(s) || []) {
      const p = q.predicate.value;
      if (!CITE_PREDS.includes(p) && !p.startsWith(CITO)) continue;
      const values = q.object.termType === 'BlankNode' ? (bySubj.get(q.object.value) || []).map((x) => x.object).filter((o) => o.termType !== 'BlankNode') : [q.object];
      for (const v of values) for (const doi of findDois(v.value)) if (!out.has(doi)) out.set(doi, p);
    }
    return [...out].slice(0, 20).map(([doi, predicate]) => ({ doi, predicate }));
  };
  // 온톨로지 헤더: owl:Ontology 주어가 여럿이면 서술이 가장 많은 것을 쓴다.
  let header = null;
  const ontSubjects = [...bySubj].filter(([, qs]) => qs.some((q) => q.predicate.value === NS.rdf + 'type' && q.object.value === NS.owl + 'Ontology')).sort((a, b) => b[1].length - a[1].length);
  if (ontSubjects.length) {
    const s = ontSubjects[0][0];
    const lic = objs(s, NS.dct + 'license', NS.cc + 'license', NS.dc + 'rights', NS.dct + 'rights')[0];
    const desc = pick(texts(s, NS.dct + 'description', NS.dc + 'description', NS.rdfs + 'comment'));
    header = {
      ontologyIri: s,
      versionIri: objs(s, NS.owl + 'versionIRI')[0]?.value || null,
      versionInfo: objs(s, NS.owl + 'versionInfo')[0]?.value || null,
      title: pick(texts(s, NS.dct + 'title', NS.dc + 'title', NS.rdfs + 'label')),
      description: desc && !/send them to|mailing list|public-[a-z-]+@/i.test(desc) ? desc.slice(0, 1200) : null,
      modified: objs(s, NS.dct + 'modified', NS.dc + 'date')[0]?.value || null,
      license: lic ? lic.value.slice(0, 300) : null,
      imports: objs(s, NS.owl + 'imports').map((o) => o.value),
      citations: citationsOf(s),
    };
  }
  // 다른 네임스페이스의 용어를 얼마나 참조하는지 (재사용 근거)
  const refs = new Map();
  for (const q of quads) {
    for (const t of [q.predicate, q.object]) {
      if (t.termType !== 'NamedNode' || t.value.startsWith(namespace)) continue;
      refs.set(t.value, (refs.get(t.value) || 0) + 1);
    }
  }
  return { classes, properties, header, refs, tripleCount: quads.length };
}

