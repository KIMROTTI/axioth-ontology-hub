// 온톨로지 페이지의 "이 온톨로지 쓰기": 복사해서 바로 쓸 수 있는 시작 코드.
// 예시의 클래스와 속성은 그 온톨로지에서 연결이 가장 많은 클래스와, 그 클래스에 실제로 맞는 속성을 고른다.

type T = { iri: string; own?: boolean; kind?: string; domain?: string[]; range?: string[] };
type R = { prefix: string; namespace: string; ontologyIri?: string | null; distributions: { url: string; format: string }[] };
export type Snippets = { turtle: string; sparql: string; python: string };

const RDFS = 'http://www.w3.org/2000/01/rdf-schema#';

export function buildSnippets(r: R, central: string | null, properties: T[]): Snippets {
  const p = /^[A-Za-z][\w-]*$/.test(r.prefix) ? r.prefix.toLowerCase() : 'ns';
  const ns = r.namespace;
  const term = (iri: string) => {
    const local = iri.startsWith(ns) ? iri.slice(ns.length) : null;
    return local && /^[A-Za-z_][\w.-]*$/.test(local) && !local.endsWith('.') ? `${p}:${local}` : `<${iri}>`;
  };
  // owl:imports에는 내려받을 수 있는 주소를 쓴다. 온톨로지 IRI가 '#'으로 끝나면 정의 파일 주소를 쓴다.
  const file = r.distributions.find((d) => d.format !== 'OBO' && d.format !== 'OBO Graphs JSON') ?? r.distributions[0];
  const importIri = r.ontologyIri && !/[#/]$/.test(r.ontologyIri) ? r.ontologyIri : file?.url ?? r.ontologyIri ?? ns;
  const own = properties.filter((x) => x.own);
  const fits = (x: T) => !!central && !!x.domain?.includes(central);
  const objectProp = own.find((x) => x.kind === 'object' && fits(x) && x.range?.length) ?? own.find((x) => x.kind === 'object' && x.domain?.length && x.range?.length);
  const dataProp = own.find((x) => x.kind === 'datatype' && fits(x));
  const cls = central ?? objectProp?.domain?.[0] ?? null;

  const ttl = [
    `@prefix ${p}: <${ns}> .`,
    '@prefix owl: <http://www.w3.org/2002/07/owl#> .',
    '@prefix ex: <https://example.org/my-ontology#> .',
    '',
    '<https://example.org/my-ontology> a owl:Ontology ;',
    `    owl:imports <${importIri}> .`,
  ];
  if (cls) {
    const subject = objectProp && objectProp.domain?.[0] !== cls ? objectProp.domain![0] : cls;
    ttl.push('', `ex:example1 a ${term(subject)}${objectProp || (dataProp && subject === cls) ? ' ;' : ' .'}`);
    if (objectProp) ttl.push(`    ${term(objectProp.iri)} ex:example2${dataProp && subject === cls ? ' ;' : ' .'}`);
    if (dataProp && subject === cls) ttl.push(`    ${term(dataProp.iri)} "…" .`);
    if (objectProp?.range?.[0]) ttl.push('', `ex:example2 a ${term(objectProp.range[0])} .`);
  }

  const sparql = [
    `PREFIX ${p}: <${ns}>`,
    `PREFIX rdfs: <${RDFS}>`,
    '',
    'SELECT ?item ?label WHERE {',
    `  ?item a ${cls ? term(cls) : '?type'} .`,
    '  OPTIONAL { ?item rdfs:label ?label }',
    '}',
    'LIMIT 25',
  ];

  const xml = file && /RDF\/XML/.test(file.format);
  const python = [
    'from rdflib import Graph, Namespace, RDF, OWL',
    '',
    'g = Graph()',
    `g.parse("${file?.url ?? importIri}"${xml ? ', format="xml"' : ''})`,
    `${p.toUpperCase().replace(/-/g, '_')} = Namespace("${ns}")`,
    `g.bind("${p}", ${p.toUpperCase().replace(/-/g, '_')})`,
    '',
    'print(len(g), "triples")',
    'for c in g.subjects(RDF.type, OWL.Class):',
    '    print(g.namespace_manager.normalizeUri(c))',
  ];
  return { turtle: ttl.join('\n'), sparql: sparql.join('\n'), python: python.join('\n') };
}
