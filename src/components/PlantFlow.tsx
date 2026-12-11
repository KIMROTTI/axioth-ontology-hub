'use client';
// 공장 설비 모니터의 교대 업무 화면: 현장의 고충 → 지금 볼 것(사건) → 로트 조치 → 인수인계.
// 오전 근무 기록 전체를 놓고 계산한 결과(src/lib/plant-flow.ts)를 읽는다. 재생 화면과 따로 움직인다.
import { useState, type ReactNode } from 'react';
import { clock, END, fromSI, PROPS, sym, toSI, UNITS } from '@/lib/factory';
import { MEASURES } from '@/lib/factory-case';
import { INCIDENTS, LOTS, RAW, SUMMARY, type Incident, type Suggest } from '@/lib/plant-flow';

type S = Record<string, string>;
export type Decision = { d: 'hold' | 'inspect' | 'release'; at: string; result?: 'pass' | 'fail' };
export type Decisions = Record<string, Decision>;
const fill = (t: string, v: Record<string, string | number>) => Object.entries(v).reduce((x, [k, y]) => x.replaceAll(`{${k}}`, String(y)), t ?? '');
const pct = (x: number) => Math.round(x * 100);
const fmt = (v: number) => (Math.abs(v) >= 1000 ? Math.round(v).toLocaleString('en') : v.toFixed(1));
const SOURCES = {
  eemua: 'https://www.chemengonline.com/alarm-management-numbers/',
  nuisance: 'https://www.automationworld.com/article/food-and-beverage/why-nuisance-alarms-just-wont-go-away',
  vendor: 'https://yozm.wishket.com/magazine/detail/2522',
  legacy: 'https://journal.kci.go.kr/jksci/archive/articlePdf?artiId=ART003397429',
  lots: 'https://www.siemens.com/en-us/technology/lot-traceability/',
  tribal: 'https://www.epicor.com/en/blog/technology-and-data/dont-let-tribal-knowledge-walk-out-the-door/',
};
const Src = ({ href, children }: { href: string; children: ReactNode }) => <a href={href} target="_blank" rel="noopener noreferrer" className="pf-src">{children}</a>;

export const kindTag = (k: Incident['kind']) => (k === 'limit' ? 'red' : 'amber');
const suggestTag = (x: Suggest) => (x === 'hold' ? 'red' : x === 'inspect' ? 'amber' : 'green');

/** 사건을 한 문장으로. */
export function incidentText(i: Incident, p: S, prop: (key: string) => string) {
  const v = { eq: i.eq, sensor: i.sensor, prop: prop(i.key), from: clock(i.from), to: i.open ? '…' : clock(i.to) };
  if (i.kind === 'limit' && i.peak) {
    const pr = PROPS.find((x) => x.key === i.key)!;
    return fill(p.sum_limit, { ...v, limit: `${pr.limit} ${sym(pr.limitUnit)}`, peak: `${fmt(i.peak.conv)} ${sym(pr.limitUnit)}`, raw: `${i.peak.raw} ${sym(i.peak.unit)}` });
  }
  if (i.kind === 'unit') return fill(p.sum_unit, { ...v, unit: sym(i.m.u || '') });
  return fill(p.sum_silent, v);
}

// ── ① 현장의 고충 ──
export function PainPage({ p, go }: { p: S; go: (page: 'triage') => void }) {
  const S_ = SUMMARY;
  const cards = [
    { t: p.p1_t, fact: <>{p.p1_fact} <Src href={SOURCES.eemua}>EEMUA 191 · ISA 18.2</Src> <Src href={SOURCES.nuisance}>Automation World</Src></>, here: fill(p.p1_here, { raw: S_.raw, per10: S_.per10.toFixed(1), real: S_.rawReal }) },
    { t: p.p2_t, fact: <>{p.p2_fact} <Src href={SOURCES.vendor}>{p.src_vendor}</Src> <Src href={SOURCES.legacy}>KCI</Src></>, here: fill(p.p2_here, { sensors: S_.sensors, n: S_.unitSensors, false: S_.rawFalse }) },
    { t: p.p3_t, fact: <>{p.p3_fact} <Src href={SOURCES.lots}>Siemens · where-used</Src></>, here: fill(p.p3_here, { lots: S_.lots, hold: S_.hold, inspect: S_.inspect }) },
    { t: p.p4_t, fact: <>{p.p4_fact} <Src href={SOURCES.tribal}>Nucleus Research ({p.src_via} Epicor)</Src></>, here: p.p4_here },
  ];
  const rows = [
    [p.ba_alarms, fill(p.ba_alarms_b, { raw: S_.raw }), fill(p.ba_alarms_a, { n: S_.incidents })],
    [p.ba_missed, fill(p.ba_missed_b, { n: S_.missedByNaive }), p.ba_missed_a],
    [p.ba_lots, fill(p.ba_lots_b, { lots: S_.lots }), fill(p.ba_lots_a, { hold: S_.hold, inspect: S_.inspect })],
    [p.ba_handover, p.ba_handover_b, p.ba_handover_a],
  ];
  return (
    <>
      <p className="ak-lede">{p.lede}</p>
      <div className="pf-pains">
        {cards.map((c, i) => (
          <section key={i} className="ak-panel pf-pain">
            <div className="ak-panel-b">
              <span className="pf-num">{i + 1}</span>
              <h2>{c.t}</h2>
              <p className="small">{c.fact}</p>
              <p className="pf-here"><span>{p.here}</span>{c.here}</p>
            </div>
          </section>
        ))}
      </div>
      <section className="ak-panel">
        <div className="ak-panel-h"><h2>{p.ba_title}</h2></div>
        <div className="ak-scroll"><table className="ak-table pf-ba">
          <thead><tr><th /><th>{p.col_before}</th><th>{p.col_after}</th></tr></thead>
          <tbody>{rows.map(([k, b, a]) => <tr key={k}><th scope="row">{k}</th><td className="ak-dim">{b}</td><td><b>{a}</b></td></tr>)}</tbody>
        </table></div>
      </section>
      <p><button type="button" className="ak-btn primary" onClick={() => go('triage')}>{p.start}</button></p>
      <p className="ak-fine">{p.disclaimer}</p>
    </>
  );
}

// 사건 하나의 근무 전체 그래프: 한계 단위로 바꾼 값, 한계선, 사건 구간, 그리고 기존 감시가 울린 알람(거짓은 회색).
function ShiftChart({ i, p, prop }: { i: Incident; p: S; prop: (key: string) => string }) {
  const pr = PROPS.find((x) => x.key === i.key)!;
  const xs = MEASURES.filter((e) => e.prop === i.key);
  const pts = xs.filter((e) => UNITS[e.unit].kinds.some((k) => UNITS[pr.limitUnit].kinds.includes(k))).map((e) => ({ t: e.t, v: fromSI(toSI(e.value, e.unit), pr.limitUnit) }));
  const raw = RAW.filter((r) => r.key === i.key);
  const W = 520, H = 200, L = 44, B = 40;
  const vs = [...pts.map((x) => x.v), pr.limit];
  const lo = Math.min(...vs) * 0.96, hi = Math.max(...vs) * 1.04;
  const X = (t: number) => L + (t / END) * (W - L - 20), Y = (v: number) => 10 + (1 - (v - lo) / (hi - lo || 1)) * (H - B - 10);
  // 값이 끊긴 곳(센서 끊김, 단위 오류)은 선을 잇지 않는다.
  let d = '';
  pts.forEach((x, k) => { d += `${k && x.t - pts[k - 1].t <= 5 ? 'L' : 'M'}${X(x.t).toFixed(1)} ${Y(x.v).toFixed(1)}`; });
  return (
    <figure className="pf-chart">
      <figcaption className="small">{fill(p.chart_title, { prop: prop(i.key), unit: sym(pr.limitUnit) })}</figcaption>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={fill(p.chart_title, { prop: prop(i.key), unit: sym(pr.limitUnit) })}>
        <rect x={X(i.from)} width={Math.max(3, X(i.to) - X(i.from))} y={10} height={H - B - 10} className={`win ${i.kind}`} />
        {[0, 60, 120, 180, 240].map((t) => <g key={t}><line x1={X(t)} x2={X(t)} y1={10} y2={H - B} className="grid" /><text x={X(t)} y={H - 4} textAnchor={t === 0 ? 'start' : t === END ? 'end' : 'middle'} className="tick">{clock(t)}</text></g>)}
        {[lo, hi].map((v, k) => <text key={k} x={L - 6} y={Y(v) + 3} textAnchor="end" className="tick">{fmt(v)}</text>)}
        <line x1={L} x2={W - 20} y1={Y(pr.limit)} y2={Y(pr.limit)} className="limit" />
        <text x={W - 22} y={Y(pr.limit) - 4} textAnchor="end" className="limit-t">{fill(p.limit, { v: `${pr.limit} ${sym(pr.limitUnit)}` })}</text>
        {d && <path d={d} className="line" />}
        {raw.map((r) => <line key={r.t} x1={X(r.t)} x2={X(r.t)} y1={H - B + 6} y2={H - B + 18} className={r.real ? 'tick-real' : 'tick-false'} />)}
      </svg>
      <p className="pf-legend small"><span><i className="win" />{p.lg_window}</span><span><i className="tick-real" />{p.lg_real}</span><span><i className="tick-false" />{fill(p.lg_false, { n: raw.filter((r) => !r.real).length })}</span></p>
    </figure>
  );
}

// ── ② 지금 볼 것 ──
export function TriagePage({ p, prop, sel, setSel, evidence, go }: { p: S; prop: (key: string) => string; sel: number; setSel: (id: number) => void; evidence: (i: Incident) => ReactNode; go: (page: 'actions') => void }) {
  const cur = INCIDENTS.find((x) => x.id === sel) || INCIDENTS[0];
  return (
    <>
      <p className="ak-lede">{p.tr_head}</p>
      <dl className="ak-kpis">
        <div><dt>{p.kpi_raw}</dt><dd className="pf-strike">{SUMMARY.raw}</dd></div>
        <div className="red"><dt>{p.kpi_incidents}</dt><dd>{SUMMARY.incidents}</dd></div>
        <div className="amber"><dt>{p.kpi_missed}</dt><dd>{SUMMARY.missedByNaive}</dd></div>
        <div><dt>{p.kpi_lots}</dt><dd>{SUMMARY.hold + SUMMARY.inspect}<small> / {SUMMARY.lots}</small></dd></div>
      </dl>
      <p className="small ak-dim">{fill(p.tr_folded, { raw: SUMMARY.raw, n: SUMMARY.incidents, false: SUMMARY.rawFalse })}</p>
      <div className="ak-cols pl-split pf-triage">
        <section className="ak-panel">
          <ul className="pf-incs">
            {INCIDENTS.map((i) => (
              <li key={i.id}>
                <button type="button" aria-pressed={i.id === cur.id} onClick={() => setSel(i.id)}>
                  <span className="pf-inc-h"><span className={`ak-tag ${kindTag(i.kind)}`}>{p[`k_${i.kind}`]}</span><b>{i.eq}</b><span className="ak-mono ak-dim">{clock(i.from)}–{i.open ? '' : clock(i.to)}</span></span>
                  <span className="small">{prop(i.key)} · <span className="ak-mono">{i.sensor}</span></span>
                  <span className="small ak-dim">{i.naiveCaught ? fill(p.naive_buried, { n: RAW.filter((r) => r.key === i.key && !r.real).length }) : <span className="pf-missed">{p.naive_missed}</span>}</span>
                  {i.lots.length > 0 && <span className="small">{p.lots_affected}: {i.lots.map((l) => l.lot.batch).join(', ')}</span>}
                </button>
              </li>
            ))}
          </ul>
        </section>
        <section className="ak-panel">
          <div className="ak-panel-h"><h2>{p[`k_${cur.kind}`]} · {cur.eq}</h2><span className={`ak-tag ${kindTag(cur.kind)}`}>{cur.kind === 'limit' ? p.sev_high : p.sev_gap}</span></div>
          <div className="ak-panel-b ms-detail pl-detail">
            <p>{incidentText(cur, p, prop)}</p>
            <ShiftChart i={cur} p={p} prop={prop} />
            <h4>{p.lots_affected}</h4>
            <ul className="pf-expo">
              {cur.lots.map((l) => {
                const lot = LOTS.find((x) => x.batch === l.lot.batch)!;
                return <li key={l.lot.batch}><span className={`ak-tag ${suggestTag(lot.suggest)}`}>{p[`s_${lot.suggest}`]}</span> <b className="ak-mono">{l.lot.batch}</b> {fill(p.expo, { start: clock(l.lot.start), end: l.lot.end != null ? clock(l.lot.end) : p.running, from: clock(l.from), to: clock(l.to), share: pct(l.share) })}</li>;
              })}
            </ul>
            <p className="small ak-dim">{p.window_note}</p>
            <h4>{p.why}</h4>
            {evidence(cur)}
            <p><button type="button" className="ak-btn primary" onClick={() => go('actions')}>{p.go_actions}</button></p>
          </div>
        </section>
      </div>
    </>
  );
}

// ── ③ 로트 조치 ──
/** 한계를 넘은 동안 만든 로트는 검사 합격 기록이 있어야 해제할 수 있다. */
export const canRelease = (batch: string, dec?: Decision) => LOTS.find((l) => l.batch === batch)!.suggest !== 'hold' || dec?.result === 'pass';

export function ActionsPage({ p, dec, decide, setResult, openInc }: { p: S; dec: Decisions; decide: (batch: string, d: Decision['d']) => void; setResult: (batch: string, r: 'pass' | 'fail') => void; openInc: (id: number) => void }) {
  const [warn, setWarn] = useState<string | null>(null);
  return (
    <>
      <p className="ak-lede">{p.ac_lede}</p>
      <p className="small ak-dim">{fill(p.ac_naive, { lots: SUMMARY.lots, hold: SUMMARY.hold, inspect: SUMMARY.inspect })}</p>
      <p><button type="button" className="ak-btn" onClick={() => { setWarn(null); for (const l of LOTS) if (!dec[l.batch] && l.suggest !== 'ok') decide(l.batch, l.suggest === 'hold' ? 'hold' : 'inspect'); }}>{p.all_suggest}</button></p>
      <section className="ak-panel"><div className="ak-scroll"><table className="ak-table pf-lots">
        <thead><tr><th>{p.c_lot}</th><th>{p.c_made}</th><th>{p.c_cause}</th><th>{p.c_suggest}</th><th>{p.c_decide}</th></tr></thead>
        <tbody>{LOTS.map((l) => {
          const d = dec[l.batch];
          return (
            <tr key={l.batch}>
              <td><b className="ak-mono">{l.batch}</b><br /><span className="ak-dim ak-mono">{l.equip}</span></td>
              <td className="ak-mono">{clock(l.start)}–{l.end != null ? clock(l.end) : p.running}</td>
              <td>{l.hits.length ? l.hits.map((h) => <span key={h.inc.id} className="pf-cause"><button type="button" className="linklike" onClick={() => openInc(h.inc.id)}>{p[`k_${h.inc.kind}`]} · {h.inc.eq}</button> <span className="ak-dim ak-mono">{clock(h.from)}–{clock(h.to)} ({pct(h.share)}%)</span></span>) : <span className="ak-dim">{p.no_incident}</span>}</td>
              <td><span className={`ak-tag ${suggestTag(l.suggest)}`}>{p[`s_${l.suggest}`]}</span></td>
              <td>
                <span className="ak-seg" role="group" aria-label={p.c_decide}>
                  {(['hold', 'inspect', 'release'] as const).map((x) => (
                    <button key={x} type="button" aria-pressed={d?.d === x} onClick={() => { if (x === 'release' && !canRelease(l.batch, d)) { setWarn(l.batch); return; } setWarn(null); decide(l.batch, x); }}>{p[`d_${x}`]}</button>
                  ))}
                </span>
                {d?.d === 'inspect' && <span className="pf-result">{(['pass', 'fail'] as const).map((r) => <button key={r} type="button" className={`ak-btn${d.result === r ? ' primary' : ''}`} onClick={() => { setWarn(null); setResult(l.batch, r); }}>{p[`r_${r}`]}</button>)}</span>}
                <span className="small ak-dim pf-who">{d ? fill(p.decided, { who: p.who, time: d.at }) : p.undecided}</span>
                {warn === l.batch && <span className="small pf-warn" role="alert">{p.need_pass}</span>}
              </td>
            </tr>
          );
        })}</tbody>
      </table></div></section>
      <p className="ak-fine">{p.ac_rule}</p>
    </>
  );
}

// ── ④ 인수인계 ──
export function handoverText(p: S, prop: (key: string) => string, dec: Decisions) {
  const counts = { hold: 0, inspect: 0, release: 0, open: 0 };
  for (const l of LOTS) { if (l.suggest === 'ok' && !dec[l.batch]) continue; const d = dec[l.batch]; if (!d) counts.open++; else counts[d.d]++; }
  const limit = INCIDENTS.filter((i) => i.kind === 'limit').length;
  const sum = fill(p.ho_sum_line, { n: INCIDENTS.length, limit, gap: INCIDENTS.length - limit, ...counts });
  const incs = INCIDENTS.map((i) => ({ id: i.id, text: incidentText(i, p, prop) }));
  const lots = LOTS.filter((l) => l.suggest !== 'ok' || dec[l.batch]).map((l) => {
    const d = dec[l.batch];
    const reason = l.hits.map((h) => fill(h.inc.kind === 'limit' ? p.reason_limit : p.reason_gap, { eq: h.inc.eq, prop: prop(h.inc.key), from: clock(h.from), to: clock(h.to) })).join('; ');
    const state = d ? `${p[`d_${d.d}`]}${d.result ? ` (${p[`r_${d.result}`]})` : ''} · ${fill(p.decided, { who: p.who, time: d.at })}` : p.undecided;
    return { batch: l.batch, id: l.hits[0]?.inc.id, text: `${l.batch} (${l.equip}): ${state}${reason ? ` — ${reason}` : ''}`, open: !d };
  });
  const next: { id?: number; text: string }[] = [];
  for (const i of INCIDENTS) {
    if (i.kind === 'unit') next.push({ id: i.id, text: fill(p.nx_unit, { eq: i.eq, sensor: i.sensor, to: clock(i.to) }) });
    if (i.kind === 'silent') next.push({ id: i.id, text: fill(p.nx_silent, { sensor: i.sensor, to: clock(i.to) }) });
    if (i.kind === 'limit') next.push({ id: i.id, text: fill(p.nx_limit, { eq: i.eq, prop: prop(i.key) }) });
  }
  for (const l of LOTS) { const d = dec[l.batch]; if (l.suggest !== 'ok' && !d) next.push({ text: fill(p.nx_undecided, { batch: l.batch }) }); else if (d?.d === 'inspect' && !d.result) next.push({ text: fill(p.nx_inspect, { batch: l.batch }) }); }
  return { sum, incs, lots, next };
}

export function HandoverPage({ p, prop, dec, openInc, go }: { p: S; prop: (key: string) => string; dec: Decisions; openInc: (id: number) => void; go: (page: 'actions') => void }) {
  const h = handoverText(p, prop, dec);
  const [copied, setCopied] = useState(false);
  const plain = [p.ho_title, '', `■ ${p.ho_sum}`, h.sum, '', `■ ${p.ho_inc}`, ...h.incs.map((x) => `- ${x.text}`), '', `■ ${p.ho_lots}`, ...h.lots.map((x) => `- ${x.text}`), '', `■ ${p.ho_next}`, ...h.next.map((x) => `- ${x.text}`)].join('\n');
  const Ev = ({ id }: { id?: number }) => (id ? <button type="button" className="linklike pf-ev" onClick={() => openInc(id)}>{p.evidence}</button> : null);
  return (
    <>
      <p className="ak-lede">{p.ho_lede}</p>
      {h.lots.some((x) => x.open) && <p className="pf-warn small">{p.ho_open} <button type="button" className="linklike" onClick={() => go('actions')}>{p.nav_actions}</button></p>}
      <section className="ak-panel pf-ho">
        <div className="ak-panel-h"><h2>{p.ho_title}</h2><button type="button" className="ak-btn" onClick={() => { navigator.clipboard?.writeText(plain).then(() => setCopied(true), () => {}); }}>{copied ? p.copied : p.copy}</button></div>
        <div className="ak-panel-b">
          <h3>{p.ho_sum}</h3><p>{h.sum}</p>
          <h3>{p.ho_inc}</h3><ul>{h.incs.map((x) => <li key={x.id}>{x.text} <Ev id={x.id} /></li>)}</ul>
          <h3>{p.ho_lots}</h3><ul>{h.lots.map((x) => <li key={x.batch} className={x.open ? 'pf-open' : undefined}>{x.text} <Ev id={x.id} /></li>)}</ul>
          <h3>{p.ho_next}</h3><ul>{h.next.map((x, k) => <li key={k}>{x.text} <Ev id={x.id} /></li>)}</ul>
        </div>
      </section>
    </>
  );
}
