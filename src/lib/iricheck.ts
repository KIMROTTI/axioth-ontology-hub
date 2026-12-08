// 실험실의 외부 용어 확인. 파일이 다른 온톨로지에서 가져다 쓴 용어가 그 온톨로지에 실제로 있는지 본다.
// 허브가 가진 용어 목록과 이름으로 대조한다. 목록이 잘려 있으면(큰 온톨로지) 없다고 단정하지 않는다.

export type IriTerms = { classes: { iri: string; own?: boolean }[]; properties: { iri: string; own?: boolean }[]; all?: string[]; deprecated?: string[] };
export type IriMiss = { local: string; suggest: string | null; deprecated: boolean };
export type IriCheck = { ns: string; slug: string; name: string; prefix: string; complete: boolean; checked: number; missing: IriMiss[] };

// http와 https, www 유무는 같은 것으로 본다. 대소문자는 그대로 둔다(foaf:Name과 foaf:name은 다른 용어다).
export const iriKey = (iri: string) => iri.replace(/^https?:\/\/(www\.)?/, '');

function distance(a: string, b: string, max: number): number {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    let best = i;
    for (let j = 1; j <= b.length; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      best = Math.min(best, cur[j]);
    }
    if (best > max) return max + 1;
    prev = cur;
  }
  return prev[b.length];
}

// 가장 가까운 이름: 대소문자만 다른 것, 그다음 철자가 한두 글자 다른 것.
// 숫자로 된 이름(FOODON_00001261, 0000015 등)은 제안하지 않는다. 한 자리만 달라도 뜻이 전혀 다른 진짜 용어이기 쉽다.
export const isOpaque = (local: string) => /^[A-Za-z]*_?\d{4,}$/.test(local);
export function closest(local: string, known: string[]): string | null {
  if (isOpaque(local)) return null;
  const lower = local.toLowerCase();
  const same = known.find((k) => k.toLowerCase() === lower);
  if (same) return same;
  if (local.length < 4) return null;
  const max = local.length < 8 ? 1 : 2;
  let best: string | null = null, bestD = max + 1;
  for (const k of known) {
    const d = distance(lower, k.toLowerCase(), max);
    if (d < bestD) { best = k; bestD = d; }
  }
  return best;
}

type Resource = { slug: string; name: string; prefix: string; namespace: string; stats?: { classes?: number; properties?: number } | null };

// used: 파일에서 이 네임스페이스로 쓴 용어의 지역 이름들.
export function checkNamespace(ns: string, used: string[], r: Resource, terms: IriTerms): IriCheck {
  const base = iriKey(r.namespace);
  const userBase = iriKey(ns);
  const localOf = (iri: string) => { const k = iriKey(iri); return k.startsWith(base) ? k.slice(base.length) : k.startsWith(userBase) ? k.slice(userBase.length) : null; };
  const listed = terms.all ?? [...terms.classes, ...terms.properties].map((t) => t.iri);
  const known = [...new Set(listed.map(localOf).filter((x): x is string => !!x))];
  const knownSet = new Set(known);
  const deprecated = new Set((terms.deprecated || []).map(localOf).filter(Boolean));
  // 전체 목록(all)이 있으면 확실하다. 없으면 저장된 용어 수가 그 온톨로지의 용어 수에 닿을 때만 확실하다.
  const ownClasses = terms.classes.filter((t) => t.own).length, ownProps = terms.properties.filter((t) => t.own).length;
  const complete = !!terms.all || (ownClasses >= (r.stats?.classes ?? Infinity) && ownProps >= (r.stats?.properties ?? Infinity));
  const missing: IriMiss[] = [];
  for (const local of [...new Set(used)]) {
    if (!local || knownSet.has(local) && !deprecated.has(local)) continue;
    if (deprecated.has(local)) { missing.push({ local, suggest: null, deprecated: true }); continue; }
    missing.push({ local, suggest: closest(local, known), deprecated: false });
  }
  return { ns, slug: r.slug, name: r.name, prefix: r.prefix, complete, checked: new Set(used).size, missing };
}
