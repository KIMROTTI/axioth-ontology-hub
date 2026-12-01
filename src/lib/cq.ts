import 'server-only';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { getCatalog, getSimilarityIndex, getTerms, isFlagged, ONTO_RELATIONS } from './catalog';
import { rank, vectorize } from '../../scripts/ingest/similarity.mjs';
import { keyOf, readable } from '../../scripts/ingest/names.mjs';

// 역량 질문(competency question) 후보의 근거.
// 목적 문장과 가까운 온톨로지를 고르고, 그 온톨로지들이 실제로 정의한 클래스·속성과 그것을 정의한 온톨로지 수를 센다.
// 수치는 "얼마나 여러 온톨로지가 모델링했는가"이며 전문가 판단을 대신하지 않는다.
export type Concept = {
  id: string; kind: 'class' | 'property'; label: string; slugs: string[]; signature?: string;
  /** 고른 온톨로지에서보다 카탈로그 전체에서 더 흔한 이름. 분야의 근거로 세지 않는다. */
  generic: boolean;
  /** 재사용할 때 가리킬 수 있는 실제 용어. */
  terms: { slug: string; iri: string }[];
};
export type Source = { slug: string; name: string; prefix: string; version: string | null; iri: string | null; sha256: string | null; standard: string | null; reusedBy: number };
export type Grounding = { sources: Source[]; concepts: Concept[]; byId: Map<string, Concept>; bySlug: Map<string, Source> };

export const MAX_SOURCES = 40;
export const PROMPT_VERSION = 'cq-2';
// 어느 온톨로지에나 있는 주석용 속성은 분야의 관계가 아니므로 뺀다.
const ANNOTATION = new Set(['name', 'label', 'description', 'definition', 'comment', 'synonym', 'identifier', 'id', 'value', 'title', 'note', 'type', 'format', 'relation', 'see also', 'editorial note', 'example', 'source', 'version', 'status', 'created', 'creator', 'date']);

const labelStats = (() => {
  let p: Promise<{ total: number; df: Record<string, number> }> | null = null;
  return () => (p ??= readFile(path.join(process.cwd(), 'data', 'label-df.json'), 'utf8').then(JSON.parse).catch(() => ({ total: 0, df: {} })));
})();
const reuseCounts = (() => {
  let p: Promise<Map<string, number>> | null = null;
  return () => (p ??= getCatalog().then((cat) => {
    const m = new Map<string, number>();
    for (const r of cat.relations) if (ONTO_RELATIONS.includes(r.type)) m.set(r.to, (m.get(r.to) || 0) + 1);
    return m;
  }));
})();

/** 글과 가까운 온톨로지. 정의 파일을 읽은 것만 근거가 될 수 있으므로 그것만 돌려준다. */
export async function findOntologies(text: string, limit = MAX_SOURCES) {
  const [cat, index] = await Promise.all([getCatalog(), getSimilarityIndex()]);
  const ranked = rank(vectorize(text.slice(0, 4000), index.idf), index.docs, 800) as { id: string; kind: string; score: number; shared: string[] }[];
  const out: { slug: string; name: string; prefix: string; score: number; shared: string[] }[] = [];
  for (const r of ranked) {
    if (r.kind !== 'ontology') continue;
    const o = cat.bySlug.get(r.id);
    if (!o || o.check.status !== 'parsed' || isFlagged(o)) continue;
    out.push({ slug: o.slug, name: o.name, prefix: o.prefix, score: Math.round(r.score * 1000) / 1000, shared: r.shared.slice(0, 5) });
    if (out.length >= limit) break;
  }
  return out;
}

const cache = new Map<string, Promise<Grounding>>();
export function getGrounding(slugs: string[]): Promise<Grounding> {
  const key = [...new Set(slugs)].sort().join(',');
  if (!cache.has(key)) {
    if (cache.size > 30) cache.delete(cache.keys().next().value!);
    cache.set(key, build(key ? key.split(',') : []));
  }
  return cache.get(key)!;
}

async function build(slugs: string[]): Promise<Grounding> {
  const [cat, stats, reused] = await Promise.all([getCatalog(), labelStats(), reuseCounts()]);
  type Entry = { label: string; slugs: Set<string>; signature?: string; terms: { slug: string; iri: string }[] };
  const classes = new Map<string, Entry>(), props = new Map<string, Entry>();
  const sources: Source[] = [];
  for (const slug of slugs.slice(0, MAX_SOURCES)) {
    const r = cat.bySlug.get(slug);
    const t = r && r.check.status === 'parsed' ? await getTerms(slug) : null;
    if (!r || !t) continue;
    sources.push({ slug, name: r.name, prefix: r.prefix, version: r.version?.info || r.version?.iri || null, iri: r.ontologyIri, sha256: r.check.sha256, standard: r.standard, reusedBy: reused.get(slug) || 0 });
    const labelOf = new Map(t.classes.map((c) => [c.iri, c.label]));
    const add = (m: Map<string, Entry>, label: string, iri: string, signature?: string) => {
      const k = keyOf(label);
      if (!k) return;
      const e = m.get(k) || { label, slugs: new Set<string>(), terms: [] };
      if (!e.slugs.has(slug)) { e.slugs.add(slug); if (e.terms.length < 4) e.terms.push({ slug, iri }); }
      if (!e.signature && signature) e.signature = signature;
      m.set(k, e);
    };
    for (const c of t.classes) if (c.own && !c.deprecated && readable(c.label)) add(classes, c.label, c.iri);
    for (const p of t.properties) {
      if (!p.own || p.deprecated || !readable(p.label) || ANNOTATION.has(keyOf(p.label))) continue;
      const d = labelOf.get(p.domain?.[0] || ''), g = labelOf.get(p.range?.[0] || '');
      add(props, p.label, p.iri, d && g ? `${d} → ${g}` : undefined);
    }
  }
  const n = sources.length || 1;
  // 고른 온톨로지에서의 비율이 카탈로그 전체에서의 비율의 세 배에 못 미치면, 이 주제의 말이 아니라 어디에나 나오는 말로 본다.
  const generic = (key: string, count: number) => { const df = stats.df[key] || 0; return df >= 0.02 * stats.total && count / n < (3 * df) / stats.total; };
  const top = (m: Map<string, Entry>, limit: number) => [...m].map(([key, e]) => ({ key, e })).sort((a, b) => b.e.slugs.size - a.e.slugs.size || a.e.label.localeCompare(b.e.label)).slice(0, limit);
  const concepts: Concept[] = [
    ...top(classes, 90).map(({ key, e }, i) => ({ id: `c${i + 1}`, kind: 'class' as const, label: e.label, slugs: [...e.slugs], generic: generic(key, e.slugs.size), terms: e.terms })),
    ...top(props, 50).map(({ key, e }, i) => ({ id: `p${i + 1}`, kind: 'property' as const, label: e.label, slugs: [...e.slugs], signature: e.signature, generic: generic(key, e.slugs.size), terms: e.terms })),
  ];
  return { sources, concepts, byId: new Map(concepts.map((c) => [c.id, c])), bySlug: new Map(sources.map((s) => [s.slug, s])) };
}

export const CQ_TYPES = ['lookup', 'relation', 'condition', 'count', 'existence', 'classification', 'temporal', 'comparison'] as const;
export type CqType = (typeof CQ_TYPES)[number];
