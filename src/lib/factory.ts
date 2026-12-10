// 공장 설비 모니터 시뮬레이션: 가상의 가공동에서 들어오는 측정·상태·배치 이벤트를 RDF 저장소에 쌓고, SPARQL 규칙을 이벤트마다 다시 실행한다.
// 온톨로지는 SAREF·SAREF4INMA·QUDT 공식 배포 파일에서 잘라 온 원본 트리플(content/sim/factory-ontology.json)을 그대로 넣는다.
// 공장 모델(설비, 센서, 한계값)과 이벤트는 가상이며, 이 데모가 정의한 이름은 모두 https://example.org/plant/ 아래에 있다.
import onto from '../../content/sim/factory-ontology.json';
import { makeStore, type Store } from './rdfrun';

export const SAREF = 'https://saref.etsi.org/core/', INMA = 'https://saref.etsi.org/saref4inma/', UNIT = 'http://qudt.org/vocab/unit/', QK = 'http://qudt.org/vocab/quantitykind/', EX = 'https://example.org/plant/';
export const ONTO = onto as { retrieved: string; sources: { id: string; name: string; url: string; hub: string; version: string | null; sha256: string; fileTriples: number; triples: number; terms: number }[]; ntriples: string };

// QUDT 단위 정보는 잘라 온 원본 트리플에서 읽는다(변환 계수, 기호, 양의 종류).
export type UnitInfo = { iri: string; label: string; symbol: string; mul: number; off: number; kinds: string[] };
export const UNITS: Record<string, UnitInfo> = (() => {
  const u: Record<string, UnitInfo> = {};
  for (const line of ONTO.ntriples.split('\n')) {
    const m = line.match(/^<(http:\/\/qudt\.org\/vocab\/unit\/[^>]+)> <([^>]+)> (.+) \.$/);
    if (!m) continue;
    const x = (u[m[1]] ??= { iri: m[1], label: '', symbol: '', mul: 1, off: 0, kinds: [] });
    const lit = () => JSON.parse(m[3].replace(/(@en|\^\^<[^>]+>)$/, ''));
    if (m[2].endsWith('conversionMultiplier')) x.mul = Number(lit());
    else if (m[2].endsWith('conversionOffset')) x.off = Number(lit());
    else if (m[2].endsWith('qudt/symbol')) x.symbol = lit();
    else if (m[2].endsWith('#label')) x.label = lit();
    else if (m[2].endsWith('hasQuantityKind')) x.kinds.push(m[3].slice(1, -1));
  }
  return u;
})();
export const toSI = (v: number, unit: string) => (v + UNITS[unit].off) * UNITS[unit].mul;
export const fromSI = (si: number, unit: string) => si / UNITS[unit].mul - UNITS[unit].off;
export const sym = (unit: string) => UNITS[unit]?.symbol || unit.replace(UNIT, '');

// ── 가상 공장 모델 ──
export type PropKind = 'Temperature' | 'Pressure' | 'Power' | 'Vibration';
export type Prop = { id: string; kind: PropKind; sensor: string; sensorClass: 'TemperatureSensor' | 'Sensor'; unit: string; limit: number; limitUnit: string; base: number };
export type Equip = { id: string; kind: 'machining' | 'furnace' | 'press' | 'compressor'; props: Prop[] };
const P = (id: string, kind: PropKind, sensor: string, unit: string, limit: number, limitUnit: string, base: number): Prop => ({ id, kind, sensor, sensorClass: kind === 'Temperature' ? 'TemperatureSensor' : 'Sensor', unit: UNIT + unit, limit, limitUnit: UNIT + limitUnit, base });
export const EQUIPMENT: Equip[] = [
  { id: 'CNC-01', kind: 'machining', props: [P('spindlePower', 'Power', 'PW-01', 'KiloW', 15, 'KiloW', 9.5), P('spindleVibration', 'Vibration', 'VS-01', 'MilliM-PER-SEC', 7.1, 'MilliM-PER-SEC', 3.2)] },
  // 수입 설비: 센서가 화씨와 인치 단위로 보낸다. 한계값은 공장 표준(섭씨, mm/s)으로 적혀 있다.
  { id: 'CNC-02', kind: 'machining', props: [P('bearingTemperature', 'Temperature', 'TS-02', 'DEG_F', 80, 'DEG_C', 150), P('spindleVibration', 'Vibration', 'VS-02', 'IN-PER-SEC', 7.1, 'MilliM-PER-SEC', 0.14)] },
  { id: 'HT-01', kind: 'furnace', props: [P('chamberTemperature', 'Temperature', 'TS-03', 'DEG_C', 920, 'DEG_C', 880)] },
  // 유압 프레스: 센서는 psi, 제조사 사양의 최대 압력은 bar.
  { id: 'PR-01', kind: 'press', props: [P('hydraulicPressure', 'Pressure', 'PS-04', 'PSI', 250, 'BAR', 3300)] },
  { id: 'CMP-01', kind: 'compressor', props: [P('dischargePressure', 'Pressure', 'PS-05', 'KiloPA', 1000, 'KiloPA', 760), P('dischargeTemperature', 'Temperature', 'TS-06', 'DEG_C', 110, 'DEG_C', 84)] },
];
export const PROPS = EQUIPMENT.flatMap((e) => e.props.map((p) => ({ ...p, equip: e.id, key: `${e.id}/${p.id}` })));
// 이 데모가 정의한 정렬: SAREF의 속성 종류 ↔ QUDT 양의 종류. 진동은 SAREF에 없어 공장 확장 클래스로 둔다.
export const ALIGN: Record<PropKind, { cls: string; qk: string }> = {
  Temperature: { cls: SAREF + 'Temperature', qk: QK + 'Temperature' },
  Pressure: { cls: SAREF + 'Pressure', qk: QK + 'Pressure' },
  Power: { cls: SAREF + 'Power', qk: QK + 'Power' },
  Vibration: { cls: EX + 'Vibration', qk: QK + 'Velocity' },
};

export function plantTurtle() {
  const L: string[] = [`@prefix saref: <${SAREF}> .`, `@prefix s4inma: <${INMA}> .`, `@prefix ex: <${EX}> .`, `@prefix rdfs: <http://www.w3.org/2000/01/rdf-schema#> .`, `@prefix xsd: <http://www.w3.org/2001/XMLSchema#> .`];
  L.push(`ex:Vibration rdfs:subClassOf saref:Property ; rdfs:label "Vibration (velocity)"@en .`);
  for (const k of Object.values(ALIGN)) L.push(`<${k.cls}> ex:quantityKind <${k.qk}> .`);
  L.push(`ex:factory a s4inma:Factory ; rdfs:label "Plant 2"@en .`, `ex:area-A a s4inma:Area ; rdfs:label "Machining hall A"@en .`);
  for (const e of EQUIPMENT) {
    L.push(`ex:${e.id} a s4inma:WorkCenter ; rdfs:label "${e.id}" ; ex:locatedIn ex:area-A ; saref:hasState ex:${e.id}-state .`, `ex:${e.id}-state a saref:StartState .`);
    for (const p of e.props) {
      const pr = `ex:${e.id}-${p.id}`;
      L.push(`${pr} a <${ALIGN[p.kind].cls}> ; saref:isPropertyOf ex:${e.id} ; rdfs:label "${p.id}" .`);
      L.push(`ex:${p.sensor} a saref:${p.sensorClass} ; saref:measuresProperty ${pr} ; rdfs:label "${p.sensor}" .`);
      L.push(`ex:${e.id}-${p.id}-limit a s4inma:ExpectedMeasurement ; saref:relatesToProperty ${pr} ; ex:bound "upper" ; saref:hasValue "${p.limit}"^^xsd:decimal ; saref:isMeasuredIn <${p.limitUnit}> .`);
    }
  }
  return L.join('\n');
}

// ── 이벤트 ──
export type FEvent =
  | { t: number; kind: 'measure'; prop: string; value: number; unit: string }
  | { t: number; kind: 'state'; equip: string; to: 'StartState' | 'StopState' }
  | { t: number; kind: 'batchStart'; batch: string; equip: string }
  | { t: number; kind: 'batchEnd'; batch: string; equip: string }
  | { t: number; kind: 'note'; note: string; equip?: string };
export const END = 240;
export const DAY = '2026-12-03';
export const clock = (t: number) => `${String(8 + Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`;
export const stamp = (t: number) => `${DAY}T${clock(t)}:00`;

// 같은 입력에는 늘 같은 잡음을 낸다.
const noise = (seed: string, t: number) => { let h = 2166136261; for (const c of `${seed}:${t}`) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return ((h >>> 0) % 1000) / 1000 - 0.5; };
const ramp = (t: number, a: number, b: number) => Math.max(0, Math.min(1, (t - a) / (b - a)));
function valueAt(key: string, t: number, base: number): number {
  const n = noise(key, t);
  switch (key) {
    case 'CNC-02/bearingTemperature': // 09:05부터 오르다 09:50 정지 후 식는다 (°F)
      return t < 65 ? base + n * 3 : t < 110 ? base + 33 * ramp(t, 65, 105) + n * 2 : base + 33 - 40 * ramp(t, 110, 140) + n * 2;
    case 'CNC-02/spindleVibration': // 같은 때 진동도 오르지만 한계 아래 (in/s)
      return +(base + 0.11 * ramp(t, 65, 105) * (t < 110 ? 1 : 0) + n * 0.01).toFixed(3);
    case 'PR-01/hydraulicPressure': // 10:05부터 압력이 오르고 10:40 릴리프 밸브 조정 뒤 돌아온다 (psi)
      return t < 125 ? base + n * 40 : t < 160 ? base + 420 * ramp(t, 125, 140) + n * 30 : base + 420 - 420 * ramp(t, 160, 170) + n * 40;
    case 'CMP-01/dischargeTemperature': return base + n * 3;
    case 'HT-01/chamberTemperature': return base + 18 * Math.sin(t / 30) + n * 4;
    case 'CNC-01/spindlePower': return base + 2.5 * Math.sin(t / 17) + n * 1.2;
    default: return base * (1 + n * 0.08);
  }
}
const round = (v: number, unit: string) => +v.toFixed(unit.endsWith('PER-SEC') && unit.includes('IN-') ? 3 : unit.endsWith('KiloW') || unit.endsWith('MilliM-PER-SEC') ? 2 : 1);

export const EVENTS: FEvent[] = (() => {
  const ev: FEvent[] = [];
  const batches: [string, string, number, number][] = [['LOT-A1201', 'CNC-01', 0, 120], ['LOT-A1202', 'CNC-02', 20, 170], ['LOT-A1203', 'PR-01', 60, 210], ['LOT-A1204', 'CNC-01', 120, null as unknown as number], ['LOT-A1205', 'HT-01', 0, null as unknown as number], ['LOT-A1206', 'CMP-01', 0, null as unknown as number]];
  for (const [b, e, s, end] of batches) { ev.push({ t: s, kind: 'batchStart', batch: b, equip: e }); if (end != null) ev.push({ t: end, kind: 'batchEnd', batch: b, equip: e }); }
  ev.push({ t: 110, kind: 'state', equip: 'CNC-02', to: 'StopState' }, { t: 110, kind: 'note', note: 'cnc2Stop', equip: 'CNC-02' });
  ev.push({ t: 150, kind: 'state', equip: 'CNC-02', to: 'StartState' }, { t: 150, kind: 'note', note: 'cnc2Start', equip: 'CNC-02' });
  ev.push({ t: 100, kind: 'note', note: 'gatewayUpdate', equip: 'CMP-01' }, { t: 150, kind: 'note', note: 'gatewayFix', equip: 'CMP-01' });
  ev.push({ t: 160, kind: 'note', note: 'reliefValve', equip: 'PR-01' });
  ev.push({ t: 170, kind: 'note', note: 'vs01Lost', equip: 'CNC-01' }, { t: 205, kind: 'note', note: 'vs01Replaced', equip: 'CNC-01' });
  for (let t = 0; t <= END; t += 5) for (const p of PROPS) {
    if (p.key === 'CNC-01/spindleVibration' && t > 170 && t < 205) continue; // 센서 통신 끊김
    // 09:40–10:30: 게이트웨이 펌웨어 갱신 뒤 TS-06의 단위 코드가 bar로 잘못 매핑된다(값은 그대로 섭씨).
    const unit = p.key === 'CMP-01/dischargeTemperature' && t >= 100 && t < 150 ? UNIT + 'BAR' : p.unit;
    ev.push({ t, kind: 'measure', prop: p.key, value: round(valueAt(p.key, t, p.base), p.unit), unit });
  }
  const order = { batchEnd: 0, state: 1, batchStart: 2, note: 3, measure: 4 };
  return ev.sort((a, b) => a.t - b.t || order[a.kind] - order[b.kind]);
})();

let mseq = 0;
export function eventUpdate(e: FEvent): string | null {
  const H = `PREFIX saref: <${SAREF}> PREFIX s4inma: <${INMA}> PREFIX ex: <${EX}> PREFIX xsd: <http://www.w3.org/2001/XMLSchema#> `;
  switch (e.kind) {
    case 'measure': { const p = PROPS.find((x) => x.key === e.prop)!; const id = `ex:m${++mseq}`; return `${H}INSERT DATA { ${id} a s4inma:ActualMeasurement ; saref:relatesToProperty ex:${p.equip}-${p.id} ; saref:measurementMadeBy ex:${p.sensor} ; saref:hasValue "${e.value}"^^xsd:decimal ; saref:isMeasuredIn <${e.unit}> ; saref:hasTimestamp "${stamp(e.t)}"^^xsd:dateTime . }`; }
    case 'state': return `${H}DELETE { ex:${e.equip}-state a ?s } INSERT { ex:${e.equip}-state a saref:${e.to} } WHERE { ex:${e.equip}-state a ?s }`;
    case 'batchStart': return `${H}INSERT DATA { ex:${e.batch} a s4inma:ItemBatch ; rdfs:label "${e.batch}" ; ex:start "${stamp(e.t)}"^^xsd:dateTime . ex:${e.equip} s4inma:hasFeatureOfInterest ex:${e.batch} . }`.replace('rdfs:label', '<http://www.w3.org/2000/01/rdf-schema#label>');
    case 'batchEnd': return `${H}INSERT DATA { ex:${e.batch} ex:end "${stamp(e.t)}"^^xsd:dateTime . }`;
    case 'note': return null;
  }
}

// ── 규칙 ──
export const PFX = `PREFIX xsd: <http://www.w3.org/2001/XMLSchema#>\nPREFIX saref: <${SAREF}>\nPREFIX s4inma: <${INMA}>\nPREFIX qudt: <http://qudt.org/schema/qudt/>\nPREFIX skos: <http://www.w3.org/2004/02/skos/core#>\nPREFIX rdfs: <http://www.w3.org/2000/01/rdf-schema#>\nPREFIX ex: <${EX}>\n`;
const LATEST = `  ?m a s4inma:ActualMeasurement ; saref:relatesToProperty ?prop ; saref:hasValue ?v ; saref:isMeasuredIn ?u ; saref:hasTimestamp ?t .
  FILTER NOT EXISTS { ?m2 saref:relatesToProperty ?prop ; saref:hasTimestamp ?t2 . FILTER(?t2 > ?t) }
  ?prop a ?pc . ?pc ex:quantityKind ?k .`;
export const COMPATIBLE = (u: string) => `EXISTS { ${u} qudt:hasQuantityKind ?uk_${u.slice(1)} . { ?uk_${u.slice(1)} skos:broader* ?k } UNION { ?k skos:broader* ?uk_${u.slice(1)} } }`;
export type FRule = { id: string; severity: 'high' | 'medium'; sparql: string; uses: string[]; derived?: boolean };
export const RULES: FRule[] = [
  {
    id: 'limit', severity: 'high', uses: [INMA + 'ExpectedMeasurement', 'http://qudt.org/schema/qudt/conversionMultiplier', 'http://qudt.org/schema/qudt/conversionOffset', 'http://www.w3.org/2004/02/skos/core#broader'],
    sparql: `${PFX}# 최신 측정값과 한계값을 QUDT 변환 계수로 SI 단위에 맞춘 뒤 비교한다. 단위가 그 속성의 양 종류와 맞을 때만 비교한다.
SELECT ?eq ?prop ?m ?t ?v ?u ?ev ?eu ?si ?lim WHERE {
${LATEST}
  ?prop saref:isPropertyOf ?eq .
  ?e a s4inma:ExpectedMeasurement ; saref:relatesToProperty ?prop ; ex:bound "upper" ; saref:hasValue ?ev ; saref:isMeasuredIn ?eu .
  FILTER(${COMPATIBLE('?u')} && ${COMPATIBLE('?eu')})
  ?u qudt:conversionMultiplier ?um . OPTIONAL { ?u qudt:conversionOffset ?uo }
  ?eu qudt:conversionMultiplier ?em . OPTIONAL { ?eu qudt:conversionOffset ?eo }
  # QUDT의 계수는 소수점 아래 34자리까지 적혀 있어 xsd:decimal로 바로 계산할 수 없다. 글자를 배정밀도 수로 바꿔 계산한다.
  BIND((xsd:double(STR(?v)) + COALESCE(xsd:double(STR(?uo)), 0)) * xsd:double(STR(?um)) AS ?si)
  BIND((xsd:double(STR(?ev)) + COALESCE(xsd:double(STR(?eo)), 0)) * xsd:double(STR(?em)) AS ?lim)
  FILTER(?si > ?lim)
}`,
  },
  {
    id: 'unit', severity: 'medium', uses: ['http://qudt.org/schema/qudt/hasQuantityKind', 'http://www.w3.org/2004/02/skos/core#broader'],
    sparql: `${PFX}# 측정 단위의 양 종류(QUDT)가 속성의 양 종류와 위아래로 이어지지 않으면 설정 오류로 본다.
SELECT ?eq ?prop ?m ?t ?v ?u ?k WHERE {
${LATEST}
  ?prop saref:isPropertyOf ?eq .
  FILTER(!${COMPATIBLE('?u')})
}`,
  },
  {
    id: 'silent', severity: 'medium', uses: [SAREF + 'Sensor', SAREF + 'StartState'],
    sparql: `${PFX}# 가동 중인 설비의 센서가 15분 넘게 측정을 보내지 않았다. {now}는 매번 병동 시각으로 바뀐다.
SELECT ?eq ?prop ?s ?last WHERE {
  ?s a ?sc . ?sc rdfs:subClassOf* saref:Sensor .
  ?s saref:measuresProperty ?prop . ?prop saref:isPropertyOf ?eq .
  ?eq saref:hasState ?st . ?st a saref:StartState .
  { SELECT ?s (MAX(?t) AS ?last) WHERE { ?m saref:measurementMadeBy ?s ; saref:hasTimestamp ?t } GROUP BY ?s }
  FILTER(?last < "{cutoff}"^^<http://www.w3.org/2001/XMLSchema#dateTime>)
}`,
  },
  {
    id: 'hold', severity: 'high', derived: true, uses: [INMA + 'ItemBatch', INMA + 'hasFeatureOfInterest'],
    sparql: `${PFX}# 한계 초과 경고가 열려 있던 시간에 그 설비에서 가공된 배치는 품질 확인 전까지 출하를 보류한다(규칙 연쇄).
SELECT ?eq ?b ?a WHERE {
  ?a a ex:LimitAlert ; ex:onEquipment ?eq ; ex:from ?af . OPTIONAL { ?a ex:to ?at }
  ?eq s4inma:hasFeatureOfInterest ?b .
  ?b a ?bc . ?bc rdfs:subClassOf* s4inma:Batch .
  ?b ex:start ?bs . OPTIONAL { ?b ex:end ?be }
  FILTER(?bs <= COALESCE(?at, "9999-12-31T00:00:00"^^<http://www.w3.org/2001/XMLSchema#dateTime>) && COALESCE(?be, "9999-12-31T00:00:00"^^<http://www.w3.org/2001/XMLSchema#dateTime>) >= ?af)
}`,
  },
];

export async function newStore(): Promise<{ store: Store; ontology: number; plant: number }> {
  const store = await makeStore(ONTO.ntriples, 'application/n-triples');
  const ontology = store.size;
  store.load(plantTurtle(), { format: 'text/turtle' });
  return { store, ontology, plant: store.size - ontology };
}

export type FMatch = { rule: string; key: string; eq: string; prop?: string; m?: string; time?: string; v?: number; u?: string; ev?: number; eu?: string; si?: number; lim?: number; k?: string; s?: string; last?: string; batch?: string; alert?: string };
const loc = (iri?: string) => iri?.replace(EX, '');
export function evaluate(store: Store, rules: FRule[], t: number) {
  const t0 = performance.now();
  const out: FMatch[] = [];
  for (const r of rules) {
    const q = r.sparql.replace('{cutoff}', stamp(Math.max(0, t - 15)));
    const rows = store.query(q) as Map<string, { value: string }>[];
    const seen = new Set<string>();
    for (const row of rows) {
      const v = (k: string) => row.get(k)?.value;
      const num = (k: string) => (v(k) != null ? Number(v(k)) : undefined);
      const m: FMatch = { rule: r.id, key: '', eq: loc(v('eq'))!, prop: loc(v('prop')), m: loc(v('m')), time: v('t')?.slice(11, 16), v: num('v'), u: v('u'), ev: num('ev'), eu: v('eu'), si: num('si'), lim: num('lim'), k: v('k'), s: loc(v('s')), last: v('last'), batch: loc(v('b')), alert: loc(v('a')) };
      m.key = r.id === 'hold' ? `hold|${m.batch}` : r.id === 'silent' ? `silent|${m.s}` : `${r.id}|${m.prop}`;
      if (!seen.has(m.key)) { seen.add(m.key); out.push(m); }
    }
  }
  return { matches: out, ms: performance.now() - t0 };
}

// ── 설명용: 잘라 온 원본 트리플에서 상위 클래스와 양 종류의 상하 관계를 읽는다 ──
const parseRel = (pred: string) => {
  const m = new Map<string, string[]>();
  for (const line of ONTO.ntriples.split('\n')) {
    const x = line.match(/^<([^>]+)> <([^>]+)> <([^>]+)> \.$/);
    if (x && x[2] === pred) m.set(x[1], [...(m.get(x[1]) || []), x[3]]);
  }
  return m;
};
const SUB = parseRel('http://www.w3.org/2000/01/rdf-schema#subClassOf');
const BROADER = parseRel('http://www.w3.org/2004/02/skos/core#broader');
const LABELS = (() => { const m = new Map<string, string>(); for (const line of ONTO.ntriples.split('\n')) { const x = line.match(/^<([^>]+)> <http:\/\/www\.w3\.org\/2000\/01\/rdf-schema#label> "((?:[^"\\]|\\.)*)"(@en)? \.$/); if (x && !m.has(x[1])) m.set(x[1], JSON.parse(`"${x[2]}"`)); } return m; })();
export const ontoLabel = (iri: string) => LABELS.get(iri) || iri.replace(/^.*[/#]/, '');
function chain(map: Map<string, string[]>, from: string, to: string): string[] | null {
  const prev = new Map<string, string | null>([[from, null]]);
  const q = [from];
  for (let i = 0; i < q.length; i++) {
    if (q[i] === to) { const p = [q[i]]; let x = prev.get(q[i]); while (x) { p.unshift(x); x = prev.get(x); } return p; }
    for (const n of map.get(q[i]) || []) if (!prev.has(n)) { prev.set(n, q[i]); q.push(n); }
  }
  return null;
}
export const classChain = (from: string, to: string) => chain(SUB, from, to);
// 단위의 양 종류 중 속성의 양 종류와 위아래로 이어지는 경로(가장 짧은 것)
export function kindLink(unit: string, k: string): string[] | null {
  let best: string[] | null = null;
  for (const uk of UNITS[unit]?.kinds || []) {
    const p = chain(BROADER, uk, k) || chain(BROADER, k, uk); // 어느 쪽이 넓든, 왼쪽 ⊑ 오른쪽으로 읽히는 경로
    if (p && (!best || p.length < best.length)) best = p;
  }
  return best;
}
export const SI_UNIT: Record<PropKind, string> = { Temperature: 'K', Pressure: 'Pa', Power: 'W', Vibration: 'm/s' };
