'use client';
import { useEffect, useMemo, useRef, useState } from 'react';

type ConceptRef = { id: string; kind: 'class' | 'property'; label: string; count: number; signature: string | null };
type Question = { question: string; type: string; tier: 'common' | 'some' | 'none'; concepts: ConceptRef[]; together: { slug: string; name: string }[]; togetherCount: number; keep: boolean; n: number };
type Basis = { total: number; read: number };
type Sheet = { name: string; s: Record<string, string>; types: Record<string, string>; field: Record<string, string> };
type Props = { locale: string; s: Record<string, string>; fields: { code: string; label: string; count: number }[]; types: Record<string, string>; sheets: Record<string, Sheet> };

const fill = (text: string, values: Record<string, string | number>) => text.replace(/\{(\w+)\}/g, (m, k) => (k in values ? String(values[k]) : m));
const TIER_RANK = { common: 0, some: 1, none: 2 };

export default function CqBuilder({ locale, s, fields, types, sheets }: Props) {
  const [lang, setLang] = useState(locale);
  const [domain, setDomain] = useState(fields[0]?.code ?? '');
  const [purpose, setPurpose] = useState('');
  const [count, setCount] = useState(15);
  const [basis, setBasis] = useState<Basis | null>(null);
  const [concepts, setConcepts] = useState<ConceptRef[]>([]);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [made, setMade] = useState<{ domain: string; lang: string; purpose: string; model: string; basis: Basis } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [byEvidence, setByEvidence] = useState(false);
  const results = useRef<HTMLDivElement>(null);
  const fieldLabel = fields.find((f) => f.code === domain)?.label ?? domain;

  // 분야를 고르면 그 분야 온톨로지가 공통으로 다루는 개념을 먼저 보여 준다. 모델은 부르지 않는다.
  useEffect(() => {
    let alive = true;
    setBasis(null);
    setConcepts([]);
    fetch('/api/cq', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ domain, ground: true }) })
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((d) => { if (alive) { setBasis(d.basis); setConcepts(d.concepts); } })
      .catch(() => {});
    return () => { alive = false; };
  }, [domain]);

  const generate = async () => {
    setBusy(true);
    setError('');
    try {
      const res = await fetch('/api/cq', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ domain, purpose, count, lang }) });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) { setError(s[`err_${d.error}`] || s.err_upstream_error); return; }
      setQuestions(d.questions.map((q: Omit<Question, 'keep' | 'n'>, i: number) => ({ ...q, keep: true, n: i })));
      setMade({ domain, lang, purpose: purpose.trim(), model: d.model, basis: d.basis });
      requestAnimationFrame(() => results.current?.scrollIntoView({ block: 'start' }));
    } catch {
      setError(s.err_upstream_error);
    } finally {
      setBusy(false);
    }
  };

  const shown = useMemo(() => (byEvidence ? [...questions].sort((a, b) => TIER_RANK[a.tier] - TIER_RANK[b.tier] || b.togetherCount - a.togetherCount || a.n - b.n) : questions), [questions, byEvidence]);
  const kept = questions.filter((q) => q.keep && q.question.trim());
  const patch = (n: number, p: Partial<Question>) => setQuestions((qs) => qs.map((q) => (q.n === n ? { ...q, ...p } : q)));
  // 내보내는 파일은 질문을 만든 언어의 문구로 쓴다.
  const out = sheets[made?.lang ?? locale] ?? sheets[locale];
  const evidence = (q: Question) => (q.tier === 'none' ? out.s.tier_none : q.concepts.map((c) => `${c.label} ${c.count}/${made?.basis.read ?? 0}`).join('; '));

  const save = (name: string, mime: string, text: string) => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([text], { type: mime }));
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  };
  const cell = (v: string) => v.replace(/\|/g, '\\|').replace(/\s+/g, ' ');
  const sheet = () => {
    if (!made) return '';
    const o = out.s;
    const head = [o.colNo, o.colQuestion, o.colType, o.colEvidence, o.colVerdict, o.colImportance, o.colRewrite];
    return [
      `# ${o.sheetTitle}: ${out.field[made.domain] ?? made.domain}`, '',
      `- ${o.purpose}: ${made.purpose}`,
      `- ${fill(o.sheetBasis, { read: made.basis.read, total: made.basis.total, model: made.model, date: new Date().toISOString().slice(0, 10) })}`, '',
      `## ${o.sheetHow}`, '', o.sheetHowBody, '',
      `| ${head.join(' | ')} |`, `| ${head.map(() => '---').join(' | ')} |`,
      ...kept.map((q, i) => `| ${i + 1} | ${cell(q.question)} | ${out.types[q.type] || q.type} | ${cell(evidence(q))} |  |  |  |`), '',
      `## ${o.sheetMissing}`, '', ...[1, 2, 3, 4, 5].map((i) => `${i}. ${o[`ask${i}`]}`), '',
      `> ${o.caution}`, '',
    ].join('\n');
  };
  const csv = () => {
    const esc = (v: string | number) => `"${String(v).replace(/"/g, '""')}"`;
    const o = out.s;
    const rows = [[o.colNo, o.colQuestion, o.colType, o.tierHead, o.colEvidence, o.colTogether, o.colVerdict, o.colImportance, o.colRewrite],
      ...kept.map((q, i) => [i + 1, q.question, out.types[q.type] || q.type, o[`tier_${q.tier}`], evidence(q), q.togetherCount, '', '', ''])];
    // 엑셀이 한글을 올바로 읽도록 BOM을 붙인다.
    return '﻿' + rows.map((r) => r.map(esc).join(',')).join('\r\n');
  };

  return (
    <div className="cq">
      <form className="cq-form" onSubmit={(e) => { e.preventDefault(); if (!busy) generate(); }}>
        <label>{s.field}
          <select value={domain} onChange={(e) => setDomain(e.target.value)}>
            {fields.map((f) => <option key={f.code} value={f.code}>{f.label} ({f.count})</option>)}
          </select>
        </label>
        <label className="wide">{s.purpose}
          <textarea value={purpose} onChange={(e) => setPurpose(e.target.value)} maxLength={600} rows={3} placeholder={s.purposePlaceholder} required minLength={10} />
        </label>
        <label>{s.language}
          <select value={lang} onChange={(e) => setLang(e.target.value)}>
            {Object.entries(sheets).map(([code, v]) => <option key={code} value={code} lang={code}>{v.name}</option>)}
          </select>
        </label>
        <label>{s.count}
          <select value={count} onChange={(e) => setCount(Number(e.target.value))}>{[10, 15, 20, 25].map((n) => <option key={n} value={n}>{n}</option>)}</select>
        </label>
        <button className="btn" type="submit" disabled={busy || purpose.trim().length < 10}>{busy ? s.generating : s.generate}</button>
      </form>
      <p className="small muted">{s.privacy}</p>
      {error && <p className="notice" role="alert">{error}</p>}

      <details className="cq-ground">
        <summary>{basis ? fill(s.groundTitle, { field: fieldLabel, read: basis.read, total: basis.total }) : s.groundLoading}</summary>
        <p className="small muted">{s.groundNote}</p>
        {(['class', 'property'] as const).map((kind) => (
          <div key={kind}>
            <h4>{kind === 'class' ? s.groundClasses : s.groundProperties}</h4>
            <div className="tags" lang="en">
              {concepts.filter((c) => c.kind === kind).slice(0, 60).map((c) => <span key={c.id} className="tag" title={c.signature || undefined}>{c.label}&nbsp;<span className="mono">{c.count}</span></span>)}
            </div>
          </div>
        ))}
      </details>

      <div ref={results} className="cq-results" aria-live="polite">
        {made && (
          <>
            <div className="cq-bar">
              <h2>{fill(s.resultTitle, { count: questions.length })}</h2>
              <label className="cq-check"><input type="checkbox" checked={byEvidence} onChange={(e) => setByEvidence(e.target.checked)} />{s.sortEvidence}</label>
            </div>
            <p className="cq-note">{s.caution}</p>
            <p className="legend cq-legend">
              <span><span className="tag ok">{s.tier_common}</span>{s.tier_common_note}</span>
              <span><span className="tag">{s.tier_some}</span>{s.tier_some_note}</span>
              <span><span className="tag cand">{s.tier_none}</span>{s.tier_none_note}</span>
            </p>
            <ul className="rows cq-list">
              {shown.map((q) => (
                <li key={q.n} className={q.keep ? undefined : 'off'}>
                  <div>
                    <div className="cq-q">
                      <input type="checkbox" checked={q.keep} onChange={(e) => patch(q.n, { keep: e.target.checked })} aria-label={s.keep} />
                      <textarea value={q.question} rows={2} onChange={(e) => patch(q.n, { question: e.target.value })} aria-label={s.colQuestion} />
                    </div>
                    {q.concepts.length > 0 && (
                      <p className="small muted cq-ev">
                        {q.concepts.map((c) => <span key={c.id} className="tag" lang="en" title={c.signature || undefined}>{c.label}&nbsp;<span className="mono">{c.count}/{made.basis.read}</span></span>)}
                      </p>
                    )}
                    {q.together.length > 0 && (
                      <p className="small muted cq-ev text">{fill(s.together, { count: q.togetherCount })}{' '}
                        {q.together.map((o, i) => <span key={o.slug} lang="en">{i > 0 && ', '}<a href={`/${locale}/ontologies/${o.slug}`}>{o.name}</a></span>)}
                      </p>
                    )}
                  </div>
                  <div className="side"><span className="tag">{types[q.type] || q.type}</span><span className={`tag ${q.tier === 'common' ? 'ok' : q.tier === 'none' ? 'cand' : ''}`}>{s[`tier_${q.tier}`]}</span></div>
                </li>
              ))}
            </ul>
            <div className="cq-export">
              <span className="small muted">{fill(s.kept, { count: kept.length, total: questions.length })}</span>
              <button type="button" className="btn ghost" disabled={!kept.length} onClick={() => save('competency-questions-review.md', 'text/markdown;charset=utf-8', sheet())}>{s.exportSheet}</button>
              <button type="button" className="btn ghost" disabled={!kept.length} onClick={() => save('competency-questions.csv', 'text/csv;charset=utf-8', csv())}>{s.exportCsv}</button>
            </div>
            <section className="cq-ask">
              <h3>{s.sheetMissing}</h3>
              <p className="small muted">{s.askNote}</p>
              <ol>{[1, 2, 3, 4, 5].map((i) => <li key={i}>{s[`ask${i}`]}</li>)}</ol>
            </section>
          </>
        )}
      </div>
    </div>
  );
}
