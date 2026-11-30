import Link from 'next/link';

export type EgoItem = { id: string; label: string; href: string | null; group: string };
const GROUP_STYLE: Record<string, { fill: string; dash?: string }> = {
  ontology: { fill: 'var(--bg)' },
  candidate: { fill: 'var(--bg)', dash: '4 3' },
  publication: { fill: '#f5a623' },
  repository: { fill: 'var(--fg-3)' },
};

// 중심 자원과 직접 연결된 자료만 방사형으로 배치하는 정적 SVG (서버 렌더링, 스크립트 불필요).
export default function EgoGraph({ center, items, title }: { center: string; items: EgoItem[]; title: string }) {
  const shown = items.slice(0, 22);
  const W = 760, H = 420, cx = W / 2, cy = H / 2;
  const clip = (s: string, n: number) => (s.length > n ? s.slice(0, n - 1) + '…' : s);
  return (
    <svg className="ego" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={title} >
      {shown.map((it, i) => {
        const a = (i / shown.length) * Math.PI * 2 - Math.PI / 2;
        const rx = 205, ry = 150 + (i % 2) * 28;
        const x = cx + Math.cos(a) * rx, y = cy + Math.sin(a) * ry;
        const st = GROUP_STYLE[it.group] || GROUP_STYLE.ontology;
        const anchor = Math.cos(a) > 0.25 ? 'start' : Math.cos(a) < -0.25 ? 'end' : 'middle';
        const tx = x + (anchor === 'start' ? 11 : anchor === 'end' ? -11 : 0), ty = anchor === 'middle' ? y + (Math.sin(a) > 0 ? 22 : -13) : y + 4;
        const node = (
          <>
            <circle cx={x} cy={y} r={7} fill={st.fill} stroke="var(--fg)" strokeWidth={1.5} strokeDasharray={st.dash} />
            <text x={tx} y={ty} textAnchor={anchor}>{clip(it.label, 26)}</text>
          </>
        );
        return (
          <g key={it.id + i}>
            <line x1={cx} y1={cy} x2={x} y2={y} stroke="var(--border-2)" strokeWidth={1} strokeDasharray={st.dash} />
            {it.href ? <Link href={it.href}>{node}</Link> : node}
          </g>
        );
      })}
      <circle cx={cx} cy={cy} r={13} fill="var(--fg)" />
      <text x={cx} y={cy + 32} textAnchor="middle" style={{ fontWeight: 600, fontSize: 14, paintOrder: 'stroke', stroke: 'var(--bg)', strokeWidth: 4 }}>{clip(center, 40)}</text>
    </svg>
  );
}
