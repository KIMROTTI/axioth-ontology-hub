// 블로그 대표 이미지(1200×630)의 원본 SVG를 만든다. PNG는 이 SVG를 IBM Plex 글꼴로 렌더링해 같은 폴더에 둔다.
// 사용: node scripts/build/blog-cover.mjs  →  public/blog/<slug>/cover-<lang>.svg
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');

// R2RML 실시간 글: RDB에서 나가는 세 갈래 레일. 레일 끝의 점과 오른쪽 "지금" 선 사이의 간격이 지연이다.
const COVERS = {
  'r2rml-real-time': {
    ko: { kicker: 'axioth 블로그', title: ['R2RML로 연결한 RDB,', '실시간성은 어떻게', '보장하나'], rails: [['가상화', '0초'], ['변경분 반영 (CDC)', '수 초'], ['일괄 구체화', '하루']], now: '지금' },
    en: { kicker: 'axioth blog', title: ['Keeping an R2RML-', 'mapped database', 'real time'], rails: [['Virtualisation', 'zero'], ['Change data capture', 'seconds'], ['Batch materialisation', 'a day']], now: 'now' },
  },
};

function coverR2rml(c, lang) {
  const font = lang === 'ko' ? "'IBM Plex Sans KR', 'IBM Plex Sans', sans-serif" : "'IBM Plex Sans', sans-serif";
  const nowX = 1050, y0 = 250, gap = 96, dbX = 670;
  const ends = [nowX, nowX - 70, dbX + 215];
  const rails = c.rails.map(([name, lag], i) => {
    const y = y0 + i * gap, end = ends[i], hot = i === 1;
    const col = hot ? '#0070f3' : '#171717';
    return `
  <path d="M${dbX + 142} ${y0 + 46} C ${dbX + 156} ${y0 + 46}, ${dbX + 146} ${y}, ${dbX + 170} ${y}" fill="none" stroke="#d4d4d4" stroke-width="2"/>
  <line x1="${dbX + 170}" y1="${y}" x2="${end}" y2="${y}" stroke="${col}" stroke-width="${hot ? 4 : 3}" stroke-linecap="round"/>
  ${end < nowX ? `<line x1="${end + 10}" y1="${y}" x2="${nowX}" y2="${y}" stroke="${col}" stroke-width="2" stroke-dasharray="3 7" opacity="0.45"/>` : ''}
  <circle cx="${end}" cy="${y}" r="${hot ? 11 : 9}" fill="${hot ? '#0070f3' : '#ffffff'}" stroke="${col}" stroke-width="3"/>
  <text x="${dbX + 170}" y="${y - 16}" font-size="21" fill="#666666" font-family="${font}">${esc(name)}</text>
  <text x="${nowX + 18}" y="${y + 7}" font-size="21" font-weight="600" fill="${col}" font-family="${font}">${esc(lag)}</text>`;
  }).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <rect width="1200" height="630" fill="#ffffff"/>
  <g stroke="#f0f0f0" stroke-width="1">${Array.from({ length: 30 }, (_, i) => `<line x1="${i * 40}" y1="0" x2="${i * 40}" y2="630"/>`).join('')}${Array.from({ length: 16 }, (_, i) => `<line x1="0" y1="${i * 40}" x2="1200" y2="${i * 40}"/>`).join('')}</g>
  <text x="72" y="104" font-size="24" fill="#666666" font-family="${font}">${esc(c.kicker)}</text>
  ${c.title.map((l, i) => `<text x="72" y="${196 + i * 72}" font-size="${lang === 'ko' ? 56 : 54}" font-weight="700" letter-spacing="-1.5" fill="#171717" font-family="${font}">${esc(l)}</text>`).join('\n  ')}
  <text x="72" y="560" font-size="22" fill="#171717" font-family="'IBM Plex Mono', monospace">rr:template "…/order/{id}"</text>
  <g transform="translate(${dbX} ${y0 + 10})">
    <path d="M0 10v52c0 7 31 12 70 12s70-5 70-12V10" fill="#ffffff" stroke="#171717" stroke-width="3"/>
    <ellipse cx="70" cy="10" rx="70" ry="11" fill="#f2f2f2" stroke="#171717" stroke-width="3"/>
    <text x="70" y="52" text-anchor="middle" font-size="22" font-weight="700" fill="#171717" font-family="'IBM Plex Mono', monospace">RDB</text>
  </g>
  <line x1="${nowX}" y1="${y0 - 56}" x2="${nowX}" y2="${y0 + 2 * gap + 40}" stroke="#171717" stroke-width="2"/>
  <text x="${nowX}" y="${y0 - 66}" text-anchor="middle" font-size="20" font-weight="600" fill="#171717" font-family="${font}">${esc(c.now)}</text>
  ${rails}
</svg>
`;
}

// 공통 바탕: 흰 바탕, 옅은 격자, 왼쪽 위 글머리와 제목.
const FONTS = { ko: "'IBM Plex Sans KR', 'IBM Plex Sans', sans-serif", ja: "'IBM Plex Sans JP', 'IBM Plex Sans', sans-serif", 'zh-Hans': "'Noto Sans SC', 'IBM Plex Sans', sans-serif", en: "'IBM Plex Sans', sans-serif" };
const frame = (c, lang, art, footer = '') => {
  const font = FONTS[lang];
  const ts = c.titleSize || 56, lh = Math.round(ts * 1.25);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <rect width="1200" height="630" fill="#ffffff"/>
  <g stroke="#f0f0f0" stroke-width="1">${Array.from({ length: 30 }, (_, i) => `<line x1="${i * 40}" y1="0" x2="${i * 40}" y2="630"/>`).join('')}${Array.from({ length: 16 }, (_, i) => `<line x1="0" y1="${i * 40}" x2="1200" y2="${i * 40}"/>`).join('')}</g>
  <text x="72" y="104" font-size="24" fill="#666666" font-family="${font}">${esc(c.kicker)}</text>
  ${c.title.map((l, i) => `<text x="72" y="${196 + i * lh}" font-size="${ts}" font-weight="700" letter-spacing="-1.5" fill="#171717" font-family="${font}">${esc(l)}</text>`).join('\n  ')}
  ${c.sub ? `<text x="72" y="${196 + c.title.length * lh + 6}" font-size="24" fill="#444444" font-family="${font}">${esc(c.sub)}</text>` : ''}
  ${footer ? `<text x="72" y="560" font-size="22" fill="#171717" font-family="'IBM Plex Mono', monospace">${esc(footer)}</text>` : ''}
  ${art(font)}
</svg>
`;
};
const box = (x, y, w, h, label, font, { fill = '#ffffff', stroke = '#171717', color = '#171717', size = 21, weight = 600, mono = false, dash = '' } = {}) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="10" fill="${fill}" stroke="${stroke}" stroke-width="2.5"${dash ? ` stroke-dasharray="${dash}"` : ''}/><text x="${x + w / 2}" y="${y + h / 2 + size * 0.36}" text-anchor="middle" font-size="${size}" font-weight="${weight}" fill="${color}" font-family="${mono ? "'IBM Plex Mono', monospace" : font}">${esc(label)}</text>`;

// 설계 패턴: 관계(고용)를 노드로 세우고 사람·조직·역할·기간을 잇는 n항 관계.
function coverPatterns(c, lang) {
  return frame(c, lang, (font) => {
    const cx = 900, cy = 330;
    const spokes = [[cx - 170, cy - 150, c.parts[0]], [cx + 170, cy - 150, c.parts[1]], [cx - 170, cy + 150, c.parts[2]], [cx + 170, cy + 150, c.parts[3]]];
    return `${spokes.map(([x, y]) => `<line x1="${cx}" y1="${cy}" x2="${x}" y2="${y}" stroke="#171717" stroke-width="2.5"/>`).join('')}
  ${spokes.map(([x, y, l]) => box(x - 95, y - 28, 190, 56, l, font)).join('\n  ')}
  ${box(cx - 110, cy - 34, 220, 68, c.center, font, { fill: '#0070f3', stroke: '#0070f3', color: '#ffffff', size: 24, weight: 700 })}`;
  }, c.footer);
}

// 영구 IRI: 이름(IRI)은 그대로 두고, 리디렉션이 가리키는 호스트만 바뀐다.
function coverIri(c, lang) {
  return frame(c, lang, (font) => `
  ${box(640, 150, 500, 64, 'w3id.org/my-onto/Person', font, { mono: true, size: 22 })}
  <text x="890" y="132" text-anchor="middle" font-size="20" fill="#666666" font-family="${font}">${esc(c.stays)}</text>
  <path d="M890 214 V 270 C 890 300, 760 300, 760 330 V 372" fill="none" stroke="#d4d4d4" stroke-width="2.5" stroke-dasharray="6 6"/>
  <path d="M890 214 V 270 C 890 300, 1020 300, 1020 330 V 372" fill="none" stroke="#0070f3" stroke-width="3"/>
  <text x="900" y="252" font-size="18" fill="#171717" font-family="'IBM Plex Mono', monospace">303 See Other</text>
  ${box(640, 380, 240, 60, 'old-server.example', font, { stroke: '#bdbdbd', color: '#9a9a9a', size: 18, mono: true, dash: '6 6' })}
  <line x1="660" y1="410" x2="860" y2="410" stroke="#9a9a9a" stroke-width="2"/>
  ${box(900, 380, 240, 60, 'my-org.github.io', font, { stroke: '#0070f3', color: '#0070f3', size: 18, mono: true })}
  <text x="760" y="472" text-anchor="middle" font-size="18" fill="#9a9a9a" font-family="${font}">${esc(c.before)}</text>
  <text x="1020" y="472" text-anchor="middle" font-size="18" fill="#0070f3" font-family="${font}">${esc(c.now)}</text>`, c.footer);
}

COVERS['ontology-design-patterns'] = {
  ko: { kicker: 'axioth 블로그', title: ['온톨로지', '설계 패턴', '여섯 가지'], parts: ['사람', '조직', '역할', '2019–2024'], center: '고용', footer: ':Employment a owl:Class' },
  en: { kicker: 'axioth blog', title: ['Six ontology', 'design patterns'], parts: ['Person', 'Organisation', 'Role', '2019–2024'], center: 'Employment', footer: ':Employment a owl:Class' },
};
COVERS['persistent-iris'] = {
  ko: { kicker: 'axioth 블로그', title: ['온톨로지에', '영구 IRI', '붙이기'], stays: '이름은 그대로', before: '예전 호스트', now: '지금 호스트', footer: 'owl:versionIRI <…/1.2/>' },
  en: { kicker: 'axioth blog', title: ['Persistent IRIs', 'for your ontology'], stays: 'the name stays', before: 'old host', now: 'current host', footer: 'owl:versionIRI <…/1.2/>' },
};
// Auto Ontology와 OWL: 왼쪽은 용어를 테이블의 열과 SQL로 잇는 시맨틱 레이어, 오른쪽은 IRI를 가진 개념을 공개 어휘에 잇는 OWL.
function coverAutoOwl(c, lang) {
  return frame(c, lang, (font) => {
    const L = 630, R = 900, W = 240, arrow = (x, y1, y2, col) => `<line x1="${x}" y1="${y1}" x2="${x}" y2="${y2 - 8}" stroke="${col}" stroke-width="2.5"/><path d="M${x - 6} ${y2 - 10} L${x} ${y2} L${x + 6} ${y2 - 10}" fill="none" stroke="${col}" stroke-width="2.5"/>`;
    return `
  <text x="${L + W / 2}" y="150" text-anchor="middle" font-size="20" fill="#666666" font-family="${font}">${esc(c.left)}</text>
  ${box(L, 172, W, 62, 'Stock Item', font, { size: 22 })}
  ${arrow(L + W / 2, 234, 288, '#171717')}
  ${box(L, 288, W, 56, 'stockitems.name', font, { mono: true, size: 18, weight: 400 })}
  ${arrow(L + W / 2, 344, 398, '#171717')}
  ${box(L, 398, W, 56, 'SUM(extendedprice)', font, { mono: true, size: 18, weight: 400 })}
  <text x="${R + W / 2}" y="150" text-anchor="middle" font-size="20" fill="#666666" font-family="${font}">${esc(c.right)}</text>
  ${box(R, 172, W, 62, ':Product', font, { fill: '#0070f3', stroke: '#0070f3', color: '#ffffff', mono: true, size: 22, weight: 700 })}
  ${arrow(R + W / 2, 234, 398, '#0070f3')}
  <rect x="${R + W / 2 - 88}" y="300" width="176" height="30" fill="#ffffff"/>
  <text x="${R + W / 2}" y="321" text-anchor="middle" font-size="17" fill="#0070f3" font-family="'IBM Plex Mono', monospace">skos:closeMatch</text>
  ${box(R, 398, W, 56, 'schema:Product', font, { stroke: '#0070f3', color: '#0070f3', mono: true, size: 18 })}`;
  }, c.footer);
}
COVERS['auto-ontology-vs-owl'] = {
  ko: { kicker: 'axioth 블로그', title: ['NVIDIA Auto', 'Ontology와', 'OWL 온톨로지'], left: '시맨틱 레이어', right: 'OWL 온톨로지', footer: '용어 → 열 → SQL  /  IRI → 공개 어휘' },
  en: { kicker: 'axioth blog', title: ['NVIDIA Auto', 'Ontology vs', 'OWL ontologies'], left: 'semantic layer', right: 'OWL ontology', footer: 'term → column → SQL  /  IRI → public vocabulary' },
};

// 왜 온톨로지인가: 세 시스템이 저마다 다른 이름으로 적은 '고객'이 뜻이 적힌 하나의 개념으로 모인다.
function coverWhy(c, lang) {
  return frame(c, lang, (font) => {
    const node = { x: 930, y: 248, w: 220, h: 112 };
    const tables = [['crm', 'cust_id'], ['billing', 'client_no'], ['support', 'user_ref']].map(([tb, col], i) => ({ tb, col, x: 640, y: 150 + i * 112 }));
    return `${tables.map((t) => `<path d="M${t.x + 210} ${t.y + 34} C ${t.x + 250} ${t.y + 34}, ${node.x - 50} ${node.y + node.h / 2}, ${node.x} ${node.y + node.h / 2}" fill="none" stroke="#171717" stroke-width="2.5"/>`).join('')}
  ${tables.map((t) => `<rect x="${t.x}" y="${t.y}" width="210" height="68" rx="10" fill="#ffffff" stroke="#171717" stroke-width="2.5"/>
  <line x1="${t.x}" y1="${t.y + 28}" x2="${t.x + 210}" y2="${t.y + 28}" stroke="#e0e0e0" stroke-width="2"/>
  <text x="${t.x + 14}" y="${t.y + 20}" font-size="15" fill="#666666" font-family="'IBM Plex Mono', monospace">${t.tb}</text>
  <text x="${t.x + 14}" y="${t.y + 54}" font-size="20" font-weight="600" fill="#171717" font-family="'IBM Plex Mono', monospace">${t.col}</text>`).join('\n  ')}
  <rect x="${node.x}" y="${node.y}" width="${node.w}" height="${node.h}" rx="14" fill="#0070f3"/>
  <text x="${node.x + node.w / 2}" y="${node.y + 50}" text-anchor="middle" font-size="30" font-weight="700" fill="#ffffff" font-family="${font}">${esc(c.concept)}</text>
  <text x="${node.x + node.w / 2}" y="${node.y + 84}" text-anchor="middle" font-size="18" fill="#ffffff" opacity="0.85" font-family="'IBM Plex Mono', monospace">:Customer</text>
  <text x="${node.x + node.w / 2}" y="${node.y + node.h + 34}" text-anchor="middle" font-size="18" fill="#444444" font-family="${font}">${esc(c.def)}</text>
  <text x="${node.x + node.w / 2}" y="${node.y + node.h + 60}" text-anchor="middle" font-size="15" fill="#888888" font-family="'IBM Plex Mono', monospace">skos:definition</text>`;
  }, c.footer);
}
const FOOT_WHY = 'GPT-4 accuracy 16.7% → 54.2% (Sequeda et al., 2023)';
COVERS['why-ontology'] = {
  ko: { kicker: 'axioth 블로그', title: ['왜', '온톨로지인가'], titleSize: 76, sub: 'RDB 조인, 벡터 검색, LLM과 무엇이 다른가', concept: '고객', def: '계약을 맺은 개인 또는 조직', footer: FOOT_WHY },
  en: { kicker: 'axioth blog', title: ['Why', 'ontology'], titleSize: 76, sub: 'vs. table joins, vector search and LLMs', concept: 'Customer', def: 'a person or organisation under contract', footer: FOOT_WHY },
  ja: { kicker: 'axioth ブログ', title: ['なぜ', 'オントロジーか'], titleSize: 72, sub: 'RDB の結合・ベクトル検索・LLM と何が違うか', concept: '顧客', def: '契約を結んだ個人または組織', footer: FOOT_WHY },
  'zh-Hans': { kicker: 'axioth 博客', title: ['为什么', '用本体'], titleSize: 76, sub: '与表连接、向量检索和 LLM 有何不同', concept: '客户', def: '签订合同的个人或组织', footer: FOOT_WHY },
};

const DRAW = { 'auto-ontology-vs-owl': coverAutoOwl, 'why-ontology': coverWhy, 'r2rml-real-time': coverR2rml, 'ontology-design-patterns': coverPatterns, 'persistent-iris': coverIri };

for (const [slug, langs] of Object.entries(COVERS)) for (const [lang, c] of Object.entries(langs)) {
  mkdirSync(path.join(ROOT, 'public/blog', slug), { recursive: true });
  const out = path.join(ROOT, 'public/blog', slug, `cover-${lang}.svg`);
  writeFileSync(out, DRAW[slug](c, lang));
  console.log(path.relative(ROOT, out));
}
