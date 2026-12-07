import 'server-only';
// 공개 API와 MCP 서버가 함께 쓰는 조회 기능. 화면(/terms, 실험실)과 같은 데이터·규칙을 쓴다.
import { keyOf } from '../../scripts/ingest/names.mjs';
import { getCatalog, getTermIndex, getTerms, matches, ONTO_RELATIONS, upkeep, type Resource, type Term } from './catalog';
import { alongOf } from './along';
import { foundationsOf, withoutUpper } from './foundation';
import { checkNamespace, type IriCheck } from './iricheck';
import { SITE_URL } from './site';

const normNs = (u: string) => u.toLowerCase().replace(/^https?:\/\/(www\.)?/, '').replace(/[#/]+$/, '');
let reused: Map<string, number> | null = null;
const reuseCount = async () => {
  if (reused) return reused;
  const cat = await getCatalog();
  reused = new Map();
  for (const r of cat.relations) if (ONTO_RELATIONS.includes(r.type)) reused.set(r.to, (reused.get(r.to) || 0) + 1);
  return reused;
};

export async function ontologySummary(r: Resource) {
  const cat = await getCatalog();
  const up = upkeep(r, cat);
  return {
    slug: r.slug, name: r.name, prefix: r.prefix, namespace: r.namespace, description: r.description,
    domain: r.domain, license: r.license?.url || r.license?.label || null, homepage: r.homepage, repository: r.repository,
    definitionFile: r.distributions[0]?.url ?? null, parsed: r.check.status === 'parsed',
    classes: r.stats?.classes ?? r.reported?.classes ?? null, properties: r.stats?.properties ?? r.reported?.properties ?? null,
    reusedBy: (await reuseCount()).get(r.slug) || 0, foundations: await foundationsOf(r.slug), noUpperOntology: await withoutUpper(r.slug), lastChange: up.changed, status: r.status,
    url: `${SITE_URL}/en/ontologies/${r.slug}`,
  };
}

export async function searchOntologies(q: string, limit = 20) {
  const [cat, counts] = await Promise.all([getCatalog(), reuseCount()]);
  const hits = cat.resources.map((r) => ({ r, score: matches(r, q) })).filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score || (counts.get(b.r.slug) || 0) - (counts.get(a.r.slug) || 0)).slice(0, Math.min(50, limit));
  return Promise.all(hits.map((x) => ontologySummary(x.r)));
}

export async function getOntology(slug: string) {
  const cat = await getCatalog();
  const r = cat.bySlug.get(slug);
  if (!r) return null;
  const terms = await getTerms(slug);
  const brief = (x: Term) => ({ iri: x.iri, label: x.label, definition: x.comment });
  return {
    ...(await ontologySummary(r)),
    imports: cat.relations.filter((x) => x.from === slug && (x.type === 'imports' || x.type === 'depends_on')).map((x) => x.to),
    sampleClasses: terms ? terms.classes.filter((x) => x.own).slice(0, 25).map(brief) : [],
    sampleProperties: terms ? terms.properties.filter((x) => x.own).slice(0, 25).map(brief) : [],
  };
}

// 개념 이름으로 그 이름의 클래스·속성을 정의한 온톨로지를 찾는다(/terms 화면과 같은 규칙).
export async function searchTerms(q: string, limit = 30) {
  const [cat, index, counts] = await Promise.all([getCatalog(), getTermIndex(), reuseCount()]);
  const key = keyOf(q);
  if (!key) return [];
  const slugs = (index.keys[key] || []).map((i) => index.slugs[i]);
  const hits = (await Promise.all(slugs.map(async (slug) => {
    const r = cat.bySlug.get(slug);
    const terms = r ? await getTerms(slug) : null;
    if (!r || !terms) return [];
    const match = (x: Term) => x.own && !x.deprecated && (keyOf(x.label || '') === key || keyOf(x.iri.replace(/^.*[#/]/, '')) === key);
    // foundations: 이 온톨로지가 기대는 상위 온톨로지(slug). 비어 있으면 확인되지 않았다는 뜻이다(src/lib/foundation.ts).
    const foundations = await foundationsOf(slug);
    const noUpperOntology = await withoutUpper(slug);
    return [...terms.classes.filter(match).map((x) => ({ x, kind: 'class' })), ...terms.properties.filter(match).map((x) => ({ x, kind: 'property' }))]
      .map(({ x, kind }) => ({ x, slug, iri: x.iri, label: x.label, kind, definition: x.comment, parents: x.parents.slice(0, 3), ontology: { slug: r.slug, name: r.name, prefix: r.prefix, foundations, noUpperOntology }, ontologyReusedBy: counts.get(r.slug) || 0 }));
  }))).flat();
  const top = hits.sort((a, b) => b.ontologyReusedBy - a.ontologyReusedBy || Number(!!b.definition) - Number(!!a.definition)).slice(0, Math.min(100, limit));
  // brings: 이 용어를 하위 클래스나 같은 것으로 가져오면 딸려 오는 상위 사슬, 속성이면 정의역·치역(loose면 추론되지 않는 권장 사용처).
  return Promise.all(top.map(async ({ x, slug, ...h }) => {
    const a = await alongOf(x, slug);
    const ends = (e?: { hops: { iri: string; label: string }[]; loose: boolean }) => (e ? { classes: e.hops.map(({ iri, label }) => ({ iri, label })), inferred: !e.loose } : null);
    return { ...h, brings: { superChain: a.chain.map(({ iri, label }) => ({ iri, label })), upperOntology: a.top, chainCutShort: a.truncated, ...(h.kind === 'property' ? { domain: ends(a.domain), range: ends(a.range) } : {}) } };
  }));
}

// IRI 목록이 허브의 온톨로지에 실제로 있는지 확인한다(실험실의 외부 용어 확인과 같은 규칙).
export async function checkIris(iris: string[]) {
  const cat = await getCatalog();
  const byNs = new Map<string, Resource>();
  for (const r of cat.resources) if (r.namespace) byNs.set(normNs(r.namespace), r);
  const groups = new Map<string, { r: Resource; ns: string; locals: string[] }>();
  const unknownNamespace: string[] = [];
  for (const iri of iris.slice(0, 500).map(String)) {
    const ns = iri.match(/^http:\/\/purl\.obolibrary\.org\/obo\/[A-Za-z]+_/)?.[0] ?? iri.replace(/[^#/]*$/, '');
    const r = byNs.get(normNs(ns));
    if (!r) { unknownNamespace.push(iri); continue; }
    const g = groups.get(r.slug) || { r, ns, locals: [] };
    g.locals.push(iri.slice(ns.length));
    groups.set(r.slug, g);
  }
  const checks: IriCheck[] = [];
  for (const { r, ns, locals } of groups.values()) { const terms = await getTerms(r.slug); if (terms) checks.push(checkNamespace(ns, locals, r, terms)); }
  return {
    checked: checks.map((c) => ({ ontology: c.slug, namespace: c.ns, complete: c.complete, checked: c.checked, problems: c.missing.map((m) => ({ iri: c.ns + m.local, deprecated: m.deprecated, didYouMean: m.suggest ? c.ns + m.suggest : null })) })),
    unknownNamespace,
  };
}
