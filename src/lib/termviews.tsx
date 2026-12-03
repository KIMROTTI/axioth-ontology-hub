// 용어 목록에서 화면용 구조(클래스 그래프, 한눈에 읽기, 계층 트리)를 만든다.
// 서버(온톨로지 상세)와 브라우저(실험실)가 함께 쓰므로 서버 전용 모듈을 가져오지 않는다.
import type { ReactNode } from 'react';
import type { Term } from './catalog';
import type { TLink, TNode, TRow, TUnion } from '@/components/TermGraph';

export type TreeNode = { iri: string; label: string; lang: string; total: number; kids: TreeNode[] };
export type TermViews = {
  graph: { nodes: TNode[]; links: TLink[]; total: number; unions: TUnion[]; free: TRow[] };
  reading: { hubs: Term[]; roots: Term[]; stmts: { s: string; p: string; o: string }[] };
  tree: TreeNode[];
};

export function termLabel(t: Term, locale: string): { text: string; lang: string } {
  const lang = locale.split('-')[0];
  if (t.labels?.[lang]) return { text: t.labels[lang], lang };
  return { text: t.label, lang: 'en' };
}

export function analyzeTerms(terms: { classes: Term[]; properties: Term[] }, locale: string, maxNodes = 110): TermViews {
  const classes = terms.classes.filter((c) => !c.deprecated);
  // 파일에 선언은 없지만 상위 클래스·정의역·치역·제약으로 가리키는 외부 클래스도 그래프에 보이도록 자리만 만든다.
  const declared = new Set(classes.map((c) => c.iri));
  const mentioned = new Set<string>();
  for (const c of classes) { if (!c.own) continue; for (const p of c.parents) mentioned.add(p); for (const [, t] of c.rel || []) mentioned.add(t); }
  for (const p of terms.properties) if (p.own) for (const i of [...(p.domain || []), ...(p.range || [])]) mentioned.add(i);
  for (const iri of mentioned) {
    if (declared.has(iri) || /^http:\/\/www\.w3\.org\/(1999|2000|2001|2002)\//.test(iri) || classes.length > 4000) continue;
    classes.push({ iri, own: false, label: iri.replace(/^.*[#/]/, '') || iri, labels: {}, comment: null, parents: [] });
  }
  const byIri = new Map(classes.map((c) => [c.iri, c]));
  const propLabel = new Map(terms.properties.map((p) => [p.iri, termLabel(p, locale).text]));
  const lab = (iri: string) => (byIri.has(iri) ? termLabel(byIri.get(iri)!, locale).text : iri.replace(/^.*[#/]/, ''));
  const edges: TLink[] = [];
  for (const c of classes) for (const p of c.parents) if (byIri.has(p)) edges.push({ s: c.iri, t: p, kind: 'sub', label: 'subClassOf' });
  const propEdges: TLink[] = [];
  for (const p of terms.properties) {
    if (p.deprecated) continue;
    const u = !p.domainAnd && (p.domain || []).length > 1 ? [...p.domain!].sort().join('|') : undefined;
    for (const d of p.domain || []) for (const g of p.range || []) if (byIri.has(d) && byIri.has(g) && propEdges.length < 4000) propEdges.push({ s: d, t: g, kind: 'prop', label: termLabel(p, locale).text, ...(u ? { u } : {}) });
  }
  // 제약으로 적힌 관계도 속성 화살표로 그린다. 정의역·치역에서 이미 나온 것과 겹치면 한 번만 그린다.
  const seenProp = new Set(propEdges.map((e) => `${e.s}|${e.t}|${e.label}`));
  for (const c of classes) for (const [p, t, q] of c.rel || []) {
    if (!byIri.has(t) || propEdges.length >= 4000) continue;
    const label = propLabel.get(p) || p.replace(/^.*[#/]/, '');
    const k = `${c.iri}|${t}|${label}|${q || ''}`;
    if (seenProp.has(k)) continue;
    seenProp.add(k);
    propEdges.push({ s: c.iri, t, kind: 'prop', label, ...(q ? { q } : {}) });
  }
  const deg = new Map<string, number>();
  for (const e of [...edges, ...propEdges]) { deg.set(e.s, (deg.get(e.s) || 0) + 1); deg.set(e.t, (deg.get(e.t) || 0) + 1); }
  const own = classes.filter((c) => c.own);
  const ranked = [...own].sort((a, b) => (deg.get(b.iri) || 0) - (deg.get(a.iri) || 0));
  const keep = new Set(ranked.slice(0, maxNodes).map((c) => c.iri));
  // 선택된 클래스가 참조하는 외부 클래스도 맥락으로 포함한다.
  for (const e of [...edges, ...propEdges]) { if (keep.size >= maxNodes + 25) break; if (keep.has(e.s) && !byIri.get(e.t)?.own) keep.add(e.t); }
  // 같은 두 클래스 사이의 같은 속성은 한 번만 남긴다. 그림에서 묶는 것은 그래프 쪽이 한다.
  const merged = new Map<string, TLink>();
  for (const e of [...edges, ...propEdges]) {
    if (!keep.has(e.s) || !keep.has(e.t) || e.s === e.t) continue;
    const k = `${e.s}|${e.t}|${e.kind}|${e.label}|${e.q || ''}`;
    if (!merged.has(k)) merged.set(k, { ...e });
  }
  // 상자 안에 적을 줄: 정의역이 그 클래스인 속성 중 치역이 그래프에 보이는 클래스가 아닌 것(문자열·숫자, 또는 그래프 밖의 클래스).
  // 정의역이 합집합이면(owl:unionOf, schema:domainIncludes) 각 상자에 따로 적지 않고 "A ∪ B" 상자 하나에 모은다.
  // 정의역이 없거나 그래프 밖에만 있는 자체 속성은 따로 모아 그림에서 빠지지 않게 한다.
  const attrsOf = new Map<string, TRow[]>();
  const unionOf = new Map<string, TUnion>();
  const free: TRow[] = [];
  const nameOf = (r: string) => (byIri.has(r) ? lab(r) : r.replace(/^.*[#/]/, ''));
  for (const p of terms.properties) {
    if (p.deprecated) continue;
    const range = p.range || [];
    const label = termLabel(p, locale).text;
    const sup = p.parents.length ? p.parents.map((x) => propLabel.get(x) || x.replace(/^.*[#/]/, '')).join(', ') : undefined;
    const inGraph = (p.domain || []).filter((d) => keep.has(d));
    const row: TRow = { label, type: range.map((r) => (byIri.has(r) ? `→ ${nameOf(r)}` : nameOf(r))).join(' | '), ...(sup ? { sup } : {}) };
    if (!inGraph.length) { if (p.own && p.kind !== 'annotation' && free.length < 200) free.push(row); continue; }
    if (!p.domainAnd && inGraph.length > 1) {
      const key = [...p.domain!].sort().join('|');
      const u = unionOf.get(key) || { key, members: inGraph, label: inGraph.map(nameOf).join(' ∪ '), attrs: [] };
      if (!range.some((r) => keep.has(r)) && !u.attrs.some((x) => x.label === label)) u.attrs.push(row);
      unionOf.set(key, u);
      continue;
    }
    if (range.some((r) => keep.has(r))) continue;
    for (const d of inGraph) { const a = attrsOf.get(d) || []; if (!a.some((x) => x.label === label)) a.push(row); attrsOf.set(d, a); }
  }
  const graph = {
    nodes: [...keep].map((iri) => { const c = byIri.get(iri)!; const l = termLabel(c, locale); return { id: iri, label: l.text, lang: l.lang, comment: c.comment, own: c.own, attrs: (attrsOf.get(iri) || []).slice(0, 12) }; }),
    links: [...merged.values()].slice(0, 800),
    total: own.length,
    unions: [...unionOf.values()].slice(0, 30).map((u) => ({ ...u, attrs: u.attrs.slice(0, 12) })),
    free: free.sort((a, b) => a.label.localeCompare(b.label)),
  };
  // 계층 트리: 자체 클래스 사이의 subClassOf만 따라 내려간다. 화면 크기를 위해 깊이·너비를 제한한다.
  const kidsOf = new Map<string, string[]>();
  for (const e of edges) if (byIri.get(e.s)?.own) kidsOf.set(e.t, [...(kidsOf.get(e.t) || []), e.s]);
  let budget = 500;
  const build = (iri: string, depth: number, path: Set<string>): TreeNode => {
    const l = termLabel(byIri.get(iri)!, locale);
    const all = (kidsOf.get(iri) || []).filter((k) => !path.has(k)).sort((a, b) => (kidsOf.get(b)?.length || 0) - (kidsOf.get(a)?.length || 0) || lab(a).localeCompare(lab(b)));
    const kids: TreeNode[] = [];
    if (depth < 5) for (const k of all.slice(0, 12)) { if (budget-- <= 0) break; kids.push(build(k, depth + 1, new Set([...path, iri]))); }
    return { iri, label: l.text, lang: l.lang, total: all.length, kids };
  };
  const hasParentInside = new Set(edges.map((e) => e.s));
  const hasChild = new Set(edges.map((e) => e.t));
  const seenStmt = new Set<string>();
  const reading = {
    hubs: ranked.filter((c) => (deg.get(c.iri) || 0) > 0).slice(0, 6),
    roots: own.filter((c) => !hasParentInside.has(c.iri) && hasChild.has(c.iri)).slice(0, 8),
    stmts: propEdges
      .filter((e) => byIri.get(e.s)?.own || byIri.get(e.t)?.own)
      .sort((a, b) => (deg.get(b.s) || 0) + (deg.get(b.t) || 0) - (deg.get(a.s) || 0) - (deg.get(a.t) || 0))
      .filter((e) => { const k = `${e.s}|${e.t}`; if (seenStmt.has(k) || seenStmt.has(e.label)) return false; seenStmt.add(k); seenStmt.add(e.label); return true; })
      .slice(0, 8)
      .map((e) => ({ s: lab(e.s), p: e.label, o: lab(e.t) })),
  };
  const ownSet = new Set(own.map((c) => c.iri));
  const hasOwnParent = new Set(own.filter((c) => c.parents.some((p) => ownSet.has(p))).map((c) => c.iri));
  const parentSet = new Set(own.flatMap((c) => c.parents));
  const tree = own.filter((c) => !hasOwnParent.has(c.iri) && parentSet.has(c.iri)).map((c) => build(c.iri, 0, new Set())).sort((a, b) => b.total - a.total).slice(0, 14);
  return { graph, reading, tree };
}

export function ClassTree({ tree, more }: { tree: TreeNode[]; more: (count: number) => string }) {
  const render = (n: TreeNode, top: boolean): ReactNode =>
    n.kids.length ? (
      <li key={n.iri}>
        <details open={top && tree.length <= 6}>
          <summary><span lang={n.lang}>{n.label}</span><span className="cnt">{n.total}</span></summary>
          <ul>{n.kids.map((k) => render(k, false))}{n.total > n.kids.length && <li className="more">{more(n.total - n.kids.length)}</li>}</ul>
        </details>
      </li>
    ) : <li key={n.iri}><span className="leaf" lang={n.lang}>{n.label}</span></li>;
  return <div className="tree"><ul>{tree.map((n) => render(n, true))}</ul></div>;
}
