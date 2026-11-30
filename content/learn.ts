// 온톨로지 개념 학습 코스. 사이트가 직접 작성한 해설이며 ko·en 두 언어로 제공한다.
// (ja·zh-Hans는 번역 전이므로 화면에서 영어로 대체하고 그 사실을 안내한다.)
import { BASIC_REFS, MORE_EN, MORE_KO } from './learn-more';

export type Block =
  | { h: string }
  | { p: string }
  | { key: string }
  | { ul: string[] }
  | { code: string }
  /** 따라 쓰기 단계. content/walks.ts 에서 이 수업의 n번째 단계를 가리킨다. */
  | { step: number }
  | { demo: 'triple' | 'inference' | 'query' | 'model' | 'mapping' | 'shape' }
  | { refs: { title: string; url: string }[] }
  | { lab: { text: string; href: string; cta: string } }
  | { table: { head: string[]; rows: string[][] } }
  | { see: { slug: string; note: string }[] };
export type Part = 'basics' | 'representation' | 'design';
export type Lesson = { slug: string; part?: Part; title: string; summary: string; blocks: Block[] };
export const PARTS: Part[] = ['basics', 'representation', 'design'];

const TURTLE = `@prefix ex:   <https://example.org/> .
@prefix rdfs: <http://www.w3.org/2000/01/rdf-schema#> .

# 설계도 (클래스와 속성)
ex:Cat     rdfs:subClassOf ex:Mammal .
ex:Mammal  rdfs:subClassOf ex:Animal .
ex:keeps   rdfs:domain ex:Person ;
           rdfs:range  ex:Animal .

# 데이터 (개체)
ex:nabi    a ex:Cat ;
           rdfs:label "나비"@ko .
ex:minji   ex:keeps ex:nabi .`;

const ko: Lesson[] = [
  {
    slug: 'what-is-an-ontology',
    title: '온톨로지란 무엇인가',
    summary: '사람과 프로그램이 같은 뜻으로 읽도록, 한 분야의 개념과 관계를 적어 둔 설계도.',
    blocks: [
      { p: '두 병원이 환자 기록을 합치려 합니다. 한쪽은 "진단명", 다른 쪽은 "상병"이라고 적었습니다. 사람은 같은 뜻임을 알지만 프로그램은 모릅니다. 반대로 두 곳 모두 "방문"이라고 적었지만 한쪽은 외래만, 다른 쪽은 입원까지 포함할 수도 있습니다.' },
      { step: 0 },
      { p: '온톨로지는 이런 어긋남을 줄이려고 만든 문서입니다. 한 분야에 어떤 종류의 것들이 있고, 그것들이 서로 어떤 관계를 맺을 수 있는지를 사람과 기계가 함께 읽을 수 있는 형식으로 적습니다.' },
      { key: '온톨로지 = 한 분야의 개념(클래스), 관계(속성), 그리고 그것들이 지켜야 할 규칙을 명시적으로 적은 공유 설계도.' },
      { step: 1 },
      { h: '비슷한 것들과 어떻게 다른가' },
      { table: { head: ['종류', '담는 것', '예'], rows: [
        ['용어집', '단어와 뜻풀이', '사내 용어 사전'],
        ['분류체계·시소러스', '상위어·하위어·관련어', '도서 분류, 주제어 목록'],
        ['데이터베이스 스키마', '한 시스템 안의 테이블과 열', '회원 테이블 정의'],
        ['온톨로지', '개념, 관계, 논리 규칙. 시스템 밖에서도 통하는 식별자', 'PROV-O, Gene Ontology'],
      ] } },
      { p: '핵심 차이는 두 가지입니다. 온톨로지의 용어는 웹 주소 형태의 전역 식별자(IRI)를 가지므로 다른 조직의 데이터에서도 같은 것을 가리킬 수 있습니다. 그리고 "고양이는 포유류다" 같은 규칙이 들어 있어서, 적어 두지 않은 사실을 프로그램이 추론할 수 있습니다.' },
      { step: 2 },
      { h: '왜 남이 만든 것을 찾아 쓰는가' },
      { p: '온톨로지의 가치는 여러 곳이 같은 것을 쓸 때 생깁니다. 그래서 새로 만들기 전에 이미 공개된 것을 찾아 재사용하는 것이 기본 습관입니다. 이 사이트가 공개 온톨로지를 모아 두는 이유입니다.' },
      { see: [
        { slug: 'prov-o', note: '"누가, 무엇으로, 언제 만들었나"를 적는 온톨로지. 구조가 작아 처음 읽기 좋습니다.' },
        { slug: 'go', note: '유전자의 기능을 기술하는 Gene Ontology. 생명과학에서 가장 널리 쓰입니다.' },
        { slug: 'schema-org', note: '검색엔진이 웹 페이지를 이해하도록 돕는 어휘.' },
      ] },
    ],
  },
  {
    slug: 'triples',
    title: '모든 것은 세 단어 문장이다',
    summary: '주어·서술어·목적어로 된 트리플이 모여 그래프가 된다.',
    blocks: [
      { p: '온톨로지와 그 데이터는 모두 아주 단순한 문장으로 적습니다. "나비는 고양이다." "민지는 나비를 키운다." 문장 하나는 주어, 서술어, 목적어 세 부분으로 이루어지고, 이것을 트리플이라고 부릅니다.' },
      { demo: 'triple' },
      { h: '실제 문법으로 적어 보기' },
      { p: '같은 문장을 이번에는 Turtle이라는 실제 문법으로 적습니다. 아래 단계를 지날 때마다 오른쪽 파일에 줄이 쌓이고, 그 밑의 그래프는 그 파일을 읽어서 그린 결과입니다.' },
      { step: 0 },
      { step: 1 },
      { step: 2 },
      { h: '이름 대신 주소를 쓴다' },
      { p: '세상에 "나비"는 많습니다. 그래서 트리플의 각 자리에는 이름 대신 IRI라는 웹 주소 형태의 식별자를 씁니다. `https://example.org/nabi`처럼 적으면 누가 어디서 쓰든 같은 대상입니다. 매번 길게 쓰기 번거로우므로 `ex:nabi`처럼 접두어로 줄여 씁니다.' },
      { p: '목적어 자리에는 다른 대상 대신 값이 올 수도 있습니다. `"나비"@ko`는 한국어 문자열이고, `"3"^^xsd:integer`는 정수입니다. 이런 값을 리터럴이라고 합니다.' },
      { step: 3 },
      { key: '트리플 = (주어 IRI, 서술어 IRI, 목적어 IRI 또는 리터럴). 트리플이 모이면 점과 화살표로 된 그래프가 됩니다. 이 표현 방식이 RDF입니다.' },
      { h: '표가 아니라 그래프인 이유' },
      { p: '표는 열을 미리 정해야 합니다. 그래프는 새 종류의 사실이 생기면 화살표를 하나 더 그리면 됩니다. 서로 다른 곳에서 만든 그래프도 같은 IRI를 쓰는 점에서 자연스럽게 이어 붙습니다.' },
      { step: 4 },
    ],
  },
  {
    slug: 'classes-and-properties',
    title: '클래스, 개체, 속성',
    summary: '설계도에 적는 것과 데이터에 적는 것을 구분한다.',
    blocks: [
      { p: '트리플로 적는 내용은 두 층으로 나뉩니다. "나비는 고양이다"는 특정 대상에 대한 사실이고, "고양이는 포유류다"는 종류에 대한 사실입니다. 온톨로지는 주로 뒤의 것을 다룹니다.' },
      { table: { head: ['용어', '뜻', '예'], rows: [
        ['클래스', '대상의 종류', '고양이, 사람, 도시'],
        ['개체(인스턴스)', '클래스에 속하는 특정 대상', '나비, 민지, 서울'],
        ['속성', '대상과 대상, 또는 대상과 값을 잇는 관계', '키운다, 산다, 이름'],
        ['계층', '클래스 사이의 상하 관계', '고양이 ⊂ 포유류 ⊂ 동물'],
        ['정의역·치역', '속성의 주어와 목적어에 올 수 있는 클래스', '키운다: 사람 → 동물'],
      ] } },
      { step: 0 },
      { key: '종류와 규칙을 적은 부분(TBox)이 온톨로지이고, 특정 대상에 대한 사실(ABox)은 그 온톨로지를 쓰는 데이터입니다. 둘을 합친 것을 흔히 지식 그래프라고 부릅니다.' },
      { step: 1 },
      { h: '실제 온톨로지에서 읽어 보기' },
      { p: 'PROV-O는 클래스 세 개가 중심입니다. 무언가(Entity)는 어떤 활동(Activity)으로 만들어지고, 그 활동에는 책임지는 주체(Agent)가 있습니다. 그리고 `wasGeneratedBy`, `used`, `wasAttributedTo` 같은 속성이 이 셋을 잇습니다.' },
      { p: '이 사이트의 온톨로지 상세 화면에서 클래스는 점으로, 하위 클래스 관계는 실선 화살표로, 속성은 정의역에서 치역으로 가는 점선 화살표로 그립니다. 점을 누르면 그 클래스의 정의 원문과 연결된 속성을 볼 수 있습니다.' },
      { see: [
        { slug: 'prov-o', note: 'Entity, Activity, Agent 세 클래스를 그래프에서 찾아보세요.' },
        { slug: 'org', note: '조직, 소속, 직위. 클래스 9개짜리 작은 온톨로지.' },
        { slug: 'sosa', note: '센서, 관측, 관측 대상이 어떻게 이어지는지.' },
      ] },
    ],
  },
  {
    slug: 'languages',
    title: 'RDF, RDFS, OWL, SKOS, SHACL',
    summary: '이름이 많아 보이지만 각자 맡은 일이 다르다.',
    blocks: [
      { p: '온톨로지를 찾다 보면 약어가 쏟아집니다. 모두 트리플 위에 쌓은 것이고, 층마다 표현할 수 있는 내용이 늘어납니다.' },
      { table: { head: ['이름', '맡은 일', '대표 용어'], rows: [
        ['RDF', '트리플로 사실을 적는 데이터 모델', 'rdf:type'],
        ['RDFS', '클래스·속성과 그 계층, 정의역·치역', 'rdfs:subClassOf, rdfs:domain'],
        ['OWL', '더 풍부한 논리: 동치, 서로소, 개수 제약, 속성의 성질', 'owl:equivalentClass, owl:inverseOf'],
        ['SKOS', '분류체계·시소러스의 개념과 상위·하위어', 'skos:broader, skos:prefLabel'],
        ['SHACL', '데이터가 지켜야 할 형태를 검사', 'sh:NodeShape, sh:minCount'],
        ['SPARQL', '그래프에 질문하는 질의 언어', 'SELECT … WHERE'],
      ] } },
      { key: 'OWL은 "무엇이 참인가"를 말하고 SHACL은 "이 데이터가 형식에 맞는가"를 검사합니다. 둘은 경쟁 관계가 아니라 함께 쓰는 도구입니다.' },
      { step: 0 },
      { step: 1 },
      { step: 2 },
      { step: 3 },
      { h: '파일은 이렇게 생겼다' },
      { p: '같은 트리플을 여러 문법으로 저장할 수 있습니다. Turtle(.ttl)이 사람이 읽기 가장 쉽고, RDF/XML(.rdf, .owl)과 JSON-LD도 흔합니다. 파일 형식이 Turtle이라는 것만으로는 그 파일이 온톨로지인지, 제약 규칙인지, 데이터인지 알 수 없습니다.' },
      { code: TURTLE },
      { see: [
        { slug: 'rdf-schema', note: 'RDFS 자체도 클래스와 속성으로 정의된 어휘입니다.' },
        { slug: 'owl', note: 'OWL의 용어 목록.' },
        { slug: 'skos', note: '개념 체계를 위한 어휘.' },
        { slug: 'shacl', note: '형태 제약을 위한 어휘.' },
      ] },
    ],
  },
  {
    slug: 'reasoning',
    title: '적지 않은 사실을 알아내기',
    summary: '설계도의 규칙에서 새 사실이 따라 나오는 것이 추론이다.',
    blocks: [
      { p: '"나비는 고양이다"만 적어 두어도, 설계도에 "고양이는 포유류다"가 있으면 프로그램은 나비가 포유류라는 것을 알 수 있습니다. 이렇게 규칙을 적용해 새 트리플을 얻는 일을 추론이라고 합니다.' },
      { step: 0 },
      { demo: 'inference' },
      { h: '정의역과 치역은 검사가 아니라 추론이다' },
      { p: '처음 배울 때 가장 자주 틀리는 부분입니다. "키운다의 정의역은 사람"이라고 적으면, 사람이 아닌 것이 주어에 오는 것을 막는 것이 아닙니다. 반대로 주어에 온 것을 사람이라고 결론짓습니다. 입력을 막고 싶다면 SHACL 같은 검증 도구를 써야 합니다.' },
      { step: 1 },
      { step: 2 },
      { h: '모른다는 것과 아니라는 것' },
      { p: '온톨로지는 열린 세계 가정을 따릅니다. 적혀 있지 않은 것은 거짓이 아니라 아직 모르는 것입니다. 데이터베이스에서 "주문 내역이 없으면 주문하지 않은 것"으로 보는 것과 다릅니다. 웹처럼 누구든 사실을 더할 수 있는 환경을 전제로 하기 때문입니다.' },
      { key: '이 사이트는 추론을 수행하지 않습니다. 화면의 클래스·속성 수는 정의 파일에 직접 적힌 것만 센 값입니다.' },
    ],
  },
  {
    slug: 'query-and-reuse',
    title: '질문하기, 그리고 이어 쓰기',
    summary: 'SPARQL로 그래프에 묻고, 기존 온톨로지를 연결해 재사용한다.',
    blocks: [
      { p: '그래프에 질문하는 방법은 트리플 모양 그대로입니다. 모르는 자리를 `?x` 같은 변수로 비워 두면, 그 자리에 들어갈 수 있는 것을 모두 찾아 줍니다.' },
      { step: 0 },
      { demo: 'query' },
      { step: 1 },
      { step: 2 },
      { step: 3 },
      { lab: { text: '고양이 예시 대신 진짜 온톨로지에 같은 방식으로 물어볼 수 있습니다. PROV-O를 실험실에 불러와 패턴을 바꿔 보세요.', href: '/lab?load=prov-o&tab=query', cta: 'PROV-O에 직접 질문하기' } },
      { h: '온톨로지끼리 이어지는 세 가지 방식' },
      { table: { head: ['방식', '뜻', '이 사이트에서 보이는 곳'], rows: [
        ['가져오기 (owl:imports)', '다른 온톨로지 전체를 포함한다고 선언', '관계 목록의 "가져오기"'],
        ['용어 재사용', '다른 온톨로지의 클래스·속성을 일부 빌려 쓴다', '"용어 재사용"과 참조한 용어 수'],
        ['매핑', '서로 다른 온톨로지의 용어가 같거나 비슷하다고 연결', '아직 수집하지 않음 (뒤의 SKOS와 매핑 수업 참고)'],
      ] } },
      { p: '예를 들어 DCAT은 제목이나 발행일을 새로 정의하지 않고 DCMI Metadata Terms의 것을 그대로 씁니다. 이렇게 겹치는 부분이 많을수록 서로 다른 데이터가 쉽게 합쳐집니다.' },
      { h: '확인된 관계와 유사도 후보를 구분해 읽기' },
      { p: '이 사이트에는 두 종류의 연결이 있습니다. 정의 파일이나 공식 레지스트리에 적힌 관계는 근거와 함께 실선으로 표시합니다. 설명과 용어의 단어가 비슷해서 자동으로 계산된 유사도는 점선으로 표시하며, 살펴볼 후보일 뿐 호환되거나 같은 뜻이라는 보증이 아닙니다.' },
      { key: '온톨로지를 고를 때의 순서: 내 분야의 후보를 찾는다 → 클래스 그래프로 범위를 확인한다 → 연결된 논문·표준으로 근거를 읽는다 → 저장소와 라이선스를 확인한다.' },
      { see: [
        { slug: 'dcat', note: '다른 어휘를 많이 재사용하는 예.' },
        { slug: 'ssn', note: 'SOSA를 가져와 확장하는 예.' },
      ] },
    ],
  },
];

const en: Lesson[] = [
  {
    slug: 'what-is-an-ontology',
    title: 'What an ontology is',
    summary: 'A shared blueprint of the concepts and relations in a field, written so people and programs read it the same way.',
    blocks: [
      { p: 'Two hospitals want to merge patient records. One writes "diagnosis", the other "condition". A person knows these mean the same thing; a program does not. Both write "visit", but one means outpatient only and the other includes admissions.' },
      { step: 0 },
      { p: 'An ontology is a document that reduces this kind of mismatch. It states what kinds of things exist in a field and how they can relate to one another, in a form both people and machines can read.' },
      { key: 'Ontology = an explicit, shared blueprint of the concepts (classes) and relations (properties) of a field, plus the rules they must follow.' },
      { step: 1 },
      { h: 'How it differs from similar things' },
      { table: { head: ['Kind', 'What it holds', 'Example'], rows: [
        ['Glossary', 'Words and their meanings', 'A company term list'],
        ['Taxonomy or thesaurus', 'Broader, narrower and related terms', 'Library classification, subject headings'],
        ['Database schema', 'Tables and columns inside one system', 'A users table definition'],
        ['Ontology', 'Concepts, relations and logical rules, with identifiers that work outside one system', 'PROV-O, Gene Ontology'],
      ] } },
      { p: 'Two differences matter most. Ontology terms have global identifiers shaped like web addresses (IRIs), so data from another organisation can point at exactly the same thing. And an ontology contains rules such as "a cat is a mammal", so a program can infer facts nobody wrote down.' },
      { step: 2 },
      { h: 'Why look for an existing one' },
      { p: 'An ontology becomes valuable when many parties use the same one. So the usual habit is to look for a published ontology and reuse it before writing a new one. That is why this site collects public ontologies.' },
      { see: [
        { slug: 'prov-o', note: 'Describes who made something, from what, and when. Small enough to read first.' },
        { slug: 'go', note: 'The Gene Ontology describes what genes do. The most widely used ontology in the life sciences.' },
        { slug: 'schema-org', note: 'A vocabulary that helps search engines understand web pages.' },
      ] },
    ],
  },
  {
    slug: 'triples',
    title: 'Everything is a three-word sentence',
    summary: 'Subject, predicate and object form a triple; triples together form a graph.',
    blocks: [
      { p: 'Ontologies and their data are written as very simple sentences. "Nabi is a cat." "Minji keeps Nabi." Each sentence has a subject, a predicate and an object, and is called a triple.' },
      { demo: 'triple' },
      { h: 'Writing it in real syntax' },
      { p: 'Now the same sentences in Turtle, a real syntax. Each step below adds lines to the file on the right, and the graph under it is drawn by reading that file.' },
      { step: 0 },
      { step: 1 },
      { step: 2 },
      { h: 'Addresses instead of names' },
      { p: 'Many things are called "Nabi". So each position in a triple holds an IRI, an identifier shaped like a web address. `https://example.org/nabi` means the same thing wherever it is written. Because that is long, it is shortened with a prefix: `ex:nabi`.' },
      { p: 'The object can also be a value instead of another thing. `"Nabi"@en` is an English string and `"3"^^xsd:integer` is an integer. These values are called literals.' },
      { step: 3 },
      { key: 'Triple = (subject IRI, predicate IRI, object IRI or literal). A set of triples is a graph of nodes and arrows. This way of writing data is RDF.' },
      { h: 'Why a graph and not a table' },
      { p: 'A table needs its columns decided in advance. In a graph, a new kind of fact is one more arrow. Graphs made in different places join naturally wherever they use the same IRI.' },
      { step: 4 },
    ],
  },
  {
    slug: 'classes-and-properties',
    title: 'Classes, individuals and properties',
    summary: 'Separate what belongs in the blueprint from what belongs in the data.',
    blocks: [
      { p: 'Triples come in two layers. "Nabi is a cat" is a fact about one particular thing. "A cat is a mammal" is a fact about a kind of thing. An ontology is mostly about the second.' },
      { table: { head: ['Term', 'Meaning', 'Example'], rows: [
        ['Class', 'A kind of thing', 'Cat, Person, City'],
        ['Individual (instance)', 'One particular member of a class', 'Nabi, Minji, Seoul'],
        ['Property', 'A relation between two things, or a thing and a value', 'keeps, lives in, name'],
        ['Hierarchy', 'Broader and narrower classes', 'Cat ⊂ Mammal ⊂ Animal'],
        ['Domain and range', 'The classes allowed as subject and object of a property', 'keeps: Person → Animal'],
      ] } },
      { step: 0 },
      { key: 'The part that states kinds and rules (the TBox) is the ontology. Facts about particular things (the ABox) are data that use it. Together they are often called a knowledge graph.' },
      { step: 1 },
      { h: 'Reading a real ontology' },
      { p: 'PROV-O is built around three classes. An Entity is produced by an Activity, and an Agent is responsible for that activity. Properties such as `wasGeneratedBy`, `used` and `wasAttributedTo` connect the three.' },
      { p: 'On an ontology page here, classes are nodes, subclass relations are solid arrows, and properties are dashed arrows from domain to range. Select a node to read the original definition and the properties attached to it.' },
      { see: [
        { slug: 'prov-o', note: 'Find Entity, Activity and Agent in the graph.' },
        { slug: 'org', note: 'Organisations, membership and posts. A small ontology with nine classes.' },
        { slug: 'sosa', note: 'How sensors, observations and observed features connect.' },
      ] },
    ],
  },
  {
    slug: 'languages',
    title: 'RDF, RDFS, OWL, SKOS, SHACL',
    summary: 'Many names, each with a different job.',
    blocks: [
      { p: 'Searching for ontologies brings a flood of acronyms. All of them are built on triples, and each layer lets you say more.' },
      { table: { head: ['Name', 'Job', 'Typical terms'], rows: [
        ['RDF', 'The data model: facts as triples', 'rdf:type'],
        ['RDFS', 'Classes, properties, their hierarchy, domain and range', 'rdfs:subClassOf, rdfs:domain'],
        ['OWL', 'Richer logic: equivalence, disjointness, cardinality, property characteristics', 'owl:equivalentClass, owl:inverseOf'],
        ['SKOS', 'Concepts in taxonomies and thesauri', 'skos:broader, skos:prefLabel'],
        ['SHACL', 'Checks the shape data must have', 'sh:NodeShape, sh:minCount'],
        ['SPARQL', 'The query language for graphs', 'SELECT … WHERE'],
      ] } },
      { key: 'OWL says what is true. SHACL checks whether data has the expected form. They are used together, not instead of each other.' },
      { step: 0 },
      { step: 1 },
      { step: 2 },
      { step: 3 },
      { h: 'What a file looks like' },
      { p: 'The same triples can be saved in several syntaxes. Turtle (.ttl) is the easiest to read; RDF/XML (.rdf, .owl) and JSON-LD are also common. Knowing that a file is Turtle does not tell you whether it holds an ontology, constraint shapes or instance data.' },
      { code: TURTLE.replace('# 설계도 (클래스와 속성)', '# blueprint (classes and properties)').replace('# 데이터 (개체)', '# data (individuals)').replace('"나비"@ko', '"Nabi"@en') },
      { see: [
        { slug: 'rdf-schema', note: 'RDFS is itself a vocabulary defined with classes and properties.' },
        { slug: 'owl', note: 'The terms of OWL.' },
        { slug: 'skos', note: 'A vocabulary for concept schemes.' },
        { slug: 'shacl', note: 'A vocabulary for shape constraints.' },
      ] },
    ],
  },
  {
    slug: 'reasoning',
    title: 'Finding facts nobody wrote',
    summary: 'Inference is new facts following from the rules in the blueprint.',
    blocks: [
      { p: 'If the data says only "Nabi is a cat" and the ontology says "a cat is a mammal", a program can work out that Nabi is a mammal. Applying rules to obtain new triples is called inference, or reasoning.' },
      { step: 0 },
      { demo: 'inference' },
      { h: 'Domain and range infer; they do not validate' },
      { p: 'This is the most common early mistake. Stating that the domain of "keeps" is Person does not stop a non-person from appearing as the subject. It does the opposite: it concludes that whatever appears there is a person. To reject bad input, use a validation tool such as SHACL.' },
      { step: 1 },
      { step: 2 },
      { h: 'Unknown is not the same as false' },
      { p: 'Ontologies follow the open-world assumption. What is not stated is not false, only unknown. A database treats "no order row" as "did not order"; an ontology does not, because it assumes anyone may add more facts later, as on the web.' },
      { key: 'This site performs no inference. The class and property counts shown are those stated directly in the definition file.' },
    ],
  },
  {
    slug: 'query-and-reuse',
    title: 'Asking questions, and building on others',
    summary: 'Query a graph with SPARQL, and reuse existing ontologies by linking to them.',
    blocks: [
      { p: 'A question to a graph has the same shape as a triple. Leave the unknown position as a variable such as `?x`, and you get back everything that fits there.' },
      { step: 0 },
      { demo: 'query' },
      { step: 1 },
      { step: 2 },
      { step: 3 },
      { lab: { text: 'You can ask a real ontology the same way. Load PROV-O into the lab and change the pattern.', href: '/lab?load=prov-o&tab=query', cta: 'Query PROV-O yourself' } },
      { h: 'Three ways ontologies connect' },
      { table: { head: ['Way', 'Meaning', 'Where this site shows it'], rows: [
        ['Import (owl:imports)', 'Declares that another ontology is included in full', '"Imports" in the relation list'],
        ['Term reuse', 'Borrows some classes or properties from another ontology', '"Reuses terms", with the number of terms referenced'],
        ['Mapping', 'States that terms in different ontologies are the same or close', 'Not collected yet (see the later lesson on SKOS and mappings)'],
      ] } },
      { p: 'DCAT, for example, does not define its own title or issue date; it uses those from DCMI Metadata Terms. The more such overlap there is, the more easily separate datasets combine.' },
      { h: 'Verified relations versus similarity candidates' },
      { p: 'This site shows two kinds of connection. Relations stated in a definition file or an official registry are drawn solid, with their evidence. Similarity computed automatically from shared words in descriptions and terms is drawn dashed; it is a candidate worth a look, not a guarantee of compatibility or equivalence.' },
      { key: 'A sequence for choosing an ontology: find candidates in your field → check scope in the class graph → read the linked papers and standards → check the repository and licence.' },
      { see: [
        { slug: 'dcat', note: 'An example that reuses many other vocabularies.' },
        { slug: 'ssn', note: 'An example that imports and extends SOSA.' },
      ] },
    ],
  },
];

// 1부(기초) 수업에는 W3C 참고 문서를 덧붙이고, 2·3부 수업을 이어 붙인다.
const withRefs = (list: Lesson[]): Lesson[] => list.map((l) => ({ ...l, part: 'basics', blocks: BASIC_REFS[l.slug] ? [...l.blocks, { refs: BASIC_REFS[l.slug] }] : l.blocks }));
export const LESSONS: Record<'ko' | 'en', Lesson[]> = { ko: [...withRefs(ko), ...MORE_KO], en: [...withRefs(en), ...MORE_EN] };
export const LEARN_LOCALES = ['ko', 'en'] as const;
