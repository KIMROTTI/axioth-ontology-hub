'use client';
// 투약 안전 모니터(시뮬레이션) 화면. 가상 병동의 오전 근무(08:00–12:00)를 재생하며, 이벤트마다 SPARQL 규칙을 다시 실행해 경고를 띄운다.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { clock, END, evaluate, EVENTS, EX, eventUpdate, label, newStore, OBO, PATIENTS, pathUp, rolePath, RULES, SOURCE, TERMS, type Match, type SimEvent } from '@/lib/medsafety';
import type { Store } from '@/lib/rdfrun';

type S = Record<string, string>;
type Status = 'new' | 'ack' | 'dismissed' | 'resolved';
type Alert = { id: number; key: string; m: Match; at: number; status: Status; doneAt?: number };
type Order = { id: string; patient: string; drug: string; dose: string; at: number; stoppedAt?: number };

const SPEEDS = [1, 4, 12];
const ONTO_SLUG: Record<string, string> = { hp: 'hp', mondo: 'mondo', chebi: 'chebi' };
const short = (iri: string) => iri.startsWith(OBO) ? iri.slice(OBO.length).replace('_', ':') : iri;
const olsUrl = (iri: string) => { const o = TERMS[iri]?.ontology; return o ? `https://www.ebi.ac.uk/ols4/ontologies/${o}/classes/${encodeURIComponent(encodeURIComponent(iri))}` : iri; };

export default function MedSafety({ s, locale }: { s: S; locale: string }) {
  const f = (k: string, v: Record<string, string | number>) => Object.entries(v).reduce((a, [x, y]) => a.replaceAll(`{${x}}`, String(y)), s[k] ?? k);
  const store = useRef<Store | null>(null);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [t, setT] = useState(-1);
  const [applied, setApplied] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(4);
  const [alerts, setAlerts] = useState<Alert[]>([]);
  const [enabled, setEnabled] = useState<Record<string, boolean>>(() => Object.fromEntries(RULES.map((r) => [r.id, true])));
  const [tab, setTab] = useState<'alerts' | 'log' | 'rules' | 'sources'>('alerts');
  const [selAlert, setSelAlert] = useState<number | null>(null);
  const [selPatient, setSelPatient] = useState<string | null>(null);
  const [lastMs, setLastMs] = useState<number | null>(null);
  const [triples, setTriples] = useState(0);
  const nextId = useRef(1);

  const boot = useCallback(async () => {
    setReady(false); setPlaying(false);
    try {
      store.current = await newStore();
      setTriples(store.current.size);
      setT(-1); setApplied(0); setAlerts([]); setSelAlert(null); setSelPatient(null); setLastMs(null); nextId.current = 1;
      setReady(true);
    } catch { setFailed(true); }
  }, []);
  useEffect(() => { boot(); }, [boot]);

  // 규칙을 다시 실행하고 경고 목록을 맞춘다: 새로 맞은 것은 띄우고, 더 이상 맞지 않는 것은 자동 해소한다.
  const reconcile = useCallback((now: number, on: Record<string, boolean>) => {
    if (!store.current) return;
    const { matches, ms } = evaluate(store.current, RULES.filter((r) => on[r.id]));
    setLastMs(ms);
    setTriples(store.current.size);
    const keys = new Set(matches.map((m) => m.key));
    setAlerts((prev) => {
      const next = prev.map((a) => ((a.status === 'new' || a.status === 'ack') && !keys.has(a.key) ? { ...a, status: 'resolved' as Status, doneAt: now } : a));
      for (const m of matches) if (!next.some((a) => a.key === m.key && a.status !== 'resolved')) next.push({ id: nextId.current++, key: m.key, m, at: now, status: 'new' });
      return next;
    });
  }, []);

  // 시각을 now까지 옮기며 그 사이의 이벤트를 저장소에 넣는다.
  const advance = useCallback((now: number) => {
    if (!store.current) return;
    let i = applied;
    while (i < EVENTS.length && EVENTS[i].t <= now) { store.current.update(eventUpdate(EVENTS[i])); i++; }
    setT(now);
    if (i !== applied) { setApplied(i); reconcile(now, enabled); }
  }, [applied, enabled, reconcile]);

  useEffect(() => {
    if (!playing || !ready) return;
    if (t >= END) { setPlaying(false); return; }
    const id = setTimeout(() => advance(t + 1), 240 / speed);
    return () => clearTimeout(id);
  }, [playing, ready, t, speed, advance]);

  const step = () => { const nxt = EVENTS[applied]; advance(nxt ? nxt.t : END); };
  const toggleRule = (id: string) => { const on = { ...enabled, [id]: !enabled[id] }; setEnabled(on); if (applied) reconcile(Math.max(t, 0), on); };

  // 화면용 상태: 지금까지 들어온 이벤트에서 처방·소견을 다시 만든다.
  const seen = EVENTS.slice(0, applied);
  const orders = useMemo(() => {
    const m = new Map<string, Order>();
    for (const e of seen) {
      if (e.kind === 'order') m.set(e.order, { id: e.order, patient: e.patient, drug: OBO + e.term, dose: e.dose, at: e.t });
      if (e.kind === 'stop') { const o = m.get(e.order); if (o) m.set(e.order, { ...o, stoppedAt: e.t }); }
    }
    return m;
  }, [applied]); // eslint-disable-line react-hooks/exhaustive-deps
  const admitted = PATIENTS.filter((p) => seen.some((e) => e.kind === 'admit' && e.patient === p.id));
  const open = alerts.filter((a) => a.status === 'new' || a.status === 'ack');
  const ruleOf = (id: string) => RULES.find((r) => r.id === id)!;
  const sorted = [...alerts].sort((a, b) => rank(a) - rank(b) || (ruleOf(a.m.rule).severity === 'high' ? 0 : 1) - (ruleOf(b.m.rule).severity === 'high' ? 0 : 1) || b.at - a.at);
  const setStatus = (id: number, st: Status) => setAlerts((xs) => xs.map((a) => (a.id === id ? { ...a, status: st, doneAt: st === 'dismissed' ? Math.max(t, 0) : a.doneAt } : a)));
  const cur = alerts.find((a) => a.id === selAlert) || null;
  const evTime = (patient: string, term: string) => seen.find((e) => (e.kind === 'finding' || e.kind === 'dx') && e.patient === patient && OBO + e.term === term)?.t;

  const eventText = (e: SimEvent) => {
    switch (e.kind) {
      case 'admit': return s.kind_admit;
      case 'dx': return `${s.kind_dx} · ${label(OBO + e.term)}`;
      case 'finding': return `${s.kind_finding} · ${label(OBO + e.term)}`;
      case 'order': return `${s.kind_order} · ${label(OBO + e.term)} ${e.dose}`;
      case 'stop': { const o = orders.get(e.order); return `${s.kind_stop} · ${o ? label(o.drug) : e.order}`; }
    }
  };
  const Term = ({ iri }: { iri: string }) => (
    <a href={olsUrl(iri)} target="_blank" rel="noopener noreferrer" className="ms-term" lang="en" title={TERMS[iri]?.definition || undefined}>{label(iri)} <span className="mono">{short(iri)}</span></a>
  );
  const Chain = ({ path, rel }: { path: string[]; rel?: string }) => (
    <span className="ms-chain">{path.map((x, i) => <span key={x}>{i > 0 && <span className="ms-op" aria-hidden="true">{i === 1 && rel ? rel : '⊑'}</span>}<Term iri={x} /></span>)}</span>
  );

  // 경고의 근거: 데이터에 적힌 사실과 온톨로지에서 따라간 경로를 차례로 보여 준다.
  const Evidence = ({ a }: { a: Alert }) => {
    const r = ruleOf(a.m.rule);
    const o = orders.get(a.m.order), o2 = a.m.order2 ? orders.get(a.m.order2) : undefined;
    const rp = rolePath(a.m.drug, OBO + r.role), rp2 = a.m.drug2 ? rolePath(a.m.drug2, OBO + r.role) : null;
    const target = a.m.fc ? r.target!.map((x) => OBO + x).map((x) => pathUp(a.m.fc!, x)).filter(Boolean).sort((x, y) => x!.length - y!.length)[0] : null;
    const onto = (iri: string) => (TERMS[iri]?.ontology || '').toUpperCase();
    const turtle = [
      `ex:order/${a.m.order} ex:for ex:patient/${a.m.patient} ; ex:drug obo:${short(a.m.drug).replace(':', '_')} ; ex:status "active" .`,
      ...(rp ? [`obo:${short(a.m.drug).replace(':', '_')} rdfs:subClassOf [ owl:onProperty obo:RO_0000087 ; owl:someValuesFrom obo:${short(rp[0]).replace(':', '_')} ] .`, ...rp.slice(1).map((x, i) => `obo:${short(rp[i]).replace(':', '_')} rdfs:subClassOf obo:${short(x).replace(':', '_')} .`)] : []),
      ...(a.m.order2 ? [`ex:order/${a.m.order2} ex:for ex:patient/${a.m.patient} ; ex:drug obo:${short(a.m.drug2!).replace(':', '_')} ; ex:status "active" .`] : []),
      ...(a.m.fc ? [`ex:${a.m.finding!.replace(EX, '')} a obo:${short(a.m.fc).replace(':', '_')} ; ex:of ex:patient/${a.m.patient} .`] : []),
      ...(target ? target.slice(1).map((x, i) => `obo:${short(target[i]).replace(':', '_')} rdfs:subClassOf obo:${short(x).replace(':', '_')} .`) : []),
    ];
    return (
      <div className="ms-evidence">
        <ol>
          <li><span className="ms-src">{s.srcData}</span>{f('evOrder', { patient: a.m.patient, order: a.m.order })} <Term iri={a.m.drug} /> {o?.dose}</li>
          {rp && <li><span className="ms-src">ChEBI</span><Chain path={[a.m.drug, ...rp]} rel="has role" /></li>}
          {a.m.order2 && <li><span className="ms-src">{s.srcData}</span>{f('evOrder', { patient: a.m.patient, order: a.m.order2 })} <Term iri={a.m.drug2!} /> {o2?.dose}</li>}
          {rp2 && <li><span className="ms-src">ChEBI</span><Chain path={[a.m.drug2!, ...rp2]} rel="has role" /></li>}
          {a.m.fc && <li><span className="ms-src">{s.srcData}</span>{f(a.m.finding!.includes('/dx/') ? 'evDx' : 'evFinding', { patient: a.m.patient, time: clock(evTime(a.m.patient, a.m.fc) ?? 0) })} <Term iri={a.m.fc} /></li>}
          {target && target.length > 1 && <li><span className="ms-src">{onto(a.m.fc!)}</span><Chain path={target} /></li>}
          <li className="ms-hit"><span className="ms-src">{s.srcRule}</span>{s[`rule.${r.id}.name`]}</li>
        </ol>
        <details className="ms-ttl"><summary>{s.showTriples}</summary><pre lang="en"><code>{turtle.join('\n')}</code></pre></details>
      </div>
    );
  };

  const PatientChart = ({ id }: { id: string }) => {
    const p = PATIENTS.find((x) => x.id === id)!;
    const items = seen.filter((e) => e.patient === id);
    const os = [...orders.values()].filter((o) => o.patient === id);
    return (
      <div className="ms-chart">
        <h3>{p.id} <span className="muted small">{f('bedAge', { bed: p.bed, age: p.age, sex: s[`sex${p.sex}`] })}</span></h3>
        {(['dx', 'finding'] as const).map((k) => {
          const xs = items.filter((e) => e.kind === k) as Extract<SimEvent, { term: string }>[];
          return xs.length ? <div key={k}><h4>{k === 'dx' ? s.diagnoses : s.findings}</h4><ul>{xs.map((e, i) => <li key={i}><span className="mono muted">{clock(e.t)}</span> <Term iri={OBO + e.term} /></li>)}</ul></div> : null;
        })}
        {os.length > 0 && <div><h4>{s.orders}</h4><ul>{os.map((o) => <li key={o.id} className={o.stoppedAt != null ? 'stopped' : undefined}><span className="mono muted">{o.id}</span> <Term iri={o.drug} /> {o.dose}{o.stoppedAt != null && <span className="muted small"> · {f('stoppedAt', { time: clock(o.stoppedAt) })}</span>}</li>)}</ul></div>}
      </div>
    );
  };

  if (failed) return <p className="notice warn">{s.loadError}</p>;
  const newCount = alerts.filter((a) => a.status === 'new').length;
  const highOpen = open.filter((a) => ruleOf(a.m.rule).severity === 'high').length;
  const activeOrders = [...orders.values()].filter((o) => o.stoppedAt == null).length;

  return (
    <div className="ms">
      <div className="ms-bar">
        <div className="ms-ward">
          <strong>{s.ward}</strong>
          <span className="ms-sim">{s.badge}</span>
        </div>
        <div className="ms-clock" aria-live="off"><span className="small muted">{s.clockLabel}</span><span className="mono">{t < 0 ? '07:59' : clock(Math.min(t, END))}</span></div>
        <div className="ms-ctl">
          <button type="button" className="btn sm" disabled={!ready || t >= END} onClick={() => setPlaying((x) => !x)}>{playing ? s.pause : t < 0 ? s.start : s.play}</button>
          <button type="button" className="btn ghost sm" disabled={!ready || t >= END} onClick={() => { setPlaying(false); step(); }}>{s.step}</button>
          <span className="seg" role="group" aria-label={s.speed}>{SPEEDS.map((x) => <button key={x} type="button" aria-pressed={speed === x} onClick={() => setSpeed(x)}>{x}×</button>)}</span>
          <button type="button" className="btn ghost sm" disabled={!ready} onClick={boot}>{s.reset}</button>
        </div>
        <div className="ms-progress" aria-hidden="true"><span style={{ width: `${(Math.max(0, Math.min(t, END)) / END) * 100}%` }} /></div>
      </div>

      <dl className="ms-kpi">
        <div><dt>{s.kpiPatients}</dt><dd>{admitted.length}</dd></div>
        <div><dt>{s.kpiOrders}</dt><dd>{activeOrders}</dd></div>
        <div className={highOpen ? 'hot' : undefined}><dt>{s.kpiOpen}</dt><dd>{open.length}{highOpen > 0 && <small> · {f('kpiHigh', { count: highOpen })}</small>}</dd></div>
        <div><dt>{s.kpiTriples}</dt><dd>{triples.toLocaleString(locale)}{lastMs != null && <small> · {f('kpiMs', { ms: lastMs.toFixed(1) })}</small>}</dd></div>
      </dl>

      <div className="ms-grid">
        <aside className="ms-patients" aria-label={s.patients}>
          <h2>{s.patients}</h2>
          {!admitted.length && <p className="small muted">{s.noPatients}</p>}
          <ul>
            {admitted.map((p) => {
              const pa = open.filter((a) => a.m.patient === p.id);
              const hi = pa.some((a) => ruleOf(a.m.rule).severity === 'high');
              const meds = [...orders.values()].filter((o) => o.patient === p.id && o.stoppedAt == null).length;
              return (
                <li key={p.id}>
                  <button type="button" aria-pressed={selPatient === p.id && selAlert == null} onClick={() => { setSelPatient(p.id); setSelAlert(null); }}>
                    <span className="ms-bed mono">{p.bed}</span>
                    <span className="ms-pid">{p.id}<span className="small muted">{f('ageSex', { age: p.age, sex: s[`sex${p.sex}`] })} · {f('meds', { count: meds })}</span></span>
                    {pa.length > 0 && <span className={`ms-dot${hi ? ' high' : ''}`} aria-label={f('patientAlerts', { count: pa.length })}>{pa.length}</span>}
                  </button>
                </li>
              );
            })}
          </ul>
        </aside>

        <section className="ms-main">
          <div className="ms-tabs" role="tablist">
            {(['alerts', 'log', 'rules', 'sources'] as const).map((k) => (
              <button key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => setTab(k)}>
                {s[`tab_${k}`]}{k === 'alerts' && newCount > 0 && <span className="ms-count">{newCount}</span>}{k === 'log' && <span className="ms-count dim">{applied}</span>}
              </button>
            ))}
          </div>

          {tab === 'alerts' && (
            sorted.length === 0 ? (
              <div className="ms-empty">
                <p>{ready ? (t < 0 ? f('brief', { patients: PATIENTS.length, rules: RULES.filter((r) => enabled[r.id]).length, terms: Object.keys(TERMS).length }) : s.noAlertsYet) : s.loading}</p>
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
                      <tr key={a.id} className={`${closed ? 'closed' : ''}${selAlert === a.id ? ' sel' : ''}${a.status === 'new' ? ' fresh' : ''}`} onClick={() => { setSelAlert(a.id); setSelPatient(a.m.patient); }}>
                        <td><span className={`ms-sev ${r.severity}`}>{s[`sev_${r.severity}`]}</span></td>
                        <td className="ms-what"><strong>{s[`rule.${r.id}.name`]}</strong><span className="small muted"><span className="mono">{clock(a.at)}</span> · <span className="mono">{a.m.patient}</span> · <span lang="en">{label(a.m.drug)}{a.m.drug2 && ` + ${label(a.m.drug2)}`}</span></span></td>
                        <td><span className={`ms-st ${a.status}`}>{s[`st_${a.status}`]}</span>{a.doneAt != null && closed && <span className="mono muted small"> {clock(a.doneAt)}</span>}</td>
                        <td className="ms-act" onClick={(e) => e.stopPropagation()}>
                          {a.status === 'new' && <button type="button" className="btn ghost sm" onClick={() => setStatus(a.id, 'ack')}>{s.ack}</button>}
                          {(a.status === 'new' || a.status === 'ack') && <button type="button" className="btn ghost sm" onClick={() => setStatus(a.id, 'dismissed')}>{s.dismiss}</button>}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )
          )}

          {tab === 'log' && (
            applied === 0 ? <p className="ms-empty">{s.noEvents}</p> : (
              <ol className="ms-log">
                {[...seen].reverse().map((e, i) => <li key={i}><span className="mono muted">{clock(e.t)}</span><span className="mono">{e.patient}</span><span className={`ms-kind ${e.kind}`}>{eventText(e)}</span></li>)}
              </ol>
            )
          )}

          {tab === 'rules' && (
            <ul className="ms-rules">
              {RULES.map((r) => (
                <li key={r.id}>
                  <div className="ms-rule-head">
                    <label className="ms-switch"><input type="checkbox" checked={enabled[r.id]} onChange={() => toggleRule(r.id)} /><span>{s[`rule.${r.id}.name`]}</span></label>
                    <span className={`ms-sev ${r.severity}`}>{s[`sev_${r.severity}`]}</span>
                  </div>
                  <p className="small">{s[`rule.${r.id}.desc`]}</p>
                  <p className="small ms-ruleterms">{s.ruleUses} <Term iri={OBO + r.role} />{r.target?.map((x) => <span key={x}> · <Term iri={OBO + x} /></span>)}</p>
                  <details><summary className="small">{s.showSparql}</summary><pre lang="en"><code>{r.sparql}</code></pre></details>
                </li>
              ))}
              <li className="small muted">{s.rulesNote}</li>
            </ul>
          )}

          {tab === 'sources' && (
            <div className="ms-sources small">
              <p>{f('sourcesLede', { count: Object.keys(TERMS).length, date: SOURCE.retrieved })}</p>
              <ul>
                {(['hp', 'mondo', 'chebi'] as const).map((o) => (
                  <li key={o}><a href={`/${locale}/ontologies/${ONTO_SLUG[o]}`}>{s[`onto_${o}`]}</a> <span className="mono muted">{SOURCE.versions[o]}</span> · {f('termCount', { count: Object.values(TERMS).filter((x) => x.ontology === o).length })}</li>
                ))}
              </ul>
              <p>{s.sourcesHow}</p>
              <p className="muted">{s.sourcesNote}</p>
            </div>
          )}
        </section>

        <aside className="ms-detail" aria-live="polite">
          {cur ? (
            <>
              <div className="ms-detail-head">
                <span className={`ms-sev ${ruleOf(cur.m.rule).severity}`}>{s[`sev_${ruleOf(cur.m.rule).severity}`]}</span>
                <h3>{s[`rule.${cur.m.rule}.name`]}</h3>
                <p className="small muted">{f('raised', { patient: cur.m.patient, time: clock(cur.at) })}</p>
              </div>
              <p className="small">{s[`rule.${cur.m.rule}.desc`]}</p>
              <h4>{s.why}</h4>
              <Evidence a={cur} />
              <hr />
              <PatientChart id={cur.m.patient} />
            </>
          ) : selPatient ? <PatientChart id={selPatient} /> : <p className="small muted">{s.pickHint}</p>}
        </aside>
      </div>
      <p className="ms-disclaimer small">{s.disclaimer}</p>
    </div>
  );

  function rank(a: Alert) { return a.status === 'new' ? 0 : a.status === 'ack' ? 1 : 2; }
}
