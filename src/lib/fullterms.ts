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
  level(kind: 'class' | 'property', parent: string | null, offset?: number, limit?: number): Promise<{ total: number; items: TreeItem[] }>;
  search(q: string, limit?: number): Promise<{ total: number; items: TreeItem[] }>;
  /** 맨 위에서 이 용어 바로 위까지(트리를 펼칠 순서). */
  pathTo(iri: string): Promise<string[]>;
  relations(iri: string): Promise<Relations | null>;
};

export async function openOntology(slug: string): Promise<Ontology | null> {
  const { hasDb, openDbOntology } = await import('./termdb');
  return hasDb() ? openDbOntology(slug) : null;
}
