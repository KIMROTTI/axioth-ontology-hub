// 공장 사례의 네 단계 가운데 계산하는 부분: 원본 줄을 트리플로 옮기기, 모양과 뜻 검사, 근무 전체 재생, 숫자만 비교했을 때와의 차이.
import {
  ALIGN, COMPATIBLE, END, EQUIPMENT, EVENTS, EX, INMA, ONTO, PFX, PROPS, RULES, SAREF, UNIT, UNITS, clock, evaluate, eventUpdate, fromSI, newStore, plantTurtle, stamp, toSI,
  type FEvent, type FMatch,
} from './factory';
import { makeStore, validateShacl, type Store, type Violation } from './rdfrun';

// ── 1. 원본 ──
// 게이트웨이가 보내는 단위 글자. QUDT 단위 이름과 다르므로 표로 맞춘다.
export const CODES: Record<string, string> = { DEG_F: 'degF', DEG_C: 'degC', PSI: 'psi', BAR: 'bar', KiloPA: 'kPa', KiloW: 'kW', 'MilliM-PER-SEC': 'mm/s', 'IN-PER-SEC': 'in/s' };
export const code = (unit: string) => CODES[unit.replace(UNIT, '')] || unit.replace(UNIT, '');
export type Measure = Extract<FEvent, { kind: 'measure' }>;
export type BatchEvent = Extract<FEvent, { kind: 'batchStart' | 'batchEnd' }>;
export const MEASURES = EVENTS.filter((e): e is Measure => e.kind === 'measure');
export const BATCH_EVENTS = EVENTS.filter((e): e is BatchEvent => e.kind === 'batchStart' || e.kind === 'batchEnd');
export const propOf = (key: string) => PROPS.find((p) => p.key === key)!;
export const gatewayLine = (e: Measure) => `{"ts":"${stamp(e.t)}+09:00","tag":"${propOf(e.prop).sensor}","val":${e.value},"uom":"${code(e.unit)}"}`;
export const mesLine = (e: BatchEvent) => `${e.batch},${e.equip},${e.kind === 'batchStart' ? 'START' : 'END'},${clock(e.t)}`;

export type MapRow = { field: string; value: string; term: string; how: string };
const q = (iri: string) => iri.replace(SAREF, 'saref:').replace(INMA, 's4inma:').replace(UNIT, 'unit:').replace(EX, 'ex:');
export function mapMeasure(e: Measure): { rows: MapRow[]; turtle: string } {
  const p = propOf(e.prop);
  return {
    rows: [
      { field: '—', value: '', term: 's4inma:ActualMeasurement', how: 'type' },
      { field: 'ts', value: `${stamp(e.t)}+09:00`, term: 'saref:hasTimestamp', how: 'time' },
      { field: 'tag', value: p.sensor, term: 'saref:measurementMadeBy', how: 'tag' },
      { field: 'tag', value: p.sensor, term: 'saref:relatesToProperty', how: 'prop' },
      { field: 'val', value: String(e.value), term: 'saref:hasValue', how: 'val' },
      { field: 'uom', value: code(e.unit), term: 'saref:isMeasuredIn', how: 'uom' },
    ],
    turtle: `ex:m a s4inma:ActualMeasurement ;\n  saref:hasTimestamp "${stamp(e.t)}"^^xsd:dateTime ;\n  saref:measurementMadeBy ex:${p.sensor} ;\n  saref:relatesToProperty ex:${p.equip}-${p.id} ;\n  saref:hasValue "${e.value}"^^xsd:decimal ;\n  saref:isMeasuredIn ${q(e.unit)} .`,
  };
}
export function mapBatch(e: BatchEvent): { rows: MapRow[]; turtle: string } {
  const start = e.kind === 'batchStart';
  return {
    rows: [
      { field: 'lot', value: e.batch, term: 's4inma:ItemBatch', how: 'lot' },
      { field: 'work_center', value: e.equip, term: 's4inma:hasFeatureOfInterest', how: 'wc' },
      { field: 'event, time', value: `${start ? 'START' : 'END'}, ${clock(e.t)}`, term: start ? 'ex:start' : 'ex:end', how: 'event' },
    ],
    turtle: start
      ? `ex:${e.batch} a s4inma:ItemBatch ;\n  ex:start "${stamp(e.t)}"^^xsd:dateTime .\nex:${e.equip} s4inma:hasFeatureOfInterest ex:${e.batch} .`
      : `ex:${e.batch} ex:end "${stamp(e.t)}"^^xsd:dateTime .`,
  };
}
export function mapAsset(key: string): { rows: MapRow[]; turtle: string } {
  const p = propOf(key);
  const pr = `ex:${p.equip}-${p.id}`;
  return {
    rows: [
      { field: 'equipment', value: p.equip, term: 's4inma:WorkCenter', how: 'wc' },
      { field: 'property', value: p.id, term: `${q(ALIGN[p.kind].cls)} · saref:isPropertyOf`, how: 'kind' },
      { field: 'sensor', value: p.sensor, term: `saref:${p.sensorClass} · saref:measuresProperty`, how: 'sensor' },
      { field: 'max', value: `${p.limit} ${code(p.limitUnit)}`, term: 's4inma:ExpectedMeasurement', how: 'limit' },
    ],
    turtle: `ex:${p.equip} a s4inma:WorkCenter .\n${pr} a ${q(ALIGN[p.kind].cls)} ;\n  saref:isPropertyOf ex:${p.equip} .\nex:${p.sensor} a saref:${p.sensorClass} ;\n  saref:measuresProperty ${pr} .\n${pr}-limit a s4inma:ExpectedMeasurement ;\n  saref:relatesToProperty ${pr} ;\n  ex:bound "upper" ;\n  saref:hasValue "${p.limit}"^^xsd:decimal ;\n  saref:isMeasuredIn ${q(p.limitUnit)} .`,
  };
}
/** 단위를 SI로 바꾸는 식(QUDT 원본 계수 그대로). */
export const siFormula = (unit: string) => { const u = UNITS[unit]; const m = Number(u.mul.toPrecision(6)); return u.off ? `(x + ${u.off}) × ${m}` : m === 1 ? 'x' : `x × ${m}`; };
export const sameKind = (a: string, b: string) => UNITS[a].kinds.some((k) => UNITS[b].kinds.includes(k));

// ── 2. 정합성 ──
export type Fault = 'noLimit' | 'looseSensor' | 'noTime' | 'textLimit' | 'wrongUnit';
export const FAULTS: Fault[] = ['noLimit', 'looseSensor', 'noTime', 'textLimit', 'wrongUnit'];
const TTL_PFX = `@prefix saref: <${SAREF}> .\n@prefix s4inma: <${INMA}> .\n@prefix ex: <${EX}> .\n@prefix xsd: <http://www.w3.org/2001/XMLSchema#> .\n@prefix sh: <http://www.w3.org/ns/shacl#> .\n`;
/** 08:00에 들어온 첫 묶음. */
function firstBatch(f: Set<Fault>) {
  return TTL_PFX + MEASURES.filter((e) => e.t === 0).map((e, i) => {
    const p = propOf(e.prop);
    const unit = f.has('wrongUnit') && p.sensor === 'TS-06' ? UNIT + 'BAR' : e.unit;
    const time = f.has('noTime') && p.sensor === 'TS-03' ? '' : ` saref:hasTimestamp "${stamp(e.t)}"^^xsd:dateTime ;`;
    return `ex:first-${i + 1} a s4inma:ActualMeasurement ;${time} saref:measurementMadeBy ex:${p.sensor} ; saref:relatesToProperty ex:${p.equip}-${p.id} ; saref:hasValue "${e.value}"^^xsd:decimal ; saref:isMeasuredIn <${unit}> .`;
  }).join('\n');
}
function model(f: Set<Fault>) {
  let lines = plantTurtle().split('\n');
  if (f.has('noLimit')) lines = lines.filter((l) => !l.startsWith('ex:HT-01-chamberTemperature-limit '));
  if (f.has('looseSensor')) lines = lines.map((l) => (l.startsWith('ex:PS-04 ') ? l.replace(/ saref:measuresProperty [^;]+;/, '') : l));
  if (f.has('textLimit')) lines = lines.map((l) => (l.startsWith('ex:CMP-01-dischargePressure-limit ') ? l.replace('"1000"^^xsd:decimal', '"1000 kPa"') : l));
  return lines.join('\n');
}
export const SHAPES = `${TTL_PFX}
ex:SensorShape a sh:NodeShape ;
  sh:targetClass saref:Sensor, saref:TemperatureSensor ;
  sh:property [ sh:path saref:measuresProperty ; sh:minCount 1 ; sh:maxCount 1 ; sh:message "s1" ] .

ex:PropertyShape a sh:NodeShape ;
  sh:targetSubjectsOf saref:isPropertyOf ;
  sh:property [ sh:path saref:isPropertyOf ; sh:maxCount 1 ; sh:class s4inma:WorkCenter ; sh:message "s2" ] ;
  sh:property [ sh:path [ sh:inversePath saref:relatesToProperty ] ;
    sh:qualifiedValueShape [ sh:class s4inma:ExpectedMeasurement ] ; sh:qualifiedMinCount 1 ; sh:message "s3" ] .

ex:LimitShape a sh:NodeShape ;
  sh:targetClass s4inma:ExpectedMeasurement ;
  sh:property [ sh:path saref:hasValue ; sh:minCount 1 ; sh:maxCount 1 ; sh:datatype xsd:decimal ; sh:message "s4" ] ;
  sh:property [ sh:path saref:isMeasuredIn ; sh:minCount 1 ; sh:maxCount 1 ; sh:nodeKind sh:IRI ; sh:message "s4" ] .

ex:MeasurementShape a sh:NodeShape ;
  sh:targetClass s4inma:ActualMeasurement ;
  sh:property [ sh:path saref:hasValue ; sh:minCount 1 ; sh:maxCount 1 ; sh:datatype xsd:decimal ; sh:message "s5" ] ;
  sh:property [ sh:path saref:isMeasuredIn ; sh:minCount 1 ; sh:maxCount 1 ; sh:nodeKind sh:IRI ; sh:message "s5" ] ;
  sh:property [ sh:path saref:hasTimestamp ; sh:minCount 1 ; sh:maxCount 1 ; sh:datatype xsd:dateTime ; sh:message "s5" ] ;
  sh:property [ sh:path saref:measurementMadeBy ; sh:minCount 1 ; sh:maxCount 1 ; sh:message "s5" ] .`;
// 검사마다 보여 줄 형태 조각.
export const shapeOf = (id: string) => SHAPES.split('\n\n').slice(1).filter((b) => b.includes(`"${id}"`)).join('\n\n');

const Q_UNIT = `${PFX}# 측정이든 한계값이든, 단위의 양 종류가 속성의 양 종류와 위아래로 이어져야 한다.
SELECT ?x ?prop ?u ?k WHERE {
  ?x saref:relatesToProperty ?prop ; saref:isMeasuredIn ?u .
  ?prop a ?pc . ?pc ex:quantityKind ?k .
  FILTER(!${COMPATIBLE('?u')})
}`;
const Q_FACTOR = `${PFX}# 쓰인 단위마다 SI로 바꾸는 계수가 있어야 비교할 수 있다.
SELECT DISTINCT ?u WHERE {
  ?x saref:isMeasuredIn ?u .
  FILTER NOT EXISTS { ?u qudt:conversionMultiplier ?m }
}`;
const Q_CONVERT = `${PFX}# 센서가 보내는 단위와 한계값의 단위가 다른 곳. 틀린 것은 아니고, 바꿔서 비교해야 하는 곳이다.
SELECT DISTINCT ?s ?prop ?u ?eu WHERE {
  ?m a s4inma:ActualMeasurement ; saref:measurementMadeBy ?s ; saref:relatesToProperty ?prop ; saref:isMeasuredIn ?u .
  ?e a s4inma:ExpectedMeasurement ; saref:relatesToProperty ?prop ; saref:isMeasuredIn ?eu .
  FILTER(?u != ?eu)
} ORDER BY ?s`;
export type Check = { id: string; group: 'shape' | 'meaning'; kind: 'rule' | 'info'; source: string; hits: { node: string; detail: string }[] };
export type CheckRun = { checks: Check[]; triples: number; measurements: number } | { error: string };
const loc = (iri: string) => iri.replace(EX, '');
export async function runChecks(faults: Set<Fault>): Promise<CheckRun> {
  try {
    const data = model(faults), batch = firstBatch(faults);
    const report = await validateShacl(`${data}\n${batch}`, SHAPES);
    if ('error' in report) return { error: report.error };
    const by = (id: string) => report.results.filter((r: Violation) => r.message === id).map((r) => ({ node: loc(r.focus), detail: `${r.component}${r.value ? ` · ${r.value.replace(EX, 'ex:')}` : ''}` }));
    const store: Store = await makeStore(ONTO.ntriples, 'application/n-triples');
    const before = store.size;
    store.load(data, { format: 'text/turtle' });
    store.load(batch, { format: 'text/turtle' });
    const rows = (s: string) => store.query(s) as Map<string, { value: string }>[];
    const v = (r: Map<string, { value: string }>, k: string) => r.get(k)?.value || '';
    const checks: Check[] = [
      ...['s1', 's2', 's3', 's4', 's5'].map((id) => ({ id, group: 'shape' as const, kind: 'rule' as const, source: shapeOf(id), hits: by(id) })),
      { id: 'q1', group: 'meaning', kind: 'rule', source: Q_UNIT, hits: rows(Q_UNIT).map((r) => ({ node: loc(v(r, 'x')), detail: `${loc(v(r, 'prop'))} · ${code(v(r, 'u'))} ≠ ${v(r, 'k').replace(/^.*\//, '')}` })) },
      { id: 'q2', group: 'meaning', kind: 'rule', source: Q_FACTOR, hits: rows(Q_FACTOR).map((r) => ({ node: code(v(r, 'u')), detail: '' })) },
      { id: 'q3', group: 'meaning', kind: 'info', source: Q_CONVERT, hits: rows(Q_CONVERT).filter((r) => UNITS[v(r, 'u')] && UNITS[v(r, 'eu')] && sameKind(v(r, 'u'), v(r, 'eu'))).map((r) => ({ node: loc(v(r, 's')), detail: `${code(v(r, 'u'))} → ${code(v(r, 'eu'))}` })) },
    ];
    return { checks, triples: store.size - before, measurements: MEASURES.filter((e) => e.t === 0).length };
  } catch (e) { return { error: String(e instanceof Error ? e.message : e).slice(0, 300) }; }
}

// ── 3·4. 근무 전체 재생 ──
export type Span = { id: number; rule: string; key: string; m: FMatch; from: number; to: number | null };
/** 08:00부터 12:00까지 1분씩 돌려, 규칙이 걸린 구간을 모은다. 화면의 모니터와 같은 순서로 규칙을 돌린다. */
export async function simulate(onProgress?: (pct: number) => void): Promise<Span[]> {
  const { store } = await newStore();
  const spans: Span[] = [];
  let i = 0, id = 1;
  const DT = 'http://www.w3.org/2001/XMLSchema#dateTime';
  for (let now = 0; now <= END; now++) {
    while (i < EVENTS.length && EVENTS[i].t <= now) { const u = eventUpdate(EVENTS[i]); if (u) store.update(u); i++; }
    for (const group of [RULES.filter((r) => !r.derived), RULES.filter((r) => r.derived)]) {
      const { matches } = evaluate(store, group, now);
      const keys = new Set(matches.map((m) => m.key));
      const ids = new Set(group.map((r) => r.id));
      for (const s of spans) if (ids.has(s.rule) && s.to == null && !keys.has(s.key)) {
        s.to = now;
        if (s.rule === 'limit') store.update(`PREFIX ex: <${EX}> INSERT DATA { ex:alert-${s.id} ex:to "${stamp(now)}"^^<${DT}> . }`);
      }
      for (const m of matches) if (!spans.some((s) => s.key === m.key && s.to == null)) {
        const s: Span = { id: id++, rule: m.rule, key: m.key, m, from: now, to: null };
        if (m.rule === 'limit') store.update(`PREFIX ex: <${EX}> INSERT DATA { ex:alert-${s.id} a ex:LimitAlert ; ex:onEquipment ex:${m.eq} ; ex:aboutProperty ex:${m.prop} ; ex:from "${stamp(now)}"^^<${DT}> . }`);
        spans.push(s);
      }
    }
    if (now % 12 === 0) { onProgress?.(Math.round((now / END) * 100)); await new Promise((r) => setTimeout(r, 0)); }
  }
  return spans;
}

/** 단위를 읽지 않고 숫자만 한계값과 견줬을 때와의 차이(측정 한 줄씩). */
export function naive() {
  return PROPS.map((p) => {
    const xs = MEASURES.filter((e) => e.prop === p.key);
    let raw = 0, real = 0, falseAlarm = 0, missed = 0, unread = 0, peak = -Infinity;
    for (const e of xs) {
      const ok = sameKind(e.unit, p.limitUnit);
      const conv = ok ? fromSI(toSI(e.value, e.unit), p.limitUnit) : null;
      const r = e.value > p.limit, t = conv != null && conv > p.limit;
      if (!ok) unread++;
      if (conv != null && conv > peak) peak = conv;
      if (r) raw++; if (t) real++;
      if (r && !t) falseAlarm++; if (!r && t) missed++;
    }
    return { key: p.key, equip: p.equip, sensor: p.sensor, prop: p.id, unit: p.unit, limit: p.limit, limitUnit: p.limitUnit, n: xs.length, raw, real, falseAlarm, missed, unread, peak, differs: p.unit !== p.limitUnit };
  });
}
/** 구간 안에서 가장 높았던 측정(한계 단위로 바꾼 값과 원래 값). */
export function peakIn(key: string, from: number, to: number | null) {
  const p = propOf(key);
  let best: { raw: number; conv: number; t: number } | null = null;
  for (const e of MEASURES) if (e.prop === key && e.t >= from - 5 && e.t <= (to ?? END) && sameKind(e.unit, p.limitUnit)) {
    const conv = fromSI(toSI(e.value, e.unit), p.limitUnit);
    if (!best || conv > best.conv) best = { raw: e.value, conv, t: e.t };
  }
  return best;
}
export const BATCHES = (() => { const m = new Map<string, { equip: string; start: number; end: number | null }>(); for (const e of BATCH_EVENTS) { if (e.kind === 'batchStart') m.set(e.batch, { equip: e.equip, start: e.t, end: null }); else m.get(e.batch)!.end = e.t; } return [...m].map(([batch, b]) => ({ batch, ...b })); })();
