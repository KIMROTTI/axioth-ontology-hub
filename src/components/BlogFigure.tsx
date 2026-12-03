// 블로그 글의 그림. 화면의 색 변수(var(--fg) 등)로 그려 밝은·어두운 화면에서 모두 읽히고, 그림마다 글로 된 설명(figcaption)을 단다.
import type { FigName } from '../../content/pages';
import type { Locale } from '@/lib/locales';

type L = 'ko' | 'en';
const TXT = {
  ko: {
    modes: {
      caption: 'R2RML 매핑을 쓰는 세 가지 방식. 같은 매핑을 질의할 때 쓰는지(가상화), 주기적으로 전부 쓰는지(일괄 구체화), 바뀐 행에만 쓰는지(CDC)에 따라 지연이 0초, 갱신 주기, 수 초로 갈린다.',
      lanes: [
        { name: '1. 가상화', note: 'Ontop, Morph-RDB 등', steps: ['SPARQL 질의', 'SPARQL → SQL로 고쳐 쓰기', 'RDB'], lat: '지연 0', rev: true },
        { name: '2. 일괄 구체화', note: '매일 밤 다시 만들기', steps: ['RDB', '테이블 전체에 R2RML', '트리플 저장소'], lat: '갱신 주기만큼' },
        { name: '3. 변경분 반영 (CDC)', note: 'Debezium, 논리 복제', steps: ['RDB 변경 로그', '바뀐 행에만 R2RML', '저장소 + 증분 추론'], lat: '수 초' },
      ],
    },
    cdc: {
      caption: 'CDC에서 행 하나가 바뀌었을 때. 같은 R2RML 템플릿으로 옛 행과 새 행의 트리플을 만들어 차이만 지우고 넣는다. 추론으로 생긴 사실도 거둔 뒤, 다른 근거가 있으면 다시 유도한다(DRed 방식).',
      event: '변경 이벤트', mapping: 'R2RML 템플릿', store: '트리플 저장소에서 일어나는 일',
      del: '지움', ins: '넣음', derivedDel: '추론으로 생긴 사실도 거둠', rederive: '주문 1043이 아직 결제 상태라 다시 유도됨',
    },
    choose: {
      caption: '고를 때의 두 축: 얼마나 최신이어야 하는지와 어떤 추론이 필요한지. 셋째 조건인 운영 DB 부하는 가상화를 쓸 수 있는지를 가른다.',
      x: '필요한 최신성', xs: ['하루', '수 분', '수 초', '0초'], y: '필요한 추론', ys: ['없음', 'OWL 2 QL', 'OWL RL · 규칙'],
      boxes: { batch: '일괄 구체화', virt: '가상화', cdc: 'CDC + 증분 추론', mix: '섞어 쓰기: 가상화 + CDC 저장소를 SERVICE로 연합' },
      load: '운영 DB에 질의 부하를 줄 수 없으면 가상화 대신 CDC 쪽으로',
    },
  },
  en: {
    modes: {
      caption: 'Three ways to use an R2RML mapping. Apply it at query time (virtualisation), to the whole database on a schedule (batch materialisation), or only to changed rows (CDC); latency is zero, the refresh interval, or seconds.',
      lanes: [
        { name: '1. Virtualisation', note: 'Ontop, Morph-RDB, …', steps: ['SPARQL query', 'rewrite SPARQL into SQL', 'RDB'], lat: 'zero lag', rev: true },
        { name: '2. Batch materialisation', note: 'rebuilt every night', steps: ['RDB', 'R2RML over every table', 'triple store'], lat: 'refresh interval' },
        { name: '3. Change data capture', note: 'Debezium, logical replication', steps: ['RDB change log', 'R2RML on changed rows', 'store + incremental reasoning'], lat: 'seconds' },
      ],
    },
    cdc: {
      caption: 'One row changes under CDC. The same R2RML template produces the triples of the old and the new row; only the difference is deleted and inserted. Inferred facts are withdrawn too, then derived again if other support remains (the DRed approach).',
      event: 'Change event', mapping: 'R2RML template', store: 'What happens in the triple store',
      del: 'delete', ins: 'insert', derivedDel: 'inferred fact withdrawn', rederive: 'derived again: order 1043 is still paid',
    },
    choose: {
      caption: 'Two axes for choosing: how fresh answers must be and what reasoning is needed. A third condition, whether the production database may take query load, decides whether virtualisation is allowed at all.',
      x: 'Freshness needed', xs: ['a day', 'minutes', 'seconds', 'zero'], y: 'Reasoning needed', ys: ['none', 'OWL 2 QL', 'OWL RL · rules'],
      boxes: { batch: 'Batch materialisation', virt: 'Virtualisation', cdc: 'CDC + incremental reasoning', mix: 'Combine: virtualisation + CDC store, joined with SERVICE' },
      load: 'If the production DB cannot take query load, move from virtualisation towards CDC',
    },
  },
} as const;

const FONT = 'var(--sans)';
// 글자 길이로 상자 너비를 어림한다(한글은 한 글자를 더 넓게 친다).
const textW = (t: string, size = 12) => [...t].reduce((n, c) => n + (/[\u3131-\uD79D]/.test(c) ? size * 0.95 : size * 0.56), 0);
function Arrow({ x1, y1, x2, y2 }: { x1: number; y1: number; x2: number; y2: number }) {
  return <line x1={x1} y1={y1} x2={x2} y2={y2} stroke="var(--fg-2)" strokeWidth={1.5} markerEnd="url(#bf-arr)" />;
}
function Defs() {
  return <defs><marker id="bf-arr" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="var(--fg-2)" /></marker></defs>;
}
function Db({ x, y, label }: { x: number; y: number; label: string }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <path d="M0 6v28c0 4 18 7 40 7s40-3 40-7V6" fill="var(--bg)" stroke="var(--fg)" strokeWidth={1.4} />
      <ellipse cx={40} cy={6} rx={40} ry={6} fill="var(--bg-3)" stroke="var(--fg)" strokeWidth={1.4} />
      <text x={40} y={28} textAnchor="middle" fontSize={12} fontWeight={600} fill="var(--fg)">{label}</text>
    </g>
  );
}

function Modes({ t }: { t: (typeof TXT)[L]['modes'] }) {
  const W = 950, laneH = 104;
  return (
    <svg viewBox={`0 0 ${W} ${laneH * 3 + 8}`} role="img" aria-label={t.caption} style={{ fontFamily: FONT, width: '100%', height: 'auto' }}>
      <Defs />
      {t.lanes.map((l, i) => {
        const y = i * laneH + 4;
        const xs = [270, 475, 690];
        const bw = (st: string) => Math.max(140, textW(st) + 28);
        const pw = textW(l.lat) + 32;
        return (
          <g key={l.name}>
            <rect x={0} y={y} width={W} height={laneH - 8} rx={10} fill={i === 2 ? 'var(--accent-soft)' : 'var(--bg-2)'} stroke="var(--border)" />
            <text x={16} y={y + 36} fontSize={14} fontWeight={700} fill="var(--fg)">{l.name}</text>
            <text x={16} y={y + 56} fontSize={11.5} fill="var(--fg-2)">{l.note}</text>
            {l.steps.map((st, j) => {
              const cx = xs[j];
              const isDb = st === 'RDB';
              return (
                <g key={j}>
                  {isDb ? <Db x={cx - 40} y={y + 24} label="RDB" /> : (
                    <g>
                      <rect x={cx - bw(st) / 2} y={y + 26} width={bw(st)} height={40} rx={7} fill="var(--bg)" stroke={j === 1 ? 'var(--fg)' : 'var(--border-2)'} strokeWidth={j === 1 ? 1.4 : 1} />
                      <text x={cx} y={y + 50} textAnchor="middle" fontSize={12} fill="var(--fg)">{st}</text>
                    </g>
                  )}
                  {j < 2 && ('rev' in l
                    ? <Arrow x1={xs[j] + bw(st) / 2 + 4} y1={y + 46} x2={xs[j + 1] - (l.steps[j + 1] === 'RDB' ? 44 : bw(l.steps[j + 1]) / 2 + 4)} y2={y + 46} />
                    : <Arrow x1={xs[j] + (isDb ? 44 : bw(st) / 2 + 4)} y1={y + 46} x2={xs[j + 1] - bw(l.steps[j + 1]) / 2 - 4} y2={y + 46} />)}
                </g>
              );
            })}
            <rect x={W - 14 - pw} y={y + 32} width={pw} height={28} rx={14} fill={i === 1 ? 'var(--bg-3)' : 'var(--fg)'} />
            <text x={W - 14 - pw / 2} y={y + 50} textAnchor="middle" fontSize={12} fontWeight={600} fill={i === 1 ? 'var(--fg)' : 'var(--bg)'}>{l.lat}</text>
          </g>
        );
      })}
    </svg>
  );
}

function Cdc({ t }: { t: (typeof TXT)[L]['cdc'] }) {
  const mono = 'var(--mono)';
  const rows: { sign: string; text: string; tone: 'del' | 'ins' | 'derived' | 'again'; note?: string }[] = [
    { sign: '−', text: '<order/1042> :status "paid"', tone: 'del', note: t.del },
    { sign: '+', text: '<order/1042> :status "refunded"', tone: 'ins', note: t.ins },
    { sign: '−', text: '<order/1042> a :PaidOrder', tone: 'derived', note: t.derivedDel },
    { sign: '↺', text: '<customer/7> a :ActiveCustomer', tone: 'again', note: t.rederive },
  ];
  return (
    <svg viewBox="0 0 760 300" role="img" aria-label={t.caption} style={{ fontFamily: FONT, width: '100%', height: 'auto' }}>
      <Defs />
      <text x={0} y={16} fontSize={12} fontWeight={600} fill="var(--fg-2)">{t.event}</text>
      <rect x={0} y={26} width={220} height={112} rx={8} fill="var(--bg-2)" stroke="var(--border)" />
      <text fontFamily={mono} fontSize={11.5} fill="var(--fg)"><tspan x={12} y={50}>UPDATE orders</tspan><tspan x={12} y={70}>SET status = &apos;refunded&apos;</tspan><tspan x={12} y={90}>WHERE id = 1042;</tspan><tspan x={12} y={118} fill="var(--fg-2)">customer_id = 7</tspan></text>
      <Arrow x1={226} y1={82} x2={262} y2={82} />
      <text x={268} y={16} fontSize={12} fontWeight={600} fill="var(--fg-2)">{t.mapping}</text>
      <rect x={268} y={26} width={200} height={112} rx={8} fill="var(--bg)" stroke="var(--fg)" strokeWidth={1.4} />
      <text fontFamily={mono} fontSize={11} fill="var(--fg)"><tspan x={280} y={52}>rr:template</tspan><tspan x={280} y={70} fill="var(--accent)">&quot;…/order/{'{id}'}&quot;</tspan><tspan x={280} y={96} fill="var(--fg-2)">old row → old triples</tspan><tspan x={280} y={114} fill="var(--fg-2)">new row → new triples</tspan></text>
      <Arrow x1={474} y1={82} x2={510} y2={82} />
      <text x={516} y={16} fontSize={12} fontWeight={600} fill="var(--fg-2)">{t.store}</text>
      {rows.map((r, i) => {
        const y = 30 + i * 66;
        const strike = r.tone === 'del' || r.tone === 'derived';
        return (
          <g key={i}>
            <rect x={516} y={y} width={244} height={54} rx={8} fill={r.tone === 'ins' ? 'var(--accent-soft)' : 'var(--bg)'} stroke="var(--border-2)" strokeDasharray={r.tone === 'derived' || r.tone === 'again' ? '4 3' : undefined} />
            <text x={530} y={y + 24} fontSize={14} fontWeight={700} fill={r.tone === 'ins' ? 'var(--accent)' : 'var(--fg-2)'}>{r.sign}</text>
            <text x={550} y={y + 24} fontFamily={mono} fontSize={10.5} fill={strike ? 'var(--fg-2)' : 'var(--fg)'} textDecoration={strike ? 'line-through' : undefined}>{r.text}</text>
            <text x={550} y={y + 43} fontSize={11} fill="var(--fg-2)">{r.note}</text>
          </g>
        );
      })}
    </svg>
  );
}

function Choose({ t }: { t: (typeof TXT)[L]['choose'] }) {
  const X0 = 150, X1 = 750, Y0 = 250, Y1 = 30;
  const cx = (i: number) => X0 + ((i + 0.5) / t.xs.length) * (X1 - X0);
  const cy = (i: number) => Y0 - ((i + 0.5) / t.ys.length) * (Y0 - Y1);
  const box = (x: number, y: number, w0: number, label: string, strong = false) => { const w = Math.max(w0, textW(label) + 28); return (
    <g>
      <rect x={x - w / 2} y={y - 17} width={w} height={34} rx={8} fill={strong ? 'var(--fg)' : 'var(--bg)'} stroke="var(--fg)" strokeWidth={1.2} />
      <text x={x} y={y + 4} textAnchor="middle" fontSize={12} fontWeight={600} fill={strong ? 'var(--bg)' : 'var(--fg)'}>{label}</text>
    </g>
  ); };
  return (
    <svg viewBox="0 0 760 320" role="img" aria-label={t.caption} style={{ fontFamily: FONT, width: '100%', height: 'auto' }}>
      <Defs />
      {t.xs.map((_, i) => <line key={i} x1={X0 + (i / t.xs.length) * (X1 - X0)} x2={X0 + (i / t.xs.length) * (X1 - X0)} y1={Y1} y2={Y0} stroke="var(--border)" />)}
      {t.ys.map((_, i) => <line key={i} x1={X0} x2={X1} y1={Y0 - (i / t.ys.length) * (Y0 - Y1)} y2={Y0 - (i / t.ys.length) * (Y0 - Y1)} stroke="var(--border)" />)}
      <rect x={X0} y={Y1} width={X1 - X0} height={Y0 - Y1} fill="none" stroke="var(--border-2)" />
      {t.xs.map((x, i) => <text key={x} x={cx(i)} y={Y0 + 18} textAnchor="middle" fontSize={11.5} fill="var(--fg-2)">{x}</text>)}
      {t.ys.map((y, i) => <text key={y} x={X0 - 10} y={cy(i) + 4} textAnchor="end" fontSize={11.5} fill="var(--fg-2)">{y}</text>)}
      <text x={(X0 + X1) / 2} y={Y0 + 40} textAnchor="middle" fontSize={12} fontWeight={600} fill="var(--fg)">{t.x} →</text>
      <text x={22} y={(Y0 + Y1) / 2} fontSize={12} fontWeight={600} fill="var(--fg)" transform={`rotate(-90 22 ${(Y0 + Y1) / 2})`} textAnchor="middle">{t.y} →</text>
      {box(cx(0) + 30, cy(2) - 2, 150, t.boxes.batch)}
      {box(cx(3) - 10, cy(0) + 4, 120, t.boxes.virt)}
      {box(cx(2) - 30, cy(2) - 2, 190, t.boxes.cdc, true)}
      {box((cx(1) + cx(3)) / 2 + 20, cy(1) + 6, 300, t.boxes.mix)}
      <text x={X1} y={Y0 + 62} textAnchor="end" fontSize={11} fill="var(--fg-2)">{t.load}</text>
    </svg>
  );
}

export default function BlogFigure({ name, locale }: { name: FigName; locale: Locale }) {
  const t = TXT[locale === 'ko' ? 'ko' : 'en'];
  const [body, caption] = name === 'r2rml-modes' ? [<Modes key="m" t={t.modes} />, t.modes.caption] : name === 'r2rml-cdc' ? [<Cdc key="c" t={t.cdc} />, t.cdc.caption] : [<Choose key="h" t={t.choose} />, t.choose.caption];
  return (
    <figure className="blog-fig">
      <div className="blog-fig-art">{body}</div>
      <figcaption>{caption}</figcaption>
    </figure>
  );
}
