import { NextResponse } from 'next/server';
import { keyOf } from '../../../../scripts/ingest/names.mjs';
import { getCatalog, getTermIndex, getTerms, ONTO_RELATIONS, slugsOf, type Terms } from '@/lib/catalog';

// 실험실의 정렬 후보: 내 클래스·속성의 이름과 같은 이름을 정의한 허브 온톨로지의 용어를 찾는다.
// 이름(라벨과 IRI 끝 이름)만 받는다. 클래스는 클래스와, 속성은 속성과만 견준다.
type In = { iri: string; label: string; kind: 'class' | 'property' };
let reused: Map<string, number> | null = null;

export async function POST(request: Request) {
  let body: { terms?: In[]; ns?: string };
  try { body = await request.json(); } catch { return NextResponse.json({ error: 'invalid_body' }, { status: 400 }); }
  const mine = (Array.isArray(body.terms) ? body.terms : []).slice(0, 300)
    .map((t) => ({ iri: String(t.iri).slice(0, 300), label: String(t.label || '').slice(0, 120), kind: t.kind === 'property' ? 'property' as const : 'class' as const }));
  const ownNs = String(body.ns || '').slice(0, 300);
  const [cat, index] = await Promise.all([getCatalog(), getTermIndex()]);
  if (!reused) { reused = new Map(); for (const r of cat.relations) if (ONTO_RELATIONS.includes(r.type)) reused.set(r.to, (reused.get(r.to) || 0) + 1); }
  const files = new Map<string, Promise<Terms | null>>();
  const load = (slug: string) => { if (!files.has(slug)) files.set(slug, getTerms(slug)); return files.get(slug)!; };
  const matches = [];
  for (const t of mine) {
    const keys = [...new Set([keyOf(t.label), keyOf(t.iri.replace(/^.*[#/]/, ''))].filter((k) => k.length >= 3))];
    // 많이 재사용되는 온톨로지부터 다섯 곳만 본다.
    const slugs = [...new Set(keys.flatMap((k) => slugsOf(index, k).filter((x) => !x.labelsOnly).map((x) => x.slug)))]
      .filter((s) => { const r = cat.bySlug.get(s); return r && !(ownNs && r.namespace && ownNs.startsWith(r.namespace)); })
      .sort((a, b) => (reused!.get(b) || 0) - (reused!.get(a) || 0)).slice(0, 5);
    const candidates = [];
    for (const slug of slugs) {
      const terms = await load(slug);
      if (!terms) continue;
      const pool = t.kind === 'class' ? terms.classes : terms.properties;
      const hit = pool.find((x) => x.own && !x.deprecated && x.iri !== t.iri && (keys.includes(keyOf(x.label || '')) || keys.includes(keyOf(x.iri.replace(/^.*[#/]/, '')))));
      const r = cat.bySlug.get(slug)!;
      if (hit) candidates.push({ slug, prefix: r.prefix, name: r.name, namespace: r.namespace, iri: hit.iri, label: hit.label, comment: hit.comment ? hit.comment.slice(0, 200) : null });
      if (candidates.length >= 3) break;
    }
    if (candidates.length) matches.push({ iri: t.iri, label: t.label, kind: t.kind, candidates });
  }
  return NextResponse.json({ matches });
}
