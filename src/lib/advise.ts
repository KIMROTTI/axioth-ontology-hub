// 초안을 보고 모델링 판단이 필요한 곳을 짚는다. 스키마 이름·타입·제약과 샘플 값의 분포만 보며, 모델은 부르지 않는다.
// 바로 적용할 수 있는 것(코드 목록, 식별자 키, 단위)은 apply가 초안을 바꾸고, 나머지는 설계 패턴을 안내한다.
import { pascal, type DProp, type Draft } from '@axioth/core/draft';

export type AdviceKind = 'codelist' | 'key' | 'unit' | 'time' | 'event' | 'role' | 'selfref';
export type Advice = {
  id: string; kind: AdviceKind; target: string; // 속성 id 또는 클래스 id
  params: Record<string, string | number>; pattern?: 'codes' | 'quantity' | 'time' | 'nary' | 'role' | 'part';
  applicable: boolean; applied: boolean;
};

const CODE_NAME = /(^|_)(status|state|type|kind|category|role|level|grade|tier|gender|sex|country|currency|lang|language|genre|channel|method|source|priority|stage|phase|code)$/i;
// 기간을 나타내는 열(시작·끝·유효 기간)과, 행위·거래를 나타내는 테이블 이름
const PERIOD_NAME = /(^|_)(start|end|from|to|since|until|valid|effective|expires?|begin|finish)(_?(at|date|time|on))?$/i;
const MOMENT_NAME = /(_at|_on|_date|_time|timestamp)$/i;
const EVENT_TABLE = /(order|payment|booking|reservation|visit|transaction|event|shipment|delivery|admission|appointment|session|play|stream|listen|purchase|sale|transfer|log|incident|request|enrol?lment|registration)s?$/i;
// 열 이름 끝의 단위 → QUDT 단위
const UNITS: [RegExp, string, string][] = [
  [/(_|^)(sec|secs|seconds?)$/i, 'SEC', 'second'], [/(_|^)ms$/i, 'MilliSEC', 'millisecond'], [/(_|^)(min|mins|minutes?)$/i, 'MIN', 'minute'],
  [/(_|^)(hr|hrs|hours?)$/i, 'HR', 'hour'], [/(_|^)days?$/i, 'DAY', 'day'], [/(_|^)kg$/i, 'KiloGM', 'kilogram'], [/(_|^)(g|grams?)$/i, 'GM', 'gram'],
  [/(_|^)km$/i, 'KiloM', 'kilometre'], [/(_|^)cm$/i, 'CentiM', 'centimetre'], [/(_|^)mm$/i, 'MilliM', 'millimetre'], [/(_|^)m$/i, 'M', 'metre'],
  [/(_|^)(pct|percent|percentage)$/i, 'PERCENT', 'percent'], [/(_|^)(c|celsius)$/i, 'DEG_C', 'degree Celsius'], [/(_|^)kwh$/i, 'KiloW-HR', 'kilowatt hour'],
  [/(_|^)(bytes?)$/i, 'BYTE', 'byte'], [/(_|^)(mb)$/i, 'MegaBYTE', 'megabyte'],
];

export function adviseDraft(d: Draft): Advice[] {
  const out: Advice[] = [];
  const tableOf = (name: string) => d.tables.find((t) => t.name === name)!;
  const live = (p: DProp) => p.include && d.classes.find((c) => c.id === p.domain)?.include;
  for (const p of d.props.filter((x) => live(x) && x.kind === 'data')) {
    const t = tableOf(p.table);
    const col = t.columns.find((c) => c.name === p.columns[0]);
    const values = [...new Set(t.rows.map((r) => r[p.columns[0]]).filter((v) => v != null).map(String))];
    const unique = t.uniques.some((u) => u.length === 1 && u[0] === p.columns[0]) || (t.pk.length === 1 && t.pk[0] === p.columns[0]);
    // 코드 목록: 정해진 값 목록(ENUM, CHECK IN)이 있거나, 이름이 코드처럼 생기고 샘플 값의 종류가 적을 때
    const fewValues = values.length > 0 && values.length <= 12 && (t.rows.length < 4 || values.length / t.rows.length <= 0.6);
    if (p.range === 'string' && !unique && (col?.enumValues?.length || (CODE_NAME.test(p.columns[0]) && fewValues))) {
      const vals = [...new Set([...(col?.enumValues || []), ...values])];
      out.push({ id: `codelist:${p.id}`, kind: 'codelist', target: p.id, params: { prop: p.name, count: vals.length, values: vals.slice(0, 6).join(', '), scheme: `${pascal(p.columns[0])}Scheme` }, pattern: 'codes', applicable: true, applied: !!p.codeList });
    }
    // 식별자: UNIQUE이거나 기본키인 자연키(대리키 id가 아닌 것)
    if (unique && !/^id$/i.test(p.columns[0])) {
      const cls = d.classes.find((c) => c.id === p.domain)!;
      out.push({ id: `key:${p.id}`, kind: 'key', target: p.id, params: { prop: p.name, cls: cls.name }, applicable: true, applied: !!cls.keys?.includes(p.name) });
    }
    // 단위가 있는 수량
    if (['integer', 'decimal', 'double'].includes(p.range)) {
      const u = UNITS.find(([re]) => re.test(p.columns[0]));
      if (u) out.push({ id: `unit:${p.id}`, kind: 'unit', target: p.id, params: { prop: p.name, unit: u[2], code: u[1] }, pattern: 'quantity', applicable: true, applied: !!p.unit });
    }
  }
  for (const c of d.classes.filter((x) => x.include)) {
    const t = tableOf(c.table);
    const dated = (re: RegExp) => t.columns.filter((col) => re.test(col.name) && /date|time/i.test(col.type)).map((col) => col.name);
    const periods = dated(PERIOD_NAME), moments = dated(MOMENT_NAME);
    // 관계나 사물에 시작·끝 기간이 있으면 시간에 따라 바뀌는 관계, 행위 이름의 테이블이 외래키와 시각을 가지면 사건
    if (periods.length) out.push({ id: `time:${c.id}`, kind: 'time', target: c.id, params: { cls: c.name, cols: periods.join(', ') }, pattern: 'time', applicable: false, applied: false });
    else if (t.fks.length && moments.length && EVENT_TABLE.test(t.name)) out.push({ id: `event:${c.id}`, kind: 'event', target: c.id, params: { cls: c.name, cols: moments.join(', ') }, pattern: 'nary', applicable: false, applied: false });
    if (c.reified && t.columns.some((col) => /(^|_)role$/i.test(col.name))) out.push({ id: `role:${c.id}`, kind: 'role', target: c.id, params: { cls: c.name }, pattern: 'role', applicable: false, applied: false });
    if (t.fks.some((f) => f.table.toLowerCase() === t.name.toLowerCase())) out.push({ id: `selfref:${c.id}`, kind: 'selfref', target: c.id, params: { cls: c.name, col: t.fks.find((f) => f.table.toLowerCase() === t.name.toLowerCase())!.columns.join(', ') }, pattern: 'part', applicable: false, applied: false });
  }
  const order: AdviceKind[] = ['codelist', 'key', 'unit', 'event', 'time', 'role', 'selfref'];
  return out.sort((a, b) => order.indexOf(a.kind) - order.indexOf(b.kind));
}

// 제안을 적용하거나 되돌린다. 초안을 새로 만들어 돌려준다.
export function applyAdvice(d: Draft, a: Advice, on: boolean): Draft {
  if (a.kind === 'codelist') return { ...d, props: d.props.map((p) => (p.id === a.target ? { ...p, codeList: on ? { scheme: String(a.params.scheme), values: allValues(d, p) } : null } : p)) };
  if (a.kind === 'unit') return { ...d, props: d.props.map((p) => (p.id === a.target ? { ...p, unit: on ? { iri: `http://qudt.org/vocab/unit/${a.params.code}`, label: String(a.params.unit) } : null } : p)) };
  if (a.kind === 'key') {
    const p = d.props.find((x) => x.id === a.target)!;
    return { ...d, classes: d.classes.map((c) => (c.id === p.domain ? { ...c, keys: on ? [...new Set([...(c.keys || []), p.name])] : (c.keys || []).filter((k) => k !== p.name) } : c)) };
  }
  return d;
}
function allValues(d: Draft, p: DProp) {
  const t = d.tables.find((x) => x.name === p.table)!;
  const col = t.columns.find((c) => c.name === p.columns[0]);
  return [...new Set([...(col?.enumValues || []), ...t.rows.map((r) => r[p.columns[0]]).filter((v) => v != null).map(String)])];
}
