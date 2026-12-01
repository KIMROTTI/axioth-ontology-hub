import { LESSONS } from '../../../content/learn';
import { PAGES } from '../../../content/pages';
import { getCatalog } from '@/lib/catalog';
import { CONTACT_EMAIL, REPO_URL, SITE_NAME, SITE_URL } from '@/lib/site';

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
- [Why ontology](${u('/why')}): when an ontology is worth it compared with relational joins, vector search and larger models, and when it is not
- [About](${u('/about')}): what this site does, where its data comes from, and what it does not do
- [Ontology catalogue](${u('/ontologies')}): search by name, prefix, IRI or a description in English
- [Map of ontologies](${u('/map')}): every ontology grouped by field, with keywords per field
- [Lab](${u('/lab')}): analyse a Turtle file in the browser, query it with triple patterns, convert formats
- [Examples](${u('/examples')}): public cases built with ontologies and why they mattered
- [Papers and standards](${u('/publications')})
- [Repositories](${u('/tools')})

Each ontology has a page at ${SITE_URL}/en/ontologies/{slug}, for example [PROV-O](${u('/ontologies/prov-o')}), [Gene Ontology](${u('/ontologies/go')}) and [DCAT](${u('/ontologies/dcat')}).

## Why ontology, in short
Full page with figures and sources: ${u('/why')}
${PAGES.why.en.blocks.flatMap((b) => ('qa' in b ? b.qa.items : [])).map((x) => `- Q: ${x.q}\n  A: ${x.a}`).join('\n')}

## Course: ontology concepts
- [Glossary of ${65} terms](${u('/learn/glossary')})
${LESSONS.en.map((l, i) => `- [${i + 1}. ${l.title}](${u(`/learn/${l.slug}`)}): ${l.summary}`).join('\n')}

## About
- Source code: ${REPO_URL}
- Contact: ${CONTACT_EMAIL}
- Sitemap: ${SITE_URL}/sitemap.xml
`;
  return new Response(body, { headers: { 'content-type': 'text/plain; charset=utf-8' } });
}
