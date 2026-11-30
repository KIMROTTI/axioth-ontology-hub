import { ImageResponse } from 'next/og';

// 링크를 공유할 때 보이는 대표 이미지. 기본 글꼴에 한글이 없어 영어로만 쓴다.
export const alt = 'Axioth Ontology Hub: find, connect and read public ontologies';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

export default function Image() {
  const dots: [number, number, string][] = [[820, 150, '#0070f3'], [960, 250, '#f5a623'], [870, 380, '#e5484d'], [1040, 430, '#12a594'], [720, 300, '#8e4ec6'], [1080, 170, '#171717'], [760, 470, '#30a46c']];
  const edges: [number, number][] = [[0, 1], [0, 4], [1, 2], [1, 5], [2, 3], [2, 6], [4, 2], [1, 3]];
  return new ImageResponse(
    (
      <div style={{ width: '100%', height: '100%', display: 'flex', background: '#ffffff', position: 'relative', fontFamily: 'sans-serif' }}>
        <svg width="1200" height="630" style={{ position: 'absolute', left: 0, top: 0 }}>
          {edges.map(([a, b], i) => <line key={i} x1={dots[a][0]} y1={dots[a][1]} x2={dots[b][0]} y2={dots[b][1]} stroke="#d4d4d4" strokeWidth="2" />)}
          {dots.map(([x, y, c], i) => <circle key={i} cx={x} cy={y} r={i === 1 ? 22 : 15} fill={c} />)}
        </svg>
        <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center', padding: '0 80px', width: 700 }}>
          <div style={{ display: 'flex', alignItems: 'center', fontSize: 34, color: '#171717' }}>
            <span style={{ fontWeight: 700 }}>axioth</span>
            <span style={{ margin: '0 16px', color: '#d4d4d4' }}>/</span>
            <span style={{ color: '#666666' }}>Ontology Hub</span>
          </div>
          <div style={{ fontSize: 62, fontWeight: 700, color: '#171717', lineHeight: 1.12, marginTop: 28, letterSpacing: -2 }}>Find, connect and read public ontologies</div>
          <div style={{ fontSize: 26, color: '#666666', marginTop: 26, lineHeight: 1.4 }}>A catalogue with class graphs, a map, an analysis lab and a beginner course.</div>
        </div>
      </div>
    ),
    size,
  );
}
