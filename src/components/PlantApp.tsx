'use client';
// 공장 설비 모니터: 가공 협력사 반장의 근무 화면(대시보드 → 사건 → 로트 조치 → 인수인계, src/components/PlantFlow.tsx)과,
// 그 근거가 된 오전 근무(08:00–12:00)를 재생하는 설비 감시 화면.
// 규칙이 걸린 구간과 정합성 검사는 빌드할 때 SPARQL과 SHACL로 돌려 둔 결과(content/sim/plant-results.json)를 읽는다. 브라우저는 시각만 움직인다.
import { useEffect, useMemo, useRef, useState } from 'react';
import AppShell, { type NavGroup } from './AppShell';
import { useHashPage } from './CaseModal';
import { CheckStage, DataStage, FoundStage, PLANT } from './PlantCase';
import { ALIGN, classChain, clock, END, EQUIPMENT, EVENTS, EX, fromSI, INMA, kindLink, ontoLabel, PROPS, RULES, SAREF, SI_UNIT, sym, toSI, UNITS, type FEvent, type FMatch } from '@/lib/factory';
import { BATCHES } from '@/lib/factory-case';
import { ActionsPage, DashboardPage, HandoverPage, TriagePage, type Decision, type Decisions } from './PlantFlow';
import { INCIDENTS, LOTS } from '@/lib/plant-flow';

type S = Record<string, string>;
type Status = 'new' | 'ack' | 'dismissed' | 'resolved';
type Alert = { id: number; key: string; m: FMatch; at: number; status: Status; doneAt?: number };
const NAV = ['overview', 'triage', 'actions', 'handover', 'floor', 'equipment', 'alerts', 'batches', 'log', 'sources', 'vocab', 'checks', 'rules', 'report'] as const;
const SPEEDS = [1, 4, 12];
const fmt = (v: number, d = 1) => (Math.abs(v) >= 1000 ? Math.round(v).toLocaleString('en') : v.toFixed(d));
const sig = (v: number) => (Math.abs(v) >= 1000 ? Math.round(v).toLocaleString('en') : Math.abs(v) >= 10 ? v.toFixed(1) : Math.abs(v) >= 1 ? v.toFixed(2) : v.toFixed(4));
const short = (iri: string) => iri.replace(SAREF, 'saref:').replace(INMA, 's4inma:').replace('http://qudt.org/vocab/unit/', 'unit:').replace('http://qudt.org/vocab/quantitykind/', 'quantitykind:').replace(EX, 'ex:');
// 배치도에서 설비가 놓이는 자리.
const PLACE: Record<string, [number, number, number, number]> = { 'CNC-01': [50, 70, 250, 140], 'CNC-02': [330, 70, 250, 140], 'HT-01': [50, 270, 250, 140], 'PR-01': [330, 270, 250, 140], 'CMP-01': [672, 170, 196, 140] };

export default function PlantApp({ s, c, a, p, locale }: { s: S; c: S; a: S; p: S; locale: string }) {
  const f = (k: string, v: Record<string, string | number>) => Object.entries(v).reduce((x, [key, y]) => x.replaceAll(`{${key}}`, String(y)), s[k] ?? k);
  const ff = (text: string, v: Record<string, string | number>) => Object.entries(v).reduce((x, [k, y]) => x.replaceAll(`{${k}}`, String(y)), text ?? '');
  const [page] = useHashPage(NAV);
  const go = (p: (typeof NAV)[number]) => { location.hash = `/${p}`; };
  const [t, setT] = useState(-1);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(4);
  const [marks, setMarks] = useState<Record<number, 'ack' | 'dismissed'>>({});
  const [selAlert, setSelAlert] = useState<number | null>(null);
  const [selEquip, setSelEquip] = useState('CNC-02');
  // 교대 업무: 고른 사건과 로트 조치(정한 시각은 교대 전 11:40부터 한 번에 1분씩 간다).
  const [selInc, setSelInc] = useState(INCIDENTS[0].id);
  const [dec, setDec] = useState<Decisions>({});
  // 정할 때마다 1분씩 간다(한 번에 여러 로트를 정해도 같은 분에 몰리지 않게 ref로 센다).
  const acts = useRef(0);
  const stampNow = () => clock(220 + Math.min(acts.current++, 19));
  const decide = (batch: string, d: Decision['d']) => { const at = stampNow(); setDec((x) => ({ ...x, [batch]: { d, at, result: x[batch]?.result } })); };
  const setResult = (batch: string, r: 'pass' | 'fail') => { const at = stampNow(); setDec((x) => ({ ...x, [batch]: { ...(x[batch] || { d: 'inspect' as const }), at, result: r } })); };
  const propLabel = (key: string) => s[`prop_${key.split('/')[1]}`] || key;
  const openInc = (id: number) => { setSelInc(id); go('triage'); };

  useEffect(() => {
    if (!playing) return;
    if (t >= END) { setPlaying(false); return; }
    const id = setTimeout(() => setT((x) => x + 1), 240 / speed);
    return () => clearTimeout(id);
  }, [playing, t, speed]);
  const step = () => { const nxt = EVENTS.find((e) => e.t > t && e.kind !== 'measure'); setPlaying(false); setT(nxt ? nxt.t : END); };
  const reset = () => { setPlaying(false); setT(-1); setMarks({}); setSelAlert(null); };

  // 지금 시각까지의 상태. 경고는 미리 계산한 구간에서 읽는다.
  const now = Math.max(0, Math.min(t, END));
  const seen = useMemo(() => EVENTS.filter((e) => e.t <= t), [t]);
  const alerts: Alert[] = useMemo(() => PLANT.spans.filter((x) => t >= 0 && x.from <= t).map((x) => {
    const over = x.to != null && t >= x.to;
    return { id: x.id, key: x.key, m: x.m, at: x.from, status: marks[x.id] === 'dismissed' ? 'dismissed' : over ? 'resolved' : marks[x.id] === 'ack' ? 'ack' : 'new', doneAt: over ? x.to! : undefined };
  }), [t, marks]);
  const series = useMemo(() => { const m = new Map<string, { t: number; v: number; unit: string }[]>(); for (const e of seen) if (e.kind === 'measure') m.set(e.prop, [...(m.get(e.prop) || []), { t: e.t, v: e.value, unit: e.unit }]); return m; }, [seen]);
  const stateOf = (eq: string) => { let st: string = 'StartState'; for (const e of seen) if (e.kind === 'state' && e.equip === eq) st = e.to; return st; };
  const batchesOf = (eq: string) => { const m = new Map<string, { start: number; end?: number }>(); for (const e of seen) { if (e.kind === 'batchStart' && e.equip === eq) m.set(e.batch, { start: e.t }); if (e.kind === 'batchEnd' && e.equip === eq) m.set(e.batch, { ...m.get(e.batch)!, end: e.t }); } return m; };
  const open = alerts.filter((x) => x.status === 'new' || x.status === 'ack');
  const ruleOf = (id: string) => RULES.find((r) => r.id === id)!;
  const rank = (x: Alert) => (x.status === 'new' ? 0 : x.status === 'ack' ? 1 : 2);
  const sorted = [...alerts].sort((x, y) => rank(x) - rank(y) || (ruleOf(x.m.rule).severity === 'high' ? 0 : 1) - (ruleOf(y.m.rule).severity === 'high' ? 0 : 1) || y.at - x.at);
  const cur = alerts.find((x) => x.id === selAlert) || null;
  const propOf = (prop?: string) => PROPS.find((p) => `${p.equip}-${p.id}` === prop);
  const propName = (prop?: string) => { const p = propOf(prop); return p ? s[`prop_${p.id}`] : prop || ''; };
  const heldNow = new Set(alerts.filter((x) => x.m.rule === 'hold' && x.status !== 'dismissed').map((x) => x.m.batch!));
  const running = EQUIPMENT.filter((e) => stateOf(e.id) === 'StartState').length;
  const worst = (eq: string) => { const xs = open.filter((x) => x.m.eq === eq); return xs.some((x) => ruleOf(x.m.rule).severity === 'high') ? 'high' : xs.length ? 'medium' : stateOf(eq) === 'StartState' ? 'run' : 'stop'; };
  const openAlert = (id: number, eq: string) => { setSelAlert(id); setSelEquip(eq); go('alerts'); };

  const Iri = ({ iri, text }: { iri: string; text?: string }) => (
    <a className="ms-term" href={iri.startsWith(EX) ? undefined : iri} target="_blank" rel="noopener noreferrer" lang="en">{text ?? ontoLabel(iri)} <span className="mono">{short(iri)}</span></a>
  );
  const Chain = ({ path, op = '⊑' }: { path: string[]; op?: string }) => <span className="ms-chain">{path.map((x, i) => <span key={x}>{i > 0 && <span className="ms-op" aria-hidden="true">{op}</span>}<Iri iri={x} /></span>)}</span>;

  const alertTitle = (a: Alert) => {
    const m = a.m;
    if (m.rule === 'hold') return f('holdTitle', { batch: m.batch!, eq: m.eq });
    if (m.rule === 'silent') return f('silentTitle', { sensor: m.s!, eq: m.eq });
    return `${m.eq} · ${propName(m.prop)}`;
  };

  // 근거: 데이터에 적힌 사실, 원본 온톨로지 트리플로 한 계산, 규칙을 차례로 보여 준다.
  const Evidence = ({ a }: { a: Alert }) => {
    const m = a.m;
    const p = propOf(m.prop);
    const eqChain = classChain(INMA + 'WorkCenter', SAREF + 'Device');
    if (m.rule === 'limit' && p && m.u && m.eu && m.v != null && m.ev != null) {
      const u = UNITS[m.u], eu = UNITS[m.eu];
      const si = toSI(m.v, m.u), lim = toSI(m.ev, m.eu);
      const link = kindLink(m.u, ALIGN[p.kind].qk);
      return (
        <div className="ms-evidence"><ol>
          <li><span className="ms-src">{s.srcData}</span>{f('evMeasure', { sensor: p.sensor, time: m.time ?? clock(a.at) })} <strong className="mono">{m.v} {u.symbol}</strong> <Iri iri={m.u} text={u.label} /></li>
          <li><span className="ms-src">{s.srcKind}</span><Iri iri={ALIGN[p.kind].cls} /> <span className="ms-op">↔</span> <Iri iri={ALIGN[p.kind].qk} />{link && <><br /><span className="small muted">{s.unitKind}</span> <Chain path={link} /></>}</li>
          <li><span className="ms-src">QUDT</span><span className="mono">({m.v} + {u.off}) × {sig(u.mul)} = {sig(si)} {SI_UNIT[p.kind]}</span></li>
          <li><span className="ms-src">SAREF4INMA · {s.srcLimit}</span><Iri iri={INMA + 'ExpectedMeasurement'} />: <strong className="mono">{m.ev} {eu.symbol}</strong><br /><span className="mono">({m.ev} + {eu.off}) × {sig(eu.mul)} = {sig(lim)} {SI_UNIT[p.kind]}</span></li>
          <li className="ms-hit"><span className="ms-src">{s.srcRule}</span><span className="mono">{sig(si)} &gt; {sig(lim)} {SI_UNIT[p.kind]}</span> · {f('inLimitUnit', { value: `${fmt(fromSI(si, m.eu))} ${eu.symbol}` })}</li>
        </ol>
        {eqChain && <p className="small muted ms-note">{m.eq}: <Chain path={eqChain} /></p>}
        </div>
      );
    }
    if (m.rule === 'unit' && p && m.u) {
      const u = UNITS[m.u];
      return (
        <div className="ms-evidence"><ol>
          <li><span className="ms-src">{s.srcData}</span>{f('evMeasure', { sensor: p.sensor, time: m.time ?? clock(a.at) })} <strong className="mono">{m.v} {u.symbol}</strong> <Iri iri={m.u} text={u.label} /></li>
          <li><span className="ms-src">{s.srcKind}</span><Iri iri={ALIGN[p.kind].cls} /> <span className="ms-op">↔</span> <Iri iri={ALIGN[p.kind].qk} /></li>
          <li><span className="ms-src">QUDT · hasQuantityKind</span>{u.kinds.map((k, i) => <span key={k}>{i > 0 && ', '}<Iri iri={k} /></span>)}</li>
          <li className="ms-hit"><span className="ms-src">{s.srcRule}</span>{f('unitMismatch', { unit: u.symbol, kind: ontoLabel(ALIGN[p.kind].qk) })}</li>
        </ol></div>
      );
    }
    if (m.rule === 'silent' && p) {
      const sc = classChain(SAREF + p.sensorClass, SAREF + 'Sensor');
      return (
        <div className="ms-evidence"><ol>
          <li><span className="ms-src">{s.srcData}</span>{f('evSensor', { sensor: p.sensor, prop: propName(m.prop) })}{sc && <> · <Chain path={sc} /></>}</li>
          <li><span className="ms-src">{s.srcData}</span>{m.eq} <Iri iri={SAREF + 'hasState'} text="hasState" /> <Iri iri={SAREF + 'StartState'} /></li>
          <li className="ms-hit"><span className="ms-src">{s.srcRule}</span>{f('lastSeen', { time: m.last ? m.last.slice(11, 16) : '—' })}</li>
        </ol></div>
      );
    }
    if (m.rule === 'hold') {
      const src = alerts.find((x) => `alert-${x.id}` === m.alert);
      const b = batchesOf(m.eq).get(m.batch!);
      const bc = classChain(INMA + 'ItemBatch', INMA + 'Batch');
      return (
        <div className="ms-evidence"><ol>
          {src && <li><span className="ms-src">{s.srcAlert}</span><button type="button" className="linklike" onClick={() => setSelAlert(src.id)}>{alertTitle(src)}</button> <span className="mono muted">{clock(src.at)}–{src.doneAt != null ? clock(src.doneAt) : ''}</span></li>}
          <li><span className="ms-src">{s.srcData}</span>{m.eq} <Iri iri={INMA + 'hasFeatureOfInterest'} text="hasFeatureOfInterest" /> {m.batch}{bc && <> · <Chain path={bc} /></>}</li>
          {b && <li><span className="ms-src">{s.srcData}</span>{f('batchWindow', { batch: m.batch!, from: clock(b.start), to: b.end != null ? clock(b.end) : '…' })}</li>}
          <li className="ms-hit"><span className="ms-src">{s.srcRule}</span>{s.holdWhy}</li>
        </ol></div>
      );
    }
    return null;
  };

  const eventText = (e: FEvent) => {
    switch (e.kind) {
      case 'batchStart': return f('evBatchStart', { batch: e.batch });
      case 'batchEnd': return f('evBatchEnd', { batch: e.batch });
      case 'state': return e.to === 'StartState' ? s.evStart : s.evStop;
      case 'note': return s[`note_${e.note}`];
      default: return '';
    }
  };
  const notable = seen.filter((e) => e.kind !== 'measure');
  const latest = (key: string) => (series.get(key) || []).at(-1);
  const reading = (key: string) => { const p = PROPS.find((x) => x.key === key)!; const last = latest(key); if (!last) return { text: '—', conv: '', over: false, bad: false }; const ok = UNITS[last.unit].kinds.some((k) => UNITS[p.limitUnit].kinds.includes(k)); const conv = ok ? fromSI(toSI(last.v, last.unit), p.limitUnit) : null; return { text: `${last.v} ${sym(last.unit)}`, conv: conv != null && last.unit !== p.limitUnit ? `${fmt(conv)} ${sym(p.limitUnit)}` : '', over: conv != null && conv > p.limit, bad: !ok }; };

  const nav: NavGroup[] = [
    { title: p.g_shift, items: [{ id: 'overview', label: p.nav_overview, icon: 'chart' }, { id: 'triage', label: p.nav_triage, icon: 'alert', count: INCIDENTS.length }, { id: 'actions', label: p.nav_actions, icon: 'tag', count: LOTS.filter((l) => l.suggest !== 'ok' && !dec[l.batch]).length || undefined }, { id: 'handover', label: p.nav_handover, icon: 'doc' }] },
    { title: p.g_replay, items: [{ id: 'floor', label: a.nav_floor, icon: 'home' }, { id: 'equipment', label: a.nav_equipment, icon: 'chart' }, { id: 'alerts', label: a.nav_alerts, icon: 'alert', count: alerts.filter((x) => x.status === 'new').length }, { id: 'batches', label: a.nav_batches, icon: 'tag', count: heldNow.size }, { id: 'log', label: a.nav_log, icon: 'list' }] },
    { title: p.g_how, items: [{ id: 'sources', label: a.nav_sources, icon: 'db' }, { id: 'vocab', label: a.nav_vocab, icon: 'book' }, { id: 'checks', label: a.nav_checks, icon: 'check' }, { id: 'rules', label: a.nav_rules, icon: 'code' }, { id: 'report', label: a.nav_report, icon: 'doc' }] },
  ];
  const Controls = (
    <div className="pl-ctl">
      <span className="pl-clock">{t < 0 ? '07:59' : clock(now)}</span>
      <button type="button" className="ak-btn primary" disabled={t >= END} onClick={() => { if (t < 0) setT(0); setPlaying((x) => !x); }}>{playing ? s.pause : t < 0 ? s.start : s.play}</button>
      <button type="button" className="ak-btn" disabled={t >= END} onClick={step}>{s.step}</button>
      <span className="ak-seg" role="group" aria-label={s.speed}>{SPEEDS.map((x) => <button key={x} type="button" aria-pressed={speed === x} onClick={() => setSpeed(x)}>{x}×</button>)}</span>
      <button type="button" className="ak-btn" onClick={reset}>{s.reset}</button>
    </div>
  );
  const Sev = ({ r }: { r: string }) => <span className={`ak-tag ${ruleOf(r).severity === 'high' ? 'red' : 'amber'}`}>{s[`sev_${ruleOf(r).severity}`]}</span>;
  const AlertRows = ({ rows }: { rows: Alert[] }) => (
    <div className="ak-scroll"><table className="ak-table">
      <thead><tr><th>{s.colSeverity}</th><th>{s.colAlert}</th><th>{s.colStatus}</th><th /></tr></thead>
      <tbody>{rows.map((x) => { const closed = x.status === 'resolved' || x.status === 'dismissed'; return (
        <tr key={x.id} className={`click${selAlert === x.id && page === 'alerts' ? ' on' : ''}${closed ? ' pl-closed' : ''}`} onClick={() => (page === 'alerts' ? (setSelAlert(x.id), setSelEquip(x.m.eq)) : openAlert(x.id, x.m.eq))}>
          <td><Sev r={x.m.rule} /></td>
          <td><button type="button" className="ak-row-action"><b>{s[`rule_${x.m.rule}`]}</b><br /><span className="ak-dim"><span className="ak-mono">{clock(x.at)}</span> {alertTitle(x)}</span></button></td>
          <td><span className={`ak-tag ${x.status === 'new' ? 'red' : x.status === 'resolved' ? 'green' : ''}`}>{s[`st_${x.status}`]}</span>{x.doneAt != null && <span className="ak-mono ak-dim"> {clock(x.doneAt)}</span>}</td>
          <td onClick={(e) => e.stopPropagation()}><span className="pl-acts">{x.status === 'new' && <button type="button" className="ak-btn" onClick={() => setMarks((m) => ({ ...m, [x.id]: 'ack' }))}>{s.ack}</button>}{(x.status === 'new' || x.status === 'ack') && <button type="button" className="ak-btn" onClick={() => setMarks((m) => ({ ...m, [x.id]: 'dismissed' }))}>{x.m.rule === 'hold' ? s.release : s.dismiss}</button>}</span></td>
        </tr>
      ); })}</tbody>
    </table></div>
  );
  // 센서 하나의 추세: 한계 단위로 바꾼 값, 한계선, 경고 구간.
  const Trend = ({ pkey }: { pkey: string }) => {
    const p = PROPS.find((x) => x.key === pkey)!;
    const pts = (series.get(pkey) || []).filter((x) => UNITS[x.unit].kinds.some((k) => UNITS[p.limitUnit].kinds.includes(k))).map((x) => ({ t: x.t, v: fromSI(toSI(x.v, x.unit), p.limitUnit) }));
    const allv = EVENTS.filter((e) => e.kind === 'measure' && e.prop === pkey && e.unit === p.unit).map((e) => (e.kind === 'measure' ? fromSI(toSI(e.value, e.unit), p.limitUnit) : 0));
    const W = 720, H = 170, L = 46, B = 22, lo = Math.min(...allv, p.limit) * 0.96, hi = Math.max(...allv, p.limit) * 1.03;
    const X = (tt: number) => L + (tt / END) * (W - L - 26), Y = (v: number) => 8 + (1 - (v - lo) / (hi - lo || 1)) * (H - B - 8);
    const spans = PLANT.spans.filter((x) => `${x.m.eq}-${p.id}` === x.m.prop && x.m.eq === p.equip && (x.rule === 'limit' || x.rule === 'unit') && x.from <= t);
    const r = reading(pkey);
    return (
      <section className="ak-panel">
        <div className="ak-panel-h"><h2>{s[`prop_${p.id}`]} <span className="ak-dim ak-mono">{p.sensor}</span></h2><span className="pl-read"><b className={r.over ? 'over' : undefined}>{r.text}</b>{r.conv && <span className="ak-dim"> = {r.conv}</span>}{r.bad && <span className="ak-tag amber">{s.unitError}</span>}</span></div>
        <svg className="pl-trend" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={f('sparkLabel', { prop: s[`prop_${p.id}`], limit: `${p.limit} ${sym(p.limitUnit)}` })}>
          {spans.map((x) => <rect key={x.id} x={X(x.from)} width={Math.max(2, X(Math.min(x.to ?? END, Math.max(t, x.from))) - X(x.from))} y={8} height={H - B - 8} className={x.rule} />)}
          {[0, 60, 120, 180, 240].map((tt) => <g key={tt}><line x1={X(tt)} x2={X(tt)} y1={8} y2={H - B} className="grid" /><text x={X(tt)} y={H - 6} textAnchor="middle" className="tick">{clock(tt)}</text></g>)}
          {[lo, (lo + hi) / 2, hi].map((v, i) => <text key={i} x={L - 6} y={Y(v) + 3} textAnchor="end" className="tick">{fmt(v, v < 10 ? 2 : 0)}</text>)}
          <line x1={L} x2={W - 26} y1={Y(p.limit)} y2={Y(p.limit)} className="limit" /><text x={W - 28} y={Y(p.limit) - 4} textAnchor="end" className="limit-t">{ff(a.limit, { v: `${p.limit} ${sym(p.limitUnit)}` })}</text>
          {pts.length > 1 && <path d={pts.map((x, i) => `${i ? 'L' : 'M'}${X(x.t).toFixed(1)} ${Y(x.v).toFixed(1)}`).join('')} className="line" />}
          {t >= 0 && <line x1={X(now)} x2={X(now)} y1={8} y2={H - B} className="cursor" />}
        </svg>
      </section>
    );
  };
  const Gantt = ({ only }: { only?: string }) => {
    const rows = EQUIPMENT.filter((e) => !only || e.id === only);
    const W = 720, L = 70, ROW = 30, H = rows.length * ROW + 24;
    const X = (tt: number) => L + (tt / END) * (W - L - 26);
    return (
      <svg className="pl-gantt" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={a.gantt}>
        {[0, 60, 120, 180, 240].map((tt) => <g key={tt}><line x1={X(tt)} x2={X(tt)} y1={0} y2={H - 18} className="grid" /><text x={X(tt)} y={H - 4} textAnchor="middle" className="tick">{clock(tt)}</text></g>)}
        {rows.map((e, i) => (
          <g key={e.id}><text x={0} y={i * ROW + 19} className="row">{e.id}</text>
            {BATCHES.filter((b) => b.equip === e.id && b.start <= Math.max(t, 0)).map((b) => { const end = Math.min(b.end ?? END, Math.max(t, 0)); const held = heldNow.has(b.batch); return <g key={b.batch}><rect x={X(b.start)} width={Math.max(3, X(end) - X(b.start))} y={i * ROW + 6} height={18} rx={3} className={held ? 'held' : undefined} />{X(end) - X(b.start) > 64 && <text x={X(b.start) + 6} y={i * ROW + 19} className={`lot${held ? ' held' : ''}`}>{b.batch}</text>}</g>; })}
          </g>
        ))}
        {t >= 0 && <line x1={X(now)} x2={X(now)} y1={0} y2={H - 18} className="cursor" />}
      </svg>
    );
  };

  const shiftPage = page === 'overview' || page === 'triage' || page === 'actions' || page === 'handover';
  return (
    <AppShell locale={locale} theme="th-plant" brand={s.title} workspace={s.plant} badge={s.badge} nav={nav} page={page} close={a.close} user="OP" actions={shiftPage ? undefined : Controls}>
      {page === 'overview' && <DashboardPage p={p} prop={propLabel} dec={dec} openInc={openInc} go={go} />}
      {page === 'triage' && <TriagePage p={p} prop={propLabel} sel={selInc} setSel={setSelInc} go={go} evidence={(i) => <Evidence a={{ id: i.id, key: i.m.key, m: i.m, at: Math.min(i.from + 5, i.to), status: 'new' }} />} />}
      {page === 'actions' && <ActionsPage p={p} dec={dec} decide={decide} setResult={setResult} openInc={openInc} />}
      {page === 'handover' && <HandoverPage p={p} prop={propLabel} dec={dec} openInc={openInc} go={go} />}
      {page === 'floor' && (
        <>
          <dl className="ak-kpis">
            <div><dt>{s.kpiRunning}</dt><dd>{t < 0 ? '—' : running}<small> / {EQUIPMENT.length}</small></dd></div>
            <div className={open.some((x) => ruleOf(x.m.rule).severity === 'high') ? 'red' : undefined}><dt>{s.kpiOpen}</dt><dd>{open.length}</dd></div>
            <div className={heldNow.size ? 'red' : undefined}><dt>{s.kpiHolds}</dt><dd>{heldNow.size}</dd></div>
            <div><dt>{a.nav_log}</dt><dd>{seen.filter((e) => e.kind === 'measure').length}<small> / {EVENTS.filter((e) => e.kind === 'measure').length}</small></dd></div>
          </dl>
          <div className="pl-floor">
            <section className="ak-panel">
              <div className="ak-panel-h"><h2>{a.nav_floor}</h2><span className="pl-key"><i className="run" />{s.running}<i className="stop" />{s.stopped}<i className="medium" />{s.sev_medium}<i className="high" />{s.sev_high}</span></div>
              <svg className="pl-plan" viewBox="0 0 900 460" role="img" aria-label={a.nav_floor}>
                <rect x={20} y={20} width={600} height={420} className="room" /><text x={36} y={46} className="room-t">{a.hall}</text>
                <rect x={650} y={20} width={230} height={420} className="room" /><text x={666} y={46} className="room-t">{a.utility}</text>
                <path d="M620 210h30M620 250h30" className="pipe" />
                {EQUIPMENT.map((e) => { const [x, y, w, h] = PLACE[e.id]; const st = t < 0 ? 'idle' : worst(e.id); return (
                  <g key={e.id} className={`mc ${st}${selEquip === e.id ? ' sel' : ''}`} onClick={() => { setSelEquip(e.id); go('equipment'); }}>
                    <rect x={x} y={y} width={w} height={h} rx={6} />
                    <circle cx={x + 18} cy={y + 22} r={6} className="lamp" /><text x={x + 32} y={y + 27} className="mc-n">{e.id}</text><text x={x + w - 12} y={y + 27} textAnchor="end" className="mc-k">{s[`kind_${e.kind}`]}</text>
                    {e.props.map((p, i) => { const r = reading(`${e.id}/${p.id}`); return <g key={p.id}><text x={x + 16} y={y + 62 + i * 40} className="mc-l">{s[`prop_${p.id}`]}</text><text x={x + 16} y={y + 82 + i * 40} className={`mc-v${r.over ? ' over' : r.bad ? ' bad' : ''}`}>{r.text}</text>{r.conv && <text x={x + w - 12} y={y + 82 + i * 40} textAnchor="end" className="mc-c">= {r.conv}</text>}</g>; })}
                  </g>
                ); })}
              </svg>
            </section>
            <section className="ak-panel">
              <div className="ak-panel-h"><h2>{a.active}</h2><a href="#/alerts">{a.ov_all}</a></div>
              {t < 0 ? <div className="ak-empty"><p>{f('brief', { equipment: EQUIPMENT.length, sensors: PROPS.length, rules: RULES.length, triples: PLANT.ontologyTriples })}</p><p><button type="button" className="ak-btn primary" onClick={() => { setT(0); setPlaying(true); }}>{s.start}</button></p></div>
                : open.length === 0 ? <p className="ak-empty">{a.ov_none}</p>
                : <ul className="pl-alarms">{sorted.filter((x) => x.status === 'new' || x.status === 'ack').map((x) => <li key={x.id}><button type="button" onClick={() => openAlert(x.id, x.m.eq)}><Sev r={x.m.rule} /><span><b>{s[`rule_${x.m.rule}`]}</b><small>{clock(x.at)} {alertTitle(x)}</small></span></button></li>)}</ul>}
            </section>
          </div>
          <section className="ak-panel"><div className="ak-panel-h"><h2>{a.gantt}</h2></div><div className="ak-panel-b"><Gantt /></div></section>
          <p className="ak-fine">{ff(a.precomputed, { date: PLANT.computed })} {s.disclaimer}</p>
        </>
      )}

      {page === 'equipment' && (() => { const e = EQUIPMENT.find((x) => x.id === selEquip) || EQUIPMENT[0]; const st = stateOf(e.id); return (
        <>
          <div className="pl-eqhead"><div className="ak-seg" role="group">{EQUIPMENT.map((x) => <button key={x.id} type="button" aria-pressed={x.id === e.id} onClick={() => setSelEquip(x.id)}>{x.id}</button>)}</div><span className="ak-dim">{s[`kind_${e.kind}`]}</span><span className={`ak-tag ${t < 0 ? '' : st === 'StartState' ? 'green' : ''}`}>{t < 0 ? '—' : st === 'StartState' ? s.running : s.stopped}</span>{open.filter((x) => x.m.eq === e.id).map((x) => <button key={x.id} type="button" className={`ak-tag ${ruleOf(x.m.rule).severity === 'high' ? 'red' : 'amber'}`} onClick={() => openAlert(x.id, e.id)}>{s[`rule_${x.m.rule}`]}</button>)}</div>
          {e.props.map((p) => <Trend key={p.id} pkey={`${e.id}/${p.id}`} />)}
          <section className="ak-panel"><div className="ak-panel-h"><h2>{a.gantt}</h2></div><div className="ak-panel-b"><Gantt only={e.id} /></div></section>
        </>
      ); })()}

      {page === 'alerts' && (sorted.length === 0 ? <section className="ak-panel"><p className="ak-empty">{t < 0 ? s.loading && f('brief', { equipment: EQUIPMENT.length, sensors: PROPS.length, rules: RULES.length, triples: PLANT.ontologyTriples }) : s.noAlertsYet}</p></section> : (
        <div className="ak-cols pl-split">
          <section className="ak-panel"><AlertRows rows={sorted} /></section>
          <section className="ak-panel">
            {cur ? (
              <>
                <div className="ak-panel-h"><h2>{s[`rule_${cur.m.rule}`]}</h2><Sev r={cur.m.rule} /></div>
                <div className="ak-panel-b ms-detail pl-detail"><p className="small muted">{alertTitle(cur)} {f('raised', { time: clock(cur.at) })}</p><p className="small">{s[`rule_${cur.m.rule}_desc`]}</p><h4>{s.why}</h4><Evidence a={cur} /></div>
              </>
            ) : <p className="ak-empty">{s.pickHint}</p>}
          </section>
        </div>
      ))}

      {page === 'batches' && (
        <>
          <section className="ak-panel"><div className="ak-panel-h"><h2>{a.gantt}</h2></div><div className="ak-panel-b"><Gantt /></div></section>
          <section className="ak-panel"><div className="ak-scroll"><table className="ak-table">
            <thead><tr><th>{a.b_batch}</th><th>{c.col_equip}</th><th>{a.b_window}</th><th>{a.b_state}</th><th>{a.b_quality}</th></tr></thead>
            <tbody>{BATCHES.map((b) => { const state = t < b.start ? 'notStarted' : b.end != null && t >= b.end ? 'done' : 'running'; const h = alerts.find((x) => x.m.rule === 'hold' && x.m.batch === b.batch && x.status !== 'dismissed'); return (
              <tr key={b.batch}><td className="ak-mono">{b.batch}</td><td className="ak-mono">{b.equip}</td><td className="ak-mono">{clock(b.start)}–{b.end != null ? clock(b.end) : ''}</td><td>{a[`b_${state}`]}</td><td>{h ? <button type="button" className="ak-tag red" onClick={() => openAlert(h.id, h.m.eq)}>{a.b_hold}</button> : <span className="ak-dim">{state === 'notStarted' ? '—' : a.b_ok}</span>}</td></tr>
            ); })}</tbody>
          </table></div></section>
        </>
      )}

      {page === 'log' && <section className="ak-panel">{notable.length === 0 ? <p className="ak-empty">{s.noEvents}</p> : <table className="ak-table"><tbody>{[...notable].reverse().map((e, i) => <tr key={i}><td className="ak-mono ak-dim" style={{ width: 64 }}>{clock(e.t)}</td><td className="ak-mono" style={{ width: 90 }}>{'equip' in e ? e.equip : ''}</td><td>{eventText(e)}</td></tr>)}</tbody></table>}</section>}

      {(page === 'sources' || page === 'vocab') && <section className="ak-panel"><div className="ak-panel-b pc"><DataStage s={s} c={c} f={ff} locale={locale} part={page} /></div></section>}
      {page === 'checks' && <><p className="ak-fine">{ff(a.precomputed, { date: PLANT.computed })}</p><section className="ak-panel"><div className="ak-panel-b pc"><CheckStage c={c} f={ff} /></div></section></>}

      {page === 'rules' && RULES.map((r) => (
        <section key={r.id} className="ak-panel">
          <div className="ak-panel-h"><h2>{s[`rule_${r.id}`]}</h2><Sev r={r.id} /></div>
          <div className="ak-panel-b"><p>{s[`rule_${r.id}_desc`]}</p><p className="ak-fine">{s.ruleUses} {r.uses.map((u) => short(u).replace('http://qudt.org/schema/qudt/', 'qudt:').replace('http://www.w3.org/2004/02/skos/core#', 'skos:')).join(', ')}</p></div>
          <pre className="ak-code" lang="en"><code>{r.sparql.replace(/^PREFIX[^\n]*\n/gm, '')}</code></pre>
        </section>
      ))}

      {page === 'report' && <><p className="ak-fine">{ff(a.precomputed, { date: PLANT.computed })}</p><section className="ak-panel"><div className="ak-panel-b pc"><FoundStage s={s} c={c} f={ff} /></div></section></>}
    </AppShell>
  );
}
