import 'server-only';
import { getCatalog, getTerms, isFlagged, ONTO_RELATIONS } from './catalog';

// 역량 질문(competency question) 후보의 근거: 한 분야의 온톨로지들이 실제로 정의한 클래스·속성과, 그것을 정의한 온톨로지 수.
// 수치는 "얼마나 여러 온톨로지가 모델링했는가"이며 전문가 판단을 대신하지 않는다.
export type Concept = { id: string; kind: 'class' | 'property'; label: string; slugs: string[]; signature?: string };
export type Grounding = { domain: string; total: number; used: { slug: string; name: string }[]; concepts: Concept[]; byId: Map<string, Concept> };

const MAX_ONTOLOGIES = 120;
// 어느 온톨로지에나 있는 주석용 속성은 분야의 관계가 아니므로 뺀다.
const GENERIC = new Set(['name', 'label', 'description', 'definition', 'comment', 'synonym', 'identifier', 'id', 'value', 'title', 'note', 'type', 'format', 'relation', 'see also', 'editorial note', 'example', 'source', 'version', 'status', 'created', 'creator', 'date']);
const keyOf = (s: string) => s.replace(/([a-z0-9])([A-Z])/g, '$1 $2').replace(/[_\-./]+/g, ' ').toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim().replace(/(?<=[a-z]{3})s$/, '');
// 식별자처럼 생긴 라벨(예: GO_0008150)은 사람이 읽는 개념 이름이 아니다.
const readable = (l: string) => /[a-zA-Z]{3}/.test(l) && l.length <= 60 && !/^[A-Za-z]+[_:]\d+$/.test(l) && !/\d{4,}/.test(l);

const cache = new Map<string, Promise<Grounding>>();
export function getGrounding(domain: string): Promise<Grounding> {
  if (!cache.has(domain)) cache.set(domain, build(domain));
  return cache.get(domain)!;
}

async function build(domain: string): Promise<Grounding> {
  const cat = await getCatalog();
  const reused = new Map<string, number>();
  for (const r of cat.relations) if (ONTO_RELATIONS.includes(r.type)) reused.set(r.to, (reused.get(r.to) || 0) + 1);
  const all = cat.resources.filter((r) => r.domain === domain && r.check.status === 'parsed' && !isFlagged(r));
  // 분야가 크면 다른 온톨로지가 많이 재사용하는 것, 그다음 큰 것부터 읽는다.
  const picked = [...all].sort((a, b) => (reused.get(b.slug) || 0) - (reused.get(a.slug) || 0) || (b.stats?.classes || 0) - (a.stats?.classes || 0)).slice(0, MAX_ONTOLOGIES);
  const classes = new Map<string, { label: string; slugs: Set<string> }>();
  const props = new Map<string, { label: string; slugs: Set<string>; signature?: string }>();
  const used: Grounding['used'] = [];
  for (const r of picked) {
    const t = await getTerms(r.slug);
    if (!t) continue;
    used.push({ slug: r.slug, name: r.name });
    const labelOf = new Map(t.classes.map((c) => [c.iri, c.label]));
    for (const c of t.classes) {
      if (!c.own || c.deprecated || !readable(c.label)) continue;
      const k = keyOf(c.label);
      if (!k) continue;
      const e = classes.get(k) || { label: c.label, slugs: new Set<string>() };
      e.slugs.add(r.slug);
      classes.set(k, e);
    }
    for (const p of t.properties) {
      if (!p.own || p.deprecated || !readable(p.label)) continue;
      const k = keyOf(p.label);
      if (!k || GENERIC.has(k)) continue;
      const e = props.get(k) || { label: p.label, slugs: new Set<string>() };
      e.slugs.add(r.slug);
      const d = labelOf.get(p.domain?.[0] || ''), g = labelOf.get(p.range?.[0] || '');
      if (!e.signature && d && g) e.signature = `${d} → ${g}`;
      props.set(k, e);
    }
  }
  const top = <T extends { label: string; slugs: Set<string> }>(m: Map<string, T>, n: number) => [...m.values()].sort((a, b) => b.slugs.size - a.slugs.size || a.label.localeCompare(b.label)).slice(0, n);
  const concepts: Concept[] = [
    ...top(classes, 90).map((e, i) => ({ id: `c${i + 1}`, kind: 'class' as const, label: e.label, slugs: [...e.slugs] })),
    ...top(props, 50).map((e, i) => ({ id: `p${i + 1}`, kind: 'property' as const, label: e.label, slugs: [...e.slugs], signature: e.signature })),
  ];
  return { domain, total: all.length, used, concepts, byId: new Map(concepts.map((c) => [c.id, c])) };
}

export const CQ_TYPES = ['lookup', 'relation', 'condition', 'count', 'existence', 'classification', 'temporal', 'comparison'] as const;
export type CqType = (typeof CQ_TYPES)[number];
