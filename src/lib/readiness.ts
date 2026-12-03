// 재사용 준비도: 온톨로지를 가져다 쓰기 전에 확인할 신호. FAIR 원칙 가운데 재사용에 영향을 주는 것 일부이며 점수가 아니다.
import type { Resource, Terms } from './catalog';

// 영구 식별자를 내주는 곳. 이 주소 아래의 네임스페이스는 옮겨도 이어지도록 관리된다.
const PERSISTENT = ['w3id.org', 'www.w3id.org', 'purl.org', 'purl.obolibrary.org', 'purl.bioontology.org', 'purl.archive.org', 'www.w3.org', 'doi.org', 'identifiers.org', 'id.loc.gov', 'n2t.net'];

export type Signal = { id: 'license' | 'persistent' | 'versionIri' | 'parsed' | 'labels' | 'definitions' | 'repository'; ok: boolean | null; value?: string };

export function readiness(r: Resource, terms: Terms | null): Signal[] {
  let host = '';
  try { host = new URL(r.namespace).host.toLowerCase(); } catch { /* 네임스페이스가 없거나 IRI가 아니다 */ }
  const own = terms ? [...terms.classes, ...terms.properties].filter((x) => x.own && !x.deprecated) : [];
  const share = (n: number) => (own.length ? Math.round((n / own.length) * 100) : null);
  const labels = share(own.filter((x) => Object.keys(x.labels || {}).length).length);
  const defs = share(own.filter((x) => x.comment).length);
  return [
    { id: 'license', ok: !!r.license },
    { id: 'persistent', ok: host ? PERSISTENT.some((p) => host === p || host.endsWith('.' + p)) : null, value: host || undefined },
    { id: 'versionIri', ok: r.check.status === 'parsed' ? !!r.version?.iri : null },
    { id: 'parsed', ok: r.check.status === 'parsed' },
    { id: 'labels', ok: labels === null ? null : labels >= 90, value: labels === null ? undefined : `${labels}%` },
    { id: 'definitions', ok: defs === null ? null : defs >= 50, value: defs === null ? undefined : `${defs}%` },
    { id: 'repository', ok: !!r.repository },
  ];
}
