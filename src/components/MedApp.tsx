'use client';
// 투약 안전 모니터: 가상 병동의 오전 근무를 재생하는 약물 감시 화면(병동 현황, 환자 차트, 경고 작업 목록).
// 경고가 울린 구간은 빌드할 때 SPARQL로 돌려 둔 결과(content/sim/med-results.json)를 읽는다. 브라우저는 시각만 움직인다.
import { useEffect, useMemo, useState } from 'react';
import AppShell, { type NavGroup } from './AppShell';
import { useHashPage } from './CaseModal';
import results from '../../content/sim/med-results.json';
import { clock, END, EVENTS, EX, label, OBO, pathUp, PATIENTS, rolePath, RULES, SOURCE, TERMS, type Match, type SimEvent } from '@/lib/medsafety';

type S = Record<string, string>;
type Status = 'new' | 'ack' | 'dismissed' | 'resolved';
type Alert = { id: number; key: string; m: Match; at: number; status: Status; doneAt?: number };
type Order = { id: string; patient: string; drug: string; dose: string; at: number; stoppedAt?: number };
const R = results as unknown as { computed: string; ontologyTriples: number; triples: number; spans: { id: number; rule: string; key: string; m: Match; from: number; to: number | null }[] };
const NAV = ['board', 'chart', 'worklist', 'log', 'rules', 'terms'] as const;
const SPEEDS = [1, 4, 12];
const START = 205;
const ONTO_SLUG: Record<string, string> = { hp: 'hp', mondo: 'mondo', chebi: 'chebi' };
const short = (iri: string) => (iri.startsWith(OBO) ? iri.slice(OBO.length).replace('_', ':') : iri);
const olsUrl = (iri: string) => { const o = TERMS[iri]?.ontology; return o ? `https://www.ebi.ac.uk/ols4/ontologies/${o}/classes/${encodeURIComponent(encodeURIComponent(iri))}` : iri; };

export default function MedApp({ s, a, locale }: { s: S; a: S; locale: string }) {
  const f = (k: string, v: Record<string, string | number>) => Object.entries(v).reduce((x, [key, y]) => x.replaceAll(`{${key}}`, String(y)), s[k] ?? k);
  const ff = (text: string, v: Record<string, string | number>) => Object.entries(v).reduce((x, [k, y]) => x.replaceAll(`{${k}}`, String(y)), text ?? '');
  const [page] = useHashPage(NAV);
  const go = (p: (typeof NAV)[number]) => { location.hash = `/${p}`; };
  // 근무 중간(11:25)에서 연다: 환자 여섯이 다 입원했고 경고 다섯이 울려 셋이 열려 있다. '처음부터'로 08:00부터 다시 재생한다.
  const [t, setT] = useState(START);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(4);
  const [marks, setMarks] = useState<Record<number, 'ack' | 'dismissed'>>({});
  const [selAlert, setSelAlert] = useState<number | null>(null);
  const [selPatient, setSelPatient] = useState('A-704');

  useEffect(() => {
    if (!playing) return;
    if (t >= END) { setPlaying(false); return; }
    const id = setTimeout(() => setT((x) => x + 1), 240 / speed);
    return () => clearTimeout(id);
  }, [playing, t, speed]);
  const step = () => { const nxt = EVENTS.find((e) => e.t > t); setPlaying(false); setT(nxt ? nxt.t : END); };
  const reset = () => { setPlaying(false); setT(-1); setMarks({}); setSelAlert(null); };

  const now = Math.max(0, Math.min(t, END));
  const seen = useMemo(() => EVENTS.filter((e) => e.t <= t), [t]);
  const orders = useMemo(() => {
    const m = new Map<string, Order>();
    for (const e of seen) {
      if (e.kind === 'order') m.set(e.order, { id: e.order, patient: e.patient, drug: OBO + e.term, dose: e.dose, at: e.t });
      if (e.kind === 'stop') { const o = m.get(e.order); if (o) m.set(e.order, { ...o, stoppedAt: e.t }); }
    }
    return m;
  }, [seen]);
  const alerts: Alert[] = useMemo(() => R.spans.filter((x) => t >= 0 && x.from <= t).map((x) => {
    const over = x.to != null && t >= x.to;
    return { id: x.id, key: x.key, m: x.m, at: x.from, status: marks[x.id] === 'dismissed' ? 'dismissed' : over ? 'resolved' : marks[x.id] === 'ack' ? 'ack' : 'new', doneAt: over ? x.to! : undefined };
  }), [t, marks]);
  const admitted = (id: string) => seen.some((e) => e.kind === 'admit' && e.patient === id);
  const open = alerts.filter((x) => x.status === 'new' || x.status === 'ack');
  const ruleOf = (id: string) => RULES.find((r) => r.id === id)!;
  const rank = (x: Alert) => (x.status === 'new' ? 0 : x.status === 'ack' ? 1 : 2);
  const sorted = [...alerts].sort((x, y) => rank(x) - rank(y) || (ruleOf(x.m.rule).severity === 'high' ? 0 : 1) - (ruleOf(y.m.rule).severity === 'high' ? 0 : 1) || y.at - x.at);
  const cur = alerts.find((x) => x.id === selAlert) || null;
  const evTime = (patient: string, term: string) => seen.find((e) => (e.kind === 'finding' || e.kind === 'dx') && e.patient === patient && OBO + e.term === term)?.t;
  const worst = (id: string) => { const xs = open.filter((x) => x.m.patient === id); return xs.some((x) => ruleOf(x.m.rule).severity === 'high') ? 'high' : xs.length ? 'medium' : ''; };
  const openAlert = (x: Alert) => { setSelAlert(x.id); setSelPatient(x.m.patient); go('worklist'); };
  const openChart = (id: string) => { setSelPatient(id); go('chart'); };
  const eventsOf = (id: string, kind: 'dx' | 'finding') => seen.filter((e): e is Extract<SimEvent, { term: string; kind: 'dx' | 'finding' }> => e.patient === id && e.kind === kind);

  const Term = ({ iri }: { iri: string }) => (
    <a href={olsUrl(iri)} target="_blank" rel="noopener noreferrer" className="ms-term" lang="en" title={TERMS[iri]?.definition || undefined}>{label(iri)} <span className="mono">{short(iri)}</span></a>
  );
  const Chain = ({ path, rel }: { path: string[]; rel?: string }) => (
    <span className="ms-chain">{path.map((x, i) => <span key={x}>{i > 0 && <span className="ms-op" aria-hidden="true">{i === 1 && rel ? rel : '⊑'}</span>}<Term iri={x} /></span>)}</span>
  );

  // 경고 한 줄 요약에 붙이는 근거: 약은 ChEBI 역할로, 소견은 HPO·MONDO 상위 클래스로 어디까지 올라가 규칙에 닿았는지.
  const whyLine = (x: Alert) => {
    const r = ruleOf(x.m.rule);
    const rp = rolePath(x.m.drug, OBO + r.role);
    const parts = [rp ? `${label(x.m.drug)} → ${label(rp[rp.length - 1])}` : null];
    if (x.m.drug2) { const rp2 = rolePath(x.m.drug2, OBO + r.role); parts.push(rp2 ? `${label(x.m.drug2)} → ${label(rp2[rp2.length - 1])}` : null); }
    if (x.m.fc) { const tg = r.target!.map((y) => OBO + y).map((y) => pathUp(x.m.fc!, y)).filter(Boolean).sort((y, z) => y!.length - z!.length)[0]; if (tg && tg.length > 1) parts.push(`${label(x.m.fc)} ⊑ ${label(tg[tg.length - 1])}`); }
    return parts.filter(Boolean).join(' · ');
  };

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

  const eventText = (e: SimEvent) => {
    switch (e.kind) {
      case 'admit': return s.kind_admit;
      case 'dx': return `${s.kind_dx}: ${label(OBO + e.term)}`;
      case 'finding': return `${s.kind_finding}: ${label(OBO + e.term)}`;
      case 'order': return `${s.kind_order}: ${label(OBO + e.term)} ${e.dose}`;
      case 'stop': { const o = orders.get(e.order); return `${s.kind_stop}: ${o ? label(o.drug) : e.order}`; }
    }
  };
  const nav: NavGroup[] = [
    { title: a.g_care, items: [{ id: 'board', label: a.nav_board, icon: 'home' }, { id: 'chart', label: a.nav_chart, icon: 'users' }, { id: 'worklist', label: a.nav_worklist, icon: 'alert', count: alerts.filter((x) => x.status === 'new').length }, { id: 'log', label: s.tab_log, icon: 'list' }] },
    { title: a.g_know, items: [{ id: 'rules', label: s.tab_rules, icon: 'code' }, { id: 'terms', label: a.nav_terms, icon: 'flask' }] },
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
  const drugOf = (x: Alert) => `${label(x.m.drug)}${x.m.drug2 ? ` + ${label(x.m.drug2)}` : ''}`;
  const Idle = () => <div className="ak-empty"><p>{f('brief', { patients: PATIENTS.length, rules: RULES.length, terms: Object.keys(TERMS).length })}</p><p><button type="button" className="ak-btn primary" onClick={() => { setT(0); setPlaying(true); }}>{s.start}</button></p></div>;

  // 환자 한 명의 오전: 진단, 소견, 처방을 시간 줄에 놓는다. 경고가 걸린 처방은 그 구간을 붉게 칠한다.
  const Lanes = ({ id }: { id: string }) => {
    const os = [...orders.values()].filter((o) => o.patient === id);
    const dx = eventsOf(id, 'dx'), fd = eventsOf(id, 'finding');
    const mine = R.spans.filter((x) => x.m.patient === id && x.from <= t);
    const W = 760, L = 96, ROW = 26;
    const rows = 1 + Math.max(1, dx.length) + Math.max(1, fd.length) + Math.max(1, os.length);
    const H = rows * ROW + 46;
    const X = (tt: number) => L + (tt / END) * (W - L - 30);
    let y = 8;
    const band = (title: string, n: number) => { const top = y; y += Math.max(1, n) * ROW + 6; return <g key={title}><rect x={0} y={top - 3} width={W} height={Math.max(1, n) * ROW} className="band" /><text x={8} y={top + 15} className="lane">{title}</text></g>; };
    const bands = [band(a.alertsLane, 1), band(s.diagnoses, dx.length), band(s.findings, fd.length), band(s.orders, os.length)];
    const y0 = 8, y1 = y0 + ROW + 6, y2 = y1 + Math.max(1, dx.length) * ROW + 6, y3 = y2 + Math.max(1, fd.length) * ROW + 6;
    return (
      <svg className="md-lanes" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={a.timeline}>
        {bands}
        {[0, 60, 120, 180, 240].map((tt) => <g key={tt}><line x1={X(tt)} x2={X(tt)} y1={4} y2={H - 20} className="grid" /><text x={X(tt)} y={H - 6} textAnchor="middle" className="tick">{clock(tt)}</text></g>)}
        {mine.map((x) => <g key={x.id}><rect x={X(x.from)} width={Math.max(4, X(Math.min(x.to ?? END, now)) - X(x.from))} y={y0 + 3} height={14} rx={3} className={`al ${ruleOf(x.rule).severity}`} onClick={() => { setSelAlert(x.id); go('worklist'); }}><title>{s[`rule.${x.rule}.name`]}</title></rect></g>)}
        {dx.map((e, i) => <g key={i}><circle cx={X(e.t)} cy={y1 + i * ROW + 10} r={4.5} className="dx" /><text x={X(e.t) + 9} y={y1 + i * ROW + 14} className="lbl">{label(OBO + e.term)}</text></g>)}
        {fd.map((e, i) => <g key={i}><path d={`M${X(e.t)} ${y2 + i * ROW + 4}l5.5 6-5.5 6-5.5-6z`} className="fd" /><text x={X(e.t) + 10} y={y2 + i * ROW + 14} className="lbl">{label(OBO + e.term)}</text></g>)}
        {os.map((o, i) => { const end = Math.min(o.stoppedAt ?? END, now); const hot = mine.filter((x) => x.m.order === o.id || x.m.order2 === o.id); return (
          <g key={o.id}>
            <rect x={X(o.at)} width={Math.max(4, X(end) - X(o.at))} y={y3 + i * ROW + 3} height={15} rx={3} className={`rx${o.stoppedAt != null && o.stoppedAt <= now ? ' off' : ''}`} />
            {hot.map((x) => <rect key={x.id} x={X(Math.max(x.from, o.at))} width={Math.max(3, X(Math.min(x.to ?? END, now)) - X(Math.max(x.from, o.at)))} y={y3 + i * ROW + 3} height={15} rx={3} className={`rx hot ${ruleOf(x.rule).severity}`} />)}
            <text x={X(o.at) + 6} y={y3 + i * ROW + 14.5} className="rx-t">{label(o.drug)}</text>
          </g>
        ); })}
        {t >= 0 && <line x1={X(now)} x2={X(now)} y1={4} y2={H - 20} className="cursor" />}
      </svg>
    );
  };

  return (
    <AppShell locale={locale} theme="th-med" brand={s.title} workspace={s.ward} badge={s.badge} nav={nav} page={page} close={a.close} user="RX" actions={Controls}>
      {page === 'board' && (
        <>
          <dl className="ak-kpis">
            <div><dt>{s.kpiPatients}</dt><dd>{PATIENTS.filter((p) => admitted(p.id)).length}<small> / {PATIENTS.length}</small></dd></div>
            <div><dt>{s.kpiOrders}</dt><dd>{[...orders.values()].filter((o) => o.stoppedAt == null).length}</dd></div>
            <div className={open.length ? 'red' : undefined}><dt>{s.kpiOpen}</dt><dd>{open.length}</dd></div>
            <div className={open.some((x) => ruleOf(x.m.rule).severity === 'high') ? 'red' : undefined}><dt>{s.sev_high}</dt><dd>{open.filter((x) => ruleOf(x.m.rule).severity === 'high').length}</dd></div>
          </dl>
          <div className="md-board">
            <ul className="md-beds">
              {PATIENTS.map((p) => { const inBed = admitted(p.id); const w = worst(p.id); const os = [...orders.values()].filter((o) => o.patient === p.id && o.stoppedAt == null); const xs = open.filter((x) => x.m.patient === p.id); return (
                <li key={p.id} className={`${inBed ? '' : 'empty'} ${w}`}>
                  <button type="button" disabled={!inBed} onClick={() => openChart(p.id)}>
                    <span className="md-bedno">{ff(a.bed, { bed: p.bed })}</span>
                    {inBed ? (
                      <>
                        <strong>{p.id}</strong><span className="ak-dim">{f('ageSex', { age: p.age, sex: s[`sex${p.sex}`] })}</span>
                        <span className="md-dx">{eventsOf(p.id, 'dx').map((e) => label(OBO + e.term)).join(', ') || '—'}</span>
                        <span className="md-rx">{os.length ? os.map((o) => <span key={o.id} className={`ak-tag ${xs.some((x) => x.m.order === o.id || x.m.order2 === o.id) ? (w === 'high' ? 'red' : 'amber') : ''}`}>{label(o.drug)}</span>) : <span className="ak-dim">{a.noOrders}</span>}</span>
                        {xs.length > 0 && <span className="md-flag">{xs.map((x) => s[`rule.${x.m.rule}.name`]).join(', ')}</span>}
                      </>
                    ) : <span className="ak-dim">{a.empty}</span>}
                  </button>
                </li>
              ); })}
            </ul>
            <section className="ak-panel">
              <div className="ak-panel-h"><h2>{a.nav_worklist}</h2><a href="#/worklist">{open.length}</a></div>
              {t < 0 ? <Idle /> : open.length === 0 ? <p className="ak-empty">{s.noAlertsYet}</p> : <ul className="pl-alarms">{sorted.filter((x) => x.status === 'new' || x.status === 'ack').map((x) => <li key={x.id}><button type="button" onClick={() => openAlert(x)}><Sev r={x.m.rule} /><span><b>{s[`rule.${x.m.rule}.name`]}</b><small>{clock(x.at)} {x.m.patient}, {drugOf(x)}</small><small className="ms-why" lang="en">{whyLine(x)}</small></span></button></li>)}</ul>}
            </section>
          </div>
          <p className="ak-fine">{ff(a.precomputed, { date: R.computed })} {s.disclaimer}</p>
        </>
      )}

      {page === 'chart' && (() => { const p = PATIENTS.find((x) => x.id === selPatient) || PATIENTS[0]; const inBed = admitted(p.id); const os = [...orders.values()].filter((o) => o.patient === p.id); const xs = open.filter((x) => x.m.patient === p.id); return (
        <>
          <div className="pl-eqhead"><div className="ak-seg" role="group">{PATIENTS.map((x) => <button key={x.id} type="button" aria-pressed={x.id === p.id} onClick={() => setSelPatient(x.id)}>{x.id}</button>)}</div></div>
          <section className="ak-panel md-banner"><div><strong>{p.id}</strong><span>{ff(a.bed, { bed: p.bed })}</span><span>{f('ageSex', { age: p.age, sex: s[`sex${p.sex}`] })}</span></div><div>{xs.map((x) => <button key={x.id} type="button" className={`ak-tag ${ruleOf(x.m.rule).severity === 'high' ? 'red' : 'amber'}`} onClick={() => openAlert(x)}>{s[`rule.${x.m.rule}.name`]}</button>)}</div></section>
          {!inBed ? <section className="ak-panel"><p className="ak-empty">{t < 0 ? f('brief', { patients: PATIENTS.length, rules: RULES.length, terms: Object.keys(TERMS).length }) : a.empty}</p></section> : (
            <>
              <section className="ak-panel"><div className="ak-panel-h"><h2>{a.timeline}</h2><span className="md-key"><i className="dx" />{s.diagnoses}<i className="fd" />{s.findings}<i className="rx" />{s.orders}<i className="al" />{a.alertsLane}</span></div><div className="ak-panel-b ak-scroll"><Lanes id={p.id} /></div></section>
              <div className="ak-cols">
                <section className="ak-panel"><div className="ak-panel-h"><h2>{a.activeMeds}</h2></div>
                  {os.length === 0 ? <p className="ak-empty">{a.noOrders}</p> : <div className="ak-scroll"><table className="ak-table"><thead><tr><th>{a.order}</th><th>{a.drug}</th><th>{a.dose}</th><th>{a.since}</th><th /></tr></thead>
                    <tbody>{os.map((o) => <tr key={o.id} className={o.stoppedAt != null ? 'pl-closed' : undefined}><td className="ak-mono">{o.id}</td><td><Term iri={o.drug} /></td><td>{o.dose}</td><td className="ak-mono">{clock(o.at)}</td><td>{o.stoppedAt != null ? <span className="ak-dim">{ff(a.stopped, { time: clock(o.stoppedAt) })}</span> : <span className="ak-tag green">{a.active}</span>}</td></tr>)}</tbody></table></div>}
                </section>
                <section className="ak-panel"><div className="ak-panel-h"><h2>{s.diagnoses}, {s.findings}</h2></div>
                  <table className="ak-table"><tbody>{[...eventsOf(p.id, 'dx'), ...eventsOf(p.id, 'finding')].map((e, i) => <tr key={i}><td className="ak-mono ak-dim" style={{ width: 60 }}>{clock(e.t)}</td><td><span className="ak-tag">{e.kind === 'dx' ? s.kind_dx : s.kind_finding}</span></td><td><Term iri={OBO + e.term} /></td></tr>)}</tbody></table>
                </section>
              </div>
            </>
          )}
        </>
      ); })()}

      {page === 'worklist' && (sorted.length === 0 ? <section className="ak-panel">{t < 0 ? <Idle /> : <p className="ak-empty">{s.noAlertsYet}</p>}</section> : (
        <div className="ak-cols pl-split">
          <section className="ak-panel"><div className="ak-scroll"><table className="ak-table">
            <thead><tr><th>{s.colSeverity}</th><th>{s.colAlert}</th><th>{s.colStatus}</th><th /></tr></thead>
            <tbody>{sorted.map((x) => { const closed = x.status === 'resolved' || x.status === 'dismissed'; return (
              <tr key={x.id} className={`click${selAlert === x.id ? ' on' : ''}${closed ? ' pl-closed' : ''}`} onClick={() => { setSelAlert(x.id); setSelPatient(x.m.patient); }}>
                <td><Sev r={x.m.rule} /></td>
                <td><button type="button" className="ak-row-action"><b>{s[`rule.${x.m.rule}.name`]}</b><br /><span className="ak-dim"><span className="ak-mono">{clock(x.at)}</span> {x.m.patient}, {drugOf(x)}</span></button></td>
                <td><span className={`ak-tag ${x.status === 'new' ? 'red' : x.status === 'resolved' ? 'green' : ''}`}>{s[`st_${x.status}`]}</span>{x.doneAt != null && <span className="ak-mono ak-dim"> {clock(x.doneAt)}</span>}</td>
                <td onClick={(e) => e.stopPropagation()}><span className="pl-acts">{x.status === 'new' && <button type="button" className="ak-btn" onClick={() => setMarks((m) => ({ ...m, [x.id]: 'ack' }))}>{s.ack}</button>}{(x.status === 'new' || x.status === 'ack') && <button type="button" className="ak-btn" onClick={() => setMarks((m) => ({ ...m, [x.id]: 'dismissed' }))}>{s.dismiss}</button>}</span></td>
              </tr>
            ); })}</tbody>
          </table></div></section>
          <section className="ak-panel">
            {cur ? (
              <>
                <div className="ak-panel-h"><h2>{s[`rule.${cur.m.rule}.name`]}</h2><Sev r={cur.m.rule} /></div>
                <div className="ak-panel-b ms-detail pl-detail"><p className="small muted">{f('raised', { patient: cur.m.patient, time: clock(cur.at) })}</p><p className="small">{s[`rule.${cur.m.rule}.desc`]}</p><h4>{s.why}</h4><Evidence a={cur} /><p><button type="button" className="ak-btn" onClick={() => openChart(cur.m.patient)}>{a.nav_chart}</button></p></div>
              </>
            ) : <p className="ak-empty">{s.pickHint}</p>}
          </section>
        </div>
      ))}

      {page === 'log' && <section className="ak-panel">{seen.length === 0 ? <p className="ak-empty">{s.noEvents}</p> : <table className="ak-table"><tbody>{[...seen].reverse().map((e, i) => <tr key={i} className="click" onClick={() => openChart(e.patient)}><td className="ak-mono ak-dim" style={{ width: 64 }}>{clock(e.t)}</td><td className="ak-mono" style={{ width: 80 }}><button type="button" className="ak-row-action">{e.patient}</button></td><td>{eventText(e)}</td></tr>)}</tbody></table>}</section>}

      {page === 'rules' && RULES.map((r) => (
        <section key={r.id} className="ak-panel">
          <div className="ak-panel-h"><h2>{s[`rule.${r.id}.name`]}</h2><Sev r={r.id} /></div>
          <div className="ak-panel-b"><p>{s[`rule.${r.id}.desc`]}</p><p className="ak-fine">{s.ruleUses} {[r.role, ...(r.target || [])].map((x, i) => <span key={x}>{i > 0 && ', '}<Term iri={OBO + x} /></span>)}</p></div>
          <pre className="ak-code" lang="en"><code>{r.sparql.replace(/^PREFIX[^\n]*\n/gm, '')}</code></pre>
        </section>
      ))}

      {page === 'terms' && (() => {
        const watched = [...new Set(RULES.map((r) => OBO + r.role))];
        const drugs = Object.entries(TERMS).filter(([, v]) => v.roles?.length);
        const byOnto = (o: string) => Object.values(TERMS).filter((v) => v.ontology === o).length;
        return (
          <>
            <section className="ak-panel"><div className="ak-panel-h"><h2>{a.drugDict}</h2></div><div className="ak-scroll"><table className="ak-table">
              <thead><tr><th>{a.drug}</th><th>{a.rolesWatched}</th><th /></tr></thead>
              <tbody>{drugs.map(([iri, v]) => { const hits = watched.map((w) => rolePath(iri, w)).filter((x): x is string[] => !!x); return (
                <tr key={iri}><td><Term iri={iri} /></td><td>{hits.length ? hits.map((path, i) => <div key={i}><Chain path={[iri, ...path]} rel="has role" /></div>) : <span className="ak-dim">—</span>}</td><td className="ak-dim">{ff(a.otherRoles, { count: v.roles!.length - hits.length })}</td></tr>
              ); })}</tbody>
            </table></div></section>
            <section className="ak-panel"><div className="ak-panel-h"><h2>{a.excerpt}</h2><span className="ak-fine">{f('sourcesLede', { count: Object.keys(TERMS).length, date: SOURCE.retrieved })}</span></div><table className="ak-table">
              <thead><tr><th /><th>{a.version}</th><th className="num">{s.termCount ? s.termCount.replace('{count}', '').trim() : ''}</th></tr></thead>
              <tbody>{(['hp', 'mondo', 'chebi'] as const).map((o) => <tr key={o}><td><a href={`/${locale}/ontologies/${ONTO_SLUG[o]}`}>{s[`onto_${o}`]}</a></td><td className="ak-mono">{SOURCE.versions[o]}</td><td className="num">{byOnto(o)}</td></tr>)}</tbody>
            </table></section>
            <p className="ak-fine">{ff(a.precomputed, { date: R.computed })} {R.triples.toLocaleString('en')} / {R.ontologyTriples.toLocaleString('en')}</p>
          </>
        );
      })()}
    </AppShell>
  );
}
