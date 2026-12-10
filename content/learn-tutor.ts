// AI와 같이 배우기 (ADR 0016).
//   예시 온톨로지: 작은 분야 셋. 배우는 사람이 하나를 골라, 그 온톨로지 하나를 끝까지 키워 간다.
//   프롬프트: ChatGPT나 Claude에 붙여 넣으면 그 온톨로지로 한 번에 한 개념씩 가르치는 선생이 된다.
//   수업 속 예시: 수업마다 "고른 예시로 보면"에 넣을 짧은 글과 코드. 분야의 역할 낱말로 틀에서 만든다.
// 모두 순수 함수와 데이터다. 언어 모델을 부르지 않는다: 프롬프트를 만들 뿐이고, 보내는 것은 배우는 사람이 한다.

export type Lang = 'ko' | 'en';
export type ExampleId = 'library' | 'clinic' | 'shop';
export type Mode = 'concepts' | 'code';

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

// ---- 수업 속 예시 ----
// 1부(기초) 여섯 수업에 대해, 그 수업의 개념을 고른 분야로 보여 주는 한 문장과 코드.
type Snippet = { note: string; code: string };
const IN_LESSON: Record<string, (r: Roles, lang: Lang) => Snippet> = {
  'what-is-an-ontology': (r, lang) => {
    const s = r.say[lang];
    return {
      note: lang === 'ko' ? `"${s.C}", "${s.A}", "${s.p}"가 무엇을 뜻하는지 사람과 프로그램이 같이 읽도록 적어 둔 것이 이 분야의 온톨로지입니다.` : `The ontology of this domain writes down what "${s.C}", "${s.A}" and "${s.p}" mean, so people and programs read them the same way.`,
      code: `ex:${r.C} a owl:Class .\nex:${r.A} a owl:Class .\nex:${r.p} a owl:ObjectProperty ; rdfs:domain ex:${r.C} ; rdfs:range ex:${r.A} .`,
    };
  },
  triples: (r, lang) => ({
    note: lang === 'ko' ? `한 줄이 사실 하나입니다. 주어는 ex:${r.c1}, 서술어는 ex:${r.p}, 목적어는 ex:${r.b1}입니다.` : `One line is one fact. The subject is ex:${r.c1}, the predicate ex:${r.p}, the object ex:${r.b1}.`,
    code: `ex:${r.c1} ex:${r.p} ex:${r.b1} .\nex:${r.b1} ex:${r.d} "${r.value}" .`,
  }),
  'classes-and-properties': (r, lang) => {
    const s = r.say[lang];
    return {
      note: lang === 'ko' ? `${s.B}은(는) ${s.A}의 한 종류이고, "${s.p}"는 ${s.C}에서 ${s.A}(으)로 가는 속성입니다.` : `A ${s.B} is a kind of ${s.A}, and "${s.p}" is a property from ${s.C} to ${s.A}.`,
      code: `ex:${r.B} rdfs:subClassOf ex:${r.A} .\nex:${r.p} rdfs:domain ex:${r.C} ; rdfs:range ex:${r.A} .`,
    };
  },
  languages: (r, lang) => {
    const s = r.say[lang];
    return {
      note: lang === 'ko' ? `같은 분야를 세 언어가 나눠 적습니다. RDFS는 종류와 속성을, OWL은 역방향 같은 성질을, SHACL은 "${s.B}에는 ${s.d}이(가) 있어야 한다" 같은 규칙을 적습니다.` : `Three languages share the work. RDFS says what kinds and properties there are, OWL adds characteristics such as an inverse, and SHACL states rules such as "a ${s.B} must have a ${s.d}".`,
      code: `ex:${r.B} rdfs:subClassOf ex:${r.A} .            # RDFS\nex:${r.pInv} owl:inverseOf ex:${r.p} .       # OWL\n# SHACL: sh:targetClass ex:${r.B} ; sh:path ex:${r.d} ; sh:minCount 1`,
    };
  },
  reasoning: (r, lang) => ({
    note: lang === 'ko' ? `적지 않은 사실 둘이 따라 나옵니다. ex:${r.b1} 은 ${r.B}이므로 ${r.A}입니다. ex:${r.c1} 은 ${r.p}의 주어이므로 ${r.C}입니다.` : `Two facts follow that nobody wrote. ${r.b1} is a ${r.B}, so it is a ${r.A}; ${r.c1} is the subject of ${r.p}, so it is a ${r.C}.`,
    code: `# written\nex:${r.b1} a ex:${r.B} .\nex:${r.c1} ex:${r.p} ex:${r.b1} .\n# inferred (RDFS)\nex:${r.b1} a ex:${r.A} .\nex:${r.c1} a ex:${r.C} .`,
  }),
  'query-and-reuse': (r, lang) => {
    const s = r.say[lang];
    return {
      note: lang === 'ko' ? `역량 질문 "${s.question}"를 질의로 적으면 이렇습니다. ${s.d}처럼 흔한 속성은 새로 만들기 전에 공개 어휘에 있는지 먼저 찾습니다.` : `The competency question "${s.question}" written as a query. For a common property such as ${s.d}, look in public vocabularies before coining your own.`,
      code: `PREFIX ex: <https://example.org/${r.ns}/>\nSELECT ?x WHERE { ex:${r.c1} ex:${r.p} ?x }`,
    };
  },
};
export const LESSONS_WITH_EXAMPLE = Object.keys(IN_LESSON);
export function inLesson(slug: string, id: ExampleId, lang: Lang): Snippet | null {
  const make = IN_LESSON[slug];
  return make ? make(EXAMPLES[id].roles, lang) : null;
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

const LADDER: Record<Mode, Record<Lang, string[]>> = {
  concepts: {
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
  },
  code: {
    ko: [
      'rdflib로 이 온톨로지를 읽고, 트리플 하나를 SPARQL로 꺼낸다',
      'owlrl의 RDFS 추론을 돌린다. 이미 있는 rdfs:subClassOf 한 줄이 무엇을 만들지, 몇 줄이 생길지 먼저 맞힌다',
      'rdfs:domain이 만드는 추론을 본다. 예상하지 못한 타입이 붙는 까닭을 설명한다',
      'owl:inverseOf와 owl:TransitiveProperty를 더하고 OWL RL 추론을 돌린다',
      '역량 질문 하나를 SPARQL로 쓰고, 답이 안 나오는 것을 확인한 뒤, 추론을 돌리거나 공리 한 줄을 더해 답이 나오게 한다',
    ],
    en: [
      'Load this ontology with rdflib and fetch one triple with SPARQL',
      'Run owlrl RDFS reasoning. Predict first what the rdfs:subClassOf line already there will produce, and how many lines appear',
      'Watch what rdfs:domain infers. Explain why a type you did not expect is added',
      'Add owl:inverseOf and owl:TransitiveProperty, then run OWL RL reasoning',
      'Write one competency question as SPARQL, see that it returns nothing, then apply reasoning or add one axiom so that it does',
    ],
  },
};

export type PromptOptions = {
  example: ExampleId; mode: Mode; lang: Lang;
  /** 수업 하나만 연습할 때: 그 수업의 제목과 주소 */ lesson?: { title: string; url: string };
  /** 사이트의 수업 주소들 (개념 순서에 맞춰 여섯 개). 선생이 읽을거리로 권한다. */ lessonUrls?: string[];
};

/** ChatGPT나 Claude에 붙여 넣을 글. */
export function tutorPrompt({ example, mode, lang, lesson, lessonUrls = [] }: PromptOptions): string {
  const x = EXAMPLES[example], s = x.roles.say[lang];
  const steps = LADDER[mode][lang];
  const rules = RULES[lang].map((r, i) => `${i + 1}. ${r}`).join('\n');
  if (lang === 'ko') return [
    `너는 온톨로지를 가르치는 선생이다. 나는 배우는 사람이다. 분야는 "${x.name.ko}"(${x.blurb.ko})이고, 아래 온톨로지 하나를 끝까지 키워 가며 배운다.`,
    '',
    '## 지킬 것',
    rules,
    '',
    '## 우리가 키울 온톨로지',
    '```turtle',
    seed(example).trim(),
    '```',
    `여기서 ${s.C}, ${s.A}, ${s.B}이(가) 클래스이고, "${s.p}"는 ${s.C}에서 ${s.A}(으)로 가는 속성이다.`,
    '',
    lesson ? '## 이번에 배울 것' : '## 순서',
    lesson
      ? `이번에는 수업 하나만 한다: "${lesson.title}" (${lesson.url}). 이 수업의 개념을 위 온톨로지로 연습하게 해 준다.`
      : steps.map((t, i) => `${i + 1}. ${t}${mode === 'concepts' && lessonUrls[i] ? ` (읽을거리: ${lessonUrls[i]})` : ''}`).join('\n'),
    ...(mode === 'code' && !lesson ? ['', '파이썬은 rdflib과 owlrl을 쓴다. 설치가 안 되어 있으면 먼저 설치 명령을 알려 준다.'] : []),
    '',
    '## 시작',
    lesson ? '내가 이 수업에서 이미 아는 것을 한 문장으로 말하게 하고, 거기서부터 시작한다.' : `1번부터 시작한다. 먼저 내가 "${s.question}" 같은 질문에 답하려면 무엇을 적어 두어야 할지 내 생각을 묻고, 내 답을 기다린다.`,
  ].join('\n');
  return [
    `You are a tutor teaching ontologies and I am the learner. The domain is "${x.name.en}" (${x.blurb.en}). We grow the one ontology below from start to finish.`,
    '',
    '## Rules',
    rules,
    '',
    '## The ontology we grow',
    '```turtle',
    seed(example).trim(),
    '```',
    `Here ${s.C}, ${s.A} and ${s.B} are classes, and "${s.p}" is a property from ${s.C} to ${s.A}.`,
    '',
    lesson ? '## This session' : '## Order',
    lesson
      ? `This time we do one lesson only: "${lesson.title}" (${lesson.url}). Have me practise its concept on the ontology above.`
      : steps.map((t, i) => `${i + 1}. ${t}${mode === 'concepts' && lessonUrls[i] ? ` (reading: ${lessonUrls[i]})` : ''}`).join('\n'),
    ...(mode === 'code' && !lesson ? ['', 'We use Python with rdflib and owlrl. If they are not installed, give me the install command first.'] : []),
    '',
    '## Start',
    lesson ? 'Have me say in one sentence what I already know about this lesson, and start from there.' : `Start with step 1. First ask what I think has to be written down to answer a question such as "${s.question}", and wait for my reply.`,
    '',
    'Reply in the language I write in.',
  ].join('\n');
}
