import 'server-only';
// 공개 API와 MCP 서버가 함께 쓰는 조회 기능. 화면(/terms, 실험실)과 같은 데이터·규칙을 쓴다.
import { keyOf } from '../../scripts/ingest/names.mjs';
import { getCatalog, getTermIndex, getTerms, matches, namesStartingWith, slugsOf, ONTO_RELATIONS, upkeep, type Resource, type Term } from './catalog';
import { getFullTerms, relationsOf } from './fullterms';
import { alongOf } from './along';
import { foundationsOf, withoutUpper } from './foundation';
import { checkNamespace, type IriCheck } from './iricheck';
import { findTerms, getLabels, nameMatch, sameLabel, similarLabel, viaSynonym } from './labels';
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

// 이 이름으로 시작하는 더 긴 이름들(정의한 온톨로지가 많은 순). 찾는 이름이 그대로는 없을 때 다음에 찾아볼 이름이다
// (FoodOn에는 coffee가 없고 coffee beverage가 있다). /terms 화면의 "관련 이름"과 같은 규칙.
export async function longerNames(q: string, limit = 12) {
  const key = keyOf(q);
  if (!key) return [];
  return (await namesStartingWith(await getTermIndex(), key, limit)).map(([name, ontologies]) => ({ name, ontologies }));
}

// 개념 이름으로 그 이름의 클래스·속성을 정의한 온톨로지를 찾는다(/terms 화면과 같은 규칙).
export async function searchTerms(q: string, limit = 30) {
  const [cat, index, counts] = await Promise.all([getCatalog(), getTermIndex(), reuseCount()]);
  const key = keyOf(q);
  if (!key) return [];
  const hits = (await Promise.all((await slugsOf(index, key)).map(async ({ slug, labelsOnly }) => {
    const r = cat.bySlug.get(slug);
    const match = nameMatch(key);
    // 용어 파일에 없는 큰 온톨로지의 나머지 용어는 라벨 표에서 찾는다.
    const terms = r ? await findTerms(slug, key, match, labelsOnly) : null;
    if (!r || !terms) return [];
    // foundations: 이 온톨로지가 기대는 상위 온톨로지(slug). 비어 있으면 확인되지 않았다는 뜻이다(src/lib/foundation.ts).
    const foundations = await foundationsOf(slug);
    const noUpperOntology = await withoutUpper(slug);
    return [...terms.classes.map((x) => ({ x, kind: 'class' })), ...terms.properties.map((x) => ({ x, kind: 'property' }))]
      // matchedSynonym: 라벨이 아니라 동의어로 찾았을 때 그 동의어(aubergine → eggplant).
      .map(({ x, kind }) => ({ x, slug, iri: x.iri, label: x.label, matchedSynonym: viaSynonym(x, key), kind, definition: x.comment, parents: x.parents.slice(0, 3), ontology: { slug: r.slug, name: r.name, prefix: r.prefix, foundations, noUpperOntology }, ontologyReusedBy: counts.get(r.slug) || 0 }));
  }))).flat().filter((h, i, all) => all.findIndex((y) => y.slug === h.slug && y.iri === h.iri) === i);
  const top = hits.sort((a, b) => b.ontologyReusedBy - a.ontologyReusedBy || Number(!!b.definition) - Number(!!a.definition)).slice(0, Math.min(100, limit));
  // brings: 이 용어를 하위 클래스나 같은 것으로 가져오면 딸려 오는 상위 사슬, 속성이면 정의역·치역(loose면 추론되지 않는 권장 사용처).
  return Promise.all(top.map(async ({ x, slug, ...h }) => {
    const a = await alongOf(x, slug);
    const ends = (e?: { hops: { iri: string; label: string }[]; loose: boolean }) => (e ? { classes: e.hops.map(({ iri, label }) => ({ iri, label })), inferred: !e.loose } : null);
    return { ...h, brings: { superChain: a.chain.map(({ iri, label }) => ({ iri, label })), upperOntology: a.top, chainCutShort: a.truncated, ...(h.kind === 'property' ? { domain: ends(a.domain), range: ends(a.range) } : {}) } };
  }));
}

// IRI가 어느 온톨로지의 것인지. OBO는 접두어별 네임스페이스(…/obo/FOODON_)로, 나머지는 마지막 # 또는 / 앞까지로 본다.
type Located = { iri: string; r: Resource | null; ns: string; isOntology: boolean };
// 너무 넓은 네임스페이스(OBO 전체)는 어느 한 온톨로지의 것으로 보지 않는다.
const TOO_WIDE = new Set(['purl.obolibrary.org/obo']);
async function locator() {
  const cat = await getCatalog();
  const byNs = new Map<string, Resource>(), byPrefix = new Map<string, Resource>(), byOntology = new Map<string, Resource>();
  for (const r of cat.resources) {
    // owl:imports에 쓰는 온톨로지 자체의 IRI(…/obo/foodon.owl)와 정의 파일 주소.
    for (const u of [r.ontologyIri, ...r.distributions.map((d) => d.url)]) if (u && !byOntology.has(normNs(u))) byOntology.set(normNs(u), r);
    if (!r.namespace || TOO_WIDE.has(normNs(r.namespace))) continue;
    byNs.set(normNs(r.namespace), r);
    if (r.prefix && !byPrefix.has(r.prefix.toLowerCase())) byPrefix.set(r.prefix.toLowerCase(), r);
  }
  // 줄임 표기도 받는다: foodon:00001261, FOODON:00001261, FOODON_00001261, foaf:Person.
  const expand = (raw: string) => {
    const s = raw.trim().replace(/^<|>$/g, '');
    if (/^https?:\/\//i.test(s)) return s;
    const obo = s.match(/^([A-Za-z][A-Za-z0-9]*)_(\d+)$/);
    if (obo) return `http://purl.obolibrary.org/obo/${obo[1]}_${obo[2]}`;
    const c = s.match(/^([A-Za-z][\w.-]*):([^\s/]+)$/);
    if (!c) return s;
    const r = byPrefix.get(c[1].toLowerCase());
    if (r?.namespace) return r.namespace + c[2];
    return /^\d+$/.test(c[2]) ? `http://purl.obolibrary.org/obo/${c[1].toUpperCase()}_${c[2]}` : s;
  };
  return (raw: string): Located => {
    const iri = expand(raw);
    const own = byOntology.get(normNs(iri));
    if (own) return { iri, r: own, ns: '', isOntology: true };
    const ns = iri.match(/^https?:\/\/purl\.obolibrary\.org\/obo\/[A-Za-z][A-Za-z0-9]*_/)?.[0] ?? iri.replace(/[^#/]*$/, '');
    return { iri, r: byNs.get(normNs(ns)) ?? null, ns, isOntology: false };
  };
}
async function labelOf(slug: string, iri: string) {
  const hit = (await getLabels(slug))?.get(iri)?.label;
  if (hit) return hit;
  const terms = await getTerms(slug);
  return terms ? [...terms.classes, ...terms.properties].find((t) => t.iri === iri)?.label || null : null;
}
const olsLink = (iri: string) => `https://www.ebi.ac.uk/ols4/search?q=${encodeURIComponent(iri)}`;

// IRI 여러 개의 이름·정의·폐기 여부. 라벨 표가 없는 온톨로지는 화면용 용어 파일에 있는 것만 알 수 있다.
//   found: true(있음), false(그 온톨로지의 용어를 모두 알고 있는데 없음), null(그 온톨로지를 일부만 알아서 판단할 수 없음)
export async function describeIris(input: string[]) {
  const locate = await locator();
  const out = [];
  for (const raw of input.slice(0, 500).map(String)) {
    const { iri, r, isOntology } = locate(raw);
    if (r && isOntology) { out.push({ input: raw, iri, ontology: { slug: r.slug, prefix: r.prefix, name: r.name }, found: true, isOntology: true, label: r.name, definition: r.description ? r.description.slice(0, 100) : null, deprecated: null }); continue; }
    if (!r) { out.push({ input: raw, iri, ontology: null, found: null, label: null, definition: null, deprecated: null, lookElsewhere: olsLink(iri) }); continue; }
    const ontology = { slug: r.slug, prefix: r.prefix, name: r.name };
    const table = await getLabels(r.slug);
    const hit = table?.get(iri);
    if (hit) { out.push({ input: raw, iri, ontology, found: true, label: hit.label || null, ...(hit.synonyms.length ? { synonyms: hit.synonyms } : {}), definition: hit.definition || null, deprecated: hit.deprecated }); continue; }
    const terms = await getTerms(r.slug);
    const t = terms && [...terms.classes, ...terms.properties].find((x) => x.iri === iri);
    if (t) { out.push({ input: raw, iri, ontology, found: true, label: t.label || null, definition: t.comment ? t.comment.slice(0, 100) : null, deprecated: !!t.deprecated }); continue; }
    const listed = terms?.all;
    const known = table ? false : listed ? (listed.includes(iri) ? true : false) : null;
    out.push({ input: raw, iri, ontology, found: known, label: null, definition: null, deprecated: null, ...(known === false ? {} : { lookElsewhere: olsLink(iri) }) });
  }
  return { results: out };
}

// IRI의 관계: 상위, 하위, 맨 위까지의 길, 속성이면 정의역과 치역. 자르지 않은 용어 파일(src/lib/fullterms.ts)에서 읽는다.
//   found: true(있음), false(그 온톨로지를 다 알고 있는데 없음), null(온톨로지를 모르거나 일부만 알아서 판단할 수 없음)
export async function relateIris(input: string[]) {
  const locate = await locator();
  const out = [];
  for (const raw of input.slice(0, 100).map(String)) {
    const { iri, r, isOntology } = locate(raw);
    if (!r || isOntology) { out.push({ input: raw, iri, ontology: r ? { slug: r.slug, prefix: r.prefix, name: r.name } : null, found: null, ...(r ? {} : { lookElsewhere: olsLink(iri) }) }); continue; }
    const ontology = { slug: r.slug, prefix: r.prefix, name: r.name };
    const full = await getFullTerms(r.slug);
    const rel = full && relationsOf(full, iri);
    if (!rel) { out.push({ input: raw, iri, ontology, found: full && !full.counts.partial ? false : null, ...(full ? { known: { classes: full.counts.classes, of: full.counts.of, partial: full.counts.partial } } : {}), lookElsewhere: olsLink(iri) }); continue; }
    out.push({ input: raw, iri, ontology, found: true, ...rel, known: { classes: full!.counts.classes, of: full!.counts.of } });
  }
  return { results: out };
}

// IRI 목록이 허브의 온톨로지에 실제로 있는지 확인한다(실험실의 외부 용어 확인과 같은 규칙).
// 라벨을 함께 주면({iri, label}) 실제 라벨과 대조한다. 숫자 IRI는 한 자리만 틀려도 다른 진짜 용어가 되므로, 있는지만 봐서는 잡을 수 없다.
export type IriInput = string | { iri: string; label?: string };
export async function checkIris(input: IriInput[]) {
  const locate = await locator();
  const groups = new Map<string, { r: Resource; ns: string; locals: string[] }>();
  const unknownNamespace: string[] = [];
  // owl:imports 등에 쓴 온톨로지 자체의 IRI. 용어가 아니므로 따로 알린다.
  const ontologies: { iri: string; ontology: string }[] = [];
  const claims: { iri: string; label: string; r: Resource }[] = [];
  for (const x of input.slice(0, 500)) {
    const raw = typeof x === 'string' ? x : String(x?.iri || '');
    if (!raw) continue;
    const { iri, r, ns, isOntology } = locate(raw);
    if (r && isOntology) { ontologies.push({ iri, ontology: r.slug }); continue; }
    if (!r) { unknownNamespace.push(iri); continue; }
    const g = groups.get(r.slug) || { r, ns, locals: [] };
    g.locals.push(iri.slice(ns.length));
    groups.set(r.slug, g);
    if (typeof x === 'object' && x.label) claims.push({ iri, label: String(x.label).slice(0, 200), r });
  }
  const checks: IriCheck[] = [];
  for (const { r, ns, locals } of groups.values()) { const terms = await getTerms(r.slug); if (terms) checks.push(checkNamespace(ns, locals, r, terms)); }
  const labelMismatches = [];
  let labelsChecked = 0;
  for (const c of claims) {
    const actual = await labelOf(c.r.slug, c.iri);
    if (!actual) continue;
    labelsChecked++;
    // similar: 한쪽 이름의 낱말이 다른 쪽에 모두 들어 있다(milk와 cow milk (liquid)). 같은 것을 넓게 부른 것일 수 있으니 주석을 실제 이름으로 고치면 된다.
    if (!sameLabel(c.label, actual)) labelMismatches.push({ iri: c.iri, yourLabel: c.label, actualLabel: actual, similar: similarLabel(c.label, actual) });
  }
  return {
    checked: checks.map((c) => ({ ontology: c.slug, namespace: c.ns, complete: c.complete, checked: c.checked, problems: c.missing.map((m) => ({ iri: c.ns + m.local, deprecated: m.deprecated, didYouMean: m.suggest ? c.ns + m.suggest : null })) })),
    unknownNamespace,
    ontologies,
    labelsChecked,
    labelMismatches,
  };
}
