'use client';
// 공장 설비 모니터(시뮬레이션). 가공동의 오전 근무(08:00–12:00)를 재생하며, 측정·상태·배치 이벤트마다 SPARQL 규칙을 다시 실행한다.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ALIGN, classChain, clock, END, EQUIPMENT, evaluate, EVENTS, EX, eventUpdate, fromSI, INMA, kindLink, newStore, ONTO, ontoLabel, PROPS, RULES, SAREF, SI_UNIT, stamp, sym, toSI, UNITS,
  type FEvent, type FMatch,
} from '@/lib/factory';
import type { Store } from '@/lib/rdfrun';

type S = Record<string, string>;
type Status = 'new' | 'ack' | 'dismissed' | 'resolved';
type Alert = { id: number; key: string; m: FMatch; at: number; status: Status; doneAt?: number };
type Point = { t: number; v: number; unit: string };

const SPEEDS = [1, 4, 12];
const fmt = (v: number, d = 1) => (Math.abs(v) >= 1000 ? Math.round(v).toLocaleString('en') : v.toFixed(d));
const sig = (v: number) => (Math.abs(v) >= 1000 ? Math.round(v).toLocaleString('en') : Math.abs(v) >= 10 ? v.toFixed(1) : Math.abs(v) >= 1 ? v.toFixed(2) : v.toFixed(4));
const short = (iri: string) => iri.replace(SAREF, 'saref:').replace(INMA, 's4inma:').replace('http://qudt.org/vocab/unit/', 'unit:').replace('http://qudt.org/vocab/quantitykind/', 'quantitykind:').replace(EX, 'ex:');

export default function FactoryMonitor({ s, locale, sources = true }: { s: S; locale: string; sources?: boolean }) {
  const f = (k: string, v: Record<string, string | number>) => Object.entries(v).reduce((a, [x, y]) => a.replaceAll(`{${x}}`, String(y)), s[k] ?? k);
  const store = useRef<Store | null>(null);
  const alertsRef = useRef<Alert[]>([]);
  const nextId = useRef(1);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [t, setT] = useState(-1);
  const [applied, setApplied] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(4);
  const [alerts, setAlertsState] = useState<Alert[]>([]);
  const [enabled, setEnabled] = useState<Record<string, boolean>>(() => Object.fromEntries(RULES.map((r) => [r.id, true])));
  const [tab, setTab] = useState<'alerts' | 'equipment' | 'log' | 'rules' | 'sources'>('alerts');
  const [selAlert, setSelAlert] = useState<number | null>(null);
  const [selEquip, setSelEquip] = useState<string | null>(null);
  const [lastMs, setLastMs] = useState<number | null>(null);
  const [counts, setCounts] = useState({ ontology: 0, plant: 0, total: 0 });
  const setAlerts = (xs: Alert[]) => { alertsRef.current = xs; setAlertsState(xs); };

  const boot = useCallback(async () => {
    setReady(false); setPlaying(false);
    try {
      const r = await newStore();
      store.current = r.store;
      setCounts({ ontology: r.ontology, plant: r.plant, total: r.store.size });
      setT(-1); setApplied(0); setAlerts([]); setSelAlert(null); setSelEquip(null); setLastMs(null); nextId.current = 1;
      setReady(true);
    } catch { setFailed(true); }
  }, []);
  useEffect(() => { boot(); }, [boot]);

  // 규칙을 다시 실행해 경고를 맞춘다. 한계 초과 경고는 그래프에 경고 트리플로 남겨, 품질 보류 규칙이 그것을 읽게 한다(규칙 연쇄).
  const reconcile = useCallback((now: number, on: Record<string, boolean>) => {
    const st = store.current;
    if (!st) return;
    let xs = [...alertsRef.current];
    const apply = (rules: typeof RULES) => {
      const { matches, ms } = evaluate(st, rules.filter((r) => on[r.id]), now);
      const keys = new Set(matches.map((m) => m.key));
      const ids = new Set(rules.map((r) => r.id));
      xs = xs.map((a) => {
        if (!ids.has(a.m.rule) || (a.status !== 'new' && a.status !== 'ack') || keys.has(a.key)) return a;
        if (a.m.rule === 'limit') st.update(`PREFIX ex: <${EX}> INSERT DATA { ex:alert-${a.id} ex:to "${stamp(now)}"^^<http://www.w3.org/2001/XMLSchema#dateTime> . }`);
        return { ...a, status: 'resolved' as Status, doneAt: now };
      });
      for (const m of matches) if (!xs.some((a) => a.key === m.key && a.status !== 'resolved')) {
        const a: Alert = { id: nextId.current++, key: m.key, m, at: now, status: 'new' };
        if (m.rule === 'limit') st.update(`PREFIX ex: <${EX}> INSERT DATA { ex:alert-${a.id} a ex:LimitAlert ; ex:onEquipment ex:${m.eq} ; ex:aboutProperty ex:${m.prop} ; ex:from "${stamp(now)}"^^<http://www.w3.org/2001/XMLSchema#dateTime> . }`);
        xs.push(a);
      }
      return ms;
    };
    const ms = apply(RULES.filter((r) => !r.derived)) + apply(RULES.filter((r) => r.derived));
    setLastMs(ms);
    setCounts((c) => ({ ...c, total: st.size }));
    setAlerts(xs);
  }, []);

  const advance = useCallback((now: number) => {
    const st = store.current;
    if (!st) return;
    let i = applied;
    while (i < EVENTS.length && EVENTS[i].t <= now) { const u = eventUpdate(EVENTS[i]); if (u) st.update(u); i++; }
    setT(now);
    if (i !== applied) setApplied(i);
    reconcile(now, enabled);
  }, [applied, enabled, reconcile]);

  useEffect(() => {
    if (!playing || !ready) return;
    if (t >= END) { setPlaying(false); return; }
    const id = setTimeout(() => advance(t + 1), 240 / speed);
    return () => clearTimeout(id);
  }, [playing, ready, t, speed, advance]);

  const step = () => { const nxt = EVENTS.slice(applied).find((e) => e.kind !== 'measure') || EVENTS[applied]; advance(nxt ? Math.max(nxt.t, t + 1) : END); };
  const toggleRule = (id: string) => { const on = { ...enabled, [id]: !enabled[id] }; setEnabled(on); if (t >= 0) reconcile(t, on); };

  const seen = EVENTS.slice(0, applied);
  const series = useMemo(() => {
    const m = new Map<string, Point[]>();
    for (const e of seen) if (e.kind === 'measure') { const xs = m.get(e.prop) || []; xs.push({ t: e.t, v: e.value, unit: e.unit }); m.set(e.prop, xs); }
    return m;
  }, [applied]); // eslint-disable-line react-hooks/exhaustive-deps
  const stateOf = (eq: string) => { let st: string = 'StartState'; for (const e of seen) if (e.kind === 'state' && e.equip === eq) st = e.to; return st; };
  const batchesOf = (eq: string) => { const m = new Map<string, { start: number; end?: number }>(); for (const e of seen) { if (e.kind === 'batchStart' && e.equip === eq) m.set(e.batch, { start: e.t }); if (e.kind === 'batchEnd' && e.equip === eq) m.set(e.batch, { ...m.get(e.batch)!, end: e.t }); } return m; };

  const open = alerts.filter((a) => a.status === 'new' || a.status === 'ack');
  const ruleOf = (id: string) => RULES.find((r) => r.id === id)!;
  const rank = (a: Alert) => (a.status === 'new' ? 0 : a.status === 'ack' ? 1 : 2);
  const sorted = [...alerts].sort((a, b) => rank(a) - rank(b) || (ruleOf(a.m.rule).severity === 'high' ? 0 : 1) - (ruleOf(b.m.rule).severity === 'high' ? 0 : 1) || b.at - a.at);
  const setStatus = (id: number, st: Status) => setAlerts(alertsRef.current.map((a) => (a.id === id ? { ...a, status: st, doneAt: st === 'dismissed' ? Math.max(t, 0) : a.doneAt } : a)));
  const cur = alerts.find((a) => a.id === selAlert) || null;
  const propOf = (prop?: string) => PROPS.find((p) => `${p.equip}-${p.id}` === prop);
  const propName = (prop?: string) => { const p = propOf(prop); return p ? s[`prop_${p.id}`] : prop || ''; };
  const holds = open.filter((a) => a.m.rule === 'hold').length;
  const running = EQUIPMENT.filter((e) => stateOf(e.id) === 'StartState').length;
  const newCount = alerts.filter((a) => a.status === 'new').length;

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

  const EquipTile = ({ id }: { id: string }) => {
    const e = EQUIPMENT.find((x) => x.id === id)!;
    const st = stateOf(id);
    const ea = open.filter((a) => a.m.eq === id);
    return (
      <article className={`ms-tile${selEquip === id ? ' sel' : ''}`}>
        <header><button type="button" className="linklike" onClick={() => { setSelEquip(id); setSelAlert(null); }}><strong>{id}</strong></button> <span className="small muted">{s[`kind_${e.kind}`]}</span><span className={`ms-state ${st === 'StartState' ? 'on' : 'off'}`}>{st === 'StartState' ? s.running : s.stopped}</span>{ea.length > 0 && <span className={`ms-dot${ea.some((a) => ruleOf(a.m.rule).severity === 'high') ? ' high' : ''}`}>{ea.length}</span>}</header>
        {e.props.map((p) => {
          const pts = series.get(`${id}/${p.id}`) || [];
          const last = pts.at(-1);
          const ok = last && UNITS[last.unit].kinds.some((k) => UNITS[p.limitUnit].kinds.includes(k));
          const conv = last && ok ? fromSI(toSI(last.v, last.unit), p.limitUnit) : null;
          const over = conv != null && conv > p.limit;
          return (
            <div className="ms-prop" key={p.id}>
              <div className="ms-prop-head"><span className="small">{s[`prop_${p.id}`]}</span><span className="mono muted small">{p.sensor}</span></div>
              <div className="ms-prop-val">
                <span className={`mono ms-big${over ? ' over' : ''}`}>{last ? `${last.v} ${sym(last.unit)}` : '—'}</span>
                {last && !ok && <span className="ms-sev medium">{s.unitError}</span>}
                {last && ok && last.unit !== p.limitUnit && <span className="mono small muted">= {fmt(conv!)} {sym(p.limitUnit)}</span>}
              </div>
              <div className="ms-prop-foot"><Spark pts={pts} limit={p.limit} limitUnit={p.limitUnit} label={f('sparkLabel', { prop: s[`prop_${p.id}`], limit: `${p.limit} ${sym(p.limitUnit)}` })} /><span className="small muted">{f('limitIs', { limit: `${p.limit} ${sym(p.limitUnit)}` })}</span></div>
            </div>
          );
        })}
      </article>
    );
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
  const downloadNt = () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([ONTO.ntriples], { type: 'application/n-triples' })); a.download = 'factory-ontology-excerpt.nt'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); };

  if (failed) return <p className="notice warn">{s.loadError}</p>;
  const measured = seen.filter((e) => e.kind === 'measure').length;
  const notable = seen.filter((e) => e.kind !== 'measure');

  return (
    <div className="ms fm">
      <div className="ms-bar">
        <div className="ms-ward"><strong>{s.plant}</strong><span className="ms-sim">{s.badge}</span></div>
        <div className="ms-clock"><span className="small muted">{s.clockLabel}</span><span className="mono">{t < 0 ? '07:59' : clock(Math.min(t, END))}</span></div>
        <div className="ms-ctl">
          <button type="button" className="btn sm" disabled={!ready || t >= END} onClick={() => setPlaying((x) => !x)}>{playing ? s.pause : t < 0 ? s.start : s.play}</button>
          <button type="button" className="btn ghost sm" disabled={!ready || t >= END} onClick={() => { setPlaying(false); step(); }}>{s.step}</button>
          <span className="seg" role="group" aria-label={s.speed}>{SPEEDS.map((x) => <button key={x} type="button" aria-pressed={speed === x} onClick={() => setSpeed(x)}>{x}×</button>)}</span>
          <button type="button" className="btn ghost sm" disabled={!ready} onClick={boot}>{s.reset}</button>
        </div>
        <div className="ms-progress" aria-hidden="true"><span style={{ width: `${(Math.max(0, Math.min(t, END)) / END) * 100}%` }} /></div>
      </div>

      <dl className="ms-kpi">
        <div><dt>{s.kpiRunning}</dt><dd>{running}<small> / {EQUIPMENT.length}</small></dd></div>
        <div className={open.some((a) => ruleOf(a.m.rule).severity === 'high') ? 'hot' : undefined}><dt>{s.kpiOpen}</dt><dd>{open.length}</dd></div>
        <div className={holds ? 'hot' : undefined}><dt>{s.kpiHolds}</dt><dd>{holds}</dd></div>
        <div><dt>{s.kpiTriples}</dt><dd>{counts.total.toLocaleString(locale)}{lastMs != null && <small> · {f('kpiMs', { ms: lastMs.toFixed(1) })}</small>}</dd></div>
      </dl>

      <div className="ms-grid">
        <aside className="ms-patients" aria-label={s.equipment}>
          <h2>{s.equipment}</h2>
          <ul>
            {EQUIPMENT.map((e) => {
              const ea = open.filter((a) => a.m.eq === e.id);
              const st = stateOf(e.id);
              return (
                <li key={e.id}>
                  <button type="button" aria-pressed={selEquip === e.id && selAlert == null} onClick={() => { setSelEquip(e.id); setSelAlert(null); }}>
                    <span className={`ms-led ${t < 0 ? 'idle' : st === 'StartState' ? 'on' : 'off'}`} aria-hidden="true" />
                    <span className="ms-pid">{e.id}<span className="small muted">{s[`kind_${e.kind}`]}</span></span>
                    {ea.length > 0 && <span className={`ms-dot${ea.some((a) => ruleOf(a.m.rule).severity === 'high') ? ' high' : ''}`} aria-label={f('equipAlerts', { count: ea.length })}>{ea.length}</span>}
                  </button>
                </li>
              );
            })}
          </ul>
        </aside>

        <section className="ms-main">
          <div className="ms-tabs" role="tablist">
            {(['alerts', 'equipment', 'log', 'rules', 'sources'] as const).filter((k) => sources || k !== 'sources').map((k) => (
              <button key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => setTab(k)}>
                {s[`tab_${k}`]}{k === 'alerts' && newCount > 0 && <span className="ms-count">{newCount}</span>}{k === 'log' && <span className="ms-count dim">{notable.length}</span>}
              </button>
            ))}
          </div>

          {tab === 'alerts' && (sorted.length === 0 ? (
            <div className="ms-empty">
              <p>{ready ? (t < 0 ? f('brief', { equipment: EQUIPMENT.length, sensors: PROPS.length, rules: RULES.length, triples: counts.ontology }) : s.noAlertsYet) : s.loading}</p>
              {ready && t < 0 && <button type="button" className="btn" onClick={() => setPlaying(true)}>{s.start}</button>}
            </div>
          ) : (
            <table className="ms-table">
              <thead><tr><th>{s.colSeverity}</th><th>{s.colAlert}</th><th>{s.colStatus}</th><th><span className="sr">{s.colActions}</span></th></tr></thead>
              <tbody>
                {sorted.map((a) => {
                  const r = ruleOf(a.m.rule);
                  const closed = a.status === 'resolved' || a.status === 'dismissed';
                  return (
                    <tr key={a.id} className={`${closed ? 'closed' : ''}${selAlert === a.id ? ' sel' : ''}${a.status === 'new' ? ' fresh' : ''}`} onClick={() => { setSelAlert(a.id); setSelEquip(a.m.eq); }}>
                      <td><span className={`ms-sev ${r.severity}`}>{s[`sev_${r.severity}`]}</span></td>
                      <td className="ms-what"><strong>{s[`rule_${r.id}`]}</strong><span className="small muted"><span className="mono">{clock(a.at)}</span> · {alertTitle(a)}</span></td>
                      <td><span className={`ms-st ${a.status}`}>{s[`st_${a.status}`]}</span>{a.doneAt != null && closed && <span className="mono muted small"> {clock(a.doneAt)}</span>}</td>
                      <td className="ms-act" onClick={(e) => e.stopPropagation()}>
                        {a.status === 'new' && <button type="button" className="btn ghost sm" onClick={() => setStatus(a.id, 'ack')}>{s.ack}</button>}
                        {(a.status === 'new' || a.status === 'ack') && <button type="button" className="btn ghost sm" onClick={() => setStatus(a.id, 'dismissed')}>{r.id === 'hold' ? s.release : s.dismiss}</button>}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          ))}

          {tab === 'equipment' && <div className="ms-tiles">{EQUIPMENT.map((e) => <EquipTile key={e.id} id={e.id} />)}</div>}

          {tab === 'log' && (notable.length === 0 ? <p className="ms-empty">{s.noEvents}</p> : (
            <>
              <p className="small muted ms-logsum">{f('measured', { count: measured })}</p>
              <ol className="ms-log">{[...notable].reverse().map((e, i) => <li key={i}><span className="mono muted">{clock(e.t)}</span><span className="mono">{'equip' in e ? e.equip : ''}</span><span className={`ms-kind ${e.kind}`}>{eventText(e)}</span></li>)}</ol>
            </>
          ))}

          {tab === 'rules' && (
            <ul className="ms-rules">
              {RULES.map((r) => (
                <li key={r.id}>
                  <div className="ms-rule-head">
                    <label className="ms-switch"><input type="checkbox" checked={enabled[r.id]} onChange={() => toggleRule(r.id)} /><span>{s[`rule_${r.id}`]}</span></label>
                    <span className={`ms-sev ${r.severity}`}>{s[`sev_${r.severity}`]}</span>
                  </div>
                  <p className="small">{s[`rule_${r.id}_desc`]}</p>
                  <p className="small ms-ruleterms">{s.ruleUses} {r.uses.map((u, i) => <span key={u}>{i > 0 && ' · '}<Iri iri={u} /></span>)}</p>
                  <details><summary className="small">{s.showSparql}</summary><pre lang="en"><code>{r.sparql}</code></pre></details>
                </li>
              ))}
              <li className="small muted">{s.rulesNote}</li>
            </ul>
          )}

          {tab === 'sources' && (
            <div className="ms-sources small">
              <p>{f('sourcesLede', { count: ONTO.sources.reduce((n, x) => n + x.triples, 0), date: ONTO.retrieved })}</p>
              <table className="ms-src-table">
                <thead><tr><th>{s.srcName}</th><th>{s.srcVersion}</th><th>{s.srcTriples}</th><th>SHA-256</th></tr></thead>
                <tbody>{ONTO.sources.map((x) => <tr key={x.id}><td><a href={`/${locale}/ontologies/${x.hub}`}>{x.name}</a><br /><a className="mono muted" href={x.url} target="_blank" rel="noopener noreferrer">{x.url}</a></td><td className="mono">{x.version || '—'}</td><td className="mono">{x.triples.toLocaleString(locale)} / {x.fileTriples.toLocaleString(locale)}</td><td className="mono muted" title={x.sha256}>{x.sha256.slice(0, 12)}…</td></tr>)}</tbody>
              </table>
              <p>{s.sourcesHow}</p>
              <p><button type="button" className="btn ghost sm" onClick={downloadNt}>{s.downloadNt}</button></p>
              <h3>{s.ownTitle}</h3>
              <p className="muted">{s.ownNote}</p>
              <ul className="mono">
                <li>ex:Vibration rdfs:subClassOf saref:Property</li>
                {Object.values(ALIGN).map((a) => <li key={a.cls}>{short(a.cls)} ex:quantityKind {short(a.qk)}</li>)}
                <li>ex:bound, ex:start, ex:end, ex:locatedIn, ex:LimitAlert, ex:onEquipment, ex:from, ex:to</li>
              </ul>
              <p className="muted">{f('plantCount', { count: counts.plant })}</p>
            </div>
          )}
        </section>

        <aside className="ms-detail" aria-live="polite">
          {cur ? (
            <>
              <div className="ms-detail-head">
                <span className={`ms-sev ${ruleOf(cur.m.rule).severity}`}>{s[`sev_${ruleOf(cur.m.rule).severity}`]}</span>
                <h3>{s[`rule_${cur.m.rule}`]}</h3>
                <p className="small muted">{alertTitle(cur)} · {f('raised', { time: clock(cur.at) })}</p>
              </div>
              <p className="small">{s[`rule_${cur.m.rule}_desc`]}</p>
              <h4>{s.why}</h4>
              <Evidence a={cur} />
              <hr />
              <EquipTile id={cur.m.eq} />
            </>
          ) : selEquip ? <EquipTile id={selEquip} /> : <p className="small muted">{s.pickHint}</p>}
        </aside>
      </div>
      <p className="ms-disclaimer small">{s.disclaimer}</p>
    </div>
  );
}

// 설비 타일의 작은 추이선: 한계 단위로 바꾼 값, 회색 점선은 한계.
function Spark({ pts, limit, limitUnit, label }: { pts: Point[]; limit: number; limitUnit: string; label: string }) {
  const [hover, setHover] = useState<number | null>(null);
  const W = 150, H = 40;
  // 단위가 한계 단위와 같은 양을 재는 측정만 그린다(설정 오류로 단위가 바뀐 값은 뺀다).
  const xs = pts.filter((x) => UNITS[x.unit]?.kinds.some((k) => UNITS[limitUnit].kinds.includes(k))).map((x) => ({ t: x.t, v: fromSI(toSI(x.v, x.unit), limitUnit) }));
  if (xs.length < 2) return <svg width={W} height={H} aria-hidden="true" />;
  const lo = Math.min(...xs.map((x) => x.v), limit * 0.6), hi = Math.max(...xs.map((x) => x.v), limit) * 1.04;
  const X = (tt: number) => (tt / END) * (W - 4) + 2, Y = (v: number) => H - 3 - ((v - lo) / (hi - lo || 1)) * (H - 6);
  const d = xs.map((x, i) => `${i ? 'L' : 'M'}${X(x.t).toFixed(1)} ${Y(x.v).toFixed(1)}`).join('');
  const h = hover != null ? xs[hover] : null;
  return (
    <span className="ms-spark">
      <svg width={W} height={H} role="img" aria-label={label} onPointerMove={(e) => { const r = (e.currentTarget as SVGSVGElement).getBoundingClientRect(); const tt = ((e.clientX - r.left - 2) / (W - 4)) * END; let bi = 0; xs.forEach((x, i) => { if (Math.abs(x.t - tt) < Math.abs(xs[bi].t - tt)) bi = i; }); setHover(bi); }} onPointerLeave={() => setHover(null)}>
        <line x1={0} x2={W} y1={Y(limit)} y2={Y(limit)} stroke="var(--fg-3)" strokeDasharray="3 3" strokeWidth={1} />
        <path d={d} fill="none" stroke="var(--fg)" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
        {h && <><line x1={X(h.t)} x2={X(h.t)} y1={0} y2={H} stroke="var(--border-2)" /><circle cx={X(h.t)} cy={Y(h.v)} r={3} fill="var(--bg)" stroke="var(--fg)" strokeWidth={1.5} /></>}
      </svg>
      {h && <span className="ms-tip mono">{clock(h.t)} · {fmt(h.v)} {sym(limitUnit)}</span>}
    </span>
  );
}
