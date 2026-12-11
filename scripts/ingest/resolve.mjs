// 용어·온톨로지 IRI가 허브의 어느 자원 것인지 찾는다. 수집(run.mjs)과 가져오기 목록 다시 만들기(imports.mjs)가 같은 규칙을 쓴다.
// OBO 용어(…/obo/GO_0000001)는 접두어로, 나머지는 가장 긴 네임스페이스로 찾는다.
export function makeResolver(resources, oboPrefix) {
  const nsIndex = resources.filter((r) => r.source !== 'obo').map((r) => [r.namespace, r.slug]);
  return (iri) => {
    const obo = iri.match(/^http:\/\/purl\.obolibrary\.org\/obo\/([A-Za-z]+)_/);
    if (obo) return oboPrefix.get(obo[1]) || oboPrefix.get(obo[1].toUpperCase()) || null;
    let best = null;
    for (const [ns, slug] of nsIndex) if (iri.startsWith(ns) && (!best || ns.length > best[0].length)) best = [ns, slug];
    return best?.[1] || null;
  };
}

// 정의 파일의 owl:imports IRI 목록 → [{ iri, slug }]. 허브에 없는(또는 자기 자신인) 것은 slug가 null이다.
export function declaredImports(iris, slug, resolveIri) {
  return [...new Set(iris || [])].map((iri) => {
    const to = resolveIri(iri) || resolveIri(iri + '#') || resolveIri(iri + '/');
    return { iri, slug: to && to !== slug ? to : null };
  });
}
