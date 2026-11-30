import type { FlowOut, FlowSrc } from '../../content/examples';

// 사례 한 건의 흐름 그림: 들어가는 것 → 온톨로지 → 나오는 것. 실제 화면을 캡처한 것이 아니라 원리를 그린 도식이다.
const line = 'var(--fg-3)', accent = 'var(--accent)', ink = 'var(--fg)', soft = 'var(--border-2)';

function SrcIcon({ kind }: { kind: FlowSrc }) {
  return (
    <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true" fill="none" stroke={line} strokeWidth="1.3">
      {kind === 'db' && <><ellipse cx="10" cy="5" rx="6" ry="2.4" /><path d="M4 5v10c0 1.3 2.7 2.4 6 2.4s6-1.1 6-2.4V5M4 10c0 1.3 2.7 2.4 6 2.4s6-1.1 6-2.4" /></>}
      {kind === 'doc' && <><path d="M5 2.5h7l3.5 3.5v11.5h-10.5z" /><path d="M12 2.5V6h3.5M7.5 10h5M7.5 13h5" /></>}
      {kind === 'web' && <><rect x="2.5" y="3.5" width="15" height="13" rx="1.5" /><path d="M2.5 7h15M5 10.5h6M5 13.5h9" /></>}
    </svg>
  );
}

function Outcome({ kind }: { kind: FlowOut }) {
  const row = (y: number, w: number, color = soft) => <rect x="14" y={y} width={w} height="5" rx="2.5" fill={color} />;
  return (
    <svg className="flow-out-art" viewBox="0 0 150 86" aria-hidden="true">
      <rect x="1" y="1" width="148" height="84" rx="8" fill="var(--bg)" stroke={soft} />
      {kind === 'search' && (
        <>
          {row(14, 74, accent)}{row(26, 110)}
          <text x="14" y="50" fontSize="13" fill="#f5a623" letterSpacing="2">★★★★<tspan fill={soft}>★</tspan></text>
          <rect x="14" y="60" width="38" height="14" rx="4" fill="var(--bg-3)" /><rect x="58" y="60" width="50" height="14" rx="4" fill="var(--bg-3)" />
        </>
      )}
      {kind === 'graph' && (
        <>
          <path d="M40 44L75 22M40 44L75 64M75 22L112 40M75 64L112 40M75 22L75 64" stroke={accent} strokeWidth="1.4" fill="none" />
          {[[40, 44], [75, 22], [75, 64], [112, 40]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r={i === 3 ? 7 : 5.5} fill={i === 3 ? accent : 'var(--bg)'} stroke={accent} strokeWidth="1.6" />)}
        </>
      )}
      {kind === 'bars' && (
        <>
          {[[14, 96, accent], [30, 70, line], [46, 52, line], [62, 30, soft]].map(([y, w, c], i) => <rect key={i} x="40" y={y as number} width={w as number} height="10" rx="2" fill={c as string} />)}
          {[14, 30, 46, 62].map((y) => <rect key={y} x="14" y={y + 2} width="20" height="5" rx="2.5" fill={soft} />)}
        </>
      )}
      {kind === 'merge' && (
        <>
          {[16, 34, 52, 70].map((y, i) => <g key={y}>{i > 0 && <line x1="10" y1={y - 7} x2="140" y2={y - 7} stroke="var(--border)" />}<circle cx="18" cy={y} r="3.5" fill={['#0070f3', '#f5a623', '#e5484d', '#0070f3'][i]} /><rect x="30" y={y - 2.5} width={[58, 44, 66, 50][i]} height="5" rx="2.5" fill={i === 0 ? line : soft} /><rect x="104" y={y - 5} width="34" height="10" rx="5" fill="var(--accent-soft)" /></g>)}
        </>
      )}
      {kind === 'pages' && (
        <>
          {[0, 1, 2].map((i) => <g key={i} transform={`translate(${18 + i * 40} 16)`}><rect width="34" height="54" rx="4" fill="var(--bg)" stroke={i === 0 ? accent : soft} strokeWidth={i === 0 ? 1.5 : 1} /><circle cx="17" cy="14" r="7" fill={i === 0 ? accent : 'var(--bg-3)'} /><rect x="6" y="28" width="22" height="4" rx="2" fill={soft} /><rect x="6" y="36" width="16" height="4" rx="2" fill={soft} /><rect x="6" y="44" width="20" height="4" rx="2" fill={soft} /></g>)}
        </>
      )}
      {kind === 'query' && (
        <>
          <rect x="10" y="10" width="130" height="24" rx="5" fill="var(--bg-2)" stroke={soft} />
          <text x="18" y="26" fontSize="10" fontFamily="var(--mono)" fill={accent}>SELECT ?x WHERE</text>
          {[46, 58, 70].map((y, i) => <g key={y}><rect x="14" y={y} width="36" height="5" rx="2.5" fill={i === 0 ? line : soft} /><rect x="58" y={y} width="34" height="5" rx="2.5" fill={soft} /><rect x="100" y={y} width="36" height="5" rx="2.5" fill={soft} /></g>)}
        </>
      )}
      {kind === 'link' && (
        <>
          <rect x="12" y="14" width="42" height="22" rx="5" fill="var(--bg-2)" stroke={soft} /><rect x="12" y="50" width="42" height="22" rx="5" fill="var(--bg-2)" stroke={soft} />
          <path d="M54 25C80 25 78 43 100 43M54 61C80 61 78 43 100 43" stroke={accent} strokeWidth="1.4" fill="none" />
          <circle cx="112" cy="43" r="12" fill={accent} /><text x="112" y="47" fontSize="10" textAnchor="middle" fill="var(--bg)" fontFamily="var(--mono)">ID</text>
        </>
      )}
      <rect x="0" y="0" width="0" height="0" fill={ink} />
    </svg>
  );
}

export default function CaseFlow({ from, src, via, out, kind, lang }: { from: string[]; src: FlowSrc; via: string[]; out: string; kind: FlowOut; lang: string }) {
  return (
    <div className="flow" lang={lang} role="img" aria-label={`${from.join(', ')} → ${via.join(', ')} → ${out}`}>
      <ul className="flow-from">{from.map((f) => <li key={f}><SrcIcon kind={src} /><span>{f}</span></li>)}</ul>
      <svg className="flow-arrow" viewBox="0 0 40 60" preserveAspectRatio="none" aria-hidden="true"><path d="M0 10C22 10 18 30 40 30M0 30H40M0 50C22 50 18 30 40 30" fill="none" stroke={soft} strokeWidth="1.2" vectorEffect="non-scaling-stroke" /></svg>
      <div className="flow-via"><svg width="26" height="26" viewBox="0 0 26 26" aria-hidden="true"><path d="M6 13L13 5M6 13L13 21M13 5L20 13M13 21L20 13" stroke={accent} strokeWidth="1.4" fill="none" /><circle cx="6" cy="13" r="3" fill="var(--bg)" stroke={accent} strokeWidth="1.5" /><circle cx="13" cy="5" r="3" fill="var(--bg)" stroke={accent} strokeWidth="1.5" /><circle cx="13" cy="21" r="3" fill="var(--bg)" stroke={accent} strokeWidth="1.5" /><circle cx="20" cy="13" r="3.4" fill={accent} /></svg><div className="mono" lang="en">{via.map((v) => <span key={v}>{v}</span>)}</div></div>
      <svg className="flow-arrow" viewBox="0 0 40 60" preserveAspectRatio="none" aria-hidden="true"><path d="M0 30H34M28 24l6 6-6 6" fill="none" stroke={soft} strokeWidth="1.2" vectorEffect="non-scaling-stroke" /></svg>
      <div className="flow-out"><Outcome kind={kind} /><p>{out}</p></div>
    </div>
  );
}
