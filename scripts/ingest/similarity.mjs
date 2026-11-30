// TF-IDF 코사인 유사도. 인제스트(색인 생성)와 웹 서버(자유 텍스트 질의)가 같은 토크나이저를 쓴다.
const STOP = new Set(
  'a an the of and or for to in on with by from as is are was were be been this that these those it its at into about over under between within which can may used use using uses based such also than other more their there has have had not all any each via per new towards toward approach ontology ontologies vocabulary vocabularies term terms class classes property properties http https www org com owl rdf rdfs obo purl version description describe describes described describing represent represents representation model data information standard standards structured controlled'.split(
    ' ',
  ),
);

export function tokenize(text) {
  return String(text || '')
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((t) => t.length >= 3 && !STOP.has(t) && !/^\d+$/.test(t))
    .map((t) => (t.length > 4 && t.endsWith('ies') ? t.slice(0, -3) + 'y' : t.length > 3 && t.endsWith('s') && !t.endsWith('ss') ? t.slice(0, -1) : t));
}

export function vectorize(text, idf) {
  const tf = new Map();
  for (const t of tokenize(text)) if (t in idf) tf.set(t, (tf.get(t) || 0) + 1);
  const vec = {};
  let norm = 0;
  for (const [t, n] of tf) {
    const w = (1 + Math.log(n)) * idf[t];
    vec[t] = w;
    norm += w * w;
  }
  norm = Math.sqrt(norm) || 1;
  for (const t in vec) vec[t] /= norm;
  return vec;
}

export function score(a, b) {
  let s = 0;
  const shared = [];
  const [small, large] = Object.keys(a).length < Object.keys(b).length ? [a, b] : [b, a];
  for (const t in small) {
    if (t in large) {
      const c = small[t] * large[t];
      s += c;
      shared.push([t, c]);
    }
  }
  shared.sort((x, y) => y[1] - x[1]);
  return { score: s, shared: shared.slice(0, 5).map((x) => x[0]) };
}

export function rank(vec, docs, limit = 20) {
  return docs
    .map((d) => ({ id: d.id, kind: d.kind, ...score(vec, d.vec) }))
    .filter((r) => r.score > 0)
    .sort((x, y) => y.score - x.score)
    .slice(0, limit);
}

export function buildIndex(rawDocs) {
  const df = new Map();
  const tokenSets = rawDocs.map((d) => new Set(tokenize(d.text)));
  for (const set of tokenSets) for (const t of set) df.set(t, (df.get(t) || 0) + 1);
  const N = rawDocs.length;
  const idf = {};
  for (const [t, n] of df) idf[t] = Math.round(Math.log(1 + N / n) * 1000) / 1000;
  const docs = rawDocs.map((d) => {
    const full = vectorize(d.text, idf);
    // 문서당 가중치 상위 160개 용어만 보관한다.
    const top = Object.entries(full).sort((a, b) => b[1] - a[1]).slice(0, 160);
    return { id: d.id, kind: d.kind, vec: Object.fromEntries(top.map(([t, w]) => [t, Math.round(w * 10000) / 10000])) };
  });
  const byId = new Map(docs.map((d) => [d.id, d]));
  return {
    neighbors: (id) => rank(byId.get(id).vec, docs.filter((d) => d.id !== id), 60),
    serialize: () => ({ idf, docs }),
  };
}
