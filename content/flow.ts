// "한 흐름으로 만들기"(/make/flow)의 화면 문구와 예시 프로젝트. 일본어·중국어 화면은 영어 문구를 쓴다.
import type { Project } from '@/lib/flow';

export const TEXT = {
  ko: {
    stageLabel: '단계 이동', stepOf: '{step}/4 단계', project: '프로젝트 설정', step1: '질문 작성', step2: '질문 검토', step3: '모델 설계', step4: '질의 실행',
    step1_meta: '질문 {n}개', step2_meta: '점검 {a}/{b}', step3_meta: '빠진 개념 {n}개', step3_done: '개념 갖춤', step4_meta: '답 {a}/{b}',
    untitled: '이름 없는 프로젝트', titleLabel: '프로젝트 이름', saved: '브라우저에 저장됨', example: '예시 열기', open: '파일 열기', save: '프로젝트 내려받기', fresh: '새로 시작',
    freshConfirm: '지금 프로젝트를 지우고 새로 시작할까요? 내려받지 않은 내용은 사라집니다.', exampleConfirm: '지금 프로젝트를 지우고 예시를 열까요?',
    openError: '프로젝트 파일이나 질문 파일(JSON)이 아닙니다.',
    handoff: '질문에서 시작하기 화면에서 질문 {n}개를 보냈습니다.', handoffOpen: '새 프로젝트로 열기', handoffLater: '두기',
    next: '다음 · {step}', prev: '이전',

    // 1
    purpose: '목적', purposeHint: '예: 도서관의 소장 자료와 대출 현황을 파악합니다.',
    questions: '검증 질문', questionsHint: '온톨로지가 답해야 하는 질문입니다. 한 질문에 하나만 묻습니다.',
    addPlaceholder: '예: 이 회원이 빌린 자료는 무엇인가?', add: '추가', paste: '여러 줄 붙여 넣기', pastePlaceholder: '한 줄에 질문 하나', pasteAdd: '줄마다 질문으로 추가', remove: '지우기',
    pr_must: '반드시', pr_should: '되도록', pr_could: '있으면 좋음', priority: '우선순위',
    aiTitle: 'AI로 질문 초안 만들기', aiNote: '목적을 적으면 전문가 패널이 질문을 쓰고 공개 온톨로지의 개념에 맞춥니다. 거기서 "이 질문으로 이어 만들기"를 누르면 이 화면으로 돌아옵니다.', aiGo: '질문에서 시작하기 열기',
    fileTitle: '파일에서 가져오기', fileNote: '프로젝트 파일(axioth.project.json)이나 질문 보드의 질문 파일(questions.json)을 엽니다. 파일은 브라우저 밖으로 나가지 않습니다.',
    empty1: '아직 질문이 없습니다. 위에 적거나, AI로 초안을 만들거나, 예시를 엽니다.',

    // 2
    checkSummary: '점검할 질문 {n}개 · 표시 {i}건 · 점검 완료 {ok}/{n}',
    concepts: '필요한 개념', conceptsHint: '이 질문에 답하려면 무엇이 무엇과 이어져야 하나요? 클래스 → 관계 → 클래스(또는 값의 종류)로 적습니다.',
    from: '무엇이', via: '어떤 관계로', to: '무엇에', addAsk: '+ 개념 잇기', okLabel: '점검 완료', held: '범위 밖으로 보류', heldReason: '보류한 까닭', heldTag: '보류',
    glossary: '개념 목록', glossaryNote: '남긴 질문들이 요구하는 개념입니다. 많은 질문이 기대는 개념이 의미계층의 뼈대가 됩니다.',
    g_name: '이름', g_kind: '종류', g_q: '질문', g_top: '가장 높은 우선순위', k_class: '클래스', k_object: '관계', k_data: '값',
    i_longQuestion: '깁니다 ({detail}자). 둘로 나눌 수 있는지 봅니다.', i_twoQuestions: '두 가지를 묻습니다. 질문 하나에 하나만 묻도록 나눕니다.', i_vagueTerm: '넓은 말: {detail}. 무엇을 가리키는지 구체적으로 씁니다.',
    i_notCheckable: '답이 맞는지 데이터로 확인할 수 없는 꼴입니다(왜, 어떻게 해야).', i_nearDuplicate: '{detail}와 거의 같습니다.', i_noAsks: '필요한 개념이 없습니다. 개념을 이어야 의미계층과 질의를 만들 수 있습니다.',
    i_looseVia: '관계 {detail}가 무엇과 무엇을 잇는지 적지 않았습니다.', noIssue: '표시 없음',
    allOk: '표시 없는 질문 모두 점검 완료',

    // 3
    gapTitle: '질문이 요구하는데 없는 개념 {n}개', gapNone: '남긴 질문이 요구하는 개념을 모두 갖췄습니다.', gapFill: '모두 만들기', gapFillOne: '만들기',
    gapDomain: '{name}의 정의역은 {declared}인데 질문은 {asked}에서 씁니다.', gapRange: '{name}의 치역은 {declared}인데 질문은 {asked}로 씁니다.',
    classTree: '클래스 계층', classHint: '상위 클래스를 고르면 계층이 됩니다. 상위 클래스를 묻는 질문은 하위 클래스의 개체도 답으로 받습니다.',
    propTable: '관계와 값', propHint: '정의역·치역은 추론에 쓰이고, "꼭"과 "하나만"은 SHACL 제약이 됩니다.',
    c_name: '이름', c_label: '라벨', c_parent: '상위 클래스', c_use: '쓰는 질문', c_reuse: '공개 용어', noParent: '(없음)',
    p_kind: '종류', p_domain: '정의역', p_range: '치역', p_required: '꼭', p_single: '하나만', p_inverse: '역관계',
    newClass: '새 클래스 이름', newProp: '새 관계 이름', addClass: '클래스 추가', addProp: '관계 추가', unusedTag: '쓰는 질문 없음',
    reuseFind: '공개 온톨로지에서 같은 이름 찾기', reuseFinding: '찾는 중…', reuseNote: '클래스와 관계의 이름만 Axioth 허브로 보냅니다. 질문, 목적, 데이터는 보내지 않습니다.', reuseNone: '같은 이름을 정의한 공개 용어가 없습니다.',
    reuseUse: '연결', reuseLinked: '연결됨', reuseDrop: '끊기',
    turtleTitle: '온톨로지 (Turtle)', shapesTitle: '제약 (SHACL) {n}개', importTitle: '가진 온톨로지 가져오기', importNote: 'Turtle을 붙여 넣으면 클래스·관계·계층을 읽어 지금 의미계층에 더합니다.', importRun: '가져오기', importError: 'Turtle을 읽지 못했습니다: {msg}', imported: '클래스 {c}개, 관계 {p}개를 더했습니다.',
    copy: '복사', download: '내려받기', copied: '복사함',

    // 4
    dataTitle: '예시 데이터', dataHint: '질의가 답을 낼 수 있도록 개체를 몇 개 넣습니다. 상위 클래스·역관계·정의역으로 생기는 사실은 추론이 채웁니다.',
    addThing: '+ {cls} 개체', t_id: 'id', t_label: '라벨', noThings: '이 클래스의 개체가 없습니다.', extraTitle: 'Turtle로 데이터 더하기', extraNote: '개체 표 밖의 데이터를 붙여 넣습니다. 접두어 :는 프로젝트 네임스페이스, d:는 개체입니다.',
    runTitle: '질문마다의 답', reason: '추론 켜기', run: '다시 실행', running: '실행 중…', inferredN: '추론으로 더한 사실 {n}개',
    st_answered: '답 있음', st_empty: '답 없음', st_error: '질의 오류', st_skipped: '개념 없음',
    byReason: '추론 덕분에 찾은 답 {n}건', rowsMore: '외 {n}건',
    whyEmpty: '데이터에 있는 것:', whyCount: '{name} {n}', toStep3: '의미계층에서 만들기 →', unknownNames: '의미계층에 없는 이름: {list}',
    query: 'SPARQL', queryAuto: '전제에서 만든 질의', queryCustom: '손으로 고친 질의', queryReset: '전제에서 다시 만들기',
    shaclTitle: 'SHACL 검증', shaclOk: '데이터가 제약 {n}개를 모두 지킵니다.', shaclBad: '어긋남 {n}건', shaclNone: '제약이 없습니다. 3단계에서 "꼭"이나 "하나만"을 고르면 생깁니다.',
    noRunnable: '질의할 질문이 없습니다. 2단계에서 점검을 마친 질문만 질의합니다.',

    // 진척
    progress: '질문별 상태', st_held: '보류', st_draft: '점검 전', st_checked: '개념 부족', st_modeled: '질의 전', st_answered2: '답 있음', st_empty2: '답 없음', st_error2: '오류',
    exportTitle: '내보내기', exportNote: '프로젝트 파일 하나에 질문, 의미계층, 데이터, 질의가 모두 담깁니다. 다른 도구(kmeta 등)가 그대로 읽습니다.',
    ex_project: '프로젝트 (JSON)', ex_ontology: '온톨로지 (.ttl)', ex_shapes: '제약 (.ttl)', ex_data: '데이터 (.ttl)', ex_questions: '질문 파일 (CLI)', toBoard: '질문 보드에서 보기',
    privacy: '모든 계산은 이 브라우저 안에서 합니다. 서버에 저장하지 않습니다.',
  },
  en: {
    stageLabel: 'Go to step', stepOf: 'Step {step} of 4', project: 'Project settings', step1: 'Write questions', step2: 'Check the questions', step3: 'Build the model', step4: 'Run queries',
    step1_meta: '{n} questions', step2_meta: '{a}/{b} checked', step3_meta: '{n} missing', step3_done: 'complete', step4_meta: '{a}/{b} answered',
    untitled: 'Untitled project', titleLabel: 'Project name', saved: 'Saved in this browser', example: 'Open example', open: 'Open file', save: 'Download project', fresh: 'Start over',
    freshConfirm: 'Clear this project and start over? Anything not downloaded is lost.', exampleConfirm: 'Clear this project and open the example?',
    openError: 'This is not a project file or a question file (JSON).',
    handoff: 'Questions sent from Start from questions: {n}.', handoffOpen: 'Open as a new project', handoffLater: 'Not now',
    next: 'Next: {step}', prev: 'Back',

    purpose: 'Purpose', purposeHint: 'e.g. Track library holdings and loans.',
    questions: 'Competency questions', questionsHint: 'Questions the ontology must answer. Ask one thing per question.',
    addPlaceholder: 'e.g. Which items has this member borrowed?', add: 'Add', paste: 'Paste several lines', pastePlaceholder: 'One question per line', pasteAdd: 'Add each line as a question', remove: 'Remove',
    pr_must: 'Must', pr_should: 'Should', pr_could: 'Could', priority: 'Priority',
    aiTitle: 'Draft questions with AI', aiNote: 'Write a purpose and an expert panel drafts questions and grounds them in public ontologies. "Continue with these questions" brings them back here.', aiGo: 'Open Start from questions',
    fileTitle: 'Bring in a file', fileNote: 'Open a project file (axioth.project.json) or a question board file (questions.json). Files stay in this browser.',
    empty1: 'No questions yet. Write one above, draft them with AI, or open the example.',

    checkSummary: '{n} questions to check · {i} flags · {ok}/{n} checked',
    concepts: 'Concepts needed', conceptsHint: 'What has to connect to what for this question to have an answer? Write class → relation → class (or kind of value).',
    from: 'What', via: 'by which relation', to: 'to what', addAsk: '+ Connect concepts', okLabel: 'Checked', held: 'Hold as out of scope', heldReason: 'Why it is held', heldTag: 'held',
    glossary: 'Concepts', glossaryNote: 'Concepts the kept questions rely on. Those many questions lean on become the backbone of the model.',
    g_name: 'Name', g_kind: 'Kind', g_q: 'Questions', g_top: 'Highest priority', k_class: 'class', k_object: 'relation', k_data: 'value',
    i_longQuestion: 'Long ({detail} characters). See whether it splits in two.', i_twoQuestions: 'Asks two things. Split it so each question asks one.', i_vagueTerm: 'Broad word: {detail}. Say what it refers to.',
    i_notCheckable: 'Data cannot confirm an answer to this form (why, should).', i_nearDuplicate: 'Nearly the same as {detail}.', i_noAsks: 'No concepts yet. Connect concepts so the model and the query can be built.',
    i_looseVia: 'Relation {detail} does not say what it connects.', noIssue: 'No flags',
    allOk: 'Mark every unflagged question checked',

    gapTitle: '{n} concepts the questions need are missing', gapNone: 'Every concept the kept questions need is in the model.', gapFill: 'Create all', gapFillOne: 'Create',
    gapDomain: 'The domain of {name} is {declared}, but a question uses it from {asked}.', gapRange: 'The range of {name} is {declared}, but a question uses it to reach {asked}.',
    classTree: 'Class hierarchy', classHint: 'Pick a parent to build the hierarchy. A question about a parent class also gets the instances of its subclasses.',
    propTable: 'Relations and values', propHint: 'Domain and range feed inference. "Required" and "single" become SHACL constraints.',
    c_name: 'Name', c_label: 'Label', c_parent: 'Parent', c_use: 'Questions', c_reuse: 'Public term', noParent: '(none)',
    p_kind: 'Kind', p_domain: 'Domain', p_range: 'Range', p_required: 'Required', p_single: 'Single', p_inverse: 'Inverse',
    newClass: 'New class name', newProp: 'New relation name', addClass: 'Add class', addProp: 'Add relation', unusedTag: 'no question',
    reuseFind: 'Find the same names in public ontologies', reuseFinding: 'Searching…', reuseNote: 'Only class and relation names go to the Axioth hub. Questions, purpose and data are not sent.', reuseNone: 'No public term defines these names.',
    reuseUse: 'Link', reuseLinked: 'linked', reuseDrop: 'Unlink',
    turtleTitle: 'Ontology (Turtle)', shapesTitle: 'Constraints (SHACL), {n}', importTitle: 'Bring in an ontology', importNote: 'Paste Turtle to read its classes, relations and hierarchy into this model.', importRun: 'Bring in', importError: 'Could not read the Turtle: {msg}', imported: 'Added {c} classes and {p} relations.',
    copy: 'Copy', download: 'Download', copied: 'Copied',

    dataTitle: 'Sample data', dataHint: 'Add a few instances so the queries can answer. Inference fills in what follows from parents, inverses and domains.',
    addThing: '+ {cls}', t_id: 'id', t_label: 'Label', noThings: 'No instances of this class.', extraTitle: 'Add data as Turtle', extraNote: 'Paste data that does not fit the tables. Prefix : is the project namespace and d: the instances.',
    runTitle: 'Answers, question by question', reason: 'Inference on', run: 'Run again', running: 'Running…', inferredN: '{n} facts added by inference',
    st_answered: 'answered', st_empty: 'no answer', st_error: 'query error', st_skipped: 'concepts missing',
    byReason: '{n} answers found thanks to inference', rowsMore: '{n} more',
    whyEmpty: 'In the data:', whyCount: '{name} {n}', toStep3: 'Create in the model →', unknownNames: 'Not in the model: {list}',
    query: 'SPARQL', queryAuto: 'Built from the concepts', queryCustom: 'Edited by hand', queryReset: 'Rebuild from the concepts',
    shaclTitle: 'SHACL validation', shaclOk: 'The data meets all {n} constraints.', shaclBad: '{n} violations', shaclNone: 'No constraints. Tick "required" or "single" in step 3 to make some.',
    noRunnable: 'Nothing to query. Only questions checked in step 2 are queried.',

    progress: 'Question progress', st_held: 'held', st_draft: 'not checked', st_checked: 'needs concepts', st_modeled: 'not queried', st_answered2: 'answered', st_empty2: 'no answer', st_error2: 'error',
    exportTitle: 'Export', exportNote: 'One project file holds the questions, model, data and queries. Other tools (kmeta and others) read it as it is.',
    ex_project: 'Project (JSON)', ex_ontology: 'Ontology (.ttl)', ex_shapes: 'Constraints (.ttl)', ex_data: 'Data (.ttl)', ex_questions: 'Question file (CLI)', toBoard: 'View on the question board',
    privacy: 'Everything is computed in this browser. Nothing is stored on a server.',
  },
};
export type FlowText = typeof TEXT.ko;

const NS = 'https://example.org/library/';
const OVERDUE = (ns: string) => `PREFIX : <${ns}>
# Q3
SELECT ?loan ?item ?dueDate WHERE {
  ?loan a :Loan ;
        :loanOf ?item ;
        :dueDate ?dueDate .
  FILTER(STR(?dueDate) < SUBSTR(STR(NOW()), 1, 10))
}
`;

// 예시: 작은 도서관. 질문 여섯 개가 네 단계를 고루 보여 주게 만들었다.
//   Q1, Q2  점검을 마쳤고 의미계층도 갖췄다. Q1은 추론(상위 클래스), Q2는 역관계 덕분에 답이 나온다.
//   Q3      손으로 고친 질의(날짜 비교). 아직 점검 전.
//   Q4      예약 개념이 의미계층에 없다: 3단계에서 만든다.
//   Q5      두 가지를 묻고 개념도 없다: 2단계에서 나누거나 보류한다.
//   Q6      범위 밖으로 보류했다.
export const EXAMPLE: Record<'ko' | 'en', Project> = {
  ko: {
    format: 'axioth.project', version: 1, lang: 'ko', ns: NS,
    title: '작은 도서관 대출', purpose: '사서와 회원이 소장 자료, 대출, 예약을 묻고 답할 수 있게 한다.',
    questions: [
      { id: 'Q1', text: '도서관이 가진 자료에는 어떤 것이 있는가?', priority: 'must', asks: [{ from: 'Item', via: 'title', to: 'string' }], ok: true },
      { id: 'Q2', text: '이 회원이 빌린 자료는 무엇인가?', priority: 'must', asks: [{ from: 'Member', via: 'borrowed', to: 'Item' }], ok: true },
      { id: 'Q3', text: '반납 예정일이 지난 대출은 무엇인가?', priority: 'should', asks: [{ from: 'Loan', via: 'dueDate', to: 'date' }, { from: 'Loan', via: 'loanOf', to: 'Item' }], sparql: OVERDUE(NS) },
      { id: 'Q4', text: '이 자료를 예약한 회원은 누구인가?', priority: 'should', asks: [{ from: 'Reservation', via: 'reservedItem', to: 'Item' }, { from: 'Reservation', via: 'reservedBy', to: 'Member' }] },
      { id: 'Q5', text: '이 책의 저자는 누구이고, 언제 가장 많이 빌렸는가?', priority: 'could', asks: [] },
      { id: 'Q6', text: '이번 주에 직원이 일한 시간은 얼마인가?', priority: 'could', asks: [], held: true, reason: '인사 관리는 이 온톨로지의 범위 밖이다.' },
    ],
    classes: [
      { name: 'Item', label: '자료' }, { name: 'Book', label: '책', parent: 'Item' }, { name: 'Magazine', label: '잡지', parent: 'Item' },
      { name: 'Member', label: '회원' }, { name: 'Loan', label: '대출' },
    ],
    props: [
      { name: 'title', label: '제목', kind: 'data', domain: 'Item', range: 'xsd:string', required: true },
      { name: 'borrowed', label: '빌렸다', kind: 'object', domain: 'Member', range: 'Item' },
      { name: 'borrowedBy', label: '빌린 회원', kind: 'object', domain: 'Item', range: 'Member', inverse: 'borrowed' },
      { name: 'loanOf', label: '대출한 자료', kind: 'object', domain: 'Loan', range: 'Item', required: true, single: true },
      { name: 'dueDate', label: '반납 예정일', kind: 'data', domain: 'Loan', range: 'xsd:date', required: true, single: true },
    ],
    things: [
      { id: 'b1', cls: 'Book', label: '소년이 온다', values: { title: '소년이 온다' } },
      { id: 'b2', cls: 'Book', label: '채식주의자', values: { title: '채식주의자', borrowedBy: 'm2' } },
      { id: 'mg1', cls: 'Magazine', label: '월간 서가', values: { title: '월간 서가' } },
      { id: 'm1', cls: 'Member', label: '김하늘', values: { borrowed: 'b1' } },
      { id: 'm2', cls: 'Member', label: '이도윤', values: {} },
      { id: 'l1', cls: 'Loan', label: '대출 1', values: { loanOf: 'b1', dueDate: '2026-11-20' } },
      { id: 'l2', cls: 'Loan', label: '대출 2', values: { loanOf: 'b2', dueDate: '2099-01-15' } },
    ],
  },
  en: {
    format: 'axioth.project', version: 1, lang: 'en', ns: NS,
    title: 'Small library loans', purpose: 'Let librarians and members ask about the collection, loans and reservations.',
    questions: [
      { id: 'Q1', text: 'What items does the library hold?', priority: 'must', asks: [{ from: 'Item', via: 'title', to: 'string' }], ok: true },
      { id: 'Q2', text: 'Which items has this member borrowed?', priority: 'must', asks: [{ from: 'Member', via: 'borrowed', to: 'Item' }], ok: true },
      { id: 'Q3', text: 'Which loans are past their due date?', priority: 'should', asks: [{ from: 'Loan', via: 'dueDate', to: 'date' }, { from: 'Loan', via: 'loanOf', to: 'Item' }], sparql: OVERDUE(NS) },
      { id: 'Q4', text: 'Which member reserved this item?', priority: 'should', asks: [{ from: 'Reservation', via: 'reservedItem', to: 'Item' }, { from: 'Reservation', via: 'reservedBy', to: 'Member' }] },
      { id: 'Q5', text: 'Who wrote this book and when was it borrowed most?', priority: 'could', asks: [] },
      { id: 'Q6', text: 'How many hours did this staff member work this week?', priority: 'could', asks: [], held: true, reason: 'Staff management is out of scope for this ontology.' },
    ],
    classes: [
      { name: 'Item', label: 'Item' }, { name: 'Book', label: 'Book', parent: 'Item' }, { name: 'Magazine', label: 'Magazine', parent: 'Item' },
      { name: 'Member', label: 'Member' }, { name: 'Loan', label: 'Loan' },
    ],
    props: [
      { name: 'title', label: 'title', kind: 'data', domain: 'Item', range: 'xsd:string', required: true },
      { name: 'borrowed', label: 'borrowed', kind: 'object', domain: 'Member', range: 'Item' },
      { name: 'borrowedBy', label: 'borrowed by', kind: 'object', domain: 'Item', range: 'Member', inverse: 'borrowed' },
      { name: 'loanOf', label: 'loan of', kind: 'object', domain: 'Loan', range: 'Item', required: true, single: true },
      { name: 'dueDate', label: 'due date', kind: 'data', domain: 'Loan', range: 'xsd:date', required: true, single: true },
    ],
    things: [
      { id: 'b1', cls: 'Book', label: 'Human Acts', values: { title: 'Human Acts' } },
      { id: 'b2', cls: 'Book', label: 'The Vegetarian', values: { title: 'The Vegetarian', borrowedBy: 'm2' } },
      { id: 'mg1', cls: 'Magazine', label: 'Shelf Monthly', values: { title: 'Shelf Monthly' } },
      { id: 'm1', cls: 'Member', label: 'Haneul Kim', values: { borrowed: 'b1' } },
      { id: 'm2', cls: 'Member', label: 'Doyun Lee', values: {} },
      { id: 'l1', cls: 'Loan', label: 'Loan 1', values: { loanOf: 'b1', dueDate: '2026-11-20' } },
      { id: 'l2', cls: 'Loan', label: 'Loan 2', values: { loanOf: 'b2', dueDate: '2099-01-15' } },
    ],
  },
};
