// "AI 에이전트에 연결하기(MCP)" 화면의 그림. BlogFigure와 같은 방식(화면 색 변수, 그림마다 figcaption)으로 네 언어를 그린다.
// 그림 속 IRI와 이름은 실제 데이터다: FOODON_00003618 = eggplant, FOODON_00001261 = vegetable food product,
// FOODON_00001262 = botanical fruit food product (2026-12-09 확인).
import type { Locale } from '@/lib/locales';

export type McpFigName = 'mcp-how' | 'mcp-loop' | 'mcp-catch';

const TXT = {
  ko: {
    how: {
      caption: '사람은 에이전트에게 부탁하고 결과를 검수합니다. 에이전트는 IRI를 기억으로 쓰지 않고 Axioth에 묻습니다. Axioth는 공개 온톨로지 약 2,300개의 용어 이름 160만 개를 갖고 있습니다.',
      you: '나', youNote: '부탁하고 검수', agent: '코딩 에이전트', ask: '이름·IRI를 묻는다', answer: ['이름·정의·동의어', '틀린 번호'], out: '주석 달린 .ttl', data: '공개 온톨로지 약 2,300개', data2: '용어 이름 160만 개',
    },
    loop: {
      caption: '숫자 IRI를 쓰는 세 단계. 이름으로 찾고, 이름을 주석으로 함께 쓰고, 다 쓰면 주석의 이름과 함께 검사합니다. labelMismatches가 비면 끝입니다.',
      steps: ['이름으로 찾기', '주석과 함께 쓰기', '이름과 함께 검사'],
    },
    catch: {
      caption: '한 자리를 잘못 쓴 경우(00001261 대신 00001262). 00001262도 FoodOn에 실제로 있는 용어라, 있는지만 보면 통과합니다. 주석의 이름과 실제 이름을 비교해야 잡힙니다.',
      written: '에이전트가 쓴 줄', exist: '있는지만 확인', existRes: '있음 → 통과', existNote: '다른 진짜 용어라서 못 잡는다', label: '이름과 함께 확인 (check_iris)', actual: '실제 이름', yours: '주석의 이름', caught: 'labelMismatches로 잡힘',
    },
  },
  en: {
    how: {
      caption: 'You ask the agent and review what it writes. The agent asks Axioth instead of writing IRIs from memory. Axioth holds 1.6 million term names from about 2,300 public ontologies.',
      you: 'You', youNote: 'ask and review', agent: 'Coding agent', ask: 'asks names, IRIs', answer: ['names, definitions,', 'synonyms, wrong numbers'], out: '.ttl with comments', data: 'about 2,300 public ontologies', data2: '1.6M term names',
    },
    loop: {
      caption: 'Three steps for numeric IRIs: find by name, write the name as a comment, and when done check every IRI together with its comment. It is finished when labelMismatches is empty.',
      steps: ['Find by name', 'Write with a comment', 'Check with the name'],
    },
    catch: {
      caption: 'One digit off (00001262 instead of 00001261). 00001262 is a real FoodOn term too, so a check that only asks whether it exists passes. Comparing the comment with the real name catches it.',
      written: 'Line the agent wrote', exist: 'Existence check only', existRes: 'exists → passes', existNote: 'another real term, so it is missed', label: 'Checked with the name (check_iris)', actual: 'real name', yours: 'comment says', caught: 'caught in labelMismatches',
    },
  },
  ja: {
    how: {
      caption: '人はエージェントに頼み、結果をレビューします。エージェントは IRI を記憶で書かず Axioth に問い合わせます。Axioth は公開オントロジー約 2,300 件の用語名 160 万件を持っています。',
      you: 'わたし', youNote: '頼んでレビュー', agent: 'コーディングエージェント', ask: '名前・IRI を問い合わせる', answer: ['名前・定義・同義語', '間違った番号'], out: 'コメント付きの .ttl', data: '公開オントロジー約 2,300 件', data2: '用語名 160 万件',
    },
    loop: {
      caption: '数字の IRI を書く 3 つの段階。名前で探し、名前をコメントで一緒に書き、書き終えたらコメントの名前と一緒に検査します。labelMismatches が空なら完了です。',
      steps: ['名前で探す', 'コメントと一緒に書く', '名前と一緒に検査'],
    },
    catch: {
      caption: '1 桁の書き間違い (00001261 のつもりが 00001262)。00001262 も FoodOn に実在する用語なので、存在だけを見る検査は通ります。コメントの名前と実際の名前を比べると見つかります。',
      written: 'エージェントが書いた行', exist: '存在だけを確認', existRes: 'ある → 通過', existNote: '別の実在する用語なので見逃す', label: '名前と一緒に確認 (check_iris)', actual: '実際の名前', yours: 'コメントの名前', caught: 'labelMismatches で検出',
    },
  },
  zh: {
    how: {
      caption: '人向智能体提出请求并审阅结果。智能体不凭记忆写 IRI，而是查询 Axioth。Axioth 收录约 2,300 个公开本体的 160 万个术语名称。',
      you: '我', youNote: '提出请求并审阅', agent: '编程智能体', ask: '查询名称和 IRI', answer: ['名称、定义、同义词', '写错的编号'], out: '带注释的 .ttl', data: '约 2,300 个公开本体', data2: '160 万个术语名称',
    },
    loop: {
      caption: '书写数字 IRI 的三个步骤：按名称查找，把名称作为注释一起写，写完后连同注释中的名称一起检查。labelMismatches 为空即完成。',
      steps: ['按名称查找', '连同注释一起写', '连同名称一起检查'],
    },
    catch: {
      caption: '写错一位（本应是 00001261，写成了 00001262）。00001262 也是 FoodOn 中真实存在的术语，只检查是否存在会通过。把注释中的名称与实际名称比较才能发现。',
      written: '智能体写的一行', exist: '只检查是否存在', existRes: '存在 → 通过', existNote: '是另一个真实术语，所以漏掉', label: '连同名称检查 (check_iris)', actual: '实际名称', yours: '注释中的名称', caught: '在 labelMismatches 中发现',
    },
  },
} as const;

type T = (typeof TXT)[keyof typeof TXT];
const FONT = 'var(--sans)';
const MONO = 'var(--mono)';

function Defs() {
  return <defs><marker id="mf-arr" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="var(--fg-2)" /></marker></defs>;
}
function Arrow({ x1, y1, x2, y2 }: { x1: number; y1: number; x2: number; y2: number }) {
  return <line x1={x1} y1={y1} x2={x2} y2={y2} stroke="var(--fg-2)" strokeWidth={1.5} markerEnd="url(#mf-arr)" />;
}

function How({ t }: { t: T['how'] }) {
  const tools = ['search_terms', 'describe_iris', 'check_iris', 'search_ontologies', 'get_ontology'];
  return (
    <svg viewBox="0 0 760 250" role="img" aria-label={t.caption} style={{ fontFamily: FONT, width: '100%', height: 'auto' }}>
      <Defs />
      {/* 나 */}
      <rect x={0} y={60} width={120} height={70} rx={10} fill="var(--bg-2)" stroke="var(--border)" />
      <text x={60} y={92} textAnchor="middle" fontSize={14} fontWeight={700} fill="var(--fg)">{t.you}</text>
      <text x={60} y={112} textAnchor="middle" fontSize={11} fill="var(--fg-2)">{t.youNote}</text>
      {/* 에이전트 */}
      <rect x={190} y={50} width={180} height={90} rx={10} fill="var(--bg)" stroke="var(--fg)" strokeWidth={1.4} />
      <text x={280} y={86} textAnchor="middle" fontSize={14} fontWeight={700} fill="var(--fg)">{t.agent}</text>
      <text x={280} y={108} textAnchor="middle" fontSize={11} fill="var(--fg-2)">Claude Code · Codex · Cursor</text>
      <Arrow x1={124} y1={80} x2={186} y2={80} />
      <Arrow x1={186} y1={112} x2={124} y2={112} />
      <text x={155} y={150} textAnchor="middle" fontSize={10.5} fill="var(--fg-2)">{t.out}</text>
      {/* Axioth */}
      <rect x={510} y={10} width={250} height={150} rx={10} fill="var(--accent-soft)" stroke="var(--fg)" strokeWidth={1.4} />
      <text x={528} y={36} fontSize={14} fontWeight={700} fill="var(--fg)">Axioth MCP</text>
      {tools.map((x, i) => <text key={x} x={528} y={60 + i * 19} fontFamily={MONO} fontSize={11.5} fill="var(--fg)">{x}</text>)}
      <Arrow x1={374} y1={76} x2={506} y2={76} />
      <Arrow x1={506} y1={118} x2={374} y2={118} />
      <text x={440} y={66} textAnchor="middle" fontSize={10.5} fill="var(--fg-2)">{t.ask}</text>
      <text fontSize={10.5} fill="var(--fg-2)" textAnchor="middle"><tspan x={440} y={136}>{t.answer[0]}</tspan><tspan x={440} y={150}>{t.answer[1]}</tspan></text>
      {/* 데이터 */}
      <path d="M545 196v34c0 5 40 9 90 9s90-4 90-9v-34" fill="var(--bg)" stroke="var(--fg)" strokeWidth={1.2} />
      <ellipse cx={635} cy={196} rx={90} ry={8} fill="var(--bg-3)" stroke="var(--fg)" strokeWidth={1.2} />
      <text x={635} y={220} textAnchor="middle" fontSize={11} fontWeight={600} fill="var(--fg)">{t.data}</text>
      <text x={635} y={235} textAnchor="middle" fontSize={10.5} fill="var(--fg-2)">{t.data2}</text>
      <line x1={635} y1={164} x2={635} y2={186} stroke="var(--fg-2)" strokeWidth={1.5} />
    </svg>
  );
}

function Loop({ t }: { t: T['loop'] }) {
  const cards: { lines: { s: string; c?: string }[] }[] = [
    { lines: [{ s: 'search_terms("eggplant")' }, { s: '→ FOODON_00003618', c: 'var(--accent)' }] },
    { lines: [{ s: 'rdfs:subClassOf' }, { s: '  obo:FOODON_00003618' }, { s: '# eggplant', c: 'var(--accent)' }] },
    { lines: [{ s: 'check_iris([{' }, { s: '  iri: "FOODON:00003618",' }, { s: '  label: "eggplant" }])' }, { s: '→ labelMismatches: []', c: 'var(--accent)' }] },
  ];
  const W = 232, G = 32;
  return (
    <svg viewBox="0 0 760 180" role="img" aria-label={t.caption} style={{ fontFamily: FONT, width: '100%', height: 'auto' }}>
      <Defs />
      {cards.map((c, i) => {
        const x = i * (W + G);
        return (
          <g key={i}>
            <rect x={x} y={4} width={W} height={170} rx={10} fill={i === 2 ? 'var(--accent-soft)' : 'var(--bg-2)'} stroke="var(--border)" />
            <circle cx={x + 24} cy={30} r={12} fill="var(--fg)" />
            <text x={x + 24} y={34.5} textAnchor="middle" fontSize={12} fontWeight={700} fill="var(--bg)">{i + 1}</text>
            <text x={x + 44} y={35} fontSize={13.5} fontWeight={700} fill="var(--fg)">{t.steps[i]}</text>
            <rect x={x + 12} y={52} width={W - 24} height={i === 2 ? 108 : 90} rx={6} fill="var(--bg)" stroke="var(--border-2)" />
            {c.lines.map((l, j) => <text key={j} x={x + 22} y={76 + j * 21} fontFamily={MONO} fontSize={11} fill={l.c || 'var(--fg)'} style={{ whiteSpace: 'pre' }}>{l.s}</text>)}
            {i < 2 && <Arrow x1={x + W + 4} y1={90} x2={x + W + G - 4} y2={90} />}
          </g>
        );
      })}
    </svg>
  );
}

function Catch({ t }: { t: T['catch'] }) {
  return (
    <svg viewBox="0 0 760 270" role="img" aria-label={t.caption} style={{ fontFamily: FONT, width: '100%', height: 'auto' }}>
      <Defs />
      <text x={0} y={16} fontSize={12} fontWeight={600} fill="var(--fg-2)">{t.written}</text>
      <rect x={0} y={26} width={760} height={44} rx={8} fill="var(--bg-2)" stroke="var(--border)" />
      <text x={16} y={53} fontFamily={MONO} fontSize={12} fill="var(--fg)">cafe:Kimchi rdfs:subClassOf obo:FOODON_0000126<tspan fill="var(--warn)" fontWeight={700}>2</tspan> .  <tspan fill="var(--fg-2)"># vegetable food product</tspan></text>
      <Arrow x1={190} y1={74} x2={190} y2={104} />
      <Arrow x1={570} y1={74} x2={570} y2={104} />
      {/* 존재만 */}
      <rect x={0} y={108} width={370} height={150} rx={10} fill="var(--bg)" stroke="var(--border-2)" strokeDasharray="4 3" />
      <text x={18} y={136} fontSize={13} fontWeight={700} fill="var(--fg-2)">{t.exist}</text>
      <text x={18} y={172} fontFamily={MONO} fontSize={12} fill="var(--fg)">FOODON_00001262</text>
      <text x={18} y={198} fontSize={14} fontWeight={700} fill="var(--fg-2)">✓ {t.existRes}</text>
      <text x={18} y={234} fontSize={11.5} fill="var(--fg-2)">{t.existNote}</text>
      {/* 이름과 함께 */}
      <rect x={390} y={108} width={370} height={150} rx={10} fill="var(--accent-soft)" stroke="var(--fg)" strokeWidth={1.4} />
      <text x={408} y={136} fontSize={13} fontWeight={700} fill="var(--fg)">{t.label}</text>
      <text x={408} y={166} fontSize={11} fill="var(--fg-2)">{t.yours}</text>
      <text x={408} y={184} fontFamily={MONO} fontSize={12} fill="var(--fg)">vegetable food product</text>
      <text x={408} y={206} fontSize={11} fill="var(--fg-2)">{t.actual}</text>
      <text x={408} y={224} fontFamily={MONO} fontSize={12} fill="var(--fg)">botanical fruit food product</text>
      <text x={742} y={246} textAnchor="end" fontSize={12.5} fontWeight={700} fill="var(--warn)">✗ {t.caught}</text>
    </svg>
  );
}

export default function McpFigure({ name, locale }: { name: McpFigName; locale: Locale }) {
  const t = TXT[locale === 'zh-Hans' ? 'zh' : locale === 'ja' ? 'ja' : locale === 'ko' ? 'ko' : 'en'];
  const [body, caption] = name === 'mcp-how' ? [<How key="h" t={t.how} />, t.how.caption] : name === 'mcp-loop' ? [<Loop key="l" t={t.loop} />, t.loop.caption] : [<Catch key="c" t={t.catch} />, t.catch.caption];
  return (
    <figure className="blog-fig">
      <div className="blog-fig-art">{body}</div>
      <figcaption>{caption}</figcaption>
    </figure>
  );
}
