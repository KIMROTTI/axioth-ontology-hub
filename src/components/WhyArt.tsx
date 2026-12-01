import type { CSSProperties, ReactNode } from 'react';
import type { ArtName, ArtText } from '../../content/pages';

// "왜 온톨로지인가"의 그림. 정적 SVG와 HTML이며 색은 테마 변수를 따른다(홈 화면 그림과 같은 선 굵기와 강조색).
// 글은 content/pages.ts의 ART_TEXT에 있고, 그림 안에는 코드·IRI처럼 번역하지 않는 글자만 둔다.
// 비교 그림은 좌우 두 패널로 두고, 좁은 화면에서는 위아래로 쌓는다.

const fg = 'var(--fg)', line = 'var(--border-2)', soft = 'var(--fg-3)', accent = 'var(--accent)', accentSoft = 'var(--accent-soft)', bg = 'var(--bg)', warn = 'var(--warn)';
const mono = 'var(--mono)';

const figStyle: CSSProperties = { margin: '28px 0 32px' };
const gridStyle = (min = 260): CSSProperties => ({ display: 'grid', gap: 12, gridTemplateColumns: `repeat(auto-fit, minmax(min(${min}px, 100%), 1fr))` });
const panelStyle: CSSProperties = { border: '1px solid var(--border)', borderRadius: 'var(--r)', background: bg, padding: '14px 14px 12px', minWidth: 0 };
const headStyle: CSSProperties = { margin: '0 0 8px', fontSize: '0.8125rem', fontWeight: 600, lineHeight: 1.4 };
const subStyle: CSSProperties = { margin: '6px 0 0', fontSize: '0.8125rem', color: 'var(--fg-2)', lineHeight: 1.5 };
const capStyle: CSSProperties = { marginTop: 10, fontSize: '0.875rem', color: 'var(--fg-2)', lineHeight: 1.6 };

function Fig({ children, cap, label }: { children: ReactNode; cap: string; label: string }) {
  return (
    <figure style={figStyle} aria-label={label}>
      {children}
      <figcaption style={capStyle}>{cap}</figcaption>
    </figure>
  );
}
function Panel({ head, sub, on, children }: { head: string; sub?: string; on?: boolean; children: ReactNode }) {
  return (
    <div style={{ ...panelStyle, ...(on ? { borderColor: accent } : {}) }}>
      <p style={{ ...headStyle, color: on ? accent : fg }}>{head}</p>
      {children}
      {sub && <p style={subStyle}>{sub}</p>}
    </div>
  );
}
const Svg = ({ w, h, children }: { w: number; h: number; children: ReactNode }) => (
  <svg viewBox={`0 0 ${w} ${h}`} width="100%" style={{ display: 'block', height: 'auto' }} aria-hidden="true" fontFamily="inherit">{children}</svg>
);

// 글자 폭 어림값: 한중일 글자는 넓게, 나머지는 좁게 잡는다.
const tw = (s: string, size = 12) => [...s].reduce((n, c) => n + (/[ᄀ-￿]/.test(c) ? size : size * 0.58), 0);

// 표 카드: 머리글과 열 이름 몇 줄. hi번째 줄을 강조한다.
function Table({ x, y, title, rows, hi, on }: { x: number; y: number; title: string; rows: string[]; hi: number; on?: boolean }) {
  const w = 112, rh = 20;
  return (
    <g>
      <rect x={x} y={y} width={w} height={22 + rows.length * rh} rx="6" fill={bg} stroke={fg} strokeWidth="1.5" />
      <path d={`M${x} ${y + 22}H${x + w}`} stroke={fg} strokeWidth="1.5" />
      <text x={x + 10} y={y + 15} fontSize="11" fontWeight="600" fill={fg}>{title}</text>
      {rows.map((r, i) => (
        <g key={r}>
          {i === hi && <rect x={x + 4} y={y + 25 + i * rh} width={w - 8} height={rh - 4} rx="3" fill={on ? accentSoft : 'var(--bg-3)'} />}
          <text x={x + 10} y={y + 37 + i * rh} fontSize="11" fontFamily={mono} fill={i === hi ? fg : soft}>{r}</text>
        </g>
      ))}
    </g>
  );
}

function Meaning({ t }: { t: ArtText['meaning'] }) {
  const A = { title: 'System A · crm', rows: ['customer_id', 'name', 'email'] };
  const B = { title: 'System B · billing', rows: ['client_no', 'company', 'tel'] };
  return (
    <Fig cap={t.cap} label={`${t.a} / ${t.b}`}>
      <div style={gridStyle()}>
        <Panel head={t.a}>
          <Svg w={300} h={176}>
            <Table x={14} y={8} {...A} hi={0} />
            <Table x={174} y={8} {...B} hi={0} />
            <path d="M126 41C146 41 146 90 138 126M174 41C154 41 154 90 162 126" stroke={soft} strokeWidth="1.5" strokeDasharray="4 4" fill="none" />
            <text x={150} y={28} textAnchor="middle" fontSize="20" fontWeight="600" fill={soft}>?</text>
            <path d="M104 126h80l10 10v32h-90z" fill={bg} stroke={fg} strokeWidth="1.5" />
            <path d="M184 126v10h10" stroke={fg} strokeWidth="1.5" fill="none" />
            <text x={149} y={155} textAnchor="middle" fontSize="10.5" fontFamily={mono} fill={fg}>mapping.py</text>
          </Svg>
        </Panel>
        <Panel head={t.b} on>
          <Svg w={300} h={176}>
            <Table x={14} y={8} {...A} hi={0} on />
            <Table x={174} y={8} {...B} hi={0} on />
            <path d="M126 41C146 41 140 110 136 132M174 41C154 41 160 110 164 132" stroke={accent} strokeWidth="1.5" fill="none" />
            <path d="M131 127l5 7 4-8M169 127l-5 7-4-8" stroke={accent} strokeWidth="1.5" fill="none" strokeLinejoin="round" />
<rect x={70} y={138} width={160} height={28} rx="14" fill={accent} />
            <text x={150} y={156} textAnchor="middle" fontSize="11" fontFamily={mono} fill={bg}>ex:customer/1029</text>
          </Svg>
        </Panel>
      </div>
    </Fig>
  );
}

function Mapping({ t }: { t: ArtText['mapping'] }) {
  const c = [150, 84], r = 60;
  const pts = [0, 1, 2, 3, 4].map((i) => [c[0] + r * Math.sin((i * 2 * Math.PI) / 5), c[1] - r * Math.cos((i * 2 * Math.PI) / 5)].map((v) => +v.toFixed(1)));
  const node = (p: number[], i: number) => (
    <g key={i}>
      <circle cx={p[0]} cy={p[1]} r="13" fill={bg} stroke={fg} strokeWidth="1.5" />
      <text x={p[0]} y={p[1] + 4} textAnchor="middle" fontSize="11" fontWeight="600" fill={fg}>{'ABCDE'[i]}</text>
    </g>
  );
  const pairs = pts.flatMap((p, i) => pts.slice(i + 1).map((q) => [p, q]));
  return (
    <Fig cap={t.cap} label={`${t.a} / ${t.b}`}>
      <div style={gridStyle(220)}>
        <Panel head={t.a}>
          <Svg w={300} h={164}>
            {pairs.map(([p, q], i) => <path key={i} d={`M${p[0]} ${p[1]}L${q[0]} ${q[1]}`} stroke={warn} strokeWidth="1.5" opacity="0.75" />)}
            {pts.map(node)}
          </Svg>
        </Panel>
        <Panel head={t.b} on>
          <Svg w={300} h={164}>
            {pts.map((p, i) => <path key={i} d={`M${p[0]} ${p[1]}L${c[0]} ${c[1]}`} stroke={accent} strokeWidth="1.5" />)}
            {pts.map(node)}
            <circle cx={c[0]} cy={c[1]} r="18" fill={accent} />
            <path d={`M${c[0]} ${c[1] - 8}L${c[0] + 8} ${c[1] + 6}H${c[0] - 8}z`} fill="none" stroke={bg} strokeWidth="1.5" strokeLinejoin="round" />
          </Svg>
        </Panel>
      </div>
    </Fig>
  );
}

function Subclass({ t }: { t: ArtText['subclass'] }) {
  // 들여쓴 나무 모양: [깊이, 이름, 코드]
  const rows: [number, string, string][] = [[0, t.root, ''], [1, t.ihd, 'I20–I25'], [2, t.angina, 'I20'], [2, t.mi, 'I21'], [1, t.hf, 'I50']];
  const y0 = 10, step = 36;
  return (
    <Fig cap={t.cap} label={`${t.a} / ${t.b}`}>
      <div style={gridStyle()}>
        <Panel head={t.a}>
          <Svg w={300} h={190}>
            <rect x={6} y={8} width={288} height={112} rx="8" fill="var(--bg-2)" stroke={line} strokeWidth="1" />
            {['SELECT * FROM diagnosis', "WHERE code IN ('I20', 'I21',", "  'I22', 'I24', 'I25')"].map((l, i) => (
              <text key={i} x={18} y={34 + i * 22} fontSize="11.5" fontFamily={mono} fill={fg} style={{ whiteSpace: 'pre' }}>{l}</text>
            ))}
            <text x={18} y={104} fontSize="11.5" fontFamily={mono} fill={soft}>-- I50 ?</text>
            <rect x={6} y={138} width={Math.min(288, tw(`I50 ${t.hf} · ${t.missed}`, 12) + 34)} height={30} rx="15" fill="var(--warn-soft)" stroke={warn} strokeWidth="1.5" />
            <path d="M20 147l10 10M30 147l-10 10" stroke={warn} strokeWidth="1.8" />
            <text x={38} y={157} fontSize="12" fill={fg}><tspan fontFamily={mono}>I50</tspan> {t.hf} · {t.missed}</text>
          </Svg>
        </Panel>
        <Panel head={t.b} on>
          <Svg w={300} h={190}>
            {rows.map(([d, name, code], i) => {
              const x = 8 + d * 26, y = y0 + i * step, w = Math.min(292 - x, tw(name) + tw(code, 11) + 30);
              const parentY = rows.slice(0, i).reduceRight((acc, r, j) => (acc === -1 && r[0] === d - 1 ? y0 + j * step : acc), -1);
              return (
                <g key={i}>
                  {d > 0 && <path d={`M${x - 14} ${parentY + 26}V${y + 13}H${x}`} stroke={accent} strokeWidth="1.5" fill="none" />}
                  <rect x={x} y={y} width={w} height={26} rx="6" fill={d === 0 ? accent : accentSoft} stroke={accent} strokeWidth="1.5" />
                  <text x={x + 10} y={y + 17} fontSize="12" fontWeight={d === 0 ? 600 : 400} fill={d === 0 ? bg : fg}>{name}</text>
                  <text x={x + w - 10} y={y + 17} textAnchor="end" fontSize="11" fontFamily={mono} fill={d === 0 ? bg : 'var(--fg-2)'}>{code}</text>
                </g>
              );
            })}
          </Svg>
        </Panel>
      </div>
    </Fig>
  );
}

function Vector({ t }: { t: ArtText['vector'] }) {
  const q = [128, 96], R = 50;
  // 회색: 관련 없는 항목, 파랑: 관련 있는 항목. 좌표는 고정해 두어 늘 같은 그림이 나온다.
  const grey = [[40, 30], [70, 60], [200, 40], [250, 70], [30, 150], [90, 170], [180, 170], [220, 130], [270, 160], [60, 110], [160, 30], [110, 135], [150, 70], [240, 20], [20, 80], [280, 110]];
  const rel = [[110, 80], [150, 110], [140, 128], [250, 100], [262, 124], [36, 182], [205, 92]];
  const inside = (p: number[]) => Math.hypot(p[0] - q[0], p[1] - q[1]) <= R;
  const star = (x: number, y: number) => `M${x} ${y - 9}L${x + 2.6} ${y - 3}L${x + 9} ${y - 2.8}L${x + 4} ${y + 1.6}L${x + 5.6} ${y + 8}L${x} ${y + 4.4}L${x - 5.6} ${y + 8}L${x - 4} ${y + 1.6}L${x - 9} ${y - 2.8}L${x - 2.6} ${y - 3}z`;
  const hubs = [[118, 58], [118, 134]];
  const leaves = [[214, 18], [234, 46], [240, 76], [214, 104], [240, 132], [234, 162], [214, 186]];
  return (
    <Fig cap={t.cap} label={`${t.a} / ${t.b}`}>
      <div style={gridStyle()}>
        <Panel head={t.a} sub={t.aNote}>
          <Svg w={300} h={200}>
            <circle cx={q[0]} cy={q[1]} r={R} fill="var(--bg-2)" stroke={soft} strokeWidth="1.5" strokeDasharray="4 4" />
            {grey.map((p, i) => <circle key={i} cx={p[0]} cy={p[1]} r="5" fill={line} />)}
            {rel.map((p, i) => inside(p)
              ? <circle key={i} cx={p[0]} cy={p[1]} r="6" fill={accent} />
              : <g key={i}><circle cx={p[0]} cy={p[1]} r="6" fill={bg} stroke={accent} strokeWidth="1.8" /><circle cx={p[0]} cy={p[1]} r="11" fill="none" stroke={warn} strokeWidth="1.2" strokeDasharray="2 3" /></g>)}
            <path d={star(q[0], q[1])} fill={fg} />
            <text x={q[0]} y={q[1] - 14} textAnchor="middle" fontSize="11" fill={fg}>{t.query}</text>
          </Svg>
        </Panel>
        <Panel head={t.b} sub={t.bNote} on>
          <Svg w={300} h={200}>
            {hubs.map((h, i) => <path key={i} d={`M40 96L${h[0]} ${h[1]}`} stroke={fg} strokeWidth="1.5" />)}
            {leaves.map((l, i) => { const h = hubs[i < 4 ? 0 : 1]; return <path key={i} d={`M${h[0]} ${h[1]}L${l[0]} ${l[1]}`} stroke={accent} strokeWidth="1.5" />; })}
            {hubs.map((h, i) => <circle key={i} cx={h[0]} cy={h[1]} r="9" fill={bg} stroke={fg} strokeWidth="1.5" />)}
            {leaves.map((l, i) => <circle key={i} cx={l[0]} cy={l[1]} r="6" fill={accent} />)}
            <path d={star(40, 96)} fill={fg} />
            <text x={40} y={122} textAnchor="middle" fontSize="11" fill={fg}>{t.query}</text>
            <path d="M256 18Q270 18 270 30V86L278 96L270 106V162Q270 186 256 186" stroke={accent} strokeWidth="1.5" fill="none" />
            <text x={286} y={100} fontSize="15" fontWeight="600" fill={accent}>7</text>
          </Svg>
        </Panel>
      </div>
    </Fig>
  );
}

// 한 계열의 막대 셋. 값은 막대 끝에 직접 적고, 막대마다 title로 값을 다시 알려 준다.
function Bench({ t }: { t: ArtText['bench'] }) {
  const vals = [16.7, 54.2, 72.6];
  return (
    <Fig cap={t.cap} label={t.axis}>
      <div style={{ ...panelStyle, padding: '16px 18px 14px' }}>
        <p style={{ ...headStyle, fontFamily: mono, fontWeight: 400, color: 'var(--fg-2)' }}>{t.axis}</p>
        <div style={{ display: 'grid', gap: 14 }}>
          {vals.map((v, i) => (
            <div key={i} title={`${t.rows[i]}: ${v}%`}>
              <p style={{ margin: '0 0 5px', fontSize: '0.875rem', lineHeight: 1.45 }}>{t.rows[i]}</p>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <div style={{ flex: 1, height: 16, background: 'var(--bg-3)', borderRadius: '0 4px 4px 0' }}>
                  <div style={{ width: `${v}%`, height: '100%', background: i === 0 ? soft : accent, borderRadius: '0 4px 4px 0' }} />
                </div>
                <span style={{ fontFamily: mono, fontSize: '0.875rem', fontWeight: 500, minWidth: '3.6em', textAlign: 'right' }}>{v}%</span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </Fig>
  );
}

function StepIcon({ i }: { i: number }) {
  return (
    <Svg w={72} h={40}>
      {i === 0 && <><path d="M8 6h56a4 4 0 0 1 4 4v16a4 4 0 0 1-4 4H26l-10 8v-8H8a4 4 0 0 1-4-4V10a4 4 0 0 1 4-4z" fill={bg} stroke={fg} strokeWidth="1.5" /><text x={36} y={23} textAnchor="middle" fontSize="13" fontWeight="600" fill={fg}>?</text></>}
      {i === 1 && <><circle cx={36} cy={20} r={15} fill="var(--bg-2)" stroke={soft} strokeWidth="1.5" strokeDasharray="3 3" />{[[30, 16], [42, 24], [36, 12], [10, 30], [62, 10], [64, 32]].map((p, j) => <circle key={j} cx={p[0]} cy={p[1]} r="3.5" fill={j < 3 ? accent : line} />)}</>}
      {i === 2 && <><path d="M12 20L36 8M12 20L36 32M36 8L60 14M36 8L60 2M36 32L60 26M36 32L60 38" stroke={accent} strokeWidth="1.5" />{[[12, 20], [36, 8], [36, 32]].map((p, j) => <circle key={j} cx={p[0]} cy={p[1]} r="4.5" fill={j ? bg : fg} stroke={fg} strokeWidth="1.5" />)}{[[60, 14], [60, 2], [60, 26], [60, 38]].map((p, j) => <circle key={j} cx={p[0]} cy={p[1]} r="3.5" fill={accent} />)}</>}
      {i === 3 && <><rect x={4} y={6} width={40} height={6} rx="3" fill={fg} /><rect x={4} y={17} width={32} height={6} rx="3" fill={fg} /><rect x={4} y={28} width={24} height={6} rx="3" fill={line} /><rect x={48} y={14} width={20} height={14} rx="4" fill={accentSoft} stroke={accent} strokeWidth="1.5" /><path d="M53 21h10" stroke={accent} strokeWidth="1.5" /></>}
    </Svg>
  );
}
function Pipeline({ t }: { t: ArtText['pipeline'] }) {
  return (
    <Fig cap={t.cap} label={t.steps.map((s) => s.t).join(' → ')}>
      <ol style={{ ...gridStyle(150), listStyle: 'none', padding: 0, margin: 0 }}>
        {t.steps.map((s, i) => (
          <li key={i} style={{ ...panelStyle, ...(i === 2 ? { borderColor: accent } : {}), position: 'relative' }}>
            <span style={{ position: 'absolute', top: 10, right: 12, fontFamily: mono, fontSize: '0.75rem', color: 'var(--fg-3)' }}>{i + 1}{i < 3 ? ' →' : ''}</span>
            <div style={{ width: 72, marginBottom: 8 }}><StepIcon i={i} /></div>
            <p style={{ ...headStyle, margin: 0, color: i === 2 ? accent : fg }}>{s.t}</p>
            <p style={{ ...subStyle, margin: '4px 0 0', fontSize: '0.8125rem' }}>{s.d}</p>
          </li>
        ))}
      </ol>
    </Fig>
  );
}

function Quadrant({ t }: { t: ArtText['quadrant'] }) {
  const cell = (i: number) => {
    const on = i === 1;
    return (
      <div key={i} style={{ ...panelStyle, background: on ? accentSoft : bg, borderColor: on ? accent : 'var(--border)', minHeight: 96 }}>
        <p style={{ ...headStyle, color: on ? accent : fg, margin: 0 }}>{t.cells[i].t}</p>
        <p style={{ ...subStyle, margin: '4px 0 0' }}>{t.cells[i].d}</p>
      </div>
    );
  };
  const axis: CSSProperties = { fontSize: '0.75rem', color: 'var(--fg-2)', fontFamily: mono };
  const side: CSSProperties = { ...axis, alignSelf: 'center', textAlign: 'right', paddingRight: 2 };
  return (
    <Fig cap={t.cap} label={`${t.y} × ${t.x}`}>
      <div style={{ display: 'grid', gridTemplateColumns: 'auto 1fr 1fr', gap: 8 }}>
        <div style={{ ...axis, gridColumn: '1 / 4', fontWeight: 600 }}>↑ {t.y}</div>
        <span style={side}>{t.yHi}</span>{cell(0)}{cell(1)}
        <span style={side}>{t.yLo}</span>{cell(2)}{cell(3)}
        <span />
        <div style={{ ...axis, gridColumn: '2 / 4', display: 'flex', justifyContent: 'space-between', gap: 8 }}>
          <span>{t.xLo}</span><span style={{ fontWeight: 600 }}>{t.x} →</span><span>{t.xHi}</span>
        </div>
      </div>
    </Fig>
  );
}

export default function WhyArt({ name, t }: { name: ArtName; t: ArtText }) {
  switch (name) {
    case 'meaning': return <Meaning t={t.meaning} />;
    case 'mapping': return <Mapping t={t.mapping} />;
    case 'subclass': return <Subclass t={t.subclass} />;
    case 'vector': return <Vector t={t.vector} />;
    case 'bench': return <Bench t={t.bench} />;
    case 'pipeline': return <Pipeline t={t.pipeline} />;
    case 'quadrant': return <Quadrant t={t.quadrant} />;
  }
}
