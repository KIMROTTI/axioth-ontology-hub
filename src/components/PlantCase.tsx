'use client';
// 공장 사례: 목적 하나를 두고 데이터가 들어와 문제를 찾기까지를 네 단계로 보여 준다.
import { useEffect, useMemo, useState } from 'react';
import FactoryMonitor from './FactoryMonitor';
import { ALIGN, END, EQUIPMENT, INMA, ONTO, PROPS, RULES, SAREF, UNITS, clock, ontoLabel, sym } from '@/lib/factory';
import {
  BATCHES, BATCH_EVENTS, CODES, FAULTS, MEASURES, code, gatewayLine, mapAsset, mapBatch, mapMeasure, mesLine, naive, peakIn, propOf, runChecks, siFormula, simulate,
  type CheckRun, type Fault, type Span,
} from '@/lib/factory-case';

type S = Record<string, string>;
const STAGES = ['data', 'check', 'run', 'found'] as const;
type Stage = (typeof STAGES)[number];
type Pick = { src: 'gateway'; i: number } | { src: 'mes'; i: number } | { src: 'asset'; key: string };
const UNIT = 'http://qudt.org/vocab/unit/';
const n1 = (v: number) => (Math.abs(v) >= 100 ? v.toFixed(0) : v.toFixed(1));
const tail = (iri: string) => iri.replace(SAREF, 'saref:').replace(INMA, 's4inma:').replace('http://qudt.org/schema/qudt/', 'qudt:').replace('http://www.w3.org/2004/02/skos/core#', 'skos:');

export default function PlantCase({ s, c, locale }: { s: S; c: S; locale: string }) {
  const f = (text: string, v: Record<string, string | number>) => Object.entries(v).reduce((a, [x, y]) => a.replaceAll(`{${x}}`, String(y)), text ?? '');
  const [stage, setStage] = useState<Stage>('data');
  const [seenStages, setSeenStages] = useState<Set<Stage>>(new Set(['data']));
  const go = (k: Stage, scroll = true) => {
    setStage(k); setSeenStages((x) => new Set(x).add(k));
    history.replaceState(null, '', `#${k}`);
    if (scroll) document.getElementById('pc-top')?.scrollIntoView({ block: 'start' });
  };
  useEffect(() => { const h = location.hash.slice(1) as Stage; if (STAGES.includes(h)) go(h, false); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const Next = ({ to }: { to: Stage }) => <p className="pc-next"><button type="button" className="btn" onClick={() => go(to)}>{f(c.next, { stage: c[`st_${to}`] })}</button></p>;

  return (
    <div className="pc" id="pc-top">
      <ul className="pc-facts">
        {([['f_equipment', EQUIPMENT.length], ['f_sensors', PROPS.length], ['f_measures', MEASURES.length], ['f_triples', ONTO.sources.reduce((n, x) => n + x.triples, 0)]] as const).map(([k, n]) => {
          const [pre, post] = c[k].split('{n}');
          return <li key={k}>{pre}<strong>{n.toLocaleString(locale)}</strong>{post}</li>;
        })}
      </ul>
      <div className="pc-steps" role="tablist" aria-label={c.stages}>
        {STAGES.map((k, i) => (
          <button key={k} type="button" role="tab" id={`pc-tab-${k}`} aria-selected={stage === k} aria-controls={`pc-${k}`} onClick={() => go(k, false)}>
            <span className="pc-num" aria-hidden="true">{i + 1}</span>
            <span className="pc-step-text"><strong>{c[`st_${k}`]}</strong><span>{c[`st_${k}_sub`]}</span></span>
          </button>
        ))}
      </div>
      <section id="pc-data" role="tabpanel" aria-labelledby="pc-tab-data" hidden={stage !== 'data'}><DataStage s={s} c={c} f={f} locale={locale} /><Next to="check" /></section>
      <section id="pc-check" role="tabpanel" aria-labelledby="pc-tab-check" hidden={stage !== 'check'}>{seenStages.has('check') && <CheckStage c={c} f={f} />}<Next to="run" /></section>
      <section id="pc-run" role="tabpanel" aria-labelledby="pc-tab-run" hidden={stage !== 'run'}><FactoryMonitor s={s} locale={locale} sources={false} /><Next to="found" /></section>
      <section id="pc-found" role="tabpanel" aria-labelledby="pc-tab-found" hidden={stage !== 'found'}>{seenStages.has('found') && <FoundStage s={s} c={c} f={f} />}</section>
    </div>
  );
}

type F = (text: string, v: Record<string, string | number>) => string;

// ── 1. 데이터 ──
function DataStage({ s, c, f, locale }: { s: S; c: S; f: F; locale: string }) {
  const [src, setSrc] = useState<'gateway' | 'mes' | 'asset'>('gateway');
  const [tick, setTick] = useState(0);
  const [pick, setPick] = useState<Pick>({ src: 'gateway', i: MEASURES.findIndex((e) => propOf(e.prop).sensor === 'TS-02') });
  const atTick = useMemo(() => MEASURES.map((e, i) => ({ e, i })).filter((x) => x.e.t === tick), [tick]);
  const mapped = pick.src === 'gateway' ? mapMeasure(MEASURES[pick.i]) : pick.src === 'mes' ? mapBatch(BATCH_EVENTS[pick.i]) : mapAsset(pick.key);
  const choose = (k: typeof src) => { setSrc(k); setPick(k === 'gateway' ? { src: k, i: atTick.find((x) => propOf(x.e.prop).sensor === 'TS-02')?.i ?? atTick[0].i } : k === 'mes' ? { src: k, i: 0 } : { src: k, key: 'CNC-02/bearingTemperature' }); };
  const sel = (p: Pick) => JSON.stringify(p) === JSON.stringify(pick);
  const used = [...new Set(PROPS.flatMap((p) => [p.unit, p.limitUnit]))];
  // 단위가 재는 양 가운데, 여기서 쓰는 다른 단위와 가장 많이 겹치는 것을 보여 준다.
  const kindOf = (u: string) => [...UNITS[u].kinds].sort((x, y) => used.filter((o) => UNITS[o].kinds.includes(y)).length - used.filter((o) => UNITS[o].kinds.includes(x)).length)[0];
  const downloadNt = () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([ONTO.ntriples], { type: 'application/n-triples' })); a.download = 'factory-ontology-excerpt.nt'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); };
  return (
    <>
      <h2>{c.src_title}</h2>
      <div className="pc-src" role="group" aria-label={c.src_title}>
        {(['gateway', 'mes', 'asset'] as const).map((k) => (
          <button key={k} type="button" aria-pressed={src === k} onClick={() => choose(k)}>
            <strong>{c[`src_${k}`]}</strong>
            <span>{f(c[`src_${k}_note`], { count: k === 'gateway' ? MEASURES.length : k === 'mes' ? BATCH_EVENTS.length : PROPS.length })}</span>
          </button>
        ))}
      </div>
      <div className="pc-map">
        <div className="pc-raw">
          {src === 'gateway' && (
            <>
              <label className="pc-time"><span className="mono">{clock(tick)}</span><input type="range" min={0} max={END} step={5} value={tick} aria-label={c.time} onChange={(e) => { const t = Number(e.target.value); setTick(t); const cur = pick.src === 'gateway' ? propOf(MEASURES[pick.i].prop).sensor : ''; const nx = MEASURES.findIndex((x) => x.t === t && propOf(x.prop).sensor === cur); const first = MEASURES.findIndex((x) => x.t === t); setPick({ src: 'gateway', i: nx >= 0 ? nx : first }); }} /></label>
              <ul className="pc-lines mono" lang="en">{atTick.map(({ e, i }) => <li key={i}><button type="button" aria-pressed={sel({ src: 'gateway', i })} onClick={() => setPick({ src: 'gateway', i })}>{gatewayLine(e)}</button></li>)}</ul>
            </>
          )}
          {src === 'mes' && (
            <ul className="pc-lines mono" lang="en">
              <li className="pc-head">lot,work_center,event,time</li>
              {BATCH_EVENTS.map((e, i) => <li key={i}><button type="button" aria-pressed={sel({ src: 'mes', i })} onClick={() => setPick({ src: 'mes', i })}>{mesLine(e)}</button></li>)}
            </ul>
          )}
          {src === 'asset' && (
            <div className="pc-scroll"><table className="pc-table">
              <thead><tr><th>{c.col_equip}</th><th>{c.col_sensor}</th><th>{c.col_prop}</th><th>{c.col_sends}</th><th>{c.col_limit}</th></tr></thead>
              <tbody>{PROPS.map((p) => (
                <tr key={p.key} className={sel({ src: 'asset', key: p.key }) ? 'sel' : undefined} onClick={() => setPick({ src: 'asset', key: p.key })}>
                  <td className="mono"><button type="button" className="linklike" onClick={() => setPick({ src: 'asset', key: p.key })}>{p.equip}</button></td><td className="mono">{p.sensor}</td><td>{s[`prop_${p.id}`]}</td>
                  <td className="mono">{code(p.unit)}</td><td className="mono">{p.limit} {code(p.limitUnit)}{p.unit !== p.limitUnit && <span className="pc-flag">{c.convert}</span>}</td>
                </tr>
              ))}</tbody>
            </table></div>
          )}
        </div>
        <div className="pc-arrow" aria-hidden="true">→</div>
        <div className="pc-mapped">
          <h3>{c.map_title}</h3>
          <div className="pc-scroll"><table className="pc-table">
            <thead><tr><th>{c.map_field}</th><th>{c.map_value}</th><th>{c.map_term}</th><th>{c.map_how}</th></tr></thead>
            <tbody>{mapped.rows.map((r, i) => <tr key={i}><td className="mono">{r.field}</td><td className="mono">{r.value}</td><td className="mono" lang="en">{r.term}</td><td className="small">{c[`how_${r.how}`]}</td></tr>)}</tbody>
          </table></div>
          <h3>{c.out_title}</h3>
          <pre className="pc-ttl" lang="en"><code>{mapped.turtle}</code></pre>
        </div>
      </div>

      <h2>{c.codes_title}</h2>
      <p className="pc-note">{c.codes_note}</p>
      <div className="pc-scroll"><table className="pc-table">
        <thead><tr><th>{c.col_code}</th><th>{c.col_unit}</th><th>{c.col_kind}</th><th>{c.col_si}</th></tr></thead>
        <tbody>{used.map((u) => (
          <tr key={u}><td className="mono">{CODES[u.replace(UNIT, '')]}</td><td><a href={u} target="_blank" rel="noopener noreferrer" lang="en">{UNITS[u].label}</a> <span className="mono muted">unit:{u.replace(UNIT, '')}</span></td>
            <td lang="en">{ontoLabel(kindOf(u))}</td><td className="mono">{siFormula(u)}</td></tr>
        ))}</tbody>
      </table></div>

      <h2>{c.vocab_title}</h2>
      <p className="pc-note">{f(s.sourcesLede, { count: ONTO.sources.reduce((n, x) => n + x.triples, 0), date: ONTO.retrieved })}</p>
      <div className="pc-scroll"><table className="pc-table">
        <thead><tr><th>{s.srcName}</th><th>{s.srcVersion}</th><th>{s.srcTriples}</th><th>SHA-256</th></tr></thead>
        <tbody>{ONTO.sources.map((x) => <tr key={x.id}><td><a href={`/${locale}/ontologies/${x.hub}`}>{x.name}</a></td><td className="mono">{x.version || '—'}</td><td className="mono">{x.triples.toLocaleString(locale)} / {x.fileTriples.toLocaleString(locale)}</td><td className="mono muted" title={x.sha256}>{x.sha256.slice(0, 12)}…</td></tr>)}</tbody>
      </table></div>
      <p className="pc-note">{s.ownNote} <span className="mono" lang="en">ex:Vibration, ex:quantityKind, ex:bound, ex:start, ex:end, ex:locatedIn, ex:LimitAlert</span></p>
      <p><button type="button" className="btn ghost sm" onClick={downloadNt}>{s.downloadNt}</button></p>
    </>
  );
}

// ── 2. 정합성 ──
function CheckStage({ c, f }: { c: S; f: F }) {
  const [faults, setFaults] = useState<Set<Fault>>(new Set());
  const [run, setRun] = useState<CheckRun | null>(null);
  useEffect(() => { let live = true; runChecks(faults).then((r) => { if (live) setRun(r); }); return () => { live = false; }; }, [faults]);
  const toggle = (k: Fault) => setFaults((x) => { const n = new Set(x); if (n.has(k)) n.delete(k); else n.add(k); return n; });
  const checks = run && 'checks' in run ? run.checks : [];
  const rules = checks.filter((k) => k.kind === 'rule');
  const pass = rules.filter((k) => k.hits.length === 0).length;
  return (
    <div className="pc-check">
      <div>
        <p className={`pc-sum${run && rules.length && pass < rules.length ? ' bad' : ''}`} aria-live="polite">
          {!run ? c.ck_running : 'error' in run ? run.error : <><strong>{f(c.ck_sum, { total: rules.length, pass })}</strong><span>{f(c.ck_scope, { triples: run.triples, count: run.measurements })}</span></>}
        </p>
        {(['shape', 'meaning'] as const).map((g) => (
          <div key={g}>
            <h2>{c[`ck_${g}`]}</h2>
            <ul className="pc-checks">
              {checks.filter((k) => k.group === g).map((k) => {
                const st = k.kind === 'info' ? 'info' : k.hits.length ? 'fail' : 'ok';
                return (
                  <li key={k.id} className={st}>
                    <details open={st === 'fail'}>
                      <summary><span className="pc-mark" aria-hidden="true">{st === 'ok' ? '✓' : st === 'fail' ? '✕' : 'i'}</span><span className="pc-name">{c[`ck_${k.id}`]}</span><span className="pc-res">{st === 'ok' ? c.ck_pass : f(st === 'fail' ? c.ck_fail : c.ck_info, { count: k.hits.length })}</span></summary>
                      {k.hits.length > 0 && <ul className="pc-hits mono">{k.hits.map((h, i) => <li key={i}><strong>{h.node}</strong>{h.detail && <span>{h.detail}</span>}</li>)}</ul>}
                      <pre className="pc-ttl" lang="en"><code>{k.source.replace(/^(PREFIX|\s*#)[^\n]*\n/gm, '')}</code></pre>
                    </details>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </div>
      <aside className="pc-break">
        <h2>{c.break_title}</h2>
        <ul>{FAULTS.map((k) => <li key={k}><label><input type="checkbox" checked={faults.has(k)} onChange={() => toggle(k)} /><span>{c[`fault_${k}`]}</span></label></li>)}</ul>
        {faults.has('wrongUnit') && <p className="pc-note">{c.ck_shapeBlind}</p>}
      </aside>
    </div>
  );
}

// ── 4. 발견 ──
function FoundStage({ s, c, f }: { s: S; c: S; f: F }) {
  const [spans, setSpans] = useState<Span[] | null>(null);
  const [pct, setPct] = useState(0);
  const [failed, setFailed] = useState(false);
  const [hot, setHot] = useState<number | null>(null);
  useEffect(() => { let live = true; simulate((p) => { if (live) setPct(p); }).then((x) => { if (live) setSpans(x); }).catch(() => setFailed(true)); return () => { live = false; }; }, []);
  const stats = useMemo(() => naive(), []);
  if (failed) return <p className="notice warn">{s.loadError}</p>;
  if (!spans) return <p className="pc-wait" aria-live="polite">{f(c.fd_run, { pct })}<span className="pc-bar"><span style={{ width: `${pct}%` }} /></span></p>;

  const propName = (prop?: string) => { const p = PROPS.find((x) => `${x.equip}-${x.id}` === prop); return p ? s[`prop_${p.id}`] : ''; };
  const pOf = (prop?: string) => PROPS.find((x) => `${x.equip}-${x.id}` === prop);
  const range = (x: Span) => `${clock(x.from)}–${x.to != null ? clock(x.to) : clock(END)}`;
  const main = spans.filter((x) => x.rule !== 'hold').sort((a, b) => a.from - b.from);
  const holds = spans.filter((x) => x.rule === 'hold');
  const count = (r: string) => spans.filter((x) => x.rule === r).length;
  const falseAlarms = stats.reduce((n, x) => n + x.falseAlarm, 0), missed = stats.reduce((n, x) => n + x.missed, 0);
  const W = 920, L = 84, R = 12, ROW = 46, TOP = 22;
  const X = (t: number) => L + (t / END) * (W - L - R);
  const H = TOP + EQUIPMENT.length * ROW + 6;
  const title = (x: Span) => (x.rule === 'hold' ? `${s.rule_hold} · ${x.m.batch}` : x.rule === 'limit' ? `${s.rule_limit} · ${propName(x.m.prop)}` : `${s[`rule_${x.rule}`]} · ${x.rule === 'silent' ? x.m.s : pOf(x.m.prop)?.sensor}`);

  return (
    <>
      <dl className="pc-kpi">
        <div><dt>{c.k_found}</dt><dd>{main.length}</dd></div>
        <div><dt>{c.k_held}</dt><dd>{new Set(holds.map((x) => x.m.batch)).size}</dd></div>
        <div><dt>{c.k_false}</dt><dd>{falseAlarms}<small> / {stats.reduce((n, x) => n + x.n, 0)}</small></dd></div>
        <div><dt>{c.k_missed}</dt><dd>{missed}</dd></div>
      </dl>

      <h2>{c.tl_title}</h2>
      <div className="pc-scroll">
        <svg className="pc-tl" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={c.tl_title}>
          {[0, 60, 120, 180, 240].map((t) => <g key={t}><line x1={X(t)} x2={X(t)} y1={TOP - 4} y2={H} className="grid" /><text x={X(t)} y={12} textAnchor={t === 0 ? 'start' : t === END ? 'end' : 'middle'} className="tick">{clock(t)}</text></g>)}
          {EQUIPMENT.map((e, r) => {
            const y = TOP + r * ROW;
            return (
              <g key={e.id}>
                <text x={0} y={y + 20} className="row">{e.id}</text>
                <line x1={L} x2={W - R} y1={y + ROW - 1} y2={y + ROW - 1} className="grid" />
                {BATCHES.filter((b) => b.equip === e.id).map((b) => { const held = holds.some((h) => h.m.batch === b.batch); return <g key={b.batch}><rect x={X(b.start) + 1} width={Math.max(2, X(b.end ?? END) - X(b.start) - 2)} y={y + 28} height={10} rx={2} className={`batch${held ? ' held' : ''}`}><title>{`${b.batch} ${clock(b.start)}–${b.end != null ? clock(b.end) : ''}${held ? ` · ${s.rule_hold}` : ''}`}</title></rect><text x={X(b.start) + 5} y={y + 36.5} className={`lot${held ? ' held' : ''}`}>{b.batch.replace('LOT-', '')}</text></g>; })}
                {main.filter((x) => x.m.eq === e.id).map((x) => <rect key={x.id} x={X(x.from)} width={Math.max(4, X(x.to ?? END) - X(x.from))} y={y + 8} height={14} rx={2} className={`span ${x.rule}${hot === x.id ? ' hot' : ''}`} onPointerEnter={() => setHot(x.id)} onPointerLeave={() => setHot(null)}><title>{`${title(x)} ${range(x)}`}</title></rect>)}
              </g>
            );
          })}
        </svg>
      </div>
      <ul className="pc-legend small">
        <li><i className="limit" />{c.lg_limit}</li><li><i className="unit" />{c.lg_unit}</li><li><i className="silent" />{c.lg_silent}</li><li><i className="batch" />{c.lg_batch}</li><li><i className="batch held" />{c.lg_hold}</li>
      </ul>

      <h2>{c.fd_list}</h2>
      <ol className="pc-findings">
        {main.map((x) => {
          const p = pOf(x.m.prop);
          const pk = x.rule === 'limit' && p ? peakIn(p.key, x.from, x.to) : null;
          const held = holds.filter((h) => h.m.alert === `alert-${x.id}`);
          const rule = RULES.find((r) => r.id === x.rule)!;
          return (
            <li key={x.id} className={hot === x.id ? 'hot' : undefined} onPointerEnter={() => setHot(x.id)} onPointerLeave={() => setHot(null)}>
              <span className="mono pc-when">{range(x)}</span>
              <div>
                <p className="pc-what"><span className={`ms-sev ${rule.severity}`}>{s[`rule_${x.rule}`]}</span><strong>{x.m.eq}</strong> {x.rule === 'limit' ? propName(x.m.prop) : <span className="mono">{x.rule === 'silent' ? x.m.s : p?.sensor}</span>}</p>
                {x.rule === 'limit' && p && pk && <p className="mono pc-ev">{p.unit !== p.limitUnit ? `${pk.raw} ${sym(p.unit)} = ${n1(pk.conv)} ${sym(p.limitUnit)}` : `${n1(pk.conv)} ${sym(p.limitUnit)}`} &gt; {p.limit} {sym(p.limitUnit)} <span className="muted">· {clock(pk.t)}</span></p>}
                {x.rule === 'limit' && p && p.unit !== p.limitUnit && <p className="small">{f(c.fd_converted, { unit: sym(p.unit), limitUnit: sym(p.limitUnit) })}</p>}
                {x.rule === 'unit' && p && x.m.u && <p className="small">{f(s.unitMismatch, { unit: sym(x.m.u), kind: ontoLabel(ALIGN[p.kind].qk) })} {c.fd_unit}</p>}
                {x.rule === 'silent' && <p className="small">{c.fd_silent}</p>}
                {held.map((h) => { const b = BATCHES.find((y) => y.batch === h.m.batch); return <p key={h.id} className="pc-held"><span className="ms-sev high">{s.rule_hold}</span><strong className="mono">{h.m.batch}</strong>{b && <span className="mono muted"> {clock(b.start)}–{b.end != null ? clock(b.end) : '…'}</span>}</p>; })}
                <p className="pc-terms mono" lang="en">{rule.uses.map(tail).join(' · ')}</p>
              </div>
            </li>
          );
        })}
      </ol>

      <h2>{c.nv_title}</h2>
      <p className="pc-note">{c.nv_note}</p>
      <div className="pc-scroll"><table className="pc-table num">
        <thead><tr><th>{c.col_sensor}</th><th>{c.col_sends}</th><th>{c.col_limit}</th><th>{c.nv_n}</th><th>{c.nv_raw}</th><th>{c.nv_real}</th><th>{c.nv_false}</th><th>{c.nv_missed}</th></tr></thead>
        <tbody>{stats.map((x) => (
          <tr key={x.key} className={x.differs ? 'differs' : undefined}><td><span className="mono">{x.sensor}</span> <span className="muted">{x.equip}</span></td><td className="mono">{code(x.unit)}</td><td className="mono">{x.limit} {code(x.limitUnit)}</td><td>{x.n}</td><td>{x.raw}</td><td>{x.real}</td><td className={x.falseAlarm ? 'bad' : undefined}>{x.falseAlarm}</td><td className={x.missed ? 'bad' : undefined}>{x.missed}</td></tr>
        ))}</tbody>
      </table></div>

      <h2>{c.qa_title}</h2>
      <dl className="pc-qa">
        {(['limit', 'unit', 'silent', 'hold'] as const).map((r) => (
          <div key={r}><dt>{c[`q_${r}`]}</dt><dd><strong>{f(c.qa_count, { count: count(r) })}</strong> <span className="mono muted">{[...new Set(spans.filter((x) => x.rule === r).map((x) => (r === 'hold' ? x.m.batch : r === 'silent' ? x.m.s : r === 'unit' ? pOf(x.m.prop)?.sensor : x.m.eq)))].join(', ')}</span></dd></div>
        ))}
      </dl>
      <p className="pc-note">{c.limits}</p>
    </>
  );
}
