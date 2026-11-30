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
    if (isClass) classes.push({ ...base, parents: iris(s, NS.rdfs + 'subClassOf') });
    else
      properties.push({
        ...base,
        kind: propKind,
        domain: iris(s, NS.rdfs + 'domain', NS.schema + 'domainIncludes', NS.schemaHttp + 'domainIncludes'),
        range: iris(s, NS.rdfs + 'range', NS.schema + 'rangeIncludes', NS.schemaHttp + 'rangeIncludes'),
        parents: iris(s, NS.rdfs + 'subPropertyOf'),
      });
  }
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

