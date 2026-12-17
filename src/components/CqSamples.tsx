'use client';

import { useState } from 'react';
import type { Sample, SampleId } from '../../content/cq-samples';

// 역량 질문 화면 위쪽의 예시. 실제로 만든 결과를 보여 주고, 누르면 그 목적을 입력란에 넣는다(CqBuilder가 받는다).
export const SAMPLE_EVENT = 'axioth:cq-sample';

type Text = { title: string; note: string; purpose: string; read: string; shown: string; sources: string; use: string; concepts: string; countNote: string };
type Props = { locale: string; samples: Record<SampleId, Sample>; text: Text; types: Record<string, string>; tiers: Record<string, string> };

const fg = 'var(--fg)', line = 'var(--border-2)', accent = 'var(--accent)', bg = 'var(--bg)';
const fill = (s: string, v: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (m, k) => (k in v ? String(v[k]) : m));

// 예시마다 하나씩: 목적에 나오는 것들을 선 그림으로. 강조색은 질문이 찾으려는 것에 둔다.
function SampleArt({ id }: { id: SampleId }) {
  if (id === 'factory')
    return (
      <svg className="cq-sample-art" viewBox="0 0 240 120" aria-hidden="true">
        <path d="M8 108H232" stroke={line} strokeWidth="1.5" />
        {[0, 1, 2].map((i) => (
          <g key={i} transform={`translate(${14 + i * 76} 44)`}>
            <rect x="0" y="0" width="60" height="50" rx="6" fill={bg} stroke={i === 1 ? accent : fg} strokeWidth="1.5" />
            <circle cx="30" cy="24" r="11" fill="none" stroke={i === 1 ? accent : fg} strokeWidth="1.5" />
            <circle cx="30" cy="24" r="3.5" fill={i === 1 ? accent : fg} />
            {[0, 60, 120, 180, 240, 300].map((a) => <path key={a} d={`M${30 + 11 * Math.cos((a * Math.PI) / 180)} ${24 + 11 * Math.sin((a * Math.PI) / 180)}L${30 + 15 * Math.cos((a * Math.PI) / 180)} ${24 + 15 * Math.sin((a * Math.PI) / 180)}`} stroke={i === 1 ? accent : fg} strokeWidth="2" />)}
            <rect x="12" y="50" width="8" height="14" fill={line} /><rect x="40" y="50" width="8" height="14" fill={line} />
          </g>
        ))}
        {/* 같은 고장이 되풀이되는 설비: 경고 표시 세 번 */}
        {[0, 1, 2].map((k) => <path key={k} d={`M${98 + k * 16} 28l6 -11l6 11z`} fill={accent} />)}
      </svg>
    );
  if (id === 'clinic')
    return (
      <svg className="cq-sample-art" viewBox="0 0 240 120" aria-hidden="true">
        <rect x="10" y="14" width="96" height="92" rx="8" fill={bg} stroke={fg} strokeWidth="1.5" />
        <path d="M10 34H106" stroke={fg} strokeWidth="1.5" /><path d="M32 8v12M84 8v12" stroke={fg} strokeWidth="1.5" />
        {[0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => {
          const x = 22 + (i % 3) * 26, y = 44 + Math.floor(i / 3) * 20, miss = i === 4;
          return <rect key={i} x={x} y={y} width="18" height="12" rx="3" fill={miss ? 'none' : line} stroke={miss ? accent : 'none'} strokeWidth="1.5" strokeDasharray={miss ? '3 2' : undefined} />;
        })}
        <g transform="translate(130 22)">
          <rect x="0" y="0" width="96" height="36" rx="18" fill={bg} stroke={fg} strokeWidth="1.5" />
          <path d="M48 0V36" stroke={fg} strokeWidth="1.5" /><rect x="1" y="1" width="47" height="34" rx="17" fill={line} />
        </g>
        <g transform="translate(130 68)">
          <rect x="0" y="0" width="96" height="36" rx="18" fill={bg} stroke={accent} strokeWidth="1.5" />
          <path d="M48 0V36" stroke={accent} strokeWidth="1.5" /><rect x="1" y="1" width="47" height="34" rx="17" fill="var(--accent-soft)" />
        </g>
        <path d="M118 40v40" stroke={accent} strokeWidth="1.5" strokeDasharray="3 3" />
      </svg>
    );
  return (
    <svg className="cq-sample-art" viewBox="0 0 240 120" aria-hidden="true">
      {/* 과제 → 데이터셋 → 논문, 논문에서 거슬러 올라간다 */}
      <rect x="8" y="40" width="58" height="42" rx="6" fill={bg} stroke={fg} strokeWidth="1.5" />
      <path d="M8 50H66" stroke={fg} strokeWidth="1.5" /><rect x="16" y="58" width="34" height="6" rx="3" fill={line} /><rect x="16" y="70" width="24" height="6" rx="3" fill={line} />
      <g transform="translate(92 38)">
        <ellipse cx="26" cy="8" rx="26" ry="8" fill={bg} stroke={fg} strokeWidth="1.5" />
        <path d="M0 8v30c0 4.4 11.6 8 26 8s26-3.6 26-8V8" fill="none" stroke={fg} strokeWidth="1.5" />
        <path d="M0 23c0 4.4 11.6 8 26 8s26-3.6 26-8" fill="none" stroke={fg} strokeWidth="1.5" />
      </g>
      <g transform="translate(176 26)">
        <path d="M0 0h40l14 14v56H0z" fill={bg} stroke={accent} strokeWidth="1.5" />
        <path d="M40 0v14h14" fill="none" stroke={accent} strokeWidth="1.5" />
        {[24, 34, 44, 54].map((y, i) => <rect key={y} x="8" y={y} width={[36, 30, 38, 22][i]} height="5" rx="2.5" fill={i === 0 ? accent : line} />)}
      </g>
      <path d="M66 61h20m-5-4l5 4-5 4M144 61h26m-5-4l5 4-5 4" stroke={fg} strokeWidth="1.5" fill="none" />
      <path d="M200 100C200 116 40 116 37 86" stroke={accent} strokeWidth="1.5" strokeDasharray="4 4" fill="none" />
      <path d="M33 92l4-7 4 7" stroke={accent} strokeWidth="1.5" fill="none" />
    </svg>
  );
}

export default function CqSamples({ locale, samples, text, types, tiers }: Props) {
  const ids = Object.keys(samples) as SampleId[];
  const [on, setOn] = useState<SampleId>(ids[0]);
  const s = samples[on];
  const first = s.questions.find((q) => q.concepts.length)?.concepts[0];
  const use = () => window.dispatchEvent(new CustomEvent(SAMPLE_EVENT, { detail: { purpose: s.purpose, lang: locale } }));
  return (
    <section className="cq-samples" aria-labelledby="cq-samples-h">
      <h2 className="sr-only" id="cq-samples-h">{text.title}</h2>
      <div className="cq-sample-tabs" role="tablist" aria-label={text.title}>
        {ids.map((id) => (
          <button key={id} type="button" role="tab" id={`cq-tab-${id}`} aria-selected={id === on} aria-controls="cq-sample-panel" className={id === on ? 'on' : undefined} onClick={() => setOn(id)}>
            {samples[id].title}
          </button>
        ))}
      </div>
      <div className="cq-sample" id="cq-sample-panel" role="tabpanel" aria-labelledby={`cq-tab-${on}`}>
        {/* 넣은 것: 목적 */}
        <div className="cq-sample-in">
          <SampleArt id={on} />
          <div className="cq-sample-input">
            <p className="cq-sample-label">{text.purpose}</p>
            <p className="cq-sample-purpose">{s.purpose}</p>
          </div>
          <button type="button" className="btn ghost" onClick={use}>{text.use}</button>
        </div>
        {/* 그 사이에 일어난 일 */}
        <div className="cq-sample-step">
          <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d="M8 2v11m-4-4l4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.5" /></svg>
          <p>
            {fill(text.read, { n: s.read })} {fill(text.shown, { n: s.questions.length, total: s.total })}
            <span className="cq-sample-sources">{text.sources}{' '}
              {s.sources.map((o, i) => <span key={o.slug} lang="en">{i > 0 && ', '}<a href={`/${locale}/ontologies/${o.slug}`}>{o.name}</a></span>)}
            </span>
          </p>
        </div>
        {/* 나온 것: 질문과 근거 */}
        <ul className="cq-sample-qs">
          {s.questions.map((q) => (
            <li key={q.q}>
              <div className="cq-sample-row">
                <p className="cq-sample-q">{q.q}</p>
                <span className={`tag ${q.tier === 'common' ? 'ok' : q.tier === 'none' ? 'cand' : ''}`}>{tiers[q.tier]}</span>
              </div>
              <p className="cq-sample-meta">
                <span className="cq-sample-type">{types[q.type] || q.type}</span>
                {q.concepts.length > 0 && <>{text.concepts}{' '}{q.concepts.map((c, i) => <span key={c.label} lang="en">{i > 0 && ', '}<b>{c.label}</b> <span className="mono">{c.count}/{s.read}</span></span>)}</>}
              </p>
            </li>
          ))}
        </ul>
        <p className="cq-sample-foot">{first && <>{fill(text.countNote, { label: first.label, count: first.count, read: s.read })} </>}{text.note}</p>
      </div>
    </section>
  );
}
