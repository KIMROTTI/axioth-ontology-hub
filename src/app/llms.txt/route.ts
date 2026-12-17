import { POSTS } from '../../../content/blog';
import { LESSONS } from '../../../content/learn';
import { WHY_PAGES } from '../../../content/pages';
import { GLOSSARY } from '../../../content/glossary';
import { getCatalog } from '@/lib/catalog';
import { CONTACT_EMAIL, REPO_URL, SITE_NAME, SITE_URL } from '@/lib/site';

export const dynamic = 'force-static';

// llms.txt: 언어 모델이 이 사이트를 빠르게 파악하도록 핵심 설명과 주요 주소를 일반 텍스트로 제공한다.
export async function GET() {
  const cat = await getCatalog();
  const parsed = cat.resources.filter((r) => r.check.status === 'parsed').length;
  const u = (p: string) => `${SITE_URL}/en${p}`;
  const body = `# ${SITE_NAME}

> A catalogue of public ontologies and vocabularies, linked to their papers, standards and repositories, with class graphs, a map, an in-browser analysis lab and a beginner course on ontology concepts. Available in English, Korean, Japanese and Simplified Chinese.

As of ${cat.generatedAt.slice(0, 10)} the catalogue lists ${cat.resources.length} ontologies and vocabularies (${parsed} with a parsed definition file), ${cat.publications.length} papers and standards, and ${cat.relations.length} recorded relations. Data is collected from the OBO Foundry registry, Linked Open Vocabularies, Bioregistry, Crossref and publishers' own definition files.

How to read the data:
- A relation (imports, depends on, reuses terms) is recorded only when a definition file or a registry states it; its source is shown.
- Similarity is computed from shared words and is labelled as a candidate, never as a relation.
- Class and property counts cover what a file states directly, without imports or inference.
- Names, definitions and descriptions belong to their publishers. Site-written summaries and lessons are marked as such.

## Main pages
- [Why ontology](${u('/blog/why-ontology')}): when an ontology is worth it compared with relational joins, vector search and larger models, and when it is not
- [About](${u('/about')}): what this site does, where its data comes from, and what it does not do
- [Ontology catalogue](${u('/ontologies')}): search by name, prefix, IRI or a description in English
- [Map of ontologies](${u('/map')}): every ontology grouped by field, with keywords per field
- [Find a term](${u('/terms')}): which ontologies define a class or property with a given name, with definitions
- [Starter kits](${u('/kits')}): what each field's ontologies usually build on
- [Analyse your own ontology](${u('/make/check')}): analyse a Turtle file in the browser: check borrowed IRIs, quality checklist, alignment candidates (SSSOM), documentation export, SPARQL, format conversion
- [Competency questions](${u('/make/questions')}): draft the questions an ontology must answer, turn them into SPARQL tests and SHACL shapes
- [Question board](${u('/make/board')}): see an ontology's scope and progress through its competency questions: which are answerable, which concepts are missing, which terms no question reaches. Computed in the browser from your files, or from the command line
- [Persistent IRIs](${u('/blog/persistent-iris')}): how to give an ontology lasting, versioned IRIs
- [Design patterns](${u('/blog/ontology-design-patterns')}): n-ary relations, relations over time, roles, part-whole, quantities with units and code lists, each with Turtle
- [Real-world uses](${u('/cases')}): public cases built with ontologies and why they mattered
- [Medication safety monitor](${u('/cases/medication-safety')}): a simulated ward where SPARQL rules over HPO, MONDO and ChEBI raise drug alerts and show the ontology path behind each
- [Plant equipment monitor](${u('/cases/plant-monitor')}): a simulated machining hall on original SAREF, SAREF4INMA and QUDT triples, with unit conversion, unit-mismatch checks and chained quality holds
- [Blog](${u('/blog')}): practical notes on running ontologies and knowledge graphs
- [Papers and standards](${u('/publications')})
- [Repositories](${u('/tools')})

## Languages
- [한국어 홈](${SITE_URL}/ko)
- [日本語ホーム](${SITE_URL}/ja)
- [简体中文首页](${SITE_URL}/zh-Hans)

Each ontology has a page at ${SITE_URL}/en/ontologies/{slug}, for example [PROV-O](${u('/ontologies/prov-o')}), [Gene Ontology](${u('/ontologies/go')}) and [DCAT](${u('/ontologies/dcat')}).

## API and MCP for agents
Read-only, no key, CORS open, 60 requests per minute per address. Check IRIs here before writing RDF: names are often misspelt or invented.
- GET ${SITE_URL}/api/v1/ontologies?q={query}: search ontologies
- GET ${SITE_URL}/api/v1/ontologies/{slug}: one ontology with sample classes and properties
- GET ${SITE_URL}/api/v1/terms?q={name}: ontologies that define a term with that name, each with the upper ontologies it is built on (foundations; empty means unknown). Keep subClassOf/equivalentClass reuse within one upper ontology and link the rest with skos:closeMatch
- GET ${SITE_URL}/api/v1/check?iri={iri}&iri={iri} or POST {"iris": [...]}: do these IRIs exist? Unknown or deprecated ones come with the closest real name
- MCP server (Streamable HTTP, stateless): ${SITE_URL}/api/mcp with tools search_ontologies, get_ontology, search_terms, describe_iris (labels of numeric IRIs such as FOODON_00001261) and check_iris (pass {iri, label} to catch a wrong number). Setup: ${SITE_URL}/en/mcp

## Why ontology, in short
Full post with figures and sources: ${u('/blog/why-ontology')}
${WHY_PAGES.en.blocks.flatMap((b) => ('qa' in b ? b.qa.items : [])).map((x) => `- Q: ${x.q}\n  A: ${x.a}`).join('\n')}

## Blog
${POSTS.map((p) => `- [${p.en.title}](${u(`/blog/${p.slug}`)}) (${p.updated}): ${p.en.description}\n${p.en.blocks.flatMap((b) => ('qa' in b ? b.qa.items : [])).map((x) => `  - Q: ${x.q}\n    A: ${x.a}`).join('\n')}`).join('\n')}

## Course: ontology concepts
- [Glossary of ${GLOSSARY.en.reduce((n, g) => n + g.entries.length, 0)} terms](${u('/learn/glossary')})
${LESSONS.en.map((l, i) => `- [${i + 1}. ${l.title}](${u(`/learn/${l.slug}`)}): ${l.summary}`).join('\n')}

## About
- Source code: ${REPO_URL}
- Contact: ${CONTACT_EMAIL}
- Sitemap: ${SITE_URL}/sitemap.xml
`;
  return new Response(body, { headers: { 'content-type': 'text/plain; charset=utf-8' } });
}
