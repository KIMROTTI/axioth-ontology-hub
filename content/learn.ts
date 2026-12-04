// 온톨로지 개념 학습 코스. 사이트가 직접 작성한 해설이며 ko·en 두 언어로 제공한다.
// 1부는 이 파일, 기존 2·4·5부 수업은 learn-more.ts, 나중에 더한 수업은 learn-extra.ts 에 있다. 순서는 아래 ORDER 가 정한다.
// (ja·zh-Hans는 번역 전이므로 화면에서 영어로 대체하고 그 사실을 안내한다.)
import { EXTRA_EN, EXTRA_KO } from './learn-extra';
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
  | { see: { slug: string; note: string }[] }
  /** 흔한 오해와 바로잡은 말. */
  | { myths: { wrong: string; right: string }[] };
export type Part = 'basics' | 'representation' | 'query' | 'design' | 'apply';
/** needs 는 이 수업을 읽기 전에 알아야 하는 수업(바로 앞 수업이 아닌 것만 적는다). */
export type Lesson = { slug: string; part?: Part; title: string; summary: string; blocks: Block[]; needs?: string[] };
export const PARTS: Part[] = ['basics', 'representation', 'query', 'design', 'apply'];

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
      { myths: [
        { wrong: "온톨로지는 큰 용어 사전이다.", right: "용어 사전은 단어의 뜻만 적습니다. 온톨로지는 개념 사이의 관계와 규칙까지 적어서, 프로그램이 적지 않은 사실을 끌어낼 수 있게 합니다." },
        { wrong: "온톨로지는 우리 조직에 맞춰 처음부터 새로 만드는 것이다.", right: "같은 것을 여러 곳이 써야 가치가 생깁니다. 먼저 공개된 온톨로지를 찾아 재사용하고, 모자란 부분만 더합니다." },
      ] },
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
      { p: "온톨로지와 그것을 따르는 데이터는 모두 아주 단순한 문장으로 적습니다. \"나비는 고양이다.\" \"민지는 나비를 키운다.\" 문장 하나는 주어(무엇이), 서술어(어떤 관계로), 목적어(무엇과)의 세 부분으로 이루어지고, 이것을 트리플이라고 부릅니다." },
      { p: "우리말은 \"민지는 나비를 키운다\"처럼 서술어가 맨 끝에 오지만, 트리플은 언제나 주어, 서술어, 목적어 순서로 적습니다. 그래서 같은 문장이 `민지 → 키운다 → 나비`가 됩니다." },
      { demo: 'triple' },
      { h: "이름 대신 주소를 쓴다" },
      { p: "세상에 \"나비\"는 많습니다. 사람은 문맥으로 구분하지만 프로그램은 그러지 못합니다. 그래서 트리플의 각 자리에는 이름 대신 IRI를 씁니다. IRI는 웹 주소처럼 생긴 식별자로, `https://example.org/nabi`라고 적으면 누가 어디서 쓰든 같은 대상을 가리킵니다." },
      { p: "매번 전체를 적기는 번거로우므로 앞부분에 짧은 별명을 붙입니다. `ex:`가 `https://example.org/`를 뜻한다고 한 번 약속해 두면 `ex:nabi`라고 줄여 쓸 수 있습니다. 이 별명을 접두어라고 합니다." },
      { h: "실제 문법으로 적어 보기" },
      { p: "이제 같은 문장을 Turtle로 적습니다. Turtle은 트리플을 파일에 적는 문법 가운데 사람이 읽기 가장 쉬운 것입니다. 아래 단계를 지날 때마다 오른쪽 파일에 줄이 쌓이고, 그 밑의 그림은 그 파일을 읽어서 그린 결과입니다. 점은 대상이고 화살표는 서술어입니다." },
      { step: 0 },
      { step: 1 },
      { step: 2 },
      { h: "대상 대신 값을 적을 때" },
      { p: "지금까지 목적어는 모두 다른 대상이었습니다. 그런데 이름, 나이, 날짜는 대상이 아니라 값입니다. 목적어 자리에 따옴표로 적는 이런 값을 리터럴이라고 합니다." },
      { step: 3 },
      { p: "값 뒤에는 그것이 어떤 값인지 알려 주는 표시를 붙일 수 있습니다." },
      { table: { head: ["적는 법", "뜻"], rows: [
        ["`\"나비\"`", "글자로 된 값(문자열). 어느 언어인지는 밝히지 않는다"],
        ["`\"나비\"@ko`", "`@` 뒤는 언어 표시. 한국어로 적은 값"],
        ["`\"3\"^^xsd:integer`", "`^^` 뒤는 자료형. 글자 \"3\"이 아니라 정수 3"],
      ] } },
      { p: "언어 표시는 값이 어느 언어로 적혔는지 알려 줍니다. 한 대상에 `\"나비\"@ko`, `\"Nabi\"@en`처럼 언어마다 이름을 하나씩 달아 두면, 화면은 읽는 사람의 언어에 맞는 것을 골라 보여 줍니다. 기본으로 정해진 언어는 없습니다. 표시가 없는 값은 영어로 간주되는 것이 아니라 언어를 알 수 없는 값입니다." },
      { p: "자료형은 값을 어떻게 비교하고 계산할지를 정합니다. 글자로 적은 `\"10\"`과 `\"9\"`를 정렬하면 사전처럼 첫 글자부터 견주므로 `\"10\"`이 앞에 옵니다. 정수라고 밝혀 두어야 10이 9보다 크다고 봅니다. 그래서 나이나 금액처럼 계산할 값에는 자료형을 붙입니다. `xsd:integer`의 `xsd:`도 접두어이고, 정수나 날짜 같은 기본 자료형을 모아 둔 곳을 가리킵니다. Turtle에서는 따옴표 없이 `3`이라고만 적어도 정수가 됩니다." },
      { key: "트리플 = (주어 IRI, 서술어 IRI, 목적어 IRI 또는 리터럴). 트리플이 모이면 점과 화살표로 이어진 구조가 되고, 이것을 그래프라고 부릅니다(막대그래프 같은 차트와는 다른 뜻입니다). 데이터를 이렇게 적는 방식의 이름이 RDF이고, W3C가 정한 표준입니다." },
      { h: "표가 아니라 그래프인 이유" },
      { p: "표에 새 종류의 사실을 담으려면 열을 먼저 추가해야 합니다. 회원 표에 \"사는 곳\"을 넣으려면 표의 구조부터 고쳐야 하는 식입니다. 그래프에서는 화살표를 하나 더 그리면 됩니다. 또 서로 다른 곳에서 만든 그래프도 같은 IRI를 쓰는 점에서 자연스럽게 이어 붙습니다." },
      { step: 4 },
      { myths: [
        { wrong: "트리플의 목적어는 언제나 다른 대상이다.", right: "목적어 자리에는 문자열이나 숫자 같은 값(리터럴)도 옵니다. 다만 값은 주어가 될 수 없습니다." },
        { wrong: "`ex:nabi`는 이름표이므로 \"나비\"라는 이름과 같은 것이다.", right: "`ex:nabi`는 대상을 가리키는 주소이고, \"나비\"는 그 대상에 붙인 값입니다. 이름은 `rdfs:label` 같은 서술어로 따로 적습니다." },
      ] },
    ],
  },
  {
    slug: 'classes-and-properties',
    title: '클래스, 개체, 속성',
    summary: '설계도에 적는 것(TBox)과 데이터에 적는 것(ABox)을 구분한다.',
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
      { step: 1 },
      { h: 'TBox와 ABox: 설계도와 데이터' },
      { p: '이 두 층에는 이름이 있습니다. 종류와 규칙을 적은 쪽을 TBox(Terminological Box, 용어를 담는 상자), 특정 대상에 대한 사실을 적은 쪽을 ABox(Assertional Box, 사실을 단언한 것을 담는 상자)라고 부릅니다. 논문, 책, 도구 설명서에 설명 없이 자주 나오는 말입니다. 방금 따라 쓴 두 단계에서 새로 적은 줄은 모두 TBox이고, 그 전부터 파일에 있던 나비와 민지에 대한 줄이 ABox입니다.' },
      { table: { head: ['', 'TBox', 'ABox'], rows: [
        ['담는 것', '클래스, 속성, 계층, 규칙', '개체와 그 개체에 대한 사실'],
        ['예', '고양이는 포유류다. 키운다의 정의역은 사람이다', '나비는 고양이다. 민지는 나비를 키운다'],
        ['바뀌는 때', '드물게, 합의를 거쳐', '데이터가 들어올 때마다'],
        ['흔히 부르는 말', '온톨로지, 스키마, 설계도', '데이터, 인스턴스 데이터'],
      ] } },
      { p: '둘은 파일이 아니라 역할로 나뉩니다. 같은 트리플 문법으로 적고 한 파일에 섞여 있어도 됩니다. 뒤의 추론 수업에서 볼 추론은 TBox의 규칙을 ABox의 사실에 적용해 새 사실을 얻는 일입니다.' },
      { key: '종류와 규칙을 적은 TBox가 온톨로지이고, 특정 대상에 대한 사실인 ABox는 그 온톨로지를 쓰는 데이터입니다. 둘을 합친 것을 흔히 지식 그래프라고 부릅니다.' },
      { h: '실제 온톨로지에서 읽어 보기' },
      { p: 'PROV-O는 "누가, 무엇으로, 언제 만들었나"를 적는 W3C의 온톨로지입니다. 클래스 세 개가 중심입니다. 무언가(Entity)는 어떤 활동(Activity)으로 만들어지고, 그 활동에는 책임지는 주체(Agent)가 있습니다. 그리고 `wasGeneratedBy`, `used`, `wasAttributedTo` 같은 속성이 이 셋을 잇습니다.' },
      { p: '이 사이트의 온톨로지 상세 화면에서 클래스는 점으로, 하위 클래스 관계는 실선 화살표로, 속성은 정의역에서 치역으로 가는 점선 화살표로 그립니다. 점을 누르면 그 클래스의 정의 원문과 연결된 속성을 볼 수 있습니다.' },
      { myths: [
        { wrong: "클래스와 개체는 다른 파일에 따로 적어야 한다.", right: "둘 다 같은 트리플 문법으로 적고 한 파일에 섞여 있어도 됩니다. 클래스도 그래프의 점 하나입니다." },
        { wrong: "하위 클래스는 \"부분\"이라는 뜻이다.", right: "`rdfs:subClassOf`는 \"~의 한 종류\"라는 뜻입니다. 바퀴는 자동차의 종류가 아니라 부분이므로 다른 속성으로 잇습니다." },
      ] },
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
        ['OWL', '더 풍부한 논리: 두 클래스가 같은 뜻이다, 서로 겹치지 않는다, 이 관계는 뒤집어도 성립한다', 'owl:equivalentClass, owl:inverseOf'],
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
      { myths: [
        { wrong: "OWL과 SHACL은 같은 일을 하므로 하나만 고르면 된다.", right: "OWL은 무엇이 참인지 말하고 새 사실을 추론합니다. SHACL은 데이터가 정해진 형태에 맞는지 검사합니다. 함께 씁니다." },
        { wrong: "`.ttl` 파일이면 온톨로지다.", right: "Turtle은 트리플을 적는 문법일 뿐입니다. 같은 형식으로 온톨로지도, 일반 데이터도, SHACL 형태도 적습니다." },
      ] },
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
      { h: '열린 세계와 닫힌 세계: 모른다는 것과 아니라는 것' },
      { p: '온톨로지는 열린 세계 가정을 따릅니다. 적혀 있지 않은 것은 거짓이 아니라 아직 모르는 것입니다. 데이터베이스는 반대로 "주문 내역이 없으면 주문하지 않은 것"으로 봅니다. 적혀 있지 않으면 없다고 보는 이쪽을 닫힌 세계 가정이라고 합니다. 웹처럼 누구든 사실을 더할 수 있는 환경을 전제로 하기 때문입니다.' },
      { p: '같은 이유로 이름이 다르다고 다른 것으로 보지도 않습니다. 이것을 "고유 이름 가정을 하지 않는다"고 합니다. `ex:mimi`와 `ex:cat42`는 다른 대상이라고 적혀 있지 않은 한 같은 고양이일 수도 있습니다. 이 성질이 데이터 통합에서 어떤 일을 하는지는 5부의 "같은 것을 찾아 합치기" 수업에서 다룹니다.' },
      { myths: [
        { wrong: "정의역을 적어 두면 엉뚱한 주어가 들어오는 것을 막아 준다.", right: "막지 않습니다. 주어에 온 것을 그 종류라고 결론짓습니다. 입력을 막으려면 SHACL을 씁니다." },
        { wrong: "적혀 있지 않으면 거짓이다.", right: "온톨로지에서는 \"아직 모른다\"입니다. 누구든 나중에 사실을 더할 수 있다고 보기 때문입니다." },
      ] },
      { key: '이 사이트는 추론을 수행하지 않습니다. 화면의 클래스·속성 수는 정의 파일에 직접 적힌 것만 센 값입니다.' },
    ],
  },
  {
    slug: 'query-and-reuse',
    title: '질문하기, 그리고 이어 쓰기',
    summary: 'SPARQL로 그래프에 묻고, 기존 온톨로지를 연결해 재사용한다.',
    blocks: [
      { p: '그래프에 질문할 때 쓰는 언어가 SPARQL입니다. 질문도 트리플 모양 그대로 적습니다. 모르는 자리를 `?x` 같은 변수로 비워 두면, 그 자리에 들어갈 수 있는 것을 모두 찾아 줍니다.' },
      { step: 0 },
      { demo: 'query' },
      { step: 1 },
      { step: 2 },
      { step: 3 },
      { lab: { text: '고양이 예시 대신 진짜 온톨로지에 같은 방식으로 물어볼 수 있습니다. PROV-O를 분석 도구에 불러와 패턴을 바꿔 보세요.', href: '/make/check?load=prov-o&tab=query', cta: 'PROV-O에 직접 질문하기' } },
      { h: '온톨로지끼리 이어지는 세 가지 방식' },
      { table: { head: ['방식', '뜻', '이 사이트에서 보이는 곳'], rows: [
        ['가져오기 (owl:imports)', '다른 온톨로지 전체를 포함한다고 선언', '관계 목록의 "가져오기"'],
        ['용어 재사용', '다른 온톨로지의 클래스·속성을 일부 빌려 쓴다', '"용어 재사용"과 참조한 용어 수'],
        ['매핑', '서로 다른 온톨로지의 용어가 같거나 비슷하다고 연결', '아직 수집하지 않음 (뒤의 SKOS와 매핑 수업 참고)'],
      ] } },
      { p: '예를 들어 데이터셋 목록을 기술하는 어휘인 DCAT은 제목이나 발행일을 새로 정의하지 않고, 이런 기본 항목을 모아 둔 DCMI Metadata Terms의 것을 그대로 씁니다. 이렇게 겹치는 부분이 많을수록 서로 다른 데이터가 쉽게 합쳐집니다.' },
      { h: '확인된 관계와 유사도 후보를 구분해 읽기' },
      { p: '이 사이트에는 두 종류의 연결이 있습니다. 정의 파일이나 공식 레지스트리에 적힌 관계는 근거와 함께 실선으로 표시합니다. 설명과 용어의 단어가 비슷해서 자동으로 계산된 유사도는 점선으로 표시하며, 살펴볼 후보일 뿐 호환되거나 같은 뜻이라는 보증이 아닙니다.' },
      { myths: [
        { wrong: "SPARQL을 쓰려면 SQL처럼 테이블 구조를 먼저 알아야 한다.", right: "질문도 트리플 모양으로 적습니다. 모르는 자리를 변수로 비워 두면 그 자리에 맞는 것을 찾아 줍니다." },
        { wrong: "다른 온톨로지의 용어를 쓰려면 그 온톨로지를 통째로 가져와야 한다.", right: "`owl:imports` 없이 필요한 용어의 IRI만 빌려 써도 됩니다. DCAT이 DCMI Metadata Terms를 이렇게 씁니다." },
      ] },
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
      { myths: [
        { wrong: "An ontology is a big dictionary of terms.", right: "A dictionary records only what words mean. An ontology also records the relations and rules between concepts, so a program can derive facts nobody wrote down." },
        { wrong: "An ontology is something you build from scratch for your own organisation.", right: "The value comes from many parties using the same one. Look for a published ontology to reuse first, and add only what is missing." },
      ] },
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
      { p: "An ontology and the data that follows it are both written as very simple sentences. \"Nabi is a cat.\" \"Minji keeps Nabi.\" Each sentence has three parts: a subject (what), a predicate (in what relation) and an object (to what). Such a sentence is called a triple, and its parts always come in that order." },
      { demo: 'triple' },
      { h: "Addresses instead of names" },
      { p: "Many things are called \"Nabi\". People tell them apart from context, and a program cannot. So each position in a triple holds an IRI instead of a name. An IRI is an identifier shaped like a web address: `https://example.org/nabi` points at the same thing wherever and by whoever it is written." },
      { p: "Writing the whole address every time is tedious, so the front part gets a short alias. Agree once that `ex:` stands for `https://example.org/`, and you can write `ex:nabi`. This alias is called a prefix." },
      { h: "Writing it in real syntax" },
      { p: "Now the same sentences in Turtle, the easiest for people to read of the syntaxes for writing triples in a file. Each step below adds lines to the file on the right, and the picture under it is drawn by reading that file. Nodes are things and arrows are predicates." },
      { step: 0 },
      { step: 1 },
      { step: 2 },
      { h: "Writing a value instead of a thing" },
      { p: "So far every object has been another thing. A name, an age or a date, though, is not a thing but a value. A value written in quotes in the object position is called a literal." },
      { step: 3 },
      { p: "A mark can follow a value to say what kind of value it is." },
      { table: { head: ["Written as", "Meaning"], rows: [
        ["`\"Nabi\"`", "A value made of characters (a string). It does not say which language"],
        ["`\"Nabi\"@en`", "After `@`, a language tag: a value written in English"],
        ["`\"3\"^^xsd:integer`", "After `^^`, a datatype: the integer 3, not the character \"3\""],
      ] } },
      { p: "A language tag says which language a value is written in. Give a thing one name per language, such as `\"Nabi\"@en` and `\"나비\"@ko`, and a screen can pick the one that matches the reader. No language is the default. A value with no tag is not assumed to be English; its language is simply unknown." },
      { p: "A datatype decides how values are compared and calculated. Sort the strings `\"10\"` and `\"9\"` and they are compared character by character, as in a dictionary, so `\"10\"` comes first. Only when they are declared integers is 10 larger than 9. That is why values you will calculate with, such as ages or amounts, carry a datatype. The `xsd:` in `xsd:integer` is a prefix too, pointing at the place where basic datatypes such as integers and dates are defined. In Turtle, writing just `3` with no quotes also gives an integer." },
      { key: "Triple = (subject IRI, predicate IRI, object IRI or literal). Triples together form a structure of nodes joined by arrows, called a graph (not a chart such as a bar graph). This way of writing data is named RDF, and it is a W3C standard." },
      { h: "Why a graph and not a table" },
      { p: "To hold a new kind of fact, a table first needs a new column. Adding \"lives in\" to a members table means changing the structure of the table. In a graph it is one more arrow. Graphs made in different places also join naturally wherever they use the same IRI." },
      { step: 4 },
      { myths: [
        { wrong: "The object of a triple is always another thing.", right: "The object position can also hold a value such as a string or a number (a literal). A value, however, can never be a subject." },
        { wrong: "`ex:nabi` is a name tag, so it is the same as the name \"Nabi\".", right: "`ex:nabi` is an address pointing at a thing, and \"Nabi\" is a value attached to that thing. The name is stated separately, with a predicate such as `rdfs:label`." },
      ] },
    ],
  },
  {
    slug: 'classes-and-properties',
    title: 'Classes, individuals and properties',
    summary: 'Separate what belongs in the blueprint (the TBox) from what belongs in the data (the ABox).',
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
      { step: 1 },
      { h: 'TBox and ABox: the blueprint and the data' },
      { p: 'These two layers have names. The side that states kinds and rules is the TBox (terminological box), and the side that states facts about particular things is the ABox (assertional box). Papers, books and tool documentation use both words often and without explanation. Every line added in the two steps just now belongs to the TBox, and the lines about Nabi and Minji that were already in the file are the ABox.' },
      { table: { head: ['', 'TBox', 'ABox'], rows: [
        ['Holds', 'Classes, properties, hierarchy, rules', 'Individuals and facts about them'],
        ['Example', 'A cat is a mammal. The domain of keeps is person', 'Nabi is a cat. Minji keeps Nabi'],
        ['Changes', 'Rarely, by agreement', 'Whenever data arrives'],
        ['Also called', 'Ontology, schema, blueprint', 'Data, instance data'],
      ] } },
      { p: 'The two are divided by role, not by file. Both use the same triple syntax and may sit together in one file. Inference, covered in a later lesson, applies the rules of the TBox to the facts of the ABox to obtain new facts.' },
      { key: 'The TBox, which states kinds and rules, is the ontology. The ABox, the facts about particular things, is data that uses it. Together they are often called a knowledge graph.' },
      { h: 'Reading a real ontology' },
      { p: 'PROV-O is the W3C ontology for recording who made something, from what, and when. It is built around three classes. An Entity is produced by an Activity, and an Agent is responsible for that activity. Properties such as `wasGeneratedBy`, `used` and `wasAttributedTo` connect the three.' },
      { p: 'On an ontology page here, classes are nodes, subclass relations are solid arrows, and properties are dashed arrows from domain to range. Select a node to read the original definition and the properties attached to it.' },
      { myths: [
        { wrong: "Classes and individuals have to be written in separate files.", right: "Both are written with the same triple syntax and can sit together in one file. A class is just another node in the graph." },
        { wrong: "A subclass means \"a part of\".", right: "`rdfs:subClassOf` means \"a kind of\". A wheel is not a kind of car but a part of one, so it is connected with a different property." },
      ] },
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
        ['OWL', 'Richer logic: two classes mean the same, two classes never overlap, a relation also holds in reverse', 'owl:equivalentClass, owl:inverseOf'],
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
      { myths: [
        { wrong: "OWL and SHACL do the same job, so pick one.", right: "OWL says what is true and infers new facts. SHACL checks whether data has the required shape. They are used together." },
        { wrong: "A `.ttl` file is an ontology.", right: "Turtle is only a syntax for triples. Ontologies, ordinary data and SHACL shapes are all written in the same format." },
      ] },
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
      { h: 'Open world and closed world: unknown is not the same as false' },
      { p: 'Ontologies follow the open-world assumption. What is not stated is not false, only unknown. A database does the opposite and treats "no order row" as "did not order". Taking what is not stated to be absent is called the closed-world assumption. An ontology does not do this, because it assumes anyone may add more facts later, as on the web.' },
      { p: 'For the same reason, a different name is not taken to mean a different thing. This is described as making no unique name assumption. Unless stated otherwise, `ex:mimi` and `ex:cat42` may be the same cat. What this does in data integration is the subject of the Part 5 lesson on finding the same thing and merging.' },
      { myths: [
        { wrong: "Declaring a domain stops the wrong subjects from getting in.", right: "It stops nothing. It concludes that whatever appears as the subject is of that kind. To block input, use SHACL." },
        { wrong: "What is not stated is false.", right: "In an ontology it is unknown, because anyone may add facts later." },
      ] },
      { key: 'This site performs no inference. The class and property counts shown are those stated directly in the definition file.' },
    ],
  },
  {
    slug: 'query-and-reuse',
    title: 'Asking questions, and building on others',
    summary: 'Query a graph with SPARQL, and reuse existing ontologies by linking to them.',
    blocks: [
      { p: 'The language for questioning a graph is SPARQL. A question has the same shape as a triple. Leave the unknown position as a variable such as `?x`, and you get back everything that fits there.' },
      { step: 0 },
      { demo: 'query' },
      { step: 1 },
      { step: 2 },
      { step: 3 },
      { lab: { text: 'You can ask a real ontology the same way. Load PROV-O into the analyser and change the pattern.', href: '/make/check?load=prov-o&tab=query', cta: 'Query PROV-O yourself' } },
      { h: 'Three ways ontologies connect' },
      { table: { head: ['Way', 'Meaning', 'Where this site shows it'], rows: [
        ['Import (owl:imports)', 'Declares that another ontology is included in full', '"Imports" in the relation list'],
        ['Term reuse', 'Borrows some classes or properties from another ontology', '"Reuses terms", with the number of terms referenced'],
        ['Mapping', 'States that terms in different ontologies are the same or close', 'Not collected yet (see the later lesson on SKOS and mappings)'],
      ] } },
      { p: 'DCAT, a vocabulary for describing catalogues of datasets, does not define its own title or issue date. It uses those from DCMI Metadata Terms, which collects such basic fields. The more such overlap there is, the more easily separate datasets combine.' },
      { h: 'Verified relations versus similarity candidates' },
      { p: 'This site shows two kinds of connection. Relations stated in a definition file or an official registry are drawn solid, with their evidence. Similarity computed automatically from shared words in descriptions and terms is drawn dashed; it is a candidate worth a look, not a guarantee of compatibility or equivalence.' },
      { myths: [
        { wrong: "To use SPARQL you first need to know a table structure, as in SQL.", right: "A question is written in the shape of triples too. Leave the unknown positions as variables, and whatever fits them is found." },
        { wrong: "Using terms from another ontology means importing all of it.", right: "You can borrow just the IRIs you need, without `owl:imports`. DCAT uses DCMI Metadata Terms this way." },
      ] },
      { key: 'A sequence for choosing an ontology: find candidates in your field → check scope in the class graph → read the linked papers and standards → check the repository and licence.' },
      { see: [
        { slug: 'dcat', note: 'An example that reuses many other vocabularies.' },
        { slug: 'ssn', note: 'An example that imports and extends SOSA.' },
      ] },
    ],
  },
];

// 수업의 순서. 주소는 slug 이므로 순서를 바꾸거나 사이에 끼워 넣어도 링크는 그대로다.
const ORDER = [
  // 1부. 기초
  'what-is-an-ontology', 'triples', 'classes-and-properties', 'languages', 'reasoning', 'query-and-reuse',
  // 2부. 표현과 연결
  'formats', 'named-graphs', 'linked-data', 'rdf-vs-lpg', 'tables-to-graphs',
  // 3부. 묻기
  'sparql-patterns', 'sparql-aggregates-paths',
  // 4부. 설계와 품질
  'owl-in-depth', 'shacl', 'skos-and-mappings', 'design-and-upper', 'naming-and-docs', 'quality-checks', 'tools-and-workflow',
  // 5부. 활용
  'knowledge-graphs', 'json-ld-and-web', 'identity-and-integration', 'kg-and-llm',
];
const NEEDS: Record<string, string[]> = {
  'rdf-vs-lpg': ['named-graphs'],
  'sparql-patterns': ['query-and-reuse'],
  'sparql-aggregates-paths': ['classes-and-properties'],
  'owl-in-depth': ['reasoning'],
  shacl: ['reasoning'],
  'skos-and-mappings': ['linked-data'],
  'design-and-upper': ['query-and-reuse'],
  'naming-and-docs': ['triples', 'skos-and-mappings'],
  'quality-checks': ['owl-in-depth', 'shacl', 'sparql-patterns'],
  'knowledge-graphs': ['query-and-reuse'],
  'json-ld-and-web': ['formats'],
  'identity-and-integration': ['linked-data', 'skos-and-mappings'],
  'kg-and-llm': ['sparql-patterns'],
};
/** 목차 첫머리의 "어디서 시작할까". 새 수업이 아니라 기존 수업을 읽는 사람에 맞춰 다시 묶은 것이다. */
export const PATHS: { id: 'first' | 'developer' | 'builder' | 'returning'; slugs: string[] }[] = [
  { id: 'first', slugs: ['what-is-an-ontology', 'triples', 'classes-and-properties', 'languages', 'reasoning', 'query-and-reuse'] },
  { id: 'developer', slugs: ['triples', 'formats', 'rdf-vs-lpg', 'tables-to-graphs', 'sparql-patterns', 'json-ld-and-web'] },
  { id: 'builder', slugs: ['classes-and-properties', 'design-and-upper', 'owl-in-depth', 'naming-and-docs', 'quality-checks', 'tools-and-workflow'] },
  { id: 'returning', slugs: ['named-graphs', 'rdf-vs-lpg', 'shacl', 'sparql-aggregates-paths', 'identity-and-integration', 'kg-and-llm'] },
];

// 1부(기초) 수업에는 W3C 참고 문서를 덧붙이고, 나머지 수업과 합쳐 ORDER 순서로 세운다.
const withRefs = (list: Lesson[]): Lesson[] => list.map((l) => ({ ...l, part: 'basics', blocks: BASIC_REFS[l.slug] ? [...l.blocks, { refs: BASIC_REFS[l.slug] }] : l.blocks }));
const assemble = (...lists: Lesson[][]): Lesson[] => {
  const all = new Map(lists.flat().map((l) => [l.slug, l]));
  return ORDER.map((slug) => {
    const l = all.get(slug);
    if (!l) throw new Error(`수업 ${slug} 이(가) 없습니다`);
    return NEEDS[slug] ? { ...l, needs: NEEDS[slug] } : l;
  });
};
export const LESSONS: Record<'ko' | 'en', Lesson[]> = { ko: assemble(withRefs(ko), MORE_KO, EXTRA_KO), en: assemble(withRefs(en), MORE_EN, EXTRA_EN) };
export const LEARN_LOCALES = ['ko', 'en'] as const;
