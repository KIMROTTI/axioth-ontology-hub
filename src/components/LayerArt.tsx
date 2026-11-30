// 데이터 원천 – 온톨로지 층 – 활용을 쌓아 올린 그림. 좌표를 계산해 그리는 정적 SVG이며 색은 테마 변수를 따른다.
const S = 236; // 판 한 변
const CX = 0.9, CY = 0.4; // 투영 계수: 등각보다 조금 눕혀 가로로 넓게 보이게 한다
const OX = 240, OY = 486;
const iso = (x: number, y: number, z: number) => [OX + (x - y) * CX, OY + (x + y) * CY - S * CY * 2 - z] as const;
const pts = (list: (readonly [number, number])[]) => list.map((p) => p.map((n) => n.toFixed(1)).join(',')).join(' ');
const Z = { data: 0, onto: 138, apps: 276 };
const SLAB = 9;
const line = 'var(--border-2)', accent = 'var(--accent)', ink = 'var(--fg)', soft = 'var(--fg-3)';

type BoxProps = { x: number; y: number; z: number; w: number; d: number; h: number; top: string; side: string; stroke: string; opacity?: number };
function Box({ x, y, z, w, d, h, top, side, stroke, opacity = 1 }: BoxProps) {
  const t = z + h;
  return (
    <g stroke={stroke} strokeWidth={1} strokeLinejoin="round" fillOpacity={opacity}>
      <polygon points={pts([iso(x, y + d, t), iso(x + w, y + d, t), iso(x + w, y + d, z), iso(x, y + d, z)])} fill={side} />
      <polygon points={pts([iso(x + w, y, t), iso(x + w, y + d, t), iso(x + w, y + d, z), iso(x + w, y, z)])} fill={side} />
      <polygon points={pts([iso(x, y, t), iso(x + w, y, t), iso(x + w, y + d, t), iso(x, y + d, t)])} fill={top} />
    </g>
  );
}
// 원통(데이터베이스): 바닥의 원이 투영되면 가로로 긴 타원이 된다.
function Cylinder({ x, y, z, r, h }: { x: number; y: number; z: number; r: number; h: number }) {
  const [cx, by] = iso(x, y, z), ty = by - h, rx = r * Math.SQRT2 * CX, ry = r * Math.SQRT2 * CY;
  return (
    <g stroke={soft} strokeWidth={1}>
      <path d={`M${cx - rx} ${ty}V${by}A${rx} ${ry} 0 0 0 ${cx + rx} ${by}V${ty}`} fill="var(--bg-3)" />
      <path d={`M${cx - rx} ${ty + h * 0.45}A${rx} ${ry} 0 0 0 ${cx + rx} ${ty + h * 0.45}`} fill="none" />
      <ellipse cx={cx} cy={ty} rx={rx} ry={ry} fill="var(--bg-2)" />
    </g>
  );
}
// 판 위에 놓인 선분 (타일 안의 글줄·막대 표시에 쓴다)
function Seg({ a, b, z, stroke, width = 2 }: { a: [number, number]; b: [number, number]; z: number; stroke: string; width?: number }) {
  const p = iso(a[0], a[1], z), q = iso(b[0], b[1], z);
  return <line x1={p[0]} y1={p[1]} x2={q[0]} y2={q[1]} stroke={stroke} strokeWidth={width} strokeLinecap="round" />;
}
function Shadow({ z }: { z: number }) {
  return <polygon points={pts([iso(10, 10, z), iso(S + 10, 10, z), iso(S + 10, S + 10, z), iso(10, S + 10, z)])} fill="var(--fg)" opacity={0.05} />;
}
const Riser = ({ x, y, from, to }: { x: number; y: number; from: number; to: number }) => {
  const a = iso(x, y, from), b = iso(x, y, to);
  return (
    <g>
      <line x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} stroke={accent} strokeWidth={1.1} strokeDasharray="2 4" strokeLinecap="round" opacity={0.75} />
      <circle cx={a[0]} cy={a[1]} r={2} fill={accent} />
    </g>
  );
};

// 같은 자리(x, y)에 데이터·개념·활용을 놓아 세로로 이어지게 한다.
const SPOTS: [number, number][] = [[52, 52], [176, 48], [116, 122], [50, 186], [184, 178]];
const EDGES: [number, number][] = [[0, 1], [0, 2], [1, 2], [2, 3], [2, 4], [1, 4], [3, 4]];
const TILE = 96, GAP = 16, PAD = (S - TILE * 2 - GAP) / 2;
const TILES: [number, number][] = [[PAD, PAD], [PAD + TILE + GAP, PAD], [PAD, PAD + TILE + GAP], [PAD + TILE + GAP, PAD + TILE + GAP]];

export default function LayerArt({ label }: { label: string }) {
  const grid = [1, 2, 3, 4, 5].map((i) => (i * S) / 6);
  return (
    <svg className="layer-art" viewBox="0 0 480 526" role="img" aria-label={label}>
      {/* 아래: 데이터 원천. 원통은 데이터베이스, 얇은 판 묶음은 파일, 상자는 그 밖의 시스템 */}
      <Shadow z={Z.data - SLAB - 14} />
      <Box x={0} y={0} z={Z.data - SLAB} w={S} d={S} h={SLAB} top="var(--bg)" side="var(--bg-3)" stroke={line} />
      <Cylinder x={SPOTS[0][0]} y={SPOTS[0][1]} z={Z.data} r={17} h={34} />
      <Box x={SPOTS[1][0] - 18} y={SPOTS[1][1] - 18} z={Z.data} w={36} d={36} h={22} top="var(--bg-2)" side="var(--bg-3)" stroke={soft} />
      <Cylinder x={SPOTS[2][0]} y={SPOTS[2][1]} z={Z.data} r={20} h={50} />
      {[0, 7, 14].map((dz) => <Box key={dz} x={SPOTS[3][0] - 20} y={SPOTS[3][1] - 15} z={Z.data + dz} w={40} d={30} h={4} top="var(--bg-2)" side="var(--bg-3)" stroke={soft} />)}
      <Box x={SPOTS[4][0] - 17} y={SPOTS[4][1] - 17} z={Z.data} w={34} d={34} h={36} top="var(--bg-2)" side="var(--bg-3)" stroke={soft} />
      {SPOTS.map(([x, y], i) => <Riser key={i} x={x} y={y} from={Z.data + [34, 22, 50, 18, 36][i]} to={Z.onto - SLAB} />)}

      {/* 가운데: 온톨로지 층. 반투명한 판 위에 개념(점)과 관계(선) */}
      <Shadow z={Z.onto - SLAB - 16} />
      <Box x={0} y={0} z={Z.onto - SLAB} w={S} d={S} h={SLAB} top="var(--accent-soft)" side={accent} stroke={accent} opacity={0.92} />
      <g opacity={0.22}>
        {grid.map((g) => <Seg key={`x${g}`} a={[g, 0]} b={[g, S]} z={Z.onto} stroke={accent} width={0.7} />)}
        {grid.map((g) => <Seg key={`y${g}`} a={[0, g]} b={[S, g]} z={Z.onto} stroke={accent} width={0.7} />)}
      </g>
      {EDGES.map(([a, b], i) => <Seg key={i} a={SPOTS[a]} b={SPOTS[b]} z={Z.onto} stroke={accent} width={1.6} />)}
      {SPOTS.map(([x, y], i) => {
        const p = iso(x, y, Z.onto), hub = i === 2;
        return (
          <g key={i}>
            {hub && <ellipse cx={p[0]} cy={p[1]} rx={22} ry={10} fill={accent} opacity={0.16} />}
            <ellipse cx={p[0]} cy={p[1]} rx={hub ? 13 : 10.5} ry={hub ? 5.8 : 4.7} fill={hub ? accent : 'var(--bg)'} stroke={accent} strokeWidth={1.8} />
          </g>
        );
      })}
      {[0, 1, 3, 4].map((n, i) => <Riser key={i} x={TILES[i][0] + TILE / 2} y={TILES[i][1] + TILE / 2} from={Z.onto} to={Z.apps - SLAB} />)}

      {/* 위: 활용. 타일마다 검색창, 막대 차트, 글줄, 대화 모양을 간단히 그린다 */}
      <Shadow z={Z.apps - SLAB - 16} />
      <Box x={0} y={0} z={Z.apps - SLAB} w={S} d={S} h={SLAB} top="var(--bg)" side="var(--bg-3)" stroke={line} opacity={0.9} />
      {TILES.map(([x, y], i) => <Box key={i} x={x} y={y} z={Z.apps} w={TILE} d={TILE} h={5} top={i === 0 ? ink : 'var(--bg-2)'} side={i === 0 ? ink : 'var(--bg-3)'} stroke={i === 0 ? ink : soft} />)}
      {(() => {
        const z = Z.apps + 5.5, [a, b, c, d] = TILES;
        return (
          <g>
            <Seg a={[a[0] + 18, a[1] + 30]} b={[a[0] + 78, a[1] + 30]} z={z} stroke="var(--bg)" width={2.4} />
            <Seg a={[a[0] + 18, a[1] + 52]} b={[a[0] + 60, a[1] + 52]} z={z} stroke="var(--bg)" width={1.6} />
            <Seg a={[a[0] + 18, a[1] + 68]} b={[a[0] + 48, a[1] + 68]} z={z} stroke="var(--bg)" width={1.6} />
            {[26, 44, 62].map((dx, i) => <Seg key={dx} a={[b[0] + dx, b[1] + 76]} b={[b[0] + dx, b[1] + [50, 28, 40][i]]} z={z} stroke={i === 1 ? accent : soft} width={6} />)}
            {[26, 44, 62].map((dy, i) => <Seg key={dy} a={[c[0] + 20, c[1] + dy]} b={[c[0] + [76, 62, 70][i], c[1] + dy]} z={z} stroke={soft} width={2} />)}
            <Seg a={[d[0] + 22, d[1] + 32]} b={[d[0] + 58, d[1] + 32]} z={z} stroke={soft} width={7} />
            <Seg a={[d[0] + 40, d[1] + 60]} b={[d[0] + 76, d[1] + 60]} z={z} stroke={accent} width={7} />
          </g>
        );
      })()}
    </svg>
  );
}
