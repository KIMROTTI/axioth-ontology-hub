// 따라 쓰기: 수업 본문을 읽는 동안 오른쪽 패널의 파일에 한 줄씩 쌓이는 코드와, 그때마다 달라지는 결과에 대한 설명.
// 결과(그래프·추론·질의 결과)는 여기 적지 않는다. 화면이 그 시점의 코드를 읽어서 계산한다(src/lib/walk.ts).
export type Rule = 'sub' | 'dom' | 'rng' | 'owl';
export type WalkStep = {
  title: string;
  /** 이 단계에서 결과가 어떻게, 왜 달라지는지. `…` 는 코드로 표시한다. */
  note: string;
  /** 고치는 파일. 생략하면 data.ttl. */
  file?: 'data' | 'query' | 'shapes';
  /** 파일 끝에 이어 쓰는 줄. */
  add?: string;
  /** 파일 전체를 이 내용으로 고친다(이전과 달라진 줄만 새로 쓴 것으로 표시된다). */
  set?: string;
  /** 이 단계에서 적용하는 추론 규칙. 생략하면 추론하지 않는다. */
  infer?: Rule[];
  /** 코드를 바꾸지 않는 단계에서 근거가 되는 줄을 짚는다(줄에 포함된 문자열). */
  mark?: string[];
};
export type Walk = {
  base: { data?: string; query?: string; shapes?: string };
  steps: WalkStep[];
  /** 이 수업의 그래프에서 각 점의 자리. 생략하면 고양이 예시의 자리(WALK_POS)를 쓴다. 리터럴도 적은 모양 그대로 키로 쓸 수 있다. */
  pos?: Record<string, [number, number]>;
  /** 속성에 대한 선언(owl:inverseOf 등)은 그래프에 그리지 않고 데이터만 그린다. 달라진 것 목록에는 그대로 나온다. */
  quiet?: boolean;
};

/** 그래프에서 각 점의 자리(viewBox 440×330). 단계가 바뀌어도 점이 움직이지 않아야 달라진 부분이 보인다. */
export const WALK_POS: Record<string, [number, number]> = {
  'ex:Person': [58, 24], 'ex:keeps': [218, 24], 'ex:Animal': [382, 24],
  'ex:Mammal': [382, 100],
  'ex:minji': [58, 176], 'ex:nabi': [218, 176], 'ex:Cat': [382, 176],
  'ex:seoul': [58, 300], 'ex:City': [218, 300],
  'ex:keptBy': [218, 100],
};
/** 리터럴은 주어 점 바로 아래에 둔다. */
export const WALK_LITERAL_DY = 62;

const ALL: Rule[] = ['sub', 'dom', 'rng'];
const L = (ko: boolean, a: string, b: string) => (ko ? a : b);

function build(ko: boolean): Record<string, Walk> {
  const label = L(ko, '"나비"@ko', '"Nabi"@en');
  const PREFIX_EX = '@prefix ex:   <https://example.org/> .';
  const PREFIX_RDFS = '@prefix rdfs: <http://www.w3.org/2000/01/rdf-schema#> .';
  const FACTS = ['ex:nabi   a ex:Cat .', `ex:nabi   rdfs:label ${label} .`, 'ex:minji  ex:keeps ex:nabi .', 'ex:minji  ex:livesIn ex:seoul .', 'ex:seoul  a ex:City .'];
  const HIER = [L(ko, '# 설계도 (클래스와 속성)', '# blueprint (classes and properties)'), 'ex:Cat    rdfs:subClassOf ex:Mammal .', 'ex:Mammal rdfs:subClassOf ex:Animal .'];
  const PROP = ['ex:keeps  rdfs:domain ex:Person ;', '          rdfs:range  ex:Animal .'];
  const DATA = [PREFIX_EX, PREFIX_RDFS, '', L(ko, '# 데이터 (개체)', '# data (individuals)'), ...FACTS].join('\n');
  const FULL = [DATA, '', ...HIER, ...PROP].join('\n');
  const query = (select: string, ...patterns: string[]) => ['PREFIX ex: <https://example.org/>', '', `SELECT ${select} WHERE {`, ...patterns.map((p) => `  ${p} .`), '}'].join('\n');

  return {
    triples: {
      base: {},
      steps: [
        {
          title: L(ko, '접두어를 약속한다', 'Declare a prefix'),
          add: PREFIX_EX,
          note: L(ko,
            '그래프에는 아직 아무것도 없습니다. 이 줄은 사실이 아니라, 앞으로 `ex:`라고 쓰면 `https://example.org/`를 뜻한다는 약속입니다.',
            'The graph is still empty. This line is not a fact. It is an agreement that `ex:` stands for `https://example.org/` from here on.'),
        },
        {
          title: L(ko, '첫 문장을 적는다', 'Write the first sentence'),
          add: FACTS[0],
          note: L(ko,
            '점 두 개와 화살표 하나가 생겼습니다. `a`는 "종류이다"(`rdf:type`)를 줄여 쓴 것이고, 마침표가 문장의 끝입니다.',
            'Two nodes and one arrow appear. `a` is short for "is a" (`rdf:type`), and the full stop ends the sentence.'),
        },
        {
          title: L(ko, '두 번째 문장을 적는다', 'Write a second sentence'),
          add: FACTS[2],
          note: L(ko,
            '새로 생긴 점은 `ex:minji` 하나뿐입니다. `ex:nabi`는 이미 있는 점이어서 화살표만 그리로 이어집니다. 같은 IRI는 언제나 같은 점입니다.',
            'Only one new node appears: `ex:minji`. `ex:nabi` already exists, so the arrow simply lands on it. The same IRI is always the same node.'),
        },
        {
          title: L(ko, '대상 대신 값을 적는다', 'Write a value instead of a thing'),
          add: `${PREFIX_RDFS}\n${FACTS[1]}`,
          note: L(ko,
            '이번 목적어는 다른 대상이 아니라 문자열 값(리터럴)이어서 네모로 그려집니다. 값은 주어가 될 수 없으므로 여기서 나가는 화살표는 없습니다. `rdfs:label`을 쓰려고 접두어도 하나 더 약속했습니다.',
            'This object is a string value (a literal), not another thing, so it is drawn as a box. A value cannot be a subject, so no arrow leaves it. Using `rdfs:label` needed one more prefix.'),
        },
        {
          title: L(ko, '새 종류의 사실을 더한다', 'Add a new kind of fact'),
          add: `${FACTS[3]}\n${FACTS[4]}`,
          note: L(ko,
            '"사는 곳"이라는 열을 미리 만들 필요가 없었습니다. 문장 두 줄을 더 적었고, 화살표 두 개가 늘었을 뿐입니다.',
            'No "lives in" column had to exist beforehand. Two more sentences were written, and two more arrows appeared.'),
        },
      ],
    },
    'classes-and-properties': {
      base: { data: DATA },
      steps: [
        {
          title: L(ko, '종류에 대한 사실을 적는다', 'State facts about kinds'),
          add: `\n${HIER.join('\n')}`,
          note: L(ko,
            '이번 문장의 주어는 나비가 아니라 클래스 `ex:Cat`입니다. 문법은 데이터를 적을 때와 똑같은 트리플이고, 클래스도 그래프의 점입니다. 이제 나비에서 동물까지 화살표를 따라 올라갈 수 있습니다.',
            'The subject here is the class `ex:Cat`, not Nabi. The syntax is the same triple used for data, and a class is a node like any other. You can now follow arrows from Nabi up to Animal.'),
        },
        {
          title: L(ko, '속성의 규칙을 적는다', 'State a rule about a property'),
          add: PROP.join('\n'),
          note: L(ko,
            '속성 `ex:keeps`가 주어 자리에 왔으므로 이것도 점이 됩니다. `;`은 같은 주어로 문장을 이어 쓰는 표기여서 두 줄이 트리플 두 개입니다. `ex:Person`은 여기서 처음 나온 점입니다.',
            'The property `ex:keeps` is the subject here, so it becomes a node too. `;` continues with the same subject, so these two lines are two triples. `ex:Person` appears for the first time.'),
        },
      ],
    },
    reasoning: {
      base: { data: FULL },
      steps: [
        {
          title: L(ko, '하위 클래스 규칙을 적용한다', 'Apply the subclass rule'),
          infer: ['sub'],
          mark: ['ex:nabi   a ex:Cat', 'rdfs:subClassOf'],
          note: L(ko,
            '파일은 한 글자도 바뀌지 않았습니다. 표시한 세 줄에서 점선 화살표 두 개가 따라 나옵니다. 나비는 포유류이고, 따라서 동물입니다.',
            'Not one character of the file changed. Two dashed arrows follow from the three marked lines: Nabi is a mammal, and therefore an animal.'),
        },
        {
          title: L(ko, '정의역·치역 규칙을 적용한다', 'Apply the domain and range rules'),
          infer: ALL,
          mark: ['ex:keeps ex:nabi', 'rdfs:domain', 'rdfs:range'],
          note: L(ko,
            '`ex:minji a ex:Person`은 어디에도 적지 않았습니다. 민지가 `ex:keeps`의 주어 자리에 있다는 것과 정의역 선언에서 나온 결론입니다.',
            '`ex:minji a ex:Person` was never written. It follows from Minji standing in the subject position of `ex:keeps`, together with the domain statement.'),
        },
        {
          title: L(ko, '말이 안 되는 문장을 적어 본다', 'Write a sentence that makes no sense'),
          add: 'ex:seoul  ex:keeps ex:nabi .',
          infer: ALL,
          note: L(ko,
            '오류가 나지 않습니다. 대신 서울이 사람이라는 결론이 하나 더 생겼습니다. 정의역은 입력을 막는 검사가 아니라 결론을 만드는 규칙이기 때문입니다.',
            'No error is raised. Instead there is one more conclusion: Seoul is a person. A domain is a rule that produces conclusions, not a check that rejects input.'),
        },
      ],
    },
    'query-and-reuse': {
      base: { data: FULL },
      steps: [
        {
          title: L(ko, '빈칸이 하나인 질문을 적는다', 'Write a question with one blank'),
          file: 'query',
          add: query('?x', '?x a ex:Cat'),
          note: L(ko,
            '`?x a ex:Cat`은 데이터의 `ex:nabi a ex:Cat`과 모양이 같고 주어 자리만 비어 있습니다. 그 자리에 들어맞는 것은 나비 하나입니다.',
            '`?x a ex:Cat` has the same shape as `ex:nabi a ex:Cat` in the data, with the subject left blank. Only Nabi fits there.'),
        },
        {
          title: L(ko, '목적어를 바꾼다', 'Change the object'),
          file: 'query',
          set: query('?x', '?x a ex:Animal'),
          note: L(ko,
            '결과가 없습니다. 나비가 동물이라는 문장은 파일에 직접 적혀 있지 않습니다. 질의는 그래프에 있는 트리플만 찾습니다.',
            'There are no results. No line in the file says that Nabi is an animal. A query finds only triples that are in the graph.'),
        },
        {
          title: L(ko, '추론한 뒤에 같은 질문을 한다', 'Ask again after inference'),
          file: 'query',
          infer: ALL,
          note: L(ko,
            '질의는 그대로입니다. 추론으로 얻은 점선 화살표까지 놓고 찾으니 나비가 나옵니다.',
            'The query is unchanged. With the dashed, inferred arrows included in the search, Nabi is found.'),
        },
        {
          title: L(ko, '패턴을 하나 더 적는다', 'Add a second pattern'),
          file: 'query',
          set: query('?who ?x', '?x a ex:Animal', '?who ex:keeps ?x'),
          infer: ALL,
          note: L(ko,
            '두 줄에 같은 `?x`가 있으므로 둘을 모두 만족해야 합니다. 동물이면서 누군가 키우는 것, 그리고 그 누군가가 함께 나옵니다.',
            'Both lines use the same `?x`, so both must hold. The result is whatever is an animal and is kept by someone, together with that someone.'),
        },
      ],
    },
  };
}

/* ---------- 1부의 나머지와 2·3부 수업 ---------- */
const P = {
  ex: '@prefix ex:   <https://example.org/> .',
  rdfs: '@prefix rdfs: <http://www.w3.org/2000/01/rdf-schema#> .',
  owl: '@prefix owl:  <http://www.w3.org/2002/07/owl#> .',
  skos: '@prefix skos: <http://www.w3.org/2004/02/skos/core#> .',
};
const select = (prefixes: string[], vars: string, ...patterns: string[]) => [...prefixes, '', `SELECT ${vars} WHERE {`, ...patterns.map((p) => `  ${p} .`), '}'].join('\n');
const Q_EX = 'PREFIX ex: <https://example.org/>';

function buildMore(ko: boolean): Record<string, Walk> {
  const nabi = L(ko, '"나비"@ko', '"Nabi"@en');
  const NT1 = '<https://example.org/nabi> <http://www.w3.org/1999/02/22-rdf-syntax-ns#type> <https://example.org/Cat> .';
  const NT2 = `<https://example.org/nabi> <http://www.w3.org/2000/01/rdf-schema#label> ${nabi} .`;
  const SHAPE_HEAD = ['@prefix sh: <http://www.w3.org/ns/shacl#> .', '@prefix ex: <https://example.org/> .', '', 'ex:PersonShape a sh:NodeShape ;', '  sh:targetClass ex:Person ;'];
  const SHAPE_NAME = ['  sh:property [', '    sh:path ex:name ;', '    sh:minCount 1', '  ]'];
  const SHAPE_KEEPS = ['  sh:property [', '    sh:path ex:keeps ;', '    sh:class ex:Animal', '  ]'];
  const junho = L(ko, '"준호"', '"Junho"'), minji = L(ko, '"민지"', '"Minji"');
  const labels = ko ? ['"고양이"@ko', '"Cats"@en', '"냥이"@ko', '"반려동물"@ko'] : ['"Cats"@en', '"고양이"@ko', '"Kitties"@en', '"Pets"@en'];

  return {
    'what-is-an-ontology': {
      quiet: true,
      pos: { 'ha:patient1': [80, 30], 'hb:patient7': [80, 110], 'hb:patient9': [80, 190], 'ex:flu': [370, 110] },
      base: {
        data: [
          '@prefix ha: <https://hospital-a.example/> .', '@prefix hb: <https://hospital-b.example/> .', P.ex, '',
          L(ko, '# 병원 A의 기록: "진단명"', '# Hospital A\'s record: "diagnosis"'), 'ha:patient1 ha:diagnosis ex:flu .',
          L(ko, '# 병원 B의 기록: "상병"', '# Hospital B\'s record: "condition"'), 'hb:patient7 hb:condition ex:flu .',
        ].join('\n'),
      },
      steps: [
        {
          title: L(ko, '독감 환자를 모두 찾아 본다', 'Look for every flu patient'),
          file: 'query',
          add: select(['PREFIX ha: <https://hospital-a.example/>', Q_EX], '?patient', '?patient ha:diagnosis ex:flu'),
          note: L(ko,
            '문법은 다음 수업부터 배웁니다. 지금은 결과만 보세요. 병원 B의 환자는 나오지 않습니다. 프로그램에게 `diagnosis`와 `condition`은 서로 다른 글자일 뿐입니다.',
            'The syntax comes in the next lessons. For now, look at the result. Hospital B\'s patient is missing. To a program, `diagnosis` and `condition` are just different strings.'),
        },
        {
          title: L(ko, '두 낱말이 같은 뜻이라고 적는다', 'State that the two words mean the same'),
          add: `\n${P.owl}\nhb:condition owl:equivalentProperty ha:diagnosis .`,
          infer: ['owl'],
          note: L(ko,
            '질문은 고치지 않았는데 병원 B의 환자가 결과에 들어왔습니다. 온톨로지에 적은 한 줄에서 "7번 환자의 진단명은 독감"이라는 점선 화살표가 따라 나왔기 때문입니다.',
            'The question was not changed, yet Hospital B\'s patient is now in the result. One line in the ontology produced the dashed arrow "patient 7 has the diagnosis flu".'),
        },
        {
          title: L(ko, '새 기록이 들어온다', 'A new record arrives'),
          add: 'hb:patient9 hb:condition ex:flu .',
          infer: ['owl'],
          note: L(ko,
            '병원 B는 여전히 자기 낱말로 적었습니다. 규칙은 한 번만 적어 두면 되고, 새 환자는 곧바로 같은 질문에 잡힙니다.',
            'Hospital B still writes in its own word. The rule is stated once, and the new patient is found by the same question at once.'),
        },
      ],
    },
    languages: {
      base: {},
      steps: [
        {
          title: L(ko, 'RDF: 사실을 적는다', 'RDF: state facts'),
          add: `${P.ex}\n\nex:nabi   a ex:Cat .\nex:minji  ex:keeps ex:nabi .`,
          note: L(ko,
            '가장 아래층입니다. 트리플 두 개가 화살표 두 개가 되고, 그 이상은 아무것도 알 수 없습니다.',
            'This is the bottom layer. Two triples become two arrows, and nothing more is known.'),
        },
        {
          title: L(ko, 'RDFS: 계층을 적는다', 'RDFS: state a hierarchy'),
          add: `${P.rdfs}\nex:Cat    rdfs:subClassOf ex:Animal .`,
          infer: ['sub'],
          note: L(ko,
            '`rdfs:subClassOf`라는 낱말을 쓰자 적지 않은 사실이 하나 생겼습니다. 나비는 동물입니다(점선).',
            'Using the word `rdfs:subClassOf` produces a fact nobody wrote: Nabi is an animal (dashed).'),
        },
        {
          title: L(ko, 'OWL: 속성의 성질을 적는다', 'OWL: state how a property behaves'),
          add: `${P.owl}\nex:keeps  owl:inverseOf ex:keptBy .`,
          infer: ['sub', 'owl'],
          note: L(ko,
            'RDFS로는 할 수 없던 말입니다. "키운다"를 뒤집으면 "키워진다"라고 적자, 나비에서 민지로 가는 화살표가 따라 나옵니다.',
            'RDFS cannot say this. Once "keeps" is declared the reverse of "kept by", an arrow from Nabi to Minji follows.'),
        },
        {
          title: L(ko, 'SPARQL: 그래프에 묻는다', 'SPARQL: ask the graph'),
          file: 'query',
          add: select([Q_EX], '?x', '?x ex:keptBy ex:minji'),
          infer: ['sub', 'owl'],
          note: L(ko,
            '`ex:keptBy`가 들어간 문장은 파일에 한 줄도 없지만, 추론된 화살표가 있으므로 답이 나옵니다. 네 가지가 각자 다른 일을 맡고 있습니다.',
            'No line in the file uses `ex:keptBy` on data, but the inferred arrow exists, so there is an answer. Each of the four does a different job.'),
        },
      ],
    },
    formats: {
      base: {},
      steps: [
        {
          title: L(ko, 'N-Triples로 한 줄 적는다', 'Write one line of N-Triples'),
          add: NT1,
          note: L(ko,
            '줄임이 전혀 없어서 깁니다. 그래도 그래프에는 점 두 개와 화살표 하나가 생길 뿐입니다.',
            'With no abbreviation at all, the line is long. The graph still gains just two nodes and one arrow.'),
        },
        {
          title: L(ko, '한 줄 더 적는다', 'Write one more line'),
          add: NT2,
          note: L(ko, '한 줄이 트리플 하나입니다. 주어 IRI를 매번 전부 다시 적어야 합니다.', 'One line is one triple. The subject IRI has to be written out in full every time.'),
        },
        {
          title: L(ko, '같은 내용을 Turtle로 고쳐 쓴다', 'Rewrite the same content as Turtle'),
          set: `${P.ex}\n${P.rdfs}\n\nex:nabi a ex:Cat .\nex:nabi rdfs:label ${nabi} .`,
          note: L(ko,
            '파일의 글자는 전부 바뀌었는데 그래프는 그대로입니다. 접두어는 긴 IRI를 줄여 적는 약속일 뿐, 읽어 들이면 같은 트리플이 됩니다.',
            'Every character of the file changed, and the graph did not. A prefix only abbreviates a long IRI. Once read, the triples are the same.'),
        },
        {
          title: L(ko, '주어를 한 번만 적는다', 'Write the subject only once'),
          set: `${P.ex}\n${P.rdfs}\n\nex:nabi a ex:Cat ;\n    rdfs:label ${nabi} .`,
          note: L(ko,
            '`;`으로 같은 주어의 문장을 이었습니다. 이번에도 트리플은 두 개 그대로입니다. 형식은 포장입니다.',
            '`;` continues with the same subject. There are still exactly two triples. The format is packaging.'),
        },
      ],
    },
    'named-graphs': {
      pos: { 'ex:Keeping': [70, 40], 'ex:keeping1': [220, 70], '"2021"': [370, 40], 'ex:minji': [70, 190], 'ex:nabi': [370, 190] },
      base: { data: `${P.ex}\n\nex:minji ex:keeps ex:nabi .` },
      steps: [
        {
          title: L(ko, '관계를 점으로 만든다', 'Turn the relation into a node'),
          add: 'ex:keeping1 a ex:Keeping ;\n    ex:keeper ex:minji ;\n    ex:pet    ex:nabi .',
          note: L(ko,
            '화살표 `ex:keeps`에는 값을 붙일 자리가 없습니다. 그래서 "키움"이라는 점 `ex:keeping1`을 새로 만들고, 누가 무엇을 키우는지를 이 점에서 나가는 화살표로 적었습니다.',
            'The arrow `ex:keeps` has nowhere to hold a value. So a new node `ex:keeping1` stands for the keeping, and who keeps what is written as arrows leaving it.'),
        },
        {
          title: L(ko, '그 점에 값을 붙인다', 'Attach the value to that node'),
          add: 'ex:keeping1 ex:since 2021 .',
          note: L(ko,
            '이제 "2021년부터"를 적을 수 있습니다. 관계 하나를 적는 데 트리플 하나가 아니라 네 개가 들었습니다.',
            'Now "since 2021" has a place. One relation took four triples instead of one.'),
        },
        {
          title: L(ko, '언제부터인지 묻는다', 'Ask since when'),
          file: 'query',
          add: select([Q_EX], '?person ?since', '?k ex:keeper ?person', '?k ex:since ?since'),
          note: L(ko,
            '질문도 중간 점 `?k`를 거쳐야 합니다. 두 줄이 같은 `?k`에서 만나므로 사람과 연도가 한 줄로 나옵니다.',
            'The question has to pass through the middle node `?k` as well. Both lines meet at the same `?k`, so person and year come out in one row.'),
        },
      ],
    },
    'linked-data': {
      pos: { 'ex:minji': [70, 40], 'ex:nabi': [240, 40], 'shelter:7': [240, 150], '"2019"': [380, 150] },
      base: {
        data: [
          P.ex, '@prefix shelter: <https://shelter.example.org/cat/> .', '',
          L(ko, '# 우리 데이터', '# our data'), 'ex:minji ex:keeps ex:nabi .',
          L(ko, '# 보호소가 공개한 데이터', '# data published by the shelter'), 'shelter:7 ex:bornIn 2019 .',
        ].join('\n'),
      },
      steps: [
        {
          title: L(ko, '나비가 태어난 해를 묻는다', 'Ask when Nabi was born'),
          file: 'query',
          add: select([Q_EX], '?year', 'ex:nabi ex:bornIn ?year'),
          note: L(ko,
            '답이 없습니다. 태어난 해는 보호소의 IRI `shelter:7`에 붙어 있고, 프로그램은 그것이 나비와 같은 고양이인지 모릅니다. 그래프도 두 조각으로 떨어져 있습니다.',
            'There is no answer. The birth year is attached to the shelter\'s IRI `shelter:7`, and a program cannot know that this is the same cat as Nabi. The graph is in two separate pieces.'),
        },
        {
          title: L(ko, '다른 곳의 IRI로 링크를 건다', 'Link to an IRI published elsewhere'),
          add: `\n${P.owl}\nex:nabi owl:sameAs shelter:7 .`,
          note: L(ko,
            '두 조각이 화살표 하나로 이어졌습니다. 링크드 데이터의 네 번째 원칙입니다. 다만 아직 화살표가 하나 생겼을 뿐이어서 질문의 답은 그대로 없습니다.',
            'One arrow joins the two pieces. This is the fourth Linked Data principle. So far it is only an arrow, though, and the question still has no answer.'),
        },
        {
          title: L(ko, 'owl:sameAs의 뜻대로 추론한다', 'Infer what owl:sameAs means'),
          infer: ['owl'],
          mark: ['owl:sameAs'],
          note: L(ko,
            '`owl:sameAs`는 한쪽에 대해 참인 것이 모두 다른 쪽에도 참이라는 선언입니다. 태어난 해가 나비에게 옮겨 와 답이 나오고, 동시에 "민지는 shelter:7을 키운다"도 생겼습니다. 강한 표현이므로 완전히 같은 대상일 때만 씁니다.',
            '`owl:sameAs` declares that whatever is true of one is true of the other. The birth year carries over to Nabi and the question is answered, and "Minji keeps shelter:7" appears as well. It is a strong statement, for use only when the two really are the same thing.'),
        },
      ],
    },
    'owl-in-depth': {
      quiet: true,
      pos: { 'ex:minji': [70, 40], 'ex:nabi': [250, 40], 'ex:junho': [70, 140], 'ex:finger': [70, 250], 'ex:hand': [220, 250], 'ex:arm': [370, 250] },
      base: {
        data: [P.ex, P.owl, '', 'ex:minji  ex:keeps    ex:nabi .', 'ex:minji  ex:friendOf ex:junho .', 'ex:finger ex:partOf   ex:hand .', 'ex:hand   ex:partOf   ex:arm .'].join('\n'),
      },
      steps: [
        {
          title: L(ko, '뒤집은 관계를 선언한다', 'Declare an inverse'),
          add: '\nex:keeps    owl:inverseOf ex:keptBy .',
          infer: ['owl'],
          note: L(ko,
            '`ex:keptBy`로 적은 데이터는 한 줄도 없습니다. 선언 한 줄에서 나비→민지 화살표가 따라 나옵니다. (속성에 대한 선언은 그래프에 그리지 않고 아래 목록에만 적습니다.)',
            'No data line uses `ex:keptBy`. The arrow from Nabi to Minji follows from the one declaration. (Declarations about properties are listed below the graph, not drawn in it.)'),
        },
        {
          title: L(ko, '이어 붙일 수 있다고 선언한다', 'Declare that it chains'),
          add: 'ex:partOf   a owl:TransitiveProperty .',
          infer: ['owl'],
          note: L(ko,
            '손가락은 손의 부분, 손은 팔의 부분이라고만 적었습니다. 이어 붙일 수 있는 관계(이행적)라고 선언하자 손가락이 팔의 부분이라는 화살표가 생깁니다.',
            'Only "finger is part of hand" and "hand is part of arm" were written. Declaring the property transitive adds the arrow "finger is part of arm".'),
        },
        {
          title: L(ko, '양방향이라고 선언한다', 'Declare that it goes both ways'),
          add: 'ex:friendOf a owl:SymmetricProperty .',
          infer: ['owl'],
          note: L(ko,
            '민지가 준호의 친구라고만 적었는데 준호에서 민지로 가는 화살표가 생깁니다. 세 번 모두 데이터는 건드리지 않았고, 속성이 어떻게 행동하는지만 적었습니다.',
            'Only "Minji is a friend of Junho" was written, and an arrow from Junho to Minji appears. All three times the data was left alone. Only the behaviour of a property was stated.'),
        },
      ],
    },
    shacl: {
      pos: {
        'ex:Person': [200, 24], 'ex:minji': [70, 110], 'ex:junho': [330, 110], [minji]: [70, 172], [junho]: [330, 172],
        'ex:nabi': [180, 200], 'ex:Cat': [180, 270], 'ex:Animal': [372, 270], 'ex:seoul': [400, 200],
      },
      base: {
        data: [P.ex, P.rdfs, '', 'ex:Cat   rdfs:subClassOf ex:Animal .', 'ex:nabi  a ex:Cat .', 'ex:minji a ex:Person ;', '         ex:keeps ex:nabi .', 'ex:junho a ex:Person ;', `         ex:name ${junho} .`].join('\n'),
      },
      steps: [
        {
          title: L(ko, '"사람에게는 이름이 있어야 한다"를 적는다', 'Write "a person must have a name"'),
          file: 'shapes',
          add: [...SHAPE_HEAD, ...SHAPE_NAME.slice(0, -1), '  ] .'].join('\n'),
          note: L(ko,
            '데이터는 그대로인데 위반이 한 건 보고됩니다. 민지에게 `ex:name`이 없습니다. 형태는 지금 그래프에 있는 것만 보고 판단합니다.',
            'The data is unchanged, and one violation is reported: Minji has no `ex:name`. A shape judges only what is in the graph right now.'),
        },
        {
          title: L(ko, '데이터를 고친다', 'Fix the data'),
          add: `ex:minji ex:name ${minji} .`,
          note: L(ko, '이름을 적자 위반이 사라집니다. 검사는 데이터가 바뀔 때마다 다시 돌립니다.', 'Once the name is written, the violation is gone. Validation is run again whenever the data changes.'),
        },
        {
          title: L(ko, '"키우는 것은 동물이어야 한다"를 더한다', 'Add "what is kept must be an animal"'),
          file: 'shapes',
          set: [...SHAPE_HEAD, ...SHAPE_NAME.slice(0, -1), '  ] ;', ...SHAPE_KEEPS.slice(0, -1), '  ] .'].join('\n'),
          note: L(ko,
            '통과합니다. 나비는 고양이라고만 적혀 있지만, SHACL은 데이터에 있는 `rdfs:subClassOf`를 따라 올라가 고양이가 동물임을 봅니다.',
            'It passes. Nabi is only stated to be a cat, but SHACL follows `rdfs:subClassOf` in the data and sees that a cat is an animal.'),
        },
        {
          title: L(ko, '말이 안 되는 문장을 적어 본다', 'Write a sentence that makes no sense'),
          add: 'ex:junho ex:keeps ex:seoul .',
          note: L(ko,
            '이번에는 위반으로 보고됩니다. 추론 수업에서 같은 문장을 적었을 때는 오류 없이 "서울은 사람"이라는 결론이 나왔습니다. 정의역·치역은 결론을 만들고, 형태는 입력을 검사합니다.',
            'This time it is reported as a violation. In the reasoning lesson the same kind of sentence raised no error and concluded that Seoul is a person. Domain and range produce conclusions. Shapes check input.'),
        },
      ],
    },
    'skos-and-mappings': {
      pos: {
        'skos:Concept': [235, 30], 'ex:cats': [235, 130], 'ex:pets': [395, 130], 'lib:cats': [235, 240],
        [labels[0]]: [60, 60], [labels[1]]: [60, 130], [labels[2]]: [60, 200], [labels[3]]: [385, 195],
      },
      base: {},
      steps: [
        {
          title: L(ko, '개념 하나와 대표 이름을 적는다', 'Write a concept and its preferred names'),
          add: `${P.ex}\n${P.skos}\n\nex:cats a skos:Concept ;\n  skos:prefLabel ${labels[0]}, ${labels[1]} .`,
          note: L(ko,
            '`ex:cats`는 고양이들의 집합(클래스)이 아니라 "고양이"라는 주제입니다. 쉼표는 같은 주어와 서술어에 목적어만 하나 더 적는 표기여서, 이름이 언어마다 하나씩 붙었습니다.',
            '`ex:cats` is the topic "cats", not the set of all cats (a class). A comma repeats the subject and predicate with one more object, so there is one name per language.'),
        },
        {
          title: L(ko, '찾을 때 쓰는 다른 이름을 붙인다', 'Add another name for finding it'),
          add: `ex:cats skos:altLabel ${labels[2]} .`,
          note: L(ko, '대표 이름은 언어마다 하나지만 다른 이름은 여러 개 붙일 수 있습니다. 검색어가 달라도 같은 개념에 닿게 하는 장치입니다.', 'There is one preferred name per language, but any number of alternative names. They let different search words reach the same concept.'),
        },
        {
          title: L(ko, '더 넓은 개념과 잇는다', 'Connect it to a broader concept'),
          add: `ex:cats skos:broader ex:pets .\nex:pets a skos:Concept ;\n  skos:prefLabel ${labels[3]} .`,
          note: L(ko,
            '`skos:broader`는 "더 넓은 주제"라는 뜻일 뿐입니다. `rdfs:subClassOf`와 달리 여기서 따라 나오는 추론은 없습니다.',
            '`skos:broader` only means "a broader topic". Unlike `rdfs:subClassOf`, nothing is inferred from it here.'),
        },
        {
          title: L(ko, '다른 체계의 같은 개념과 잇는다', 'Map it to the same concept in another scheme'),
          add: `@prefix lib:  <https://library.example.org/subjects/> .\nex:cats skos:exactMatch lib:cats .`,
          note: L(ko,
            '`lib:cats`는 도서관이 따로 만든 주제어입니다. 매핑은 두 체계 사이에 화살표 하나를 놓는 일이고, `owl:sameAs`처럼 양쪽의 사실을 합치지는 않습니다.',
            '`lib:cats` is a subject heading made separately by a library. A mapping places one arrow between two schemes. Unlike `owl:sameAs`, it does not merge the facts of both sides.'),
        },
      ],
    },
    'design-and-upper': {
      pos: { 'ex:Dataset': [55, 30], 'ex:measuredBy': [220, 30], 'ex:Sensor': [390, 30], 'ex:dataset1': [55, 150], 'ex:thermo7': [390, 150] },
      base: {},
      steps: [
        {
          title: L(ko, '답해야 할 질문을 먼저 적는다', 'Write the question to be answered first'),
          file: 'query',
          add: select([Q_EX], '?sensor', 'ex:dataset1 ex:measuredBy ?sensor'),
          note: L(ko,
            '"이 데이터셋은 어떤 센서가 측정했나?"를 질의로 옮겼습니다. 온톨로지도 데이터도 아직 없으므로 답은 없습니다. 이 질문에 답이 나오면 설계가 된 것입니다.',
            '"Which sensor measured this dataset?" written as a query. There is no ontology and no data yet, so there is no answer. The design is done when this question gets one.'),
        },
        {
          title: L(ko, '질문의 명사와 동사를 용어로 만든다', 'Turn the nouns and the verb of the question into terms'),
          add: `${P.ex}\n${P.rdfs}\n\nex:measuredBy rdfs:domain ex:Dataset ;\n              rdfs:range  ex:Sensor .`,
          note: L(ko,
            '명사 "데이터셋", "센서"가 클래스가 되고 동사 "측정했다"가 속성이 됐습니다. 질문에 나오지 않는 것은 넣지 않았습니다. 설계도만 있고 데이터가 없으므로 답은 여전히 없습니다.',
            'The nouns "dataset" and "sensor" became classes, and the verb "measured" became a property. Nothing outside the question was added. With a blueprint and no data, there is still no answer.'),
        },
        {
          title: L(ko, '그 용어로 데이터를 적는다', 'Write data with those terms'),
          add: '\nex:dataset1 ex:measuredBy ex:thermo7 .',
          infer: ['dom', 'rng'],
          note: L(ko,
            '질문에 답이 나옵니다. 종류를 따로 적지 않았는데도 정의역과 치역에서 `ex:dataset1`은 데이터셋, `ex:thermo7`은 센서라는 결론이 따라 나옵니다.',
            'The question now has an answer. Without stating any types, domain and range conclude that `ex:dataset1` is a dataset and `ex:thermo7` is a sensor.'),
        },
      ],
    },
  };
}

/* ---------- 나중에 더한 수업: SPARQL 두 편, 이름과 설명, 품질 점검 ---------- */
const Q_RDFS = 'PREFIX rdfs: <http://www.w3.org/2000/01/rdf-schema#>';
const rq = (prefixes: string[], ...lines: string[]) => [...prefixes, '', ...lines].join('\n');

function buildExtra(ko: boolean): Record<string, Walk> {
  const nabi = L(ko, '"나비"@ko', '"Nabi"@en'), choco = L(ko, '"초코"@ko', '"Choco"@en');
  const catLabels = ko ? ['"고양이"@ko', '"Cat"@en'] : ['"Cat"@en', '"고양이"@ko'];
  const catDef = L(ko, '"집에서 기르는 고양잇과 동물"@ko', '"A feline kept by people"@en');
  const catScope = L(ko, '"길고양이도 포함한다"@ko', '"Includes strays"@en');
  const sensor = L(ko, '"센서"@ko', '"Sensor"@en');
  const QP = [Q_EX, Q_RDFS];

  return {
    'sparql-patterns': {
      pos: {
        [nabi]: [42, 30], 'ex:nabi': [208, 30], '"3"': [345, 30],
        'ex:minji': [42, 130], 'ex:kong': [208, 130], '"1"': [345, 130],
        [choco]: [42, 230], 'ex:choco': [208, 230], '"7"': [345, 230],
        'ex:Cat': [410, 80], 'ex:Dog': [410, 180],
      },
      base: {
        data: [
          P.ex, P.rdfs, '',
          'ex:nabi  a ex:Cat ;', `         rdfs:label ${nabi} ;`, '         ex:age 3 .',
          'ex:choco a ex:Dog ;', `         rdfs:label ${choco} ;`, '         ex:age 7 .',
          `ex:kong  a ex:Cat ;          ${L(ko, '# 레이블이 없다', '# no label')}`, '         ex:age 1 .',
          'ex:minji ex:keeps ex:nabi , ex:choco .',
        ].join('\n'),
      },
      steps: [
        {
          title: L(ko, '나이와 이름을 함께 묻는다', 'Ask for age and name together'),
          file: 'query',
          set: rq(QP, 'SELECT ?pet ?name ?age WHERE {', '  ?pet ex:age ?age .', '  ?pet rdfs:label ?name .', '}'),
          note: L(ko,
            '동물은 셋인데 답은 두 줄입니다. `ex:kong`은 나이가 있지만 레이블이 없어서 둘째 줄을 만족하지 못했고, 그래서 통째로 빠졌습니다.',
            'There are three pets and two rows. `ex:kong` has an age and no label, so it fails the second line and drops out entirely.'),
        },
        {
          title: L(ko, '이름은 없어도 되게 한다', 'Make the name optional'),
          file: 'query',
          set: rq(QP, 'SELECT ?pet ?name ?age WHERE {', '  ?pet ex:age ?age .', '  OPTIONAL { ?pet rdfs:label ?name . }', '}'),
          note: L(ko,
            '이제 세 줄입니다. `ex:kong`의 줄에서 `?name` 칸은 비어 있습니다. 나이는 여전히 필수이므로 나이가 없는 것은 나오지 않습니다.',
            'Now there are three rows. In the row for `ex:kong` the `?name` cell is empty. The age is still required, so anything without one stays out.'),
        },
        {
          title: L(ko, '세 살 이상만 남긴다', 'Keep those aged three or more'),
          file: 'query',
          set: rq(QP, 'SELECT ?pet ?name ?age WHERE {', '  ?pet ex:age ?age .', '  OPTIONAL { ?pet rdfs:label ?name . }', '  FILTER (?age >= 3)', '}'),
          note: L(ko,
            '패턴으로 찾은 세 줄 가운데 조건이 참인 두 줄만 남습니다. `FILTER`는 새 줄을 찾지 않고, 이미 찾은 줄을 걸러 내기만 합니다.',
            'Of the three rows the patterns found, the two where the condition is true remain. `FILTER` finds no new rows. It only removes rows already found.'),
        },
        {
          title: L(ko, '고양이이거나, 민지가 키우거나', 'A cat, or kept by Minji'),
          file: 'query',
          set: rq(QP, 'SELECT ?pet WHERE {', '  { ?pet a ex:Cat . }', '  UNION', '  { ex:minji ex:keeps ?pet . }', '}'),
          note: L(ko,
            '`ex:nabi`가 두 번 나옵니다. 고양이이기도 하고 민지가 키우기도 해서 양쪽 묶음에서 한 번씩 찾아졌기 때문입니다. SPARQL은 중복을 스스로 지우지 않습니다. 한 번만 받으려면 `SELECT DISTINCT`라고 적습니다.',
            '`ex:nabi` appears twice. It is a cat and it is kept by Minji, so each group found it once. SPARQL does not remove duplicates by itself. Write `SELECT DISTINCT` to get it once.'),
        },
        {
          title: L(ko, '레이블이 없는 것을 찾는다', 'Find what has no label'),
          file: 'query',
          set: rq(QP, 'SELECT ?pet WHERE {', '  ?pet ex:age ?age .', '  FILTER NOT EXISTS { ?pet rdfs:label ?name . }', '}'),
          note: L(ko,
            '첫 단계에서 빠졌던 `ex:kong`만 남습니다. 중괄호 안의 모양이 이 그래프에서 찾아지지 않는 줄입니다.',
            'Only `ex:kong`, the one dropped in the first step, remains. It is the row for which the shape in the braces cannot be found in this graph.'),
        },
        {
          title: L(ko, '나이가 많은 순으로 둘만 받는다', 'Take the two oldest'),
          file: 'query',
          set: rq(QP, 'SELECT ?pet ?age WHERE {', '  ?pet ex:age ?age .', '}', 'ORDER BY DESC(?age)', 'LIMIT 2'),
          note: L(ko,
            '`ORDER BY`와 `LIMIT`은 중괄호 밖에 적습니다. 줄을 다 찾은 뒤에 순서를 정하고 자르기 때문입니다. `DESC`를 빼면 작은 값부터 나옵니다.',
            '`ORDER BY` and `LIMIT` go outside the braces, because ordering and cutting happen after all rows are found. Without `DESC` the smallest value comes first.'),
        },
      ],
    },
    'sparql-aggregates-paths': {
      pos: {
        'ex:Animal': [220, 26], 'ex:Mammal': [220, 92], 'ex:Cat': [120, 160], 'ex:Dog': [330, 160],
        'ex:nabi': [50, 235], 'ex:kong': [190, 235], 'ex:choco': [330, 235], 'ex:minji': [120, 305], 'ex:junho': [270, 305],
      },
      base: {
        data: [
          P.ex, P.rdfs, '',
          'ex:Cat    rdfs:subClassOf ex:Mammal .', 'ex:Dog    rdfs:subClassOf ex:Mammal .', 'ex:Mammal rdfs:subClassOf ex:Animal .', '',
          'ex:nabi  a ex:Cat .', 'ex:kong  a ex:Cat .', 'ex:choco a ex:Dog .',
          'ex:minji ex:keeps ex:nabi , ex:choco .', 'ex:junho ex:keeps ex:kong .',
        ].join('\n'),
      },
      steps: [
        {
          title: L(ko, '키워지는 동물을 센다', 'Count the animals being kept'),
          file: 'query',
          set: rq([Q_EX], 'SELECT (COUNT(?pet) AS ?n) WHERE {', '  ?person ex:keeps ?pet .', '}'),
          note: L(ko,
            '패턴은 세 줄을 찾지만 답은 한 줄입니다. 찾은 줄 전체가 한 묶음이 되어 개수 하나로 요약됐습니다.',
            'The pattern finds three rows and the answer is one. All the rows found form a single group, summarised as one count.'),
        },
        {
          title: L(ko, '사람별로 묶어서 센다', 'Group by person and count'),
          file: 'query',
          set: rq([Q_EX], 'SELECT ?person (COUNT(?pet) AS ?n) WHERE {', '  ?person ex:keeps ?pet .', '}', 'GROUP BY ?person'),
          note: L(ko,
            '`?person`이 같은 줄끼리 묶였고, 묶음마다 한 줄씩 나옵니다. `?person`은 GROUP BY에 적었으므로 SELECT에 그대로 쓸 수 있습니다.',
            'Rows with the same `?person` were grouped, and each group gives one row. `?person` is named in GROUP BY, so it can appear in the SELECT as it is.'),
        },
        {
          title: L(ko, '둘 이상 키우는 사람만 남긴다', 'Keep those who keep more than one'),
          file: 'query',
          set: rq([Q_EX], 'SELECT ?person (COUNT(?pet) AS ?n) WHERE {', '  ?person ex:keeps ?pet .', '}', 'GROUP BY ?person', 'HAVING (COUNT(?pet) > 1)'),
          note: L(ko,
            '개수는 묶은 뒤에야 알 수 있으므로 이 조건은 `FILTER`로 적을 수 없습니다. `HAVING`은 묶음마다 한 번씩 검사합니다.',
            'A count is known only after grouping, so this condition cannot be a `FILTER`. `HAVING` is checked once per group.'),
        },
        {
          title: L(ko, '화살표 두 개를 한 번에 지난다', 'Cross two arrows at once'),
          file: 'query',
          set: rq([Q_EX], 'SELECT ?person ?kind WHERE {', '  ?person ex:keeps/a ?kind .', '}'),
          note: L(ko,
            '`ex:keeps`를 따라간 다음 `a`(종류)를 따라갑니다. 가운데의 동물은 변수로 받지 않았으므로 결과에 나오지 않습니다.',
            'Follow `ex:keeps`, then `a` (the type). The animal in the middle was not given a variable, so it does not appear in the result.'),
        },
        {
          title: L(ko, '계층을 끝까지 따라 올라간다', 'Follow the hierarchy all the way up'),
          file: 'query',
          set: rq(QP, 'SELECT ?pet WHERE {', '  ?pet a/rdfs:subClassOf* ex:Animal .', '}'),
          note: L(ko,
            '파일 어디에도 "나비는 동물이다"는 없고 추론도 하지 않았습니다. 종류에서 출발해 `rdfs:subClassOf`를 0번 이상 따라 올라가 `ex:Animal`에 닿는 것을 찾았을 뿐입니다. 그래프에 점선이 생기지 않은 것을 보세요.',
            'Nowhere does the file say "Nabi is an animal", and nothing was inferred. The query starts at the type and follows `rdfs:subClassOf` zero or more times until it reaches `ex:Animal`. Notice that no dashed arrow appeared in the graph.'),
        },
        {
          title: L(ko, '답을 새 트리플로 받는다', 'Get the answer as new triples'),
          file: 'query',
          set: rq([Q_EX], 'CONSTRUCT {', '  ?pet ex:keptBy ?person .', '}', 'WHERE {', '  ?person ex:keeps ?pet .', '}'),
          note: L(ko,
            '찾은 줄마다 위쪽 틀에 값을 채워 트리플을 하나씩 만들었습니다. 방향이 뒤집힌 `ex:keptBy` 문장 세 개가 답입니다. 원래 그래프는 바뀌지 않았고, 답으로 받은 그래프를 따로 저장해 쓸 수 있습니다.',
            'For each row found, the template above is filled in to make one triple. The answer is three `ex:keptBy` statements pointing the other way. The original graph is unchanged, and the returned graph can be stored and used separately.'),
        },
        {
          title: L(ko, '참인지 거짓인지만 묻는다', 'Ask only whether it is true'),
          file: 'query',
          set: rq([Q_EX], 'ASK {', '  ex:junho ex:keeps/a ex:Dog .', '}'),
          note: L(ko,
            '준호가 키우는 것 가운데 개가 있는지 묻습니다. 일치하는 것이 하나도 없으므로 답은 거짓입니다. `ex:junho`를 `ex:minji`로 바꾸면 참이 됩니다.',
            'This asks whether anything Junho keeps is a dog. Nothing matches, so the answer is false. Change `ex:junho` to `ex:minji` and it becomes true.'),
        },
      ],
    },
    'naming-and-docs': {
      pos: {
        'owl:Class': [220, 34], 'ex:Cat': [220, 130], [catLabels[0]]: [70, 80], [catLabels[1]]: [70, 180], [catDef]: [320, 215], [catScope]: [335, 70],
      },
      base: { data: [P.ex, P.rdfs, P.owl, P.skos, '', 'ex:Cat a owl:Class .'].join('\n') },
      steps: [
        {
          title: L(ko, '언어마다 레이블을 단다', 'Add a label per language'),
          add: `ex:Cat rdfs:label ${catLabels[0]} , ${catLabels[1]} .`,
          note: L(ko,
            '클래스 하나에 레이블이 둘 달렸습니다. 값은 같은 속성 `rdfs:label`이고, 뒤의 언어 태그로 구분합니다.',
            'One class now has two labels. Both use the same property, `rdfs:label`, and the language tag at the end tells them apart.'),
        },
        {
          title: L(ko, '정의를 적는다', 'Write a definition'),
          add: `ex:Cat skos:definition ${catDef} .`,
          note: L(ko,
            '상위 개념("고양잇과 동물")과 구별되는 점("집에서 기르는")을 한 문장에 담았습니다. 레이블과 속성을 달리해 두면 도구가 이름과 정의를 구분해 보여 줄 수 있습니다.',
            'One sentence carries the broader concept ("a feline") and what sets this one apart ("kept by people"). Using a different property from the label lets a tool show name and definition separately.'),
        },
        {
          title: L(ko, '어디까지 포함하는지 적는다', 'State what is included'),
          add: `ex:Cat skos:scopeNote ${catScope} .`,
          note: L(ko,
            '정의에 넣기에는 긴 단서는 범위 주석으로 뺐습니다. 세 단계 내내 클래스 계층에는 아무 변화가 없습니다. 모두 사람을 위한 정보입니다.',
            'A proviso too long for the definition goes into a scope note. Through all three steps the class hierarchy has not changed at all. Everything added is for people.'),
        },
        {
          title: L(ko, '내 언어의 레이블만 꺼낸다', 'Fetch the label in one language'),
          file: 'query',
          set: rq(QP, 'SELECT ?label WHERE {', '  ex:Cat rdfs:label ?label .', `  FILTER (LANG(?label) = "${L(ko, 'ko', 'en')}")`, '}'),
          note: L(ko,
            '화면이 이름을 고르는 방식이 이것입니다. 레이블 둘 가운데 언어 태그가 맞는 하나만 남습니다. 태그를 달지 않은 레이블은 `LANG`이 빈 문자열이어서 여기에 걸리지 않습니다.',
            'This is how a screen chooses a name. Of the two labels, only the one whose language tag matches remains. A label with no tag has an empty `LANG` and would not match here.'),
        },
      ],
    },
    'quality-checks': {
      pos: { 'ex:Dataset': [60, 30], 'ex:measuredBy': [200, 95], 'ex:Sensor': [380, 30], [sensor]: [392, 110], 'ex:dataset1': [60, 170], 'ex:thermo7': [300, 170] },
      base: {
        data: [
          P.ex, P.rdfs, '',
          'ex:measuredBy rdfs:domain ex:Dataset ;', '              rdfs:range  ex:Sensor .', `ex:Sensor     rdfs:label ${sensor} .`, '',
          'ex:dataset1 ex:measuredBy ex:thermo7 .',
        ].join('\n'),
      },
      steps: [
        {
          title: L(ko, '역량 질문을 테스트로 적는다', 'Write the competency question as a test'),
          file: 'query',
          set: rq([Q_EX], 'ASK {', '  ?d a ex:Dataset ;', '     ex:measuredBy ?s .', '  ?s a ex:Sensor .', '}'),
          note: L(ko,
            '"센서가 측정한 데이터셋이 있는가"를 `ASK`로 옮겼습니다. 답은 거짓입니다. 파일에는 `ex:dataset1`이 데이터셋이라는 문장도, `ex:thermo7`이 센서라는 문장도 없기 때문입니다.',
            '"Is there a dataset measured by a sensor" written as an `ASK`. The answer is false. The file never says that `ex:dataset1` is a dataset or that `ex:thermo7` is a sensor.'),
        },
        {
          title: L(ko, '추론을 켜고 다시 돌린다', 'Turn inference on and run it again'),
          infer: ['dom', 'rng'],
          mark: ['rdfs:domain', 'rdfs:range'],
          note: L(ko,
            '파일은 한 글자도 바뀌지 않았는데 테스트가 통과합니다. 정의역과 치역에서 두 대상의 종류가 추론됐기 때문입니다. 테스트 결과는 온톨로지뿐 아니라 추론을 하느냐에도 달려 있으므로, 실제로 쓸 환경과 같은 조건에서 돌려야 합니다.',
            'Not a character of the file changed, and the test passes. Domain and range inferred the type of both things. A test result depends on whether inference runs as well as on the ontology, so run it under the same conditions as real use.'),
        },
        {
          title: L(ko, '레이블이 없는 클래스를 찾는다', 'Find classes with no label'),
          file: 'query',
          infer: ['dom', 'rng'],
          set: rq(QP, 'SELECT ?class WHERE {', '  ?property rdfs:domain|rdfs:range ?class .', '  FILTER NOT EXISTS { ?class rdfs:label ?label . }', '}'),
          note: L(ko,
            '이번에는 줄이 나오면 실패인 검사입니다. 정의역이나 치역으로 쓰인 클래스 가운데 레이블이 없는 `ex:Dataset`이 걸렸습니다. `ex:Sensor`는 레이블이 있어서 나오지 않습니다.',
            'This check fails when a row comes out. Of the classes used as a domain or range, `ex:Dataset` is caught for having no label. `ex:Sensor` has one and does not appear.'),
        },
      ],
    },
  };
}

export const WALKS: Record<'ko' | 'en', Record<string, Walk>> = {
  ko: { ...build(true), ...buildMore(true), ...buildExtra(true) },
  en: { ...build(false), ...buildMore(false), ...buildExtra(false) },
};
