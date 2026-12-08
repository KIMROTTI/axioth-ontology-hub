// 용어를 가져오면 함께 딸려 오는 것: 상위 클래스(속성) 사슬과, 속성이면 정의역·치역.
// 하위 클래스나 같은 것으로 연결하면 이 사슬 전체가 내 클래스의 상위가 되고,
// rdfs:domain·rdfs:range가 있는 속성을 쓰면 주어·값이 그 클래스로 추론된다.
// schema:domainIncludes·rangeIncludes는 권장 사용처일 뿐 추론에 쓰이지 않으므로 loose로 따로 알린다.
// 수집한 용어 파일로만 따라간다. 큰 온톨로지는 일부 용어만 들어 있으므로 사슬이 중간에 끊길 수 있다(truncated).
import { getCatalog, getTerms, type Term } from './catalog';
import { FOUNDATIONS } from './foundation-names';
import FOUNDATION_NS from './foundation-ns.json';
import { asTerm, getLabels, isPartial } from './labels';

export type Hop = { iri: string; label: string; slug: string | null };
export type Ends = { hops: Hop[]; loose: boolean };
export type Along = { chain: Hop[]; top: string | null; truncated: boolean; domain?: Ends; range?: Ends };

const THING = new Set(['http://www.w3.org/2002/07/owl#Thing', 'http://www.w3.org/2000/01/rdf-schema#Resource', 'http://www.w3.org/2002/07/owl#topObjectProperty', 'http://www.w3.org/2002/07/owl#topDataProperty']);
const MAX_DEPTH = 12;
const local = (iri: string) => iri.replace(/^.*[#/]/, '');
const norm = (u: string) => u.toLowerCase().replace(/^https?:\/\/(www\.)?/, '');
// schema.org는 예전 수집본에 loose 표시가 없어도 domainIncludes·rangeIncludes만 쓴다.
const SCHEMA = /^https?:\/\/schema\.org\//;

// 네임스페이스가 가장 길게 맞는 온톨로지를 그 IRI의 출처로 본다.
let nsList: Promise<[string, string][]> | null = null;
const getNs = () => (nsList ??= getCatalog().then((cat) => cat.resources.filter((r) => r.namespace).map((r) => [norm(r.namespace), r.slug] as [string, string]).sort((a, b) => b[0].length - a[0].length)));
// 상위 온톨로지는 옛 네임스페이스(BFO 1.1, DOLCE-Lite 등)도 그 상위 온톨로지로 본다.
const OLD = Object.entries(FOUNDATION_NS as Record<string, string[]>).flatMap(([slug, list]) => list.map((ns) => [norm(ns), slug] as [string, string]));
export async function resolveSlug(iri: string): Promise<string | null> {
  const n = norm(iri);
  for (const [ns, slug] of OLD) if (n.startsWith(ns)) return slug;
  for (const [ns, slug] of await getNs()) if (ns.length > 8 && n.startsWith(ns)) return slug;
  return null;
}

// 용어 파일을 IRI로 찾는 표. 최근에 쓴 것만 기억한다.
// 용어 파일이 잘린 큰 온톨로지는 파일에 없는 용어를 라벨 표에서 꺼낸다(큰 온톨로지에서도 사슬이 끊기지 않게).
type Lookup = { get: (iri: string) => Promise<Term | undefined> };
const files = new Map<string, Lookup | null>();
async function termsBy(slug: string): Promise<Lookup | null> {
  if (files.has(slug)) { const v = files.get(slug)!; files.delete(slug); files.set(slug, v); return v; }
  const t = await getTerms(slug);
  const partial = isPartial(t);
  const m = t ? new Map([...t.classes, ...t.properties].map((x) => [x.iri, x])) : null;
  const v: Lookup | null = m || partial ? {
    get: async (iri) => {
      const x = m?.get(iri);
      if (x || !partial) return x;
      const e = (await getLabels(slug))?.get(iri);
      return e ? asTerm(iri, e) : undefined;
    },
  } : null;
  files.set(slug, v);
  if (files.size > 60) files.delete(files.keys().next().value!);
  return v;
}
// 출처 온톨로지의 파일을 먼저 보고, 없으면 그 용어를 쓰던 온톨로지의 파일에서 찾는다(가져온 용어도 함께 적혀 있다).
async function find(iri: string, from: string | null): Promise<{ term: Term | null; slug: string | null }> {
  const slug = await resolveSlug(iri);
  for (const s of [slug, from]) {
    if (!s) continue;
    const x = await (await termsBy(s))?.get(iri);
    if (x) return { term: x, slug };
  }
  return { term: null, slug };
}
const hop = async (iri: string, from: string | null): Promise<Hop> => { const { term, slug } = await find(iri, from); return { iri, label: term?.label || local(iri), slug }; };

export async function alongOf(term: Term, slug: string): Promise<Along> {
  const chain: Hop[] = [];
  const seen = new Set([term.iri]);
  let cur: Term | null = term, from = slug, truncated = false;
  while (cur && chain.length < MAX_DEPTH) {
    const ups: string[] = cur.parents.filter((p) => !THING.has(p) && !seen.has(p));
    if (!ups.length) break;
    // 상위가 여럿이면 용어 파일에서 찾을 수 있는 것을 따라간다.
    let next: { iri: string; term: Term | null; slug: string | null } | null = null;
    for (const p of ups) { const f = await find(p, from); if (f.term) { next = { iri: p, ...f }; break; } }
    if (!next) { const f = await find(ups[0], from); next = { iri: ups[0], ...f }; }
    seen.add(next.iri);
    chain.push({ iri: next.iri, label: next.term?.label || local(next.iri), slug: next.slug });
    if (!next.term) { truncated = !FOUNDATIONS.includes(next.slug as never); break; }
    cur = next.term; from = next.slug || from;
  }
  if (chain.length >= MAX_DEPTH) truncated = true;
  const top = [...chain].reverse().find((h) => h.slug && (FOUNDATIONS as readonly string[]).includes(h.slug))?.slug ?? ((FOUNDATIONS as readonly string[]).includes(slug) ? slug : null);
  const out: Along = { chain, top, truncated };
  const loose = SCHEMA.test(term.iri);
  // owl:Thing을 정의역·치역으로 두면 아무것도 좁혀지지 않으므로 뺀다.
  const dom = (term.domain || []).filter((i) => !THING.has(i)), ran = (term.range || []).filter((i) => !THING.has(i));
  if (dom.length) out.domain = { hops: await Promise.all(dom.slice(0, 4).map((i) => hop(i, slug))), loose: !!term.domainLoose || loose };
  if (ran.length) out.range = { hops: await Promise.all(ran.slice(0, 4).map((i) => hop(i, slug))), loose: !!term.rangeLoose || loose };
  return out;
}

// 값의 종류(xsd:string 등)는 클래스가 아니므로 "그 클래스로 추론된다"고 말하지 않는다.
export const isDatatype = (iri: string) => iri.startsWith('http://www.w3.org/2001/XMLSchema#') || iri === 'http://www.w3.org/2000/01/rdf-schema#Literal' || iri.startsWith('http://www.w3.org/1999/02/22-rdf-syntax-ns#');
