// 온톨로지 뼈대(src/lib/fullterms.ts 의 Outline)를 화면에 그린다. 서버에서 HTML로 나가므로 검색엔진도 구조를 읽는다.
import type { ReactNode } from 'react';
import type { Outline, OutlineNode } from './fullterms';

/** 노드 번호별 자식 번호(뼈대에 담긴 것만, 큰 것부터). */
export function childrenOf(o: Outline): Map<number, number[]> {
  const kids = new Map<number, number[]>();
  o.nodes.forEach((n, i) => { const list = kids.get(n.p) || []; list.push(i); kids.set(n.p, list); });
  for (const list of kids.values()) list.sort((a, b) => o.nodes[b].s - o.nodes[a].s);
  return kids;
}

/**
 * 큰 갈래: 맨 위가 하나뿐이면(All, root, Thing 같은 우산 클래스) 그 아래로 내려가 처음으로 여럿으로 갈리는 층을 쓴다.
 * umbrella 는 내려오며 지난 우산 클래스들. total 은 그 층의 실제 갈래 수(뼈대에는 큰 것만 담겨 branches 가 더 적을 수 있다).
 */
export function mainBranches(o: Outline): { umbrella: OutlineNode[]; branches: OutlineNode[]; total: number } {
  const kids = childrenOf(o);
  const umbrella: OutlineNode[] = [];
  let level = kids.get(-1) || [];
  while (level.length === 1 && (kids.get(level[0]) || []).length > 0 && umbrella.length < 8) {
    umbrella.push(o.nodes[level[0]]);
    level = kids.get(level[0]) || [];
  }
  const branches = level.map((i) => o.nodes[i]);
  const total = Math.max(branches.length, umbrella.length ? umbrella[umbrella.length - 1].k : o.roots);
  return { umbrella, branches, total };
}

/** 큰 갈래 사이의 속성(전체 용어에서 센 것)을 '주체 — 속성 → 대상'으로. */
export function outlineStatements(o: Outline, limit = 8) {
  return o.links.slice(0, limit).map((l) => ({ s: o.nodes[l.s].label, p: l.labels.join(', ') + (l.n > l.labels.length ? ` +${l.n - l.labels.length}` : ''), o: o.nodes[l.t].label }));
}

/** 뼈대를 펼칠 수 있는 목록으로. 숫자는 그 갈래 아래 클래스 수. 위의 두 층은 펼쳐 둔다. */
export function OutlineTree({ o, more, locale }: { o: Outline; more: (count: number) => string; locale: string }) {
  const kids = childrenOf(o);
  const fmt = (v: number) => v.toLocaleString(locale);
  const render = (i: number, depth: number): ReactNode => {
    const n = o.nodes[i];
    const cs = kids.get(i) || [];
    const hidden = n.k - cs.length;
    if (!cs.length) return <li key={n.iri}><span className="leaf" lang="en">{n.label}</span>{n.s > 1 && <span className="cnt">{fmt(n.s)}</span>}{hidden > 0 && <span className="small muted"> · {more(hidden)}</span>}</li>;
    return (
      <li key={n.iri}>
        <details open={depth < 2}>
          <summary><span lang="en">{n.label}</span><span className="cnt">{fmt(n.s)}</span></summary>
          <ul>{cs.map((c) => render(c, depth + 1))}{hidden > 0 && <li className="more">{more(hidden)}</li>}</ul>
        </details>
      </li>
    );
  };
  const top = kids.get(-1) || [];
  return <div className="tree"><ul>{top.map((i) => render(i, 0))}{o.roots > top.length && <li className="more">{more(o.roots - top.length)}</li>}</ul></div>;
}
