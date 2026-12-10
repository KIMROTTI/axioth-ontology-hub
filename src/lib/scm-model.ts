// 공급망 리스크 추론 데모(Chainsight)의 모형: 가상의 전자 회사 공급망, 질의, 정책, 대응안.
// 용어는 허브가 수집한 CoyPu 온톨로지(https://schema.coypu.org/global#, CC BY 4.0)의 것을 쓰고, 거기 없는 것만 이 데모의 이름공간(ex:)에 둔다.
// 이 파일은 다른 것을 불러오지 않는다. 빌드 스크립트(scripts/build/scm-precompute.mjs)가 이 모형으로 질의와 검증을 돌려 결과를 content/sim/scm-results.json 에 저장하고,
// 화면은 그 결과만 읽는다(브라우저에서 추론 엔진을 내려받지 않는다).
// 회사, 공급처, 부품, 수치는 모두 지어낸 것이다. 지역 이름과 좌표만 실제다. 같은 입력에는 늘 같은 결과가 나온다(무작위 없음).
export const EX = 'https://example.org/scm/';
export const COY = 'https://schema.coypu.org/global#';
const rnd = (seed: string) => { let h = 2166136261; for (const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return ((h >>> 0) % 10000) / 10000; };
const pick = <T,>(xs: T[], seed: string) => xs[Math.floor(rnd(seed) * xs.length)];

export const REGIONS = [
  { id: 'TW-HSZ', name: 'Hsinchu, Taiwan', lat: 24.8, lon: 120.97 }, { id: 'TW-TNN', name: 'Tainan, Taiwan', lat: 22.99, lon: 120.21 }, { id: 'KR-GG', name: 'Gyeonggi, Korea', lat: 37.3, lon: 127.2 },
  { id: 'JP-KM', name: 'Kumamoto, Japan', lat: 32.8, lon: 130.71 }, { id: 'CN-SZ', name: 'Shenzhen, China', lat: 22.54, lon: 114.06 }, { id: 'VN-BN', name: 'Bac Ninh, Vietnam', lat: 21.19, lon: 106.07 },
  { id: 'MY-PG', name: 'Penang, Malaysia', lat: 5.41, lon: 100.33 }, { id: 'DE-DD', name: 'Dresden, Germany', lat: 51.05, lon: 13.74 }, { id: 'US-AZ', name: 'Arizona, USA', lat: 33.45, lon: -112.07 },
];
// 부품 종류와, 그 종류를 만드는 곳이 몰려 있는 지역(앞쪽일수록 비중이 크다).
const CATS: { id: string; name: string; regions: string[]; price: number }[] = [
  { id: 'AP', name: 'Application processor', regions: ['TW-HSZ', 'TW-TNN', 'KR-GG', 'US-AZ'], price: 62 },
  { id: 'MDM', name: '5G modem', regions: ['TW-HSZ', 'KR-GG', 'US-AZ'], price: 28 },
  { id: 'PMIC', name: 'Power management IC', regions: ['TW-HSZ', 'DE-DD', 'MY-PG'], price: 4.2 },
  { id: 'DDIC', name: 'Display driver IC', regions: ['TW-HSZ', 'TW-TNN', 'KR-GG'], price: 3.6 },
  { id: 'DRAM', name: 'Mobile DRAM', regions: ['KR-GG', 'JP-KM', 'TW-TNN'], price: 19 },
  { id: 'NAND', name: 'NAND flash', regions: ['KR-GG', 'JP-KM'], price: 24 },
  { id: 'CIS', name: 'Image sensor', regions: ['JP-KM', 'KR-GG', 'TW-HSZ'], price: 11 },
  { id: 'OLED', name: 'OLED panel', regions: ['KR-GG', 'CN-SZ', 'VN-BN'], price: 47 },
  { id: 'SUB', name: 'IC substrate', regions: ['TW-TNN', 'JP-KM', 'KR-GG'], price: 2.1 },
  { id: 'RF', name: 'RF front-end module', regions: ['US-AZ', 'MY-PG', 'TW-HSZ'], price: 8.5 },
  { id: 'BAT', name: 'Battery cell', regions: ['CN-SZ', 'KR-GG', 'VN-BN'], price: 6.8 },
  { id: 'MLCC', name: 'MLCC kit', regions: ['JP-KM', 'CN-SZ', 'MY-PG'], price: 1.3 },
  { id: 'CAS', name: 'Enclosure', regions: ['CN-SZ', 'VN-BN'], price: 9.4 },
];
const PRODUCTS = [
  { id: 'P-NOVA12', name: 'Nova 12', rev: 38, units: 92000, cats: ['AP', 'MDM', 'PMIC', 'DDIC', 'DRAM', 'NAND', 'CIS', 'OLED', 'SUB', 'RF', 'BAT', 'MLCC', 'CAS'] },
  { id: 'P-NOVA12L', name: 'Nova 12 Lite', rev: 21, units: 110000, cats: ['AP', 'MDM', 'PMIC', 'DDIC', 'DRAM', 'NAND', 'CIS', 'OLED', 'SUB', 'RF', 'BAT', 'MLCC', 'CAS'] },
  { id: 'P-TAB9', name: 'Tab 9', rev: 9, units: 24000, cats: ['AP', 'PMIC', 'DDIC', 'DRAM', 'NAND', 'OLED', 'SUB', 'BAT', 'MLCC', 'CAS'] },
  { id: 'P-BOOK14', name: 'Book 14', rev: 12, units: 14000, cats: ['PMIC', 'DRAM', 'NAND', 'OLED', 'SUB', 'BAT', 'MLCC', 'CAS'] },
  { id: 'P-WATCH5', name: 'Watch 5', rev: 6, units: 31000, cats: ['AP', 'PMIC', 'DDIC', 'OLED', 'SUB', 'BAT', 'MLCC'] },
  { id: 'P-BUDS3', name: 'Buds 3', rev: 4, units: 58000, cats: ['PMIC', 'BAT', 'MLCC', 'RF'] },
];
const SYL = ['Tera', 'Nex', 'Kyo', 'Han', 'Vol', 'Sun', 'Pac', 'Lum', 'Ari', 'Dae', 'Mei', 'Otto', 'Zen', 'Cor', 'Ibis', 'Rho'];
const TAIL = ['tron', 'semi', 'tek', 'chip', 'wave', 'micro', 'cell', 'sys', 'opto', 'works'];

export type Site = { id: string; supplier: string; supplierName: string; region: string; cats: string[] };
export type Supply = { id: string; component: string; site: string; share: number; lead: number; qual: 'certified' | 'pending' | 'none' };
export type Component = { id: string; cat: string; name: string; onHand: number; use: number; price: number };
export type Model = { sites: Site[]; supplies: Supply[]; components: Component[]; products: typeof PRODUCTS; modules: { id: string; product: string; name: string; uses: string[] }[] };

export const MODEL: Model = (() => {
  const sites: Site[] = [];
  // 공급처 44곳, 공급처마다 사업장 2~3곳.
  for (let i = 1; i <= 44; i++) {
    const sid = `S-${String(i).padStart(3, '0')}`;
    const name = `${pick(SYL, sid + 'a')}${pick(TAIL, sid + 'b')}`;
    const cat = CATS[(i - 1) % CATS.length];
    const n = 2 + Math.floor(rnd(sid + 'n') * 2);
    for (let k = 1; k <= n; k++) {
      const key = `${sid}-${k}`;
      const r = rnd(key);
      const region = cat.regions[r < 0.55 ? 0 : r < 0.8 ? Math.min(1, cat.regions.length - 1) : Math.min(2, cat.regions.length - 1) + (r > 0.93 && cat.regions.length > 3 ? 1 : 0)];
      sites.push({ id: `SITE-${String(sites.length + 1).padStart(3, '0')}`, supplier: sid, supplierName: name, region, cats: [cat.id, ...(rnd(key + 'x') > 0.7 ? [CATS[(i + 3) % CATS.length].id] : [])] });
    }
  }
  const components: Component[] = [], supplies: Supply[] = [], modules: Model['modules'] = [];
  let cn = 200;
  const byCat = new Map<string, string[]>();
  for (const cat of CATS) {
    const count = ['AP', 'OLED', 'BAT', 'DRAM'].includes(cat.id) ? 6 : 4;
    for (let k = 0; k < count; k++) {
      const id = `C-${String(++cn).padStart(4, '0')}`;
      const use = Math.round((20000 + rnd(id + 'u') * 90000) / 1000) * 1000;
      // 재고 일수: 대부분 2~5주, 몇 개는 한 주가 안 된다.
      const cover = rnd(id + 'c') < 0.18 ? 3 + rnd(id + 'd') * 5 : 12 + rnd(id + 'd') * 24;
      components.push({ id, cat: cat.id, name: `${cat.name} ${String.fromCharCode(65 + k)}${1 + Math.floor(rnd(id) * 8)}`, onHand: Math.round(use * cover), use, price: +(cat.price * (0.8 + rnd(id + 'p') * 0.5)).toFixed(2) });
      byCat.set(cat.id, [...(byCat.get(cat.id) || []), id]);
      const makers = sites.filter((s) => s.cats.includes(cat.id)).sort((a, b) => rnd(id + a.id) - rnd(id + b.id));
      const active = makers.slice(0, rnd(id + 'm') < 0.4 ? 1 : 2), alts = makers.slice(active.length, active.length + 3);
      active.forEach((s, i) => supplies.push({ id: `SUP-${supplies.length + 1}`, component: id, site: s.id, share: active.length === 1 ? 1 : i === 0 ? 0.7 : 0.3, lead: 21 + Math.floor(rnd(id + s.id + 'l') * 35), qual: 'certified' }));
      alts.forEach((s) => { const q = rnd(id + s.id + 'q'); supplies.push({ id: `SUP-${supplies.length + 1}`, component: id, site: s.id, share: 0, lead: 28 + Math.floor(rnd(id + s.id + 'l') * 42), qual: q < 0.45 ? 'certified' : q < 0.75 ? 'pending' : 'none' }); });
    }
  }
  // 제품 → 모듈 → 부품. 제품마다 종류별로 부품 하나를 고른다.
  const GROUPS: [string, string[]][] = [['Mainboard', ['AP', 'MDM', 'PMIC', 'DRAM', 'NAND', 'SUB', 'RF', 'MLCC']], ['Display module', ['OLED', 'DDIC']], ['Camera module', ['CIS']], ['Battery pack', ['BAT']], ['Body', ['CAS']]];
  for (const p of PRODUCTS) for (const [g, cats] of GROUPS) {
    const uses = cats.filter((c) => p.cats.includes(c)).map((c) => pick(byCat.get(c)!, p.id + c));
    if (uses.length) modules.push({ id: `M-${p.id.slice(2)}-${g.split(' ')[0].toUpperCase()}`, product: p.id, name: `${p.name} ${g.toLowerCase()}`, uses });
  }
  return { sites, supplies, components, products: PRODUCTS, modules };
})();

export const EVENTS = [
  { id: 'EVT-TW-EQ', kind: 'earthquake', regions: ['TW-HSZ', 'TW-TNN'], severity: 4 },
  { id: 'EVT-JP-FLOOD', kind: 'flood', regions: ['JP-KM'], severity: 3 },
  { id: 'EVT-KR-POWER', kind: 'power', regions: ['KR-GG'], severity: 2 },
] as const;
export type EventId = (typeof EVENTS)[number]['id'];
/** 심각도별 복구 일수(이 데모가 정한 값). */
export const RECOVERY = [0, 3, 7, 14, 21, 35];

const PFX = `@prefix ex: <${EX}> .\n@prefix coy: <${COY}> .\n@prefix rdfs: <http://www.w3.org/2000/01/rdf-schema#> .\n@prefix owl: <http://www.w3.org/2002/07/owl#> .\n@prefix xsd: <http://www.w3.org/2001/XMLSchema#> .\n@prefix sh: <http://www.w3.org/ns/shacl#> .\n`;
/** CoyPu에서 가져다 쓰는 용어(허브의 /ontologies/coypu 에 있다). */
export const BORROWED = [
  { term: 'coy:Supplier', kind: 'class', as: 'supplier' }, { term: 'coy:Factory', kind: 'class', as: 'site' }, { term: 'coy:Region', kind: 'class', as: 'region' },
  { term: 'coy:Material', kind: 'class', as: 'component' }, { term: 'coy:Product', kind: 'class', as: 'product' }, { term: 'coy:Disaster', kind: 'class', as: 'event' },
  { term: 'coy:hasFactory', kind: 'property', as: 'operates' }, { term: 'coy:isLocatedIn', kind: 'property', as: 'locatedIn' }, { term: 'coy:isUsedIn', kind: 'property', as: 'usedIn' },
  { term: 'coy:hasImpactOn', kind: 'property', as: 'impact' }, { term: 'coy:hasEventType', kind: 'property', as: 'eventType' }, { term: 'coy:hasLatitude', kind: 'property', as: 'lat' }, { term: 'coy:hasLongitude', kind: 'property', as: 'lon' },
] as const;
/** CoyPu에 없어 이 데모가 더한 것: 공급 한 건(몫, 납기, 인증), 재고와 사용량, 대응안과 결정. */
export const ONTOLOGY = `${PFX}
ex:Module rdfs:subClassOf coy:Product ; rdfs:comment "A sub-assembly: used in a product, and components are used in it." .
ex:Supply a owl:Class ; rdfs:comment "One factory's supply of one component: share, lead time, qualification." .
ex:Response a owl:Class . ex:Decision a owl:Class .
ex:SwitchSupplier rdfs:subClassOf ex:Response . ex:SpotBuy rdfs:subClassOf ex:Response . ex:AirFreight rdfs:subClassOf ex:Response .
ex:Reallocate rdfs:subClassOf ex:Response . ex:Reprioritize rdfs:subClassOf ex:Response . ex:QualificationWaiver rdfs:subClassOf ex:Response .
ex:fromSite a owl:ObjectProperty ; rdfs:domain ex:Supply ; rdfs:range coy:Factory .
ex:component a owl:ObjectProperty ; rdfs:domain ex:Supply ; rdfs:range coy:Material .
ex:share a owl:DatatypeProperty ; rdfs:range xsd:decimal . ex:leadTimeDays a owl:DatatypeProperty ; rdfs:range xsd:integer .
ex:qualification a owl:DatatypeProperty . ex:onHandUnits a owl:DatatypeProperty ; rdfs:range xsd:integer .
ex:dailyUsage a owl:DatatypeProperty ; rdfs:range xsd:integer . ex:unitPriceUSD a owl:DatatypeProperty ; rdfs:range xsd:decimal .
ex:dailyRevenueMUSD a owl:DatatypeProperty ; rdfs:range xsd:decimal . ex:severity a owl:DatatypeProperty ; rdfs:range xsd:integer .`;

export function dataTurtle(): string {
  const L: string[] = [PFX];
  for (const r of REGIONS) L.push(`ex:${r.id} a coy:Region ; rdfs:label "${r.name}" ; coy:hasLatitude ${r.lat} ; coy:hasLongitude ${r.lon} .`);
  const sup = new Map<string, string>();
  for (const s of MODEL.sites) { sup.set(s.supplier, s.supplierName); L.push(`ex:${s.id} a coy:Factory ; rdfs:label "${s.supplierName} ${s.id}" ; coy:isLocatedIn ex:${s.region} .`, `ex:${s.supplier} coy:hasFactory ex:${s.id} .`); }
  for (const [id, n] of sup) L.push(`ex:${id} a coy:Supplier ; rdfs:label "${n}" .`);
  for (const c of MODEL.components) L.push(`ex:${c.id} a coy:Material ; rdfs:label "${c.name}" ; ex:onHandUnits ${c.onHand} ; ex:dailyUsage ${c.use} ; ex:unitPriceUSD ${c.price} .`);
  for (const s of MODEL.supplies) L.push(`ex:${s.id} a ex:Supply ; ex:component ex:${s.component} ; ex:fromSite ex:${s.site} ; ex:share ${s.share.toFixed(1)} ; ex:leadTimeDays ${s.lead} ; ex:qualification "${s.qual}" .`);
  for (const p of MODEL.products) L.push(`ex:${p.id} a coy:Product ; rdfs:label "${p.name}" ; ex:dailyRevenueMUSD ${p.rev.toFixed(1)} .`);
  for (const m of MODEL.modules) { L.push(`ex:${m.id} a ex:Module ; rdfs:label "${m.name}" ; coy:isUsedIn ex:${m.product} .`); for (const u of m.uses) L.push(`ex:${u} coy:isUsedIn ex:${m.id} .`); }
  for (const e of EVENTS) L.push(`ex:${e.id} a coy:Disaster ; coy:hasEventType "${e.kind}" ; ex:severity ${e.severity} ; coy:hasImpactOn ${e.regions.map((r) => `ex:${r}`).join(', ')} .`);
  return L.join('\n');
}
const Q = `PREFIX ex: <${EX}>\nPREFIX coy: <${COY}>\nPREFIX rdfs: <http://www.w3.org/2000/01/rdf-schema#>\nPREFIX xsd: <http://www.w3.org/2001/XMLSchema#>\n`;
export type Params = { event: EventId; severity: number; buffer: number; logistics: number };
/** 다섯 단계의 질의. 사건 → 지역 → 사업장 → 부품 → 제품, 그리고 수치 계산. */
export function queries(p: Params) {
  const E = `ex:${p.event}`;
  return {
    hop1: `${Q}# 1. 사건이 닿는 지역\nSELECT ?region ?label WHERE { ${E} coy:hasImpactOn ?region . ?region rdfs:label ?label }`,
    hop2: `${Q}# 2. 그 지역의 사업장\nSELECT ?site ?label ?region WHERE { ${E} coy:hasImpactOn ?region . ?site coy:isLocatedIn ?region ; rdfs:label ?label }`,
    hop3: `${Q}# 3. 그 사업장이 지금 대는 부품과, 그 부품 공급에서 차지하는 몫\nSELECT ?c (SUM(?sh) AS ?affected) (MAX(?ld) AS ?lead) WHERE {\n  ${E} coy:hasImpactOn ?region . ?site coy:isLocatedIn ?region .\n  ?s a ex:Supply ; ex:fromSite ?site ; ex:component ?c ; ex:share ?sh ; ex:leadTimeDays ?ld . FILTER(?sh > 0)\n} GROUP BY ?c`,
    hop4: `${Q}# 4. 그 부품이 들어가는 제품 (부품 → 모듈 → 제품을 coy:isUsedIn+ 로 끝까지 따라간다)\nSELECT DISTINCT ?c ?product WHERE {\n  ${E} coy:hasImpactOn ?region . ?site coy:isLocatedIn ?region .\n  ?s a ex:Supply ; ex:fromSite ?site ; ex:component ?c ; ex:share ?sh . FILTER(?sh > 0)\n  ?c coy:isUsedIn+ ?product . ?product a coy:Product .\n}`,
    hop5: `${Q}# 5. 계산: 재고 일수, 공급이 끊기는 기간, 생산이 서는 일수, 매출 손실
SELECT ?c ?cl ?product ?pl ?affected ?cover ?outage ?lossDays ?lossMUSD WHERE {
  { SELECT ?c (SUM(?sh) AS ?affected) (MAX(?ld) AS ?lead) WHERE {
      ${E} coy:hasImpactOn ?region . ?site coy:isLocatedIn ?region .
      ?s a ex:Supply ; ex:fromSite ?site ; ex:component ?c ; ex:share ?sh ; ex:leadTimeDays ?ld . FILTER(?sh > 0)
    } GROUP BY ?c }
  ?c rdfs:label ?cl ; ex:onHandUnits ?onHand ; ex:dailyUsage ?use .
  ?c coy:isUsedIn+ ?product . ?product a coy:Product ; rdfs:label ?pl ; ex:dailyRevenueMUSD ?rev .
  BIND(xsd:double(?onHand) / xsd:double(?use) + ${p.buffer} AS ?cover)               # 재고 일수 + 안전재고 추가분 (소수 자릿수가 넘치지 않게 배정밀도로 계산)
  BIND(${RECOVERY[p.severity]} + ${p.logistics} AS ?outage)                           # 복구 일수 + 물류 지연
  BIND(IF(?outage > ?cover, ?outage - ?cover, 0) AS ?lossDays)                        # 재고가 버티지 못하는 날
  BIND(?lossDays * xsd:double(?rev) * xsd:double(?affected) AS ?lossMUSD)                                     # 그날들의 매출 × 끊긴 몫
} ORDER BY DESC(?lossMUSD)`,
  };
}
export type Row = { c: string; cl: string; product: string; pl: string; affected: number; cover: number; outage: number; lossDays: number; loss: number };
export type Impact = { regions: { id: string; label: string }[]; sites: { id: string; label: string; region: string }[]; components: string[]; rows: Row[]; byProduct: { product: string; pl: string; loss: number; lossDays: number; stockout: number; c: string; cl: string }[]; total: number; firstStockout: Row | null; ms: number; q: ReturnType<typeof queries> };
const loc = (iri: string) => iri.replace(EX, '');
export type QueryFn = (sparql: string) => Map<string, { value: string }>[];
export function impact(run: QueryFn, p: Params, patch?: (r: Row) => Row): Impact {
  const t0 = performance.now();
  const q = queries(p);
  const regions = run(q.hop1).map((r) => ({ id: loc(r.get('region')!.value), label: r.get('label')!.value }));
  const sites = run(q.hop2).map((r) => ({ id: loc(r.get('site')!.value), label: r.get('label')!.value, region: loc(r.get('region')!.value) }));
  const components = run(q.hop3).map((r) => loc(r.get('c')!.value));
  let rows: Row[] = run(q.hop5).map((r) => { const n = (k: string) => Number(r.get(k)!.value); return { c: loc(r.get('c')!.value), cl: r.get('cl')!.value, product: loc(r.get('product')!.value), pl: r.get('pl')!.value, affected: n('affected'), cover: n('cover'), outage: n('outage'), lossDays: n('lossDays'), loss: n('lossMUSD') }; });
  if (patch) rows = rows.map(patch);
  // 제품의 손실은 가장 크게 막는 부품 하나가 정한다(병목). 부품별 손실을 더하지 않는다.
  const m = new Map<string, Row>();
  for (const r of rows) if (!m.has(r.product) || r.loss > m.get(r.product)!.loss) m.set(r.product, r);
  const byProduct = [...m.values()].filter((r) => r.loss > 0).map((r) => ({ product: r.product, pl: r.pl, loss: r.loss, lossDays: r.lossDays, stockout: r.cover, c: r.c, cl: r.cl })).sort((a, b) => b.loss - a.loss);
  const hit = rows.filter((r) => r.lossDays > 0).sort((a, b) => a.cover - b.cover);
  return { regions, sites, components, rows, byProduct, total: byProduct.reduce((n, r) => n + r.loss, 0), firstStockout: hit[0] || null, ms: performance.now() - t0, q };
}

// ── 대응안과 정책 ──
export type Kind = 'SwitchSupplier' | 'SpotBuy' | 'AirFreight' | 'Reallocate' | 'Reprioritize' | 'QualificationWaiver';
export type Candidate = { id: string; kind: Kind; c: string; cl: string; target?: string; targetLabel?: string; qual?: string; inRegion?: boolean; lead?: number; days?: number; cost: number; donor?: string; donorAfter?: number; verdict: 'allowed' | 'approval' | 'blocked'; reasons: string[]; avoided: number };
export const SHAPES = `${PFX}
# 공급처 전환: 인증된 사업장만, 피해 지역 밖에서만. 납기가 끊기는 기간보다 길면 승인을 받는다.
ex:SwitchShape a sh:NodeShape ; sh:targetClass ex:SwitchSupplier ;
  sh:property [ sh:path ex:targetQualification ; sh:in ( "certified" ) ; sh:severity sh:Violation ; sh:message "notCertified" ] ;
  sh:property [ sh:path ex:targetInAffectedRegion ; sh:hasValue false ; sh:severity sh:Violation ; sh:message "inRegion" ] ;
  sh:property [ sh:path ex:leadTimeDays ; sh:lessThanOrEquals ex:outageDays ; sh:severity sh:Warning ; sh:message "tooSlow" ] .

# 현물 구매와 항공 운송: 한 건에 5백만 달러를 넘으면 승인을 받는다.
ex:SpendShape a sh:NodeShape ; sh:targetClass ex:SpotBuy, ex:AirFreight ;
  sh:property [ sh:path ex:costUSD ; sh:maxInclusive 5000000 ; sh:severity sh:Warning ; sh:message "overBudget" ] .

# 재고 돌려쓰기: 내주는 쪽의 재고가 5일 아래로 내려가면 안 된다.
ex:ReallocateShape a sh:NodeShape ; sh:targetClass ex:Reallocate ;
  sh:property [ sh:path ex:donorCoverAfter ; sh:minInclusive 5 ; sh:severity sh:Violation ; sh:message "donorShort" ] .

# 인증 예외: 품질 책임자의 서명이 있어야 한다.
ex:WaiverShape a sh:NodeShape ; sh:targetClass ex:QualificationWaiver ;
  sh:property [ sh:path ex:signedOff ; sh:hasValue true ; sh:severity sh:Warning ; sh:message "needsSignoff" ] ;
  sh:property [ sh:path ex:targetInAffectedRegion ; sh:hasValue false ; sh:severity sh:Violation ; sh:message "inRegion" ] .`;

/** 손실이 나는 부품마다 여섯 가지 대응안을 만들고, SHACL로 걸러, 줄어드는 손실로 순위를 매긴다. */
export type Violation = { focus: string; message: string; severity: string };
/** 대응안을 만들고, validate가 돌려준 위반으로 판정을 매긴다. validate는 SHACL 검증기다(빌드 때는 rdf-validate-shacl). */
export async function responses(im: Impact, p: Params, signed: Set<string>, validate: (data: string, shapes: string) => Promise<Violation[]>): Promise<{ list: Candidate[]; turtle: string }> {
  const affectedSites = new Set(im.sites.map((s) => s.id));
  const siteById = new Map(MODEL.sites.map((s) => [s.id, s]));
  const crit = [...new Map(im.rows.filter((r) => r.lossDays > 0).map((r) => [r.c, r])).values()].sort((a, b) => b.loss - a.loss).slice(0, 8);
  const list: Candidate[] = [];
  const productLoss = (c: string, f: (r: Row) => Row) => { // 그 부품의 수치만 바꿨을 때 줄어드는 전체 손실
    const m = new Map<string, number>(), m2 = new Map<string, number>();
    for (const r of im.rows) { m.set(r.product, Math.max(m.get(r.product) || 0, r.loss)); const x = r.c === c ? f(r) : r; m2.set(r.product, Math.max(m2.get(r.product) || 0, x.loss)); }
    return [...m].reduce((n, [k, v]) => n + v - (m2.get(k) || 0), 0);
  };
  const redo = (r: Row, cover: number, outage: number, factor = 1): Row => { const lossDays = Math.max(0, outage - cover); return { ...r, cover, outage, lossDays, loss: r.lossDays ? (r.loss / r.lossDays) * lossDays * factor : 0 }; };
  for (const r of crit) {
    const comp = MODEL.components.find((x) => x.id === r.c)!;
    const mk = (kind: Kind, rest: Partial<Candidate>, f: (x: Row) => Row): void => { list.push({ id: `R-${list.length + 1}`, kind, c: r.c, cl: r.cl, cost: 0, verdict: 'allowed', reasons: [], avoided: productLoss(r.c, f), ...rest }); };
    for (const s of MODEL.supplies.filter((x) => x.component === r.c && x.share === 0)) {
      const site = siteById.get(s.site)!;
      const base = { target: s.site, targetLabel: `${site.supplierName} ${REGIONS.find((g) => g.id === site.region)!.name}`, qual: s.qual, inRegion: affectedSites.has(s.site), lead: s.lead, cost: 250000 };
      mk('SwitchSupplier', base, (x) => redo(x, x.cover, Math.min(x.outage, s.lead)));
      if (s.qual !== 'certified') mk('QualificationWaiver', base, (x) => redo(x, x.cover, Math.min(x.outage, s.lead)));
    }
    const days = Math.ceil(r.lossDays);
    mk('SpotBuy', { days, cost: Math.round(days * comp.use * r.affected * comp.price * 1.4) }, (x) => redo(x, x.cover + days, x.outage));
    mk('AirFreight', { days: p.logistics, cost: Math.round(comp.use * r.affected * 7 * 0.9 + 180000) }, (x) => redo(x, x.cover, x.outage - p.logistics));
    const donor = MODEL.components.filter((x) => x.cat === comp.cat && x.id !== comp.id && !im.components.includes(x.id)).sort((a, b) => b.onHand / b.use - a.onHand / a.use)[0];
    if (donor) { const give = Math.min(days, 10); mk('Reallocate', { donor: donor.name, days: give, donorAfter: +(donor.onHand / donor.use - give * (comp.use / donor.use)).toFixed(1), cost: 60000 }, (x) => redo(x, x.cover + give, x.outage)); }
    mk('Reprioritize', { cost: 0 }, (x) => redo(x, x.cover, x.outage, 0.75));
  }
  const ttl = PFX + list.map((c) => `ex:${c.id} a ex:${c.kind} ; ex:costUSD ${c.cost} ; ex:outageDays ${crit.find((r) => r.c === c.c)!.outage}` +
    (c.target ? ` ; ex:targetQualification "${c.qual}" ; ex:targetInAffectedRegion ${c.inRegion} ; ex:leadTimeDays ${c.lead}` : '') +
    (c.donorAfter != null ? ` ; ex:donorCoverAfter ${c.donorAfter}` : '') + (c.kind === 'QualificationWaiver' ? ` ; ex:signedOff ${signed.has(c.id)}` : '') + ' .').join('\n');
  for (const v of await validate(ttl, SHAPES)) { const c = list.find((x) => x.id === loc(v.focus)); if (!c) continue; c.reasons.push(v.message); if (v.severity === 'Violation') c.verdict = 'blocked'; else if (c.verdict !== 'blocked') c.verdict = 'approval'; }
  const order = { allowed: 0, approval: 1, blocked: 2 };
  list.sort((a, b) => order[a.verdict] - order[b.verdict] || b.avoided - a.avoided || a.cost - b.cost);
  return { list, turtle: ttl };
}
/** 실행한 대응안을 영향 계산에 반영한다. */
export const applyAll = (done: Candidate[]) => (r: Row): Row => {
  let x = r;
  for (const c of done) if (c.c === r.c) {
    const re = (cover: number, outage: number, f = 1): Row => { const lossDays = Math.max(0, outage - cover); return { ...x, cover, outage, lossDays, loss: x.lossDays ? (x.loss / x.lossDays) * lossDays * f : 0 }; };
    x = c.kind === 'SwitchSupplier' || c.kind === 'QualificationWaiver' ? re(x.cover, Math.min(x.outage, c.lead!)) : c.kind === 'SpotBuy' || c.kind === 'Reallocate' ? re(x.cover + c.days!, x.outage) : c.kind === 'AirFreight' ? re(x.cover, x.outage - c.days!) : re(x.cover, x.outage, 0.75);
  }
  return x;
};

/** 부품별 행에서 제품별 영향과 합계를 낸다(제품의 손실은 가장 크게 막는 부품 하나가 정한다). */
export function summarize(rows: Row[]) {
  const m = new Map<string, Row>();
  for (const r of rows) if (!m.has(r.product) || r.loss > m.get(r.product)!.loss) m.set(r.product, r);
  const byProduct = [...m.values()].filter((r) => r.loss > 0).map((r) => ({ product: r.product, pl: r.pl, loss: r.loss, lossDays: r.lossDays, stockout: r.cover, c: r.c, cl: r.cl })).sort((a, b) => b.loss - a.loss);
  const hit = rows.filter((r) => r.lossDays > 0).sort((a, b) => a.cover - b.cover)[0];
  return { byProduct, total: byProduct.reduce((n, r) => n + r.loss, 0), first: hit ? { c: hit.c, cl: hit.cl, pl: hit.pl, cover: hit.cover } : null };
}
