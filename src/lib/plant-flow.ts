// 공장 설비 모니터의 교대 업무 흐름: 오전 근무(08:00–12:00) 기록 전체를 놓고
// ① 원시 알람을 사건으로 묶고 ② 사건마다 영향 로트와 노출 구간을 찾고 ③ 로트 조치를 제안한다.
// 숫자는 모두 시뮬레이션 기록(src/lib/factory.ts)과 미리 계산한 규칙 결과(content/sim/plant-results.json)에서 센다.
import results from '../../content/sim/plant-results.json';
import { END, EQUIPMENT, EVENTS, fromSI, PROPS, toSI, UNITS, type FMatch } from './factory';
import { BATCHES, MEASURES, sameKind } from './factory-case';

type Span = { id: number; rule: string; key: string; m: FMatch; from: number; to: number | null };
const SPANS = (results as unknown as { spans: Span[] }).spans;

/** 그 시각의 설비 상태(가동 중이면 true). */
export function runningAt(eq: string, t: number) {
  let on = true;
  for (const e of EVENTS) { if (e.t > t) break; if (e.kind === 'state' && e.equip === eq) on = e.to === 'StartState'; }
  return on;
}

/** 지금까지의 감시 방식: 게이트웨이가 보낸 숫자를 단위를 보지 않고 한계값 숫자와 견준다. 넘으면 알람 한 건. */
export type RawAlarm = { t: number; key: string; equip: string; sensor: string; value: number; unit: string; limit: number; limitUnit: string; real: boolean; idle: boolean };
export const RAW: RawAlarm[] = MEASURES.flatMap((e) => {
  const p = PROPS.find((x) => x.key === e.prop)!;
  if (!(e.value > p.limit)) return [];
  const conv = sameKind(e.unit, p.limitUnit) ? fromSI(toSI(e.value, e.unit), p.limitUnit) : null;
  return [{ t: e.t, key: p.key, equip: p.equip, sensor: p.sensor, value: e.value, unit: e.unit, limit: p.limit, limitUnit: p.limitUnit, real: conv != null && conv > p.limit, idle: !runningAt(p.equip, e.t) }];
});
/** 10분 단위로 본 알람 수(EEMUA 191은 평상시 10분에 1건 이하를 권한다). */
export const RAW_PER_10 = (RAW.length / (END / 10));

export type Kind = 'limit' | 'unit' | 'silent';
export type Lot = { batch: string; equip: string; start: number; end: number | null };
export type Exposure = { lot: Lot; from: number; to: number; share: number };
export type Incident = {
  id: number; kind: Kind; eq: string; key: string; sensor: string; from: number; to: number; open: boolean; m: FMatch;
  /** 같은 센서에서 사건 구간에 울린 원시 알람 수, 그중 단위를 맞추면 실제로 넘은 것. */
  rawIn: number; rawReal: number;
  /** 지금까지의 방식이 이 사건을 알아챘나: 실제로 넘은 측정에 알람이 있었나. */
  naiveCaught: boolean;
  peak: { raw: number; unit: string; conv: number; t: number } | null;
  lots: Exposure[];
};
const keyOf = (prop: string) => prop.replace(/^([A-Z]+-\d+)-/, '$1/');
const overlap = (a0: number, a1: number, b0: number, b1: number) => [Math.max(a0, b0), Math.min(a1, b1)] as const;

export const INCIDENTS: Incident[] = SPANS.filter((s) => s.rule !== 'hold').map((s) => {
  const key = keyOf(s.m.prop || '');
  const p = PROPS.find((x) => x.key === key)!;
  const to = s.to ?? END;
  // 노출은 마지막 정상 측정부터 잡는다: 측정은 5분마다 오므로 규칙이 걸리기 직전 측정, 센서가 끊긴 경우엔 마지막으로 값이 온 때.
  const last = s.rule === 'silent' && s.m.last ? Number(s.m.last.slice(11, 13)) * 60 + Number(s.m.last.slice(14, 16)) - 480 : null;
  const from = last ?? Math.max(0, s.from - 5);
  const rawIn = RAW.filter((r) => r.key === key && r.t >= from && r.t <= to);
  let peak: Incident['peak'] = null;
  if (s.rule === 'limit') for (const e of MEASURES) if (e.prop === key && e.t >= from && e.t <= to && sameKind(e.unit, p.limitUnit)) {
    const conv = fromSI(toSI(e.value, e.unit), p.limitUnit);
    if (!peak || conv > peak.conv) peak = { raw: e.value, unit: e.unit, conv, t: e.t };
  }
  const lots = BATCHES.filter((b) => b.equip === p.equip).flatMap((b) => {
    const [a, z] = overlap(b.start, b.end ?? END, from, to);
    return z > a ? [{ lot: b, from: a, to: z, share: (z - a) / ((b.end ?? END) - b.start) }] : [];
  });
  return {
    id: s.id, kind: s.rule as Kind, eq: p.equip, key, sensor: p.sensor, from, to, open: s.to == null, m: s.m,
    rawIn: rawIn.length, rawReal: rawIn.filter((r) => r.real).length,
    naiveCaught: s.rule === 'limit' && rawIn.some((r) => r.real),
    peak, lots,
  };
});

/** 로트마다 제안하는 조치: 한계를 넘은 동안 만든 로트는 보류, 측정을 믿을 수 없던 동안 만든 로트는 추가 검사, 나머지는 정상. */
export type Suggest = 'hold' | 'inspect' | 'ok';
export const LOTS = BATCHES.map((b) => {
  const hits = INCIDENTS.flatMap((i) => i.lots.filter((x) => x.lot.batch === b.batch).map((x) => ({ inc: i, ...x })));
  const suggest: Suggest = hits.some((h) => h.inc.kind === 'limit') ? 'hold' : hits.length ? 'inspect' : 'ok';
  return { ...b, hits, suggest };
});

export const SUMMARY = {
  raw: RAW.length,
  rawFalse: RAW.filter((r) => !r.real).length,
  rawIdle: RAW.filter((r) => r.idle).length,
  rawReal: RAW.filter((r) => r.real).length,
  per10: RAW_PER_10,
  incidents: INCIDENTS.length,
  missedByNaive: INCIDENTS.filter((i) => !i.naiveCaught).length,
  lots: LOTS.length,
  hold: LOTS.filter((l) => l.suggest === 'hold').length,
  inspect: LOTS.filter((l) => l.suggest === 'inspect').length,
  unitSensors: PROPS.filter((p) => p.unit !== p.limitUnit).length,
  sensors: PROPS.length,
  equipment: EQUIPMENT.length,
  vendorUnits: new Set(PROPS.map((p) => UNITS[p.unit]?.symbol)).size,
};
