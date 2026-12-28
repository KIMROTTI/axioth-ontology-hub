import { NextResponse } from 'next/server';
import type { Brings } from '@axioth/core/draft';
import { searchTerms } from '@/lib/hubapi';
import { askJson, getLlm } from '@/lib/llm';
import { allowCheap, allowPlan, clientIp, paused, readBody, sameSite, type Refusal } from '@/lib/cqguard';

export const maxDuration = 60;

// "데이터로 온톨로지 만들기"의 서버 쪽.
//   reuse   클래스·속성 이름마다 허브에서 같은 이름을 정의한 기존 용어를 찾는다. 모델을 부르지 않는다.
//   refine  테이블·열 이름과 주석(스키마)만 보내 이름·라벨·정의를 다듬는다. 샘플 데이터 값은 받지도 보내지도 않는다.
const refuse = (r: Refusal) => NextResponse.json({ error: r.error }, { status: r.status, headers: r.retryAfter ? { 'retry-after': String(r.retryAfter) } : undefined });
const isRefusal = (x: unknown): x is Refusal => !!x && typeof x === 'object' && 'error' in x && 'status' in x;
const LANGS: Record<string, string> = { ko: 'Korean', ja: 'Japanese', 'zh-Hans': 'Simplified Chinese', en: 'English' };

type Item = { id: string; kind: 'class' | 'data' | 'object'; name: string; table: string; columns?: string[]; type?: string; comment?: string | null; range?: string };

export async function POST(request: Request) {
  if (!sameSite(request)) return NextResponse.json({ error: 'forbidden' }, { status: 403 });
  const body = await readBody<{ mode?: string; items?: unknown; lang?: string; context?: string }>(request);
  if (isRefusal(body)) return refuse(body);
  const ip = clientIp(request);
  const items = (Array.isArray(body.items) ? body.items : []).slice(0, 160).map((x) => x as Item).filter((x) => x && typeof x.name === 'string' && typeof x.id === 'string');

  if (body.mode === 'reuse') {
    const no = await allowCheap(ip);
    if (no) return refuse(no);
    const out: Record<string, ({ iri: string; label: string; ontology: string; prefix: string; definition: string | null; reusedBy: number } & Brings)[]> = {};
    for (const it of items.slice(0, 120)) {
      const hits = await searchTerms(it.name, 12);
      out[it.id] = hits.filter((h) => (it.kind === 'class' ? h.kind === 'class' : h.kind === 'property')).slice(0, 4)
        .map((h) => ({ iri: h.iri, label: h.label, ontology: h.ontology.name, prefix: h.ontology.prefix, definition: h.definition, reusedBy: h.ontologyReusedBy,
          foundations: h.ontology.foundations, up: h.brings.superChain, top: h.brings.upperOntology, domain: h.brings.domain ?? null, range: h.brings.range ?? null }));
    }
    return NextResponse.json({ candidates: out });
  }

  if (body.mode !== 'refine') return NextResponse.json({ error: 'invalid_body' }, { status: 400 });
  const llm = getLlm();
  if (!llm) return NextResponse.json({ error: 'not_configured' }, { status: 503 });
  if (paused()) return NextResponse.json({ error: 'paused' }, { status: 503 });
  const no = await allowPlan(ip);
  if (no) return refuse(no);
  const lang = LANGS[body.lang || 'en'] || 'English';
  const schema = {
    type: 'object', additionalProperties: false, required: ['items'],
    properties: { items: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['id', 'name', 'label', 'localLabel', 'definition'], properties: {
      id: { type: 'string' }, name: { type: 'string' }, label: { type: 'string' }, localLabel: { type: 'string' }, definition: { type: 'string' },
    } } } },
  };
  const system = `You turn a relational schema into a clean OWL ontology vocabulary. For each item you get its id, kind (class, data property or object property), the current draft name, the table and columns it comes from, and any database comment.
Return for every item: id (unchanged); name (UpperCamelCase for classes, lowerCamelCase for properties, English, no abbreviations unless standard like ISRC, no "has" prefix unless needed to avoid a clash, keep it if already good); label (short English label, lower case except proper nouns); localLabel (the same label in ${lang}; repeat the English label if the language is English); definition (one English sentence saying what it is, written as a genus-differentia definition for classes and "relates X to Y" or "the X of a Y" for properties; base it only on the names and comments given, and do not invent business rules).`;
  const user = JSON.stringify({ context: String(body.context || '').slice(0, 300), items: items.map((x) => ({ id: x.id, kind: x.kind, name: x.name, table: x.table, columns: x.columns, type: x.type, range: x.range, comment: x.comment ? String(x.comment).slice(0, 300) : undefined })) });
  const r = await askJson(llm, { model: llm.fastModel, system, user, name: 'refine', schema, maxTokens: 6000, temperature: 0.2 });
  if (!r.ok) return NextResponse.json({ error: r.error }, { status: 502 });
  const got = (r.data as { items?: { id: string; name: string; label: string; localLabel: string; definition: string }[] }).items || [];
  const ok = new Set(items.map((x) => x.id));
  const clean = (s: unknown, n: number) => String(s ?? '').replace(/\s+/g, ' ').trim().slice(0, n);
  return NextResponse.json({ items: got.filter((x) => ok.has(x.id)).map((x) => ({ id: x.id, name: clean(x.name, 60).replace(/[^\p{L}\p{N}_]/gu, ''), label: clean(x.label, 80), localLabel: clean(x.localLabel, 80), definition: clean(x.definition, 300) })) });
}
