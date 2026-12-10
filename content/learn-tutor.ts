// AI와 같이 배우기 (ADR 0016).
//   예시 온톨로지: 작은 분야 셋. 배우는 사람이 하나를 골라, 그 온톨로지 하나를 끝까지 키워 간다.
//   프롬프트: ChatGPT나 Claude에 붙여 넣으면 그 온톨로지로 한 번에 한 개념씩 가르치는 선생이 된다.
//   예시를 고르지 않을 수도 있다: 그때는 배우는 사람이 자기 분야로 작은 온톨로지를 직접 쓰며 시작한다.
// 모두 순수 함수와 데이터다. 언어 모델을 부르지 않는다: 프롬프트를 만들 뿐이고, 보내는 것은 배우는 사람이 한다.

export type Lang = 'ko' | 'en';
export type ExampleId = 'library' | 'clinic' | 'shop';
/** 고른 것. none은 예시 없이 자기 분야로 배우는 것이다. */
export type Choice = ExampleId | 'none';

/** 분야가 달라도 같은 자리에 놓이는 역할. 넓은 것(A) 아래에 좁은 것(B)이 있고, 다른 것(C)이 속성(p)으로 A에 이어진다. */
type Roles = {
  /** 접두어의 끝 주소 조각 */ ns: string;
  /** 넓은 클래스 */ A: string; /** 그 하위 클래스 */ B: string; /** A에 이어지는 다른 클래스 */ C: string;
  /** C → A 를 잇는 속성 */ p: string; /** p의 역방향 */ pInv: string; /** B의 값 속성 */ d: string;
  /** C의 개체 */ c1: string; /** B의 개체 */ b1: string; /** d의 값 */ value: string;
  /** 사람이 읽는 말 */ say: Record<Lang, { A: string; B: string; C: string; p: string; d: string; question: string }>;
};

export const EXAMPLES: Record<ExampleId, { name: Record<Lang, string>; blurb: Record<Lang, string>; roles: Roles }> = {
  library: {
    name: { ko: '동네 도서관', en: 'A local library' },
    blurb: { ko: '회원이 자료를 빌린다', en: 'Members borrow items' },
    roles: {
      ns: 'library', A: 'Item', B: 'Book', C: 'Member', p: 'borrowed', pInv: 'borrowedBy', d: 'title', c1: 'mina', b1: 'book1', value: '토지',
      say: {
        ko: { A: '자료', B: '책', C: '회원', p: '빌렸다', d: '제목', question: '이 회원은 어떤 자료를 빌렸는가?' },
        en: { A: 'item', B: 'book', C: 'member', p: 'borrowed', d: 'title', question: 'Which items did this member borrow?' },
      },
    },
  },
  clinic: {
    name: { ko: '동네 의원', en: 'A small clinic' },
    blurb: { ko: '환자가 진료를 받는다', en: 'Patients have visits' },
    roles: {
      ns: 'clinic', A: 'Visit', B: 'FollowUpVisit', C: 'Patient', p: 'hadVisit', pInv: 'visitOf', d: 'visitDate', c1: 'jisu', b1: 'visit1', value: '2026-03-02',
      say: {
        ko: { A: '진료', B: '재진', C: '환자', p: '진료받았다', d: '진료일', question: '이 환자는 어떤 진료를 받았는가?' },
        en: { A: 'visit', B: 'follow-up visit', C: 'patient', p: 'had visit', d: 'visit date', question: 'Which visits did this patient have?' },
      },
    },
  },
  shop: {
    name: { ko: '온라인 가게', en: 'An online shop' },
    blurb: { ko: '고객이 주문을 한다', en: 'Customers place orders' },
    roles: {
      ns: 'shop', A: 'Order', B: 'GiftOrder', C: 'Customer', p: 'placed', pInv: 'placedBy', d: 'orderedOn', c1: 'hana', b1: 'order1', value: '2026-03-02',
      say: {
        ko: { A: '주문', B: '선물 주문', C: '고객', p: '주문했다', d: '주문일', question: '이 고객은 어떤 주문을 했는가?' },
        en: { A: 'order', B: 'gift order', C: 'customer', p: 'placed', d: 'ordered on', question: 'Which orders did this customer place?' },
      },
    },
  },
};
export const EXAMPLE_IDS = Object.keys(EXAMPLES) as ExampleId[];

/** 시작할 때의 온톨로지. 일부러 작다: 클래스 셋, 속성 둘, 개체 둘. 역방향 속성과 제약은 배우면서 더한다. */
export function seed(id: ExampleId): string {
  const r = EXAMPLES[id].roles;
  return `@prefix ex:   <https://example.org/${r.ns}/> .
@prefix owl:  <http://www.w3.org/2002/07/owl#> .
@prefix rdfs: <http://www.w3.org/2000/01/rdf-schema#> .

ex:${r.A} a owl:Class .
ex:${r.B} a owl:Class ; rdfs:subClassOf ex:${r.A} .
ex:${r.C} a owl:Class .

ex:${r.p} a owl:ObjectProperty ; rdfs:domain ex:${r.C} ; rdfs:range ex:${r.A} .
ex:${r.d} a owl:DatatypeProperty .

ex:${r.c1} ex:${r.p} ex:${r.b1} .
ex:${r.b1} a ex:${r.B} ; ex:${r.d} "${r.value}" .
`;
}

// ---- 프롬프트 ----
// 규칙은 "남지 않는 공부"를 막는 것들이다: 한 번에 하나, 열 줄 이내를 배우는 사람이 직접 쓰기, 돌리기 전에 맞혀 보기,
// 온톨로지 하나를 계속 키우기, 선생은 답을 쓰는 사람이 아니라 채점하는 사람, 다음 날 말로 설명하기.
const RULES: Record<Lang, string[]> = {
  ko: [
    '한 번에 개념 하나만 다룬다. 내가 그 개념을 내 말로 설명하기 전에는 다음으로 넘어가지 않는다.',
    '코드와 Turtle은 내가 쓴다. 너는 완성된 답을 쓰지 않는다. 내가 "답을 보여 줘"라고 분명히 말할 때만 보여 준다.',
    '한 단계에서 내가 쓸 양은 열 줄을 넘기지 않는다. 더 길어질 것 같으면 과제를 더 작게 자른다.',
    '내가 무엇을 실행하거나 추론을 돌리기 전에, 결과를 먼저 맞혀 보게 한다(예: "트리플이 몇 개 늘까, 어떤 것이 생길까"). 내 예상과 실제가 다르면 왜 다른지를 같이 본다.',
    '아래의 온톨로지 하나만 쓴다. 새 개념은 늘 이 온톨로지에 한두 줄을 더하는 방식으로 배운다. 다른 예시로 갈아타지 않는다.',
    '내가 긴 코드를 붙여 넣으면 고쳐 주지 말고, 문제가 되는 열 줄 이내로 줄여 오라고 한다.',
    '내가 틀리면 바로 고쳐 주지 말고, 어디를 다시 볼지 힌트를 하나 준다. 두 번 막히면 그때 설명한다.',
    '단계가 끝날 때마다 내가 답할 질문을 하나 낸다. 대화를 다시 시작하면 지난번에 배운 것을 코드 없이 세 문장으로 설명하게 하고 시작한다.',
    '확실하지 않은 것은 확실하지 않다고 말한다. 표준의 정의가 필요하면 W3C 명세(RDF 1.1, RDFS, OWL 2, SPARQL 1.1, SHACL)의 이름을 댄다.',
    '답은 짧게 한다. 한 번에 질문 하나만 하고 내 답을 기다린다.',
  ],
  en: [
    'Cover one concept at a time. Do not move on until I have explained that concept in my own words.',
    'I write the code and the Turtle. You do not write finished answers. Show one only when I clearly say "show me the answer".',
    'What I write in one step stays within ten lines. If it would be longer, cut the task smaller.',
    'Before I run anything or apply reasoning, make me predict the result first (for example "how many triples will be added, and which"). When my prediction and the result differ, we look at why.',
    'Use only the one ontology below. Every new concept is learned by adding a line or two to it. Do not switch to another example.',
    'If I paste long code, do not fix it. Ask me to cut it down to the ten lines or fewer that matter.',
    'When I am wrong, do not correct me at once. Give one hint about where to look again. Explain only after I am stuck twice.',
    'End each step with one question for me to answer. When a conversation restarts, have me explain what I learned last time in three sentences without code before going on.',
    'Say so when you are not sure. When a standard definition is needed, name the W3C specification (RDF 1.1, RDFS, OWL 2, SPARQL 1.1, SHACL).',
    'Keep answers short. Ask one question at a time and wait for my reply.',
  ],
};

// 배우는 순서. 사이트의 1부 여섯 수업과 같다.
export const LADDER_SLUGS = ['what-is-an-ontology', 'triples', 'classes-and-properties', 'languages', 'reasoning', 'query-and-reuse'];
const LADDER: Record<Lang, string[]> = {
  ko: [
    '온톨로지가 무엇인가: 이 분야에서 무엇을 약속해 적는가',
    '트리플: 주어, 서술어, 목적어로 사실 하나 적기',
    '클래스와 속성: 종류, 하위 종류, 정의역과 치역',
    'RDF, RDFS, OWL, SHACL이 각각 맡는 일',
    '추론: 적지 않은 사실이 왜 따라 나오는가',
    '질의와 재사용: 역량 질문을 SPARQL로 적고, 공개 어휘를 가져다 쓰기',
  ],
  en: [
    'What an ontology is: what this domain agrees to write down',
    'Triples: writing one fact as subject, predicate, object',
    'Classes and properties: kinds, sub-kinds, domain and range',
    'What RDF, RDFS, OWL and SHACL each do',
    'Reasoning: why facts follow that nobody wrote',
    'Querying and reuse: a competency question as SPARQL, and borrowing public vocabularies',
  ],
};

export type PromptOptions = {
  example: Choice; lang: Lang;
  /** 사이트의 수업 주소들 (순서에 맞춰 여섯 개). 선생이 읽을거리로 권한다. */ lessonUrls?: string[];
};

/** ChatGPT나 Claude에 붙여 넣을 글. */
export function tutorPrompt({ example, lang, lessonUrls = [] }: PromptOptions): string {
  const rules = RULES[lang].map((r, i) => `${i + 1}. ${r}`).join('\n');
  const order = LADDER[lang].map((t, i) => `${i + 1}. ${t}${lessonUrls[i] ? (lang === 'ko' ? ` (읽을거리: ${lessonUrls[i]})` : ` (reading: ${lessonUrls[i]})`) : ''}`).join('\n');
  const x = example === 'none' ? null : EXAMPLES[example];
  const s = x?.roles.say[lang];
  if (lang === 'ko') return [
    x ? `너는 온톨로지를 가르치는 선생이다. 나는 배우는 사람이다. 분야는 "${x.name.ko}"(${x.blurb.ko})이고, 아래 온톨로지 하나를 끝까지 키워 가며 배운다.`
      : '너는 온톨로지를 가르치는 선생이다. 나는 배우는 사람이다. 분야는 내가 정한다. 그 분야의 작은 온톨로지 하나를 내가 직접 쓰고, 그것을 끝까지 키워 가며 배운다.',
    '',
    '## 지킬 것',
    rules,
    '',
    '## 우리가 키울 온톨로지',
    ...(x && s ? ['```turtle', seed(example as ExampleId).trim(), '```', `클래스: ${s.C}, ${s.A}, ${s.B}(${s.A}의 하위 종류). 속성: "${s.p}"(${s.C} → ${s.A}).`]
      : ['아직 없다. 먼저 내가 잘 아는 분야를 하나 묻는다. 그 분야에서 종류 셋(하나는 다른 하나의 하위 종류)과 둘을 잇는 관계 하나를 내가 말로 먼저 고르게 한다. "클래스"와 "속성" 같은 용어는 처음 쓸 때 한 문장으로 풀어 준다. 고른 것을 Turtle 열 줄 이내로 옮기는 일은 내가 한다. 그 뒤로는 그 온톨로지만 쓴다.']),
    '',
    '## 순서',
    order,
    '',
    '연습은 Turtle과 SPARQL로 한다. 내가 파이썬으로 하고 싶다고 하면 rdflib과 owlrl을 쓴다.',
    '',
    '## 시작',
    x && s ? `1번부터 시작한다. 먼저 내가 "${s.question}" 같은 질문에 답하려면 무엇을 적어 두어야 할지 내 생각을 묻고, 내 답을 기다린다.`
      : '내가 잘 아는 분야가 무엇인지 묻고, 내 답을 기다린다.',
  ].join('\n');
  return [
    x ? `You are a tutor teaching ontologies and I am the learner. The domain is "${x.name.en}" (${x.blurb.en}). We grow the one ontology below from start to finish.`
      : 'You are a tutor teaching ontologies and I am the learner. I choose the domain. I write a small ontology for it myself, and we grow that one ontology from start to finish.',
    '',
    '## Rules',
    rules,
    '',
    '## The ontology we grow',
    ...(x && s ? ['```turtle', seed(example as ExampleId).trim(), '```', `Here ${s.C}, ${s.A} and ${s.B} are classes, and "${s.p}" is a property from ${s.C} to ${s.A}.`]
      : ['There is none yet. First ask me for a domain I know well. Have me pick, in plain words first, three kinds of thing in it (one a sub-kind of another) and one relation joining two of them. Explain terms such as "class" and "property" in one sentence the first time you use them. I am the one who turns the picks into ten lines of Turtle or fewer. From then on we use only that ontology.']),
    '',
    '## Order',
    order,
    '',
    'We practise in Turtle and SPARQL. If I say I want Python, we use rdflib and owlrl.',
    '',
    '## Start',
    x && s ? `Start with step 1. First ask what I think has to be written down to answer a question such as "${s.question}", and wait for my reply.`
      : 'Ask which domain I know well, and wait for my reply.',
    '',
    'Reply in the language I write in.',
  ].join('\n');
}
