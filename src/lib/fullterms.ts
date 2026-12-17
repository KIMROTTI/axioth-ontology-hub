// 수집한 용어 전체를 화면과 API가 묻는 방식. 데이터는 Supabase(Postgres)에 있다(src/lib/termdb.ts, ADR 0019).
// 예전에는 자르지 않은 용어 파일을 Vercel Blob에 두고 읽었으나(ADR 0018) 데이터베이스로 옮기며 없앴다.
// DATABASE_URL 이 없으면 전체 용어를 보여 주는 화면(트리, 찾기, 관계)이 꺼진다. 카탈로그와 상세 화면의 나머지는 파일로 돈다.

/** of: 레지스트리가 알려 준 전체 클래스 수. partial: 그보다 적게 담겼다(아주 큰 온톨로지는 수집이 일부만 받았다). */
export type TermCounts = { classes: number; properties: number; of: number; partial: boolean };

export type Neighbour = { iri: string; label: string | null };
export type Relations = {
  kind: 'class' | 'property'; label: string | null; deprecated: boolean;
  parents: Neighbour[]; children: Neighbour[]; childCount: number; ancestors: Neighbour[][];
  domain?: Neighbour[]; range?: Neighbour[];
  /** 이 온톨로지의 용어를 일부만 알고 있다. 하위 목록이 다 아닐 수 있다. */
  partial: boolean;
};

export type TreeItem = { iri: string; label: string | null; kids: number; deprecated: boolean; kind: 'class' | 'property' };
/** 상위가 없는 폐기 용어를 모아 두는 가지(트리 맨 위에 하나로 보인다). */
export const DEPRECATED = 'urn:axioth:deprecated';

export type Ontology = {
  counts: TermCounts;
  /** order: name 이름순(트리), kids 바로 아래 자식이 많은 순(클래스 그래프가 큰 갈래부터 펼칠 때). */
  level(kind: 'class' | 'property', parent: string | null, offset?: number, limit?: number, order?: 'name' | 'kids'): Promise<{ total: number; items: TreeItem[] }>;
  search(q: string, limit?: number): Promise<{ total: number; items: TreeItem[] }>;
  /** 맨 위에서 이 용어 바로 위까지(트리를 펼칠 순서). */
  pathTo(iri: string): Promise<string[]>;
  /** 그 용어와 모든 상위 용어(갈래 전부), 각자의 바로 위 상위 목록과 함께. 비슷한 정도를 계산하는 데 쓴다. */
  lineage(iri: string): Promise<{ iri: string; label: string | null; parents: string[] }[]>;
  relations(iri: string): Promise<Relations | null>;
};

export async function openOntology(slug: string): Promise<Ontology | null> {
  const { hasDb, openDbOntology } = await import('./termdb');
  return hasDb() ? openDbOntology(slug) : null;
}

/**
 * 온톨로지의 뼈대(scripts/store/outline.mjs 가 수집한 전체 용어로 계산해 axioth_hub.ontology.outline 에 둔다).
 * nodes[i].p 는 부모의 번호(-1은 맨 위), s 는 그 아래 전체 클래스 수(자기 포함, 상위가 여럿이면 한 갈래에만 센다), k 는 바로 아래 자식 수.
 */
export type OutlineNode = { iri: string; label: string; s: number; k: number; p: number };
export type Outline = {
  v: number; classes: number; deprecated: number; properties: number; roots: number; depth: number; unplaced: number;
  nodes: OutlineNode[];
  links: { s: number; t: number; n: number; labels: string[] }[];
};
