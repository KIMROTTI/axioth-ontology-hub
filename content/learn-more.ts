// 학습 코스 2부(표현과 연결)와 4·5부의 처음 수업들. W3C 명세를 근거로 사이트가 직접 작성한 해설이다.
import type { Lesson } from './learn';

export const W3 = {
  primer: { title: 'RDF 1.1 Primer', url: 'https://www.w3.org/TR/rdf11-primer/' },
  concepts: { title: 'RDF 1.1 Concepts and Abstract Syntax', url: 'https://www.w3.org/TR/rdf11-concepts/' },
  turtle: { title: 'RDF 1.1 Turtle', url: 'https://www.w3.org/TR/turtle/' },
  ntriples: { title: 'RDF 1.1 N-Triples', url: 'https://www.w3.org/TR/n-triples/' },
  jsonld: { title: 'JSON-LD 1.1', url: 'https://www.w3.org/TR/json-ld11/' },
  trig: { title: 'RDF 1.1 TriG', url: 'https://www.w3.org/TR/trig/' },
  nary: { title: 'Defining N-ary Relations on the Semantic Web', url: 'https://www.w3.org/TR/swbp-n-aryRelations/' },
  rdf12: { title: 'RDF 1.2 Concepts and Abstract Data Model (Candidate Recommendation Draft)', url: 'https://www.w3.org/TR/rdf12-concepts/' },
  rdf12turtle: { title: 'RDF 1.2 Turtle', url: 'https://www.w3.org/TR/rdf12-turtle/' },
  ld: { title: 'Linked Data: Design Issues (Tim Berners-Lee)', url: 'https://www.w3.org/DesignIssues/LinkedData.html' },
  ldbp: { title: 'Best Practices for Publishing Linked Data', url: 'https://www.w3.org/TR/ld-bp/' },
  cool: { title: 'Cool URIs for the Semantic Web', url: 'https://www.w3.org/TR/cooluris/' },
  dwbp: { title: 'Data on the Web Best Practices', url: 'https://www.w3.org/TR/dwbp/' },
  r2rml: { title: 'R2RML: RDB to RDF Mapping Language', url: 'https://www.w3.org/TR/r2rml/' },
  dm: { title: 'A Direct Mapping of Relational Data to RDF', url: 'https://www.w3.org/TR/rdb-direct-mapping/' },
  csvw: { title: 'CSV on the Web: A Primer', url: 'https://www.w3.org/TR/tabular-data-primer/' },
  rml: { title: 'RDF Mapping Language (RML), community specification', url: 'https://rml.io/specs/rml/' },
  owlPrimer: { title: 'OWL 2 Web Ontology Language Primer', url: 'https://www.w3.org/TR/owl2-primer/' },
  owlProfiles: { title: 'OWL 2 Web Ontology Language Profiles', url: 'https://www.w3.org/TR/owl2-profiles/' },
  shacl: { title: 'Shapes Constraint Language (SHACL)', url: 'https://www.w3.org/TR/shacl/' },
  shaclAf: { title: 'SHACL Advanced Features', url: 'https://www.w3.org/TR/shacl-af/' },
  skos: { title: 'SKOS Simple Knowledge Organization System Primer', url: 'https://www.w3.org/TR/skos-primer/' },
  sssom: { title: 'SSSOM: Simple Standard for Sharing Ontological Mappings (community standard)', url: 'https://mapping-commons.github.io/sssom/' },
  sparql: { title: 'SPARQL 1.1 Query Language', url: 'https://www.w3.org/TR/sparql11-query/' },
  fed: { title: 'SPARQL 1.1 Federated Query', url: 'https://www.w3.org/TR/sparql11-federated-query/' },
  update: { title: 'SPARQL 1.1 Update', url: 'https://www.w3.org/TR/sparql11-update/' },
  dcat: { title: 'Data Catalog Vocabulary (DCAT) Version 3', url: 'https://www.w3.org/TR/vocab-dcat-3/' },
  provo: { title: 'PROV-O: The PROV Ontology', url: 'https://www.w3.org/TR/prov-o/' },
  gql: { title: 'ISO/IEC 39075:2024 Information technology — Database languages — GQL', url: 'https://www.iso.org/standard/76120.html' },
  shex: { title: 'Shape Expressions Language (ShEx), W3C community group report', url: 'https://shex.io/shex-semantics/' },
  fair: { title: 'Wilkinson et al., The FAIR Guiding Principles for scientific data management and stewardship (2016)', url: 'https://doi.org/10.1038/sdata.2016.18' },
  time: { title: 'Time Ontology in OWL', url: 'https://www.w3.org/TR/owl-time/' },
};

const NT = `<https://example.org/nabi> <http://www.w3.org/1999/02/22-rdf-syntax-ns#type> <https://example.org/Cat> .
<https://example.org/nabi> <http://www.w3.org/2000/01/rdf-schema#label> "나비"@ko .`;
const JSONLD = `{
  "@context": {
    "ex": "https://example.org/",
    "label": "http://www.w3.org/2000/01/rdf-schema#label"
  },
  "@id": "ex:nabi",
  "@type": "ex:Cat",
  "label": { "@value": "나비", "@language": "ko" }
}`;
const TRIG = `@prefix ex: <https://example.org/> .

ex:shelterRecords {            # 보호소가 말한 것
  ex:nabi a ex:Cat .
}
ex:minjiNotes {                # 민지가 말한 것
  ex:minji ex:keeps ex:nabi .
}
# 그래프 자체에 대한 사실은 기본 그래프에 적는다
ex:minjiNotes ex:recordedOn "2024-03-02" .`;
const NARY = `# 간선에 값을 붙일 수 없으므로 "키움"을 하나의 점으로 만든다
ex:keeping1 a ex:Keeping ;
    ex:keeper ex:minji ;
    ex:pet    ex:nabi ;
    ex:since  2021 .`;
const RDF12 = `# RDF 1.2 주석 문법 (후보 권고 초안 단계)
ex:minji ex:keeps ex:nabi {| ex:since 2021 |} .`;
const CYPHER = `// LPG (Cypher / GQL)
MATCH (p:Person)-[k:KEEPS]->(c:Cat)
WHERE k.since < 2022
RETURN p.name, c.name`;
const SPARQL_NARY = `# RDF (SPARQL), "키움"을 점으로 푼 경우
SELECT ?person ?cat WHERE {
  ?k a ex:Keeping ; ex:keeper ?person ; ex:pet ?cat ; ex:since ?y .
  FILTER (?y < 2022)
}`;
const R2RML = `@prefix rr: <http://www.w3.org/ns/r2rml#> .
@prefix ex: <https://example.org/> .

<#PetMap>
  rr:logicalTable [ rr:tableName "PET" ] ;        # 어느 테이블에서
  rr:subjectMap [                                  # 행 하나가 주어 하나
    rr:template "https://example.org/pet/{ID}" ;
    rr:class ex:Pet
  ] ;
  rr:predicateObjectMap [                          # 열 하나가 속성 하나
    rr:predicate ex:name ;
    rr:objectMap [ rr:column "NAME" ]
  ] ;
  rr:predicateObjectMap [                          # 외래 키는 다른 주어를 가리킨다
    rr:predicate ex:keptBy ;
    rr:objectMap [ rr:template "https://example.org/person/{OWNER_ID}" ]
  ] .`;
const OWL = `ex:keeps   owl:inverseOf ex:keptBy .          # 뒤집어도 성립
ex:partOf  a owl:TransitiveProperty .         # 이어 붙여도 성립
ex:friendOf a owl:SymmetricProperty .         # 양방향
ex:birthDate a owl:FunctionalProperty .       # 값은 많아야 하나

ex:Cat owl:disjointWith ex:Dog .              # 동시에 둘일 수 없다

ex:CatOwner owl:equivalentClass [             # 정의로 만든 클래스
  owl:intersectionOf ( ex:Person
    [ a owl:Restriction ; owl:onProperty ex:keeps ; owl:someValuesFrom ex:Cat ] )
] .`;
const SHAPE = `ex:PersonShape a sh:NodeShape ;
  sh:targetClass ex:Person ;                 # 누구를 검사하나
  sh:property [
    sh:path ex:name ;                        # 어떤 속성을
    sh:minCount 1 ; sh:maxCount 1 ;          # 정확히 하나
    sh:datatype xsd:string
  ] ;
  sh:property [
    sh:path ex:keeps ;
    sh:class ex:Animal                       # 값은 동물이어야 한다
  ] .`;
const SKOS = `ex:cats a skos:Concept ;
  skos:prefLabel "고양이"@ko, "Cats"@en ;     # 언어마다 대표 이름 하나
  skos:altLabel  "냥이"@ko ;                  # 찾을 때 쓰는 다른 이름
  skos:broader   ex:pets ;                    # 더 넓은 주제
  skos:exactMatch <https://library.example.org/subjects/cats> .   # 다른 체계의 같은 개념`;
const SKOS_EN = `ex:cats a skos:Concept ;
  skos:prefLabel "Cats"@en, "고양이"@ko ;     # one preferred name per language
  skos:altLabel  "Kitties"@en ;               # other names used for finding
  skos:broader   ex:pets ;                    # a broader topic
  skos:exactMatch <https://library.example.org/subjects/cats> .   # the same concept in another scheme`;
const FED = `SELECT ?dataset ?title ?creatorName WHERE {
  ?dataset a dcat:Dataset ; dcterms:title ?title ; dcterms:creator ?creator .
  SERVICE <https://people.example.org/sparql> {   # 다른 곳의 그래프에 이어서 묻기
    ?creator foaf:name ?creatorName .
  }
}`;

const en = (s: string) =>
  s
    .replace('"나비"@ko', '"Nabi"@en')
    .replace('"나비", "@language": "ko"', '"Nabi", "@language": "en"')
    .replace('# 보호소가 말한 것', '# what the shelter said')
    .replace('# 민지가 말한 것', '# what Minji said')
    .replace('# 그래프 자체에 대한 사실은 기본 그래프에 적는다', '# facts about a graph go in the default graph')
    .replace('# 간선에 값을 붙일 수 없으므로 "키움"을 하나의 점으로 만든다', '# an edge cannot carry a value, so "keeping" becomes a node')
    .replace('# RDF 1.2 주석 문법 (후보 권고 초안 단계)', '# RDF 1.2 annotation syntax (Candidate Recommendation Draft)')
    .replace('# RDF (SPARQL), "키움"을 점으로 푼 경우', '# RDF (SPARQL), with "keeping" as a node')
    .replace('# 어느 테이블에서', '# which table')
    .replace('# 행 하나가 주어 하나', '# one row, one subject')
    .replace('# 열 하나가 속성 하나', '# one column, one property')
    .replace('# 외래 키는 다른 주어를 가리킨다', '# a foreign key points at another subject')
    .replace('# 뒤집어도 성립', '# holds in reverse')
    .replace('# 이어 붙여도 성립', '# holds when chained')
    .replace('# 양방향', '# both directions')
    .replace('# 값은 많아야 하나', '# at most one value')
    .replace('# 동시에 둘일 수 없다', '# never both at once')
    .replace('# 정의로 만든 클래스', '# a class made by definition')
    .replace('# 누구를 검사하나', '# who is checked')
    .replace('# 어떤 속성을', '# which property')
    .replace('# 정확히 하나', '# exactly one')
    .replace('# 값은 동물이어야 한다', '# the value must be an animal')
    .replace('"고양이"@ko, "Cats"@en ;     # 언어마다 대표 이름 하나', '"Cats"@en, "고양이"@ko ;     # one preferred name per language')
    .replace('"냥이"@ko ;                  # 찾을 때 쓰는 다른 이름', '"Kitties"@en ;             # other names used for finding')
    .replace('# 더 넓은 주제', '# a broader topic')
    .replace('# 다른 곳의 그래프에 이어서 묻기', '# continue the question in a graph elsewhere');

export const MORE_KO: Lesson[] = [
  {
    slug: 'formats', part: 'representation',
    title: '같은 그래프, 다른 파일 형식',
    summary: 'Turtle, JSON-LD, RDF/XML, N-Triples는 같은 트리플을 적는 서로 다른 표기법이다.',
    blocks: [
      { p: '악보를 오선보로 적든 숫자보로 적든 같은 곡입니다. RDF도 마찬가지입니다. 그래프는 하나이고, 그것을 파일로 적는 문법이 여럿 있을 뿐입니다. 어떤 형식으로 저장하든 읽어 들이면 똑같은 트리플이 됩니다.' },
      { table: { head: ['형식', '확장자', '언제 쓰나'], rows: [
        ['Turtle', '.ttl', '사람이 읽고 쓰기 좋다. 온톨로지 배포에 가장 흔하다'],
        ['N-Triples', '.nt', '한 줄에 트리플 하나. 줄임 없이 길지만 대용량 처리와 비교에 좋다'],
        ['JSON-LD', '.jsonld', 'JSON 그대로 웹 개발에 끼워 넣기 좋다. 웹 페이지 구조화 데이터에 널리 쓰인다'],
        ['RDF/XML', '.rdf, .owl', '가장 오래된 형식. OWL 도구와 생명과학 분야(OBO) 온톨로지가 많이 쓴다'],
        ['TriG, N-Quads', '.trig, .nq', '이름 붙은 그래프까지 담는다 (다음 수업)'],
      ] } },
      { h: '같은 두 문장을 세 가지로' },
      { p: '"나비는 고양이다. 나비의 이름은 나비다." N-Triples는 모든 IRI를 줄이지 않고 적습니다.' },
      { code: NT },
      { step: 0 },
      { step: 1 },
      { p: 'JSON-LD는 평범한 JSON에 `@context`를 더해, 짧은 키가 어떤 IRI를 뜻하는지 알려 줍니다. `@id`가 주어이고 `@type`이 `rdf:type`입니다.' },
      { code: JSONLD },
      { step: 2 },
      { step: 3 },
      { lab: { text: '분석 도구에서 예시 온톨로지를 Turtle, N-Triples, TriG로 바꿔 보면 글자는 달라져도 트리플 수가 그대로인 것을 확인할 수 있습니다.', href: '/make/check?sample=1&tab=convert', cta: '형식 변환 직접 해 보기' } },
      { myths: [
        { wrong: "Turtle로 바꾸면 RDF/XML과 내용이 달라질 수 있다.", right: "형식은 포장입니다. 읽어 들이면 같은 트리플이 됩니다. 달라지는 것은 사람이 읽기 쉬운 정도와 파일 크기입니다." },
        { wrong: "JSON-LD는 RDF와 다른 별개의 데이터 모델이다.", right: "JSON-LD도 RDF를 적는 형식 가운데 하나입니다. `@context`가 JSON의 키를 IRI로 바꿉니다." },
      ] },
      { key: '파일 형식은 포장일 뿐입니다. 확장자가 .owl이어도 안에 든 것은 RDF 트리플이고, .ttl이라고 해서 온톨로지라는 보장은 없습니다. 이 사이트는 확장자를 믿지 않고 실제로 파싱한 결과를 기록합니다.' },
      { see: [{ slug: 'schema-org', note: 'JSON-LD로 웹 페이지에 가장 많이 쓰이는 어휘.' }, { slug: 'dcat', note: 'Turtle로 배포되는 정의 파일의 예.' }] },
      { refs: [W3.turtle, W3.ntriples, W3.jsonld, W3.primer] },
    ],
  },
  {
    slug: 'named-graphs', part: 'representation',
    title: '누가 한 말인가: 이름 붙은 그래프와 문장에 대한 문장',
    summary: '트리플에 출처·시점을 붙이는 방법: 이름 붙은 그래프, 중간 노드, RDF 1.2.',
    blocks: [
      { p: '트리플은 "민지는 나비를 키운다"까지만 말합니다. 그런데 실제로는 "누가 그렇게 말했나", "언제부터인가"가 필요해집니다. 트리플에는 네 번째 칸이 없으므로 세 가지 방법이 쓰입니다.' },
      { h: '방법 1. 트리플 묶음에 이름을 붙인다' },
      { p: '트리플 여러 개를 한 묶음으로 만들고 그 묶음에 IRI를 붙이면 이름 붙은 그래프가 됩니다. 묶음 단위로 출처와 수집 시각을 적을 수 있습니다. 이렇게 그래프 이름까지 네 칸으로 적은 것을 쿼드라고 부릅니다.' },
      { code: TRIG },
      { h: '방법 2. 관계를 점으로 바꾼다' },
      { p: '"2021년부터 키운다"처럼 관계 하나에 값이 붙을 때는, 그 관계 자체를 하나의 점으로 만들고 거기에 속성을 답니다. 출처를 기록하는 W3C 온톨로지 PROV-O도 "언제, 어떤 역할로" 같은 정보를 이 방식으로 붙입니다.' },
      { code: NARY },
      { step: 0 },
      { step: 1 },
      { step: 2 },
      { h: '방법 3. 트리플을 직접 가리킨다 (RDF 1.2)' },
      { p: '차기 버전인 RDF 1.2는 트리플 자체를 다른 트리플의 대상으로 쓸 수 있게 합니다. 한때 RDF-star라고 불리던 제안이 표준화 과정에 들어온 것입니다. 아직 W3C의 최종 표준(권고안)이 아니므로 도구마다 지원 여부를 확인해야 합니다.' },
      { code: RDF12 },
      { h: '이름 없는 점: 빈 노드' },
      { p: 'IRI를 주지 않은 점을 빈 노드라고 합니다. Turtle에서는 `[ ... ]`로 적습니다. 방법 2의 `ex:keeping1`도 따로 불릴 일이 없다면 이름 없이 `[ a ex:Keeping ; ex:since 2021 ]`처럼 적을 수 있습니다. 빈 노드는 파일 안에서만 통하고 밖에서는 가리킬 수 없습니다. 주소의 구성 요소처럼 따로 불릴 일이 없는 것에 쓰고, 남이 참조해야 하는 것에는 IRI를 줍니다.' },
      { myths: [
        { wrong: "트리플에 출처를 붙이려면 언제나 RDF 1.2가 필요하다.", right: "묶음 단위의 출처는 이름 붙은 그래프로, 관계마다 다른 값은 중간 노드로 이미 적을 수 있습니다. RDF 1.2는 또 하나의 선택지입니다." },
        { wrong: "빈 노드도 다른 파일에서 가리킬 수 있다.", right: "빈 노드는 그 파일 안에서만 통합니다. 남이 참조해야 하는 것에는 IRI를 줍니다." },
      ] },
      { key: '출처는 묶음 단위면 이름 붙은 그래프, 관계마다 값이 다르면 중간 노드. RDF 1.2는 그 사이를 메우는 새 선택지입니다.' },
      { see: [{ slug: 'prov-o', note: 'qualified 속성으로 관계에 시간·역할을 붙이는 예.' }] },
      { refs: [W3.trig, W3.nary, W3.rdf12, W3.rdf12turtle] },
    ],
  },
  {
    slug: 'linked-data', part: 'representation',
    title: '링크드 데이터: 웹처럼 이어지는 데이터',
    summary: 'IRI를 주소로 쓰고, 열면 설명이 나오고, 다른 곳과 이어 준다.',
    blocks: [
      { p: '웹 문서가 링크로 이어지듯 데이터도 링크로 이어지게 하자는 생각이 링크드 데이터입니다. 팀 버너스리가 정리한 네 가지 원칙은 지금도 그대로 쓰입니다.' },
      { ul: [
        '사물의 이름으로 IRI를 쓴다.',
        '그 IRI는 HTTP로 열 수 있게 한다. 이름이 곧 찾아갈 수 있는 주소다.',
        '열었을 때 RDF 같은 표준 형식으로 쓸모 있는 설명을 준다.',
        '다른 IRI로 가는 링크를 넣어 더 많은 것을 발견할 수 있게 한다.',
      ] },
      { h: '같은 주소, 다른 응답' },
      { p: '사람이 브라우저로 `http://www.w3.org/ns/prov#Activity`를 열면 읽기 좋은 문서가 나오고, 프로그램이 "Turtle로 주세요"라고 요청하면 정의 파일이 나옵니다. 이것을 내용 협상이라고 합니다. 이 사이트의 수집기도 같은 방식으로 정의 파일을 받습니다.' },
      { h: '별 다섯 개 공개 데이터' },
      { table: { head: ['별', '조건', '예'], rows: [
        ['★', '형식 불문, 열린 라이선스로 웹에 공개', 'PDF 보고서'],
        ['★★', '기계가 읽는 구조화 데이터', '엑셀 파일'],
        ['★★★', '특정 제품에 묶이지 않은 형식', 'CSV'],
        ['★★★★', '사물에 IRI를 주어 남이 가리킬 수 있게', 'RDF'],
        ['★★★★★', '다른 데이터와 링크', '다른 온톨로지·데이터셋으로 이어지는 RDF'],
      ] } },
      { h: '같은 것이라고 말하기는 조심스럽게' },
      { p: '`owl:sameAs`는 두 IRI가 완전히 같은 대상이라고 선언합니다. 한쪽에 대해 참인 것은 모두 다른 쪽에도 참이 됩니다. "비슷하다" 정도라면 너무 강한 표현이므로, 그럴 때는 뒤 수업에서 다룰 SKOS 매핑 속성을 씁니다.' },
      { step: 0 },
      { step: 1 },
      { step: 2 },
      { myths: [
        { wrong: "IRI는 이름일 뿐이므로 열리지 않아도 상관없다.", right: "링크드 데이터 원칙은 IRI를 HTTP로 열었을 때 쓸모 있는 설명이 나오기를 요구합니다. 열려야 다른 사람이 뜻을 확인할 수 있습니다." },
        { wrong: "비슷한 대상이면 `owl:sameAs`로 이어 두는 것이 좋다.", right: "`owl:sameAs`는 모든 사실을 공유한다는 강한 선언입니다. 비슷한 정도라면 SKOS 매핑 속성을 씁니다." },
      ] },
      { key: '온톨로지의 IRI가 오래 살아 있어야 그것을 쓴 모든 데이터가 의미를 유지합니다. 그래서 w3id.org, purl.org 같은 영구 식별자 서비스를 많이 씁니다. 실제 파일이 있는 서버가 바뀌어도 같은 주소가 새 위치로 이어지게 해 주는 서비스입니다.' },
      { see: [{ slug: 'dcat', note: '공개 데이터 목록을 기술하는 어휘.' }, { slug: 'void', note: '데이터셋 사이의 링크를 기술하는 어휘.' }] },
      { refs: [W3.ld, W3.ldbp, W3.cool, W3.dwbp] },
    ],
  },
  {
    slug: 'rdf-vs-lpg', part: 'representation',
    title: 'RDF 그래프와 속성 그래프(LPG)',
    summary: '둘 다 그래프지만 간선에 값을 다는 방식과 식별자, 표준이 다르다.',
    blocks: [
      { p: '"그래프 데이터베이스"라고 하면 두 가지 모델이 섞여 불립니다. 지금까지 본 RDF와, Neo4j 같은 제품이 쓰는 라벨 속성 그래프(Labeled Property Graph, LPG)입니다. LPG에서는 점을 노드, 화살표를 간선 또는 관계라고 부릅니다. 같은 사실 "민지는 2021년부터 나비를 키운다"를 두 방식으로 그려 보세요.' },
      { demo: 'model' },
      { h: '무엇이 다른가' },
      { table: { head: ['', 'RDF', 'LPG'], rows: [
        ['기본 단위', '트리플 (주어, 서술어, 목적어)', '노드와 간선. 둘 다 키-값 속성을 가진다'],
        ['이름', '전역 IRI. 다른 조직의 데이터와 그대로 합쳐진다', '데이터베이스 안의 내부 ID와 라벨'],
        ['간선의 속성', '직접 달 수 없다. 중간 노드나 RDF 1.2로 표현', '간선에 바로 단다'],
        ['스키마와 의미', 'RDFS·OWL·SHACL이라는 W3C 표준', '제품마다 다른 제약 기능. 뜻을 풀이하는 표준 규칙은 없다'],
        ['질의', 'SPARQL (W3C)', 'Neo4j에서 시작된 Cypher, 그리고 ISO 표준 GQL'],
        ['추론', '표준에 정의되어 있다', '모델에 없다. 경로 탐색·그래프 알고리즘이 강점'],
        ['잘 맞는 일', '여러 출처의 통합, 공유 어휘, 공개 데이터', '한 시스템 안의 경로 분석, 추천, 사기 탐지'],
      ] } },
      { h: '같은 질문, 두 언어' },
      { p: '"2022년 이전부터 고양이를 키운 사람은 누구인가"를 두 언어로 적으면 이렇습니다. LPG에서는 간선 `k`에 달린 값을 바로 읽고, RDF에서는 중간 점 `?k`를 거칩니다.' },
      { code: CYPHER },
      { code: SPARQL_NARY },
      { h: '둘 중 하나만 골라야 하나' },
      { p: '아닙니다. 온톨로지는 "무엇이 무엇인가"를 정하는 설계도이고, 그 설계도를 따르는 데이터를 어디에 담을지는 별개의 선택입니다. RDF로 만든 온톨로지를 LPG의 라벨과 관계 이름으로 가져다 쓰는 도구도 있고, RDF 1.2는 간선에 값을 다는 차이를 줄이고 있습니다.' },
      { p: 'LPG 쪽에도 표준이 생겼습니다. 2024년에 ISO/IEC 39075로 발행된 GQL은 Cypher 등에서 발전한 질의 언어로, SQL처럼 여러 제품이 같은 문법을 쓰게 하려는 것입니다.' },
      { h: '둘 사이를 오갈 때' },
      { p: '데이터를 옮길 때는 대개 이렇게 바꿉니다. RDF의 클래스는 LPG의 라벨로, 리터럴 값을 가진 속성은 노드의 키-값으로, 대상을 가리키는 속성은 관계로 바꿉니다. 거꾸로 갈 때는 관계에 달린 키-값을 중간 노드나 RDF 1.2의 주석으로 옮깁니다. IRI는 LPG에서 노드의 속성 하나로 남겨 두어야 나중에 다시 합칠 수 있습니다.' },
      { myths: [
        { wrong: "속성 그래프 데이터베이스를 쓰면 온톨로지를 쓸 수 없다.", right: "온톨로지는 어휘이고, 데이터를 어디에 담을지는 별개의 선택입니다. 클래스를 라벨로, 속성을 관계 이름으로 옮겨 쓸 수 있습니다." },
        { wrong: "RDF는 간선에 값을 달 방법이 전혀 없다.", right: "직접 달 수는 없지만 중간 노드로 적을 수 있고, RDF 1.2는 트리플 자체에 값을 다는 문법을 더하고 있습니다." },
      ] },
      { key: '여러 곳의 데이터를 뜻이 통하게 합쳐야 하면 RDF, 한 곳의 데이터를 빠르게 따라가며 분석해야 하면 LPG가 편합니다. 온톨로지는 양쪽 모두에서 공통 어휘 역할을 합니다.' },
      { refs: [W3.concepts, W3.rdf12, W3.nary, W3.sparql, W3.gql] },
    ],
  },
  {
    slug: 'tables-to-graphs', part: 'representation',
    title: '표를 그래프로: R2RML과 매핑',
    summary: '관계형 데이터베이스와 CSV를 온톨로지에 맞춘 트리플로 바꾸는 규칙.',
    blocks: [
      { p: '세상의 데이터는 대부분 표에 들어 있습니다. 온톨로지를 정했다고 데이터가 저절로 그래프가 되지는 않습니다. "이 테이블의 이 열은 온톨로지의 이 속성이다"라고 알려 주는 규칙이 필요하고, 이것을 매핑이라고 합니다.' },
      { demo: 'mapping' },
      { h: '두 가지 W3C 표준' },
      { table: { head: ['표준', '방식', '결과'], rows: [
        ['Direct Mapping', '규칙을 쓰지 않는다. 테이블은 클래스, 행은 주어, 열은 속성으로 자동 변환', '데이터베이스 구조를 그대로 닮은 그래프'],
        ['R2RML', '매핑 규칙을 직접 쓴다. IRI 모양과 쓸 온톨로지 용어를 정한다', '내가 고른 온톨로지에 맞춘 그래프'],
      ] } },
      { h: 'R2RML 읽는 법' },
      { p: '매핑 하나(TriplesMap)는 세 부분입니다. 어디서 읽을지(logicalTable), 행에서 주어 IRI를 어떻게 만들지(subjectMap), 어떤 열을 어떤 속성으로 보낼지(predicateObjectMap). 매핑 자체도 RDF로 적습니다.' },
      { code: R2RML },
      { h: '옮겨 담을까, 그때그때 번역할까' },
      { p: '매핑을 실행해 트리플 파일을 만들어 두는 방식을 물리화라고 합니다. 반대로 데이터는 데이터베이스에 그대로 두고, SPARQL 질의가 들어올 때마다 매핑을 따라 SQL로 바꿔 실행하는 방식도 있습니다. 이것을 가상 지식 그래프 또는 온톨로지 기반 데이터 접근(OBDA)이라고 부릅니다.' },
      { h: '표가 데이터베이스가 아닐 때' },
      { p: 'R2RML은 관계형 데이터베이스만 다룹니다. CSV·JSON·XML까지 같은 방식으로 다루도록 넓힌 것이 RML이고, 커뮤니티 명세입니다. CSV 파일에 열의 뜻을 붙이는 W3C 표준으로는 CSVW가 따로 있습니다.' },
      { myths: [
        { wrong: "Direct Mapping으로 바꾸면 온톨로지에 맞는 그래프가 나온다.", right: "Direct Mapping은 데이터베이스 구조를 그대로 닮은 그래프를 만듭니다. 원하는 온톨로지에 맞추려면 R2RML로 규칙을 적습니다." },
        { wrong: "그래프로 쓰려면 데이터를 반드시 트리플 저장소로 옮겨야 한다.", right: "가상 지식 그래프 방식은 데이터를 데이터베이스에 그대로 두고 질의가 올 때마다 번역해 답합니다." },
      ] },
      { key: '온톨로지는 목적지, 매핑은 길입니다. 온톨로지를 고를 때 "우리 테이블의 열이 이 온톨로지의 어떤 속성으로 갈 수 있는가"를 함께 보면 적합한지 빨리 알 수 있습니다.' },
      { see: [{ slug: 'csvw', note: 'CSV에 메타데이터를 붙이는 어휘.' }] },
      { refs: [W3.r2rml, W3.dm, W3.csvw, W3.rml] },
    ],
  },
  {
    slug: 'owl-in-depth', part: 'design',
    title: 'OWL 한 걸음 더: 속성의 성질과 클래스 정의',
    summary: '역관계, 이행성, 서로소, 제약으로 더 많은 것을 추론하게 한다.',
    blocks: [
      { p: 'RDFS는 "고양이는 포유류다" 정도를 말합니다. OWL은 속성이 어떻게 행동하는지, 어떤 조건을 만족하면 어떤 클래스에 속하는지를 말할 수 있습니다.' },
      { table: { head: ['선언', '뜻', '따라 나오는 것'], rows: [
        ['owl:inverseOf', '뒤집은 관계', '민지가 나비를 키운다 → 나비는 민지에게 키워진다'],
        ['owl:TransitiveProperty', '이어 붙일 수 있다', '손가락은 손의 부분, 손은 팔의 부분 → 손가락은 팔의 부분'],
        ['owl:SymmetricProperty', '양방향', '민지는 준호의 친구 → 준호는 민지의 친구'],
        ['owl:FunctionalProperty', '값이 많아야 하나 (함수 속성)', '생일이 둘 적혀 있으면 두 값이 같은 것이라고 결론'],
        ['owl:disjointWith', '겹치지 않는 클래스 (서로소)', '고양이이면서 개인 것이 있으면 모순'],
        ['owl:equivalentClass', '같은 뜻의 클래스', '한쪽에 속하면 다른 쪽에도 속한다'],
      ] } },
      { code: OWL },
      { step: 0 },
      { step: 1 },
      { step: 2 },
      { h: '조건으로 클래스를 정의한다' },
      { p: '위 예시 코드의 마지막 문장은 "고양이 주인이란 고양이를 하나 이상 키우는 사람이다"라는 정의입니다. 이렇게 적어 두면, 누군가를 고양이 주인이라고 적지 않아도 고양이를 키우는 사람은 추론기(추론을 대신 해 주는 프로그램)가 고양이 주인으로 분류합니다. 거꾸로 고양이 주인이라고만 적힌 사람은 이름 모를 고양이를 키우고 있다고 봅니다.' },
      { h: '여기서도 검사가 아니라 추론' },
      { p: '함수 속성에 값이 둘 있으면 오류가 나는 것이 아니라 둘이 같다고 추론합니다. 모순은 서로소 클래스처럼 "동시에 참일 수 없다"고 선언한 것이 충돌할 때만 생깁니다. 값 개수를 검사하고 싶다면 다음 수업의 SHACL을 씁니다.' },
      { h: '개수와 연쇄' },
      { table: { head: ['선언', '뜻', '예'], rows: [
        ['`owl:minCardinality`, `owl:maxCardinality`, `owl:cardinality`', '값의 개수에 대한 조건', '"다리가 정확히 넷인 동물"'],
        ['`owl:qualifiedCardinality` + `owl:onClass`', '특정 종류인 값의 개수', '"고양이를 둘 이상 키우는 사람"'],
        ['`owl:propertyChainAxiom`', '화살표 둘을 이어 새 관계를 정의', '부모의 형제 → 삼촌·이모'],
      ] } },
      { p: '개수 제약도 검사가 아닙니다. "다리가 넷"인데 셋만 적혀 있으면 넷째 다리가 어딘가 있다고 보고, 다섯이 적혀 있으면 그중 둘이 같은 다리라고 추론합니다. 서로 다르다고 적힌 값이 다섯일 때에야 모순이 됩니다.' },
      { h: '클래스를 개체로도 쓰기' },
      { p: '`ex:Cat`은 클래스이지만, "고양이라는 종은 1758년에 기재되었다"처럼 그 종 자체에 대한 사실을 적고 싶을 때가 있습니다. OWL 2는 같은 IRI를 클래스로도, 개체로도 쓰게 허용합니다. 이것을 퍼닝(punning)이라고 하며, 추론기는 두 쓰임을 서로 다른 것으로 다룹니다. 그래서 종에 대해 적은 사실이 개별 고양이에게 옮겨 가지는 않습니다.' },
      { h: '프로파일: 표현력과 속도의 맞교환' },
      { p: 'OWL의 기능을 모두 쓰면 큰 온톨로지에서는 추론이 끝나지 않을 만큼 느려질 수 있습니다. 그래서 쓸 수 있는 기능을 줄이는 대신 속도를 보장하는 묶음 세 가지가 정해져 있고, 이것을 프로파일이라고 합니다.' },
      { table: { head: ['프로파일', '맞는 곳'], rows: [
        ['OWL 2 EL', '클래스가 수십만 개인 큰 용어 체계의 분류. 생명과학 온톨로지에 많다'],
        ['OWL 2 QL', '질의를 SQL로 바꿔 데이터베이스에 묻는 경우. 2부 "표를 그래프로" 수업의 가상 지식 그래프와 짝'],
        ['OWL 2 RL', '규칙 엔진으로 추론을 구현하는 경우'],
      ] } },
      { myths: [
        { wrong: "함수 속성에 값이 둘 있으면 오류가 난다.", right: "오류가 아니라 두 값이 같은 것이라고 추론합니다. 두 값이 서로 다르다고 적혀 있을 때에야 모순이 됩니다." },
        { wrong: "OWL 기능을 많이 쓸수록 좋은 온톨로지다.", right: "기능이 늘수록 추론이 느려지고 실수도 늘어납니다. 필요한 추론만큼만 씁니다." },
      ] },
      { key: 'OWL을 많이 쓸수록 좋은 것이 아닙니다. 필요한 추론이 무엇인지 정하고 그만큼만 씁니다. 대부분의 재사용 어휘는 RDFS에 OWL 선언 몇 개를 더한 수준입니다.' },
      { see: [{ slug: 'owl', note: 'OWL 용어 목록에서 위 선언들을 찾아보세요.' }, { slug: 'ro', note: '관계의 역관계·이행성을 풍부하게 정의한 Relation Ontology.' }, { slug: 'go', note: 'OWL EL 범위에서 분류하는 큰 온톨로지.' }] },
      { refs: [W3.owlPrimer, W3.owlProfiles] },
    ],
  },
  {
    slug: 'shacl', part: 'design',
    title: 'SHACL: 데이터가 형식에 맞는지 검사하기',
    summary: '필수 속성, 값의 개수와 종류를 형태(shape)로 적고 위반을 보고받는다.',
    blocks: [
      { p: '온톨로지는 무엇이 참인지 말할 뿐, 데이터가 빠짐없이 들어왔는지는 검사하지 않습니다. "사람에게는 이름이 정확히 하나 있어야 한다" 같은 요구는 SHACL로 적습니다. 요구를 적은 것을 형태(shape)라고 합니다.' },
      { demo: 'shape' },
      { h: '형태는 이렇게 적는다' },
      { p: '형태 하나는 두 가지를 말합니다. 누구를 검사할지(대상)와 무엇을 만족해야 하는지(제약)입니다.' },
      { code: SHAPE },
      { step: 0 },
      { step: 1 },
      { table: { head: ['제약', '뜻'], rows: [
        ['sh:minCount, sh:maxCount', '값의 개수'],
        ['sh:datatype', '문자열, 정수, 날짜 같은 값의 종류'],
        ['sh:class', '값이 어떤 클래스에 속해야 하는가'],
        ['sh:pattern, sh:minLength', '문자열의 모양'],
        ['sh:in', '허용되는 값 목록'],
        ['sh:closed', '정해진 속성 말고는 쓸 수 없다'],
      ] } },
      { step: 2 },
      { step: 3 },
      { h: '결과는 보고서로 돌아온다' },
      { p: '검사 결과도 RDF입니다. 전체가 통과했는지(`sh:conforms`)와, 위반마다 어느 대상의(`sh:focusNode`) 어느 속성이(`sh:resultPath`) 어떤 제약을 어겼는지가 적힙니다.' },
      { h: 'OWL과 정반대로 생각한다' },
      { p: 'OWL은 적히지 않은 것을 "아직 모른다"로 봅니다. SHACL은 지금 그래프에 있는 것만 보고 판단합니다. 추론 수업에서 본 열린 세계와 닫힌 세계의 차이입니다. 이름이 없으면 OWL은 "어딘가 있겠지"라고 넘어가고, SHACL은 위반으로 보고합니다. 그래서 둘은 함께 씁니다. 온톨로지로 뜻을 정하고 형태로 품질을 지킵니다.' },
      { h: '검사 말고도 하는 일' },
      { p: 'SHACL의 기본은 검사이지만, 고급 기능 문서는 형태에 SPARQL 질의를 붙여 더 복잡한 조건을 검사하거나, 규칙(`sh:rule`)으로 새 트리플을 만들어 내는 방법도 정합니다. 형태를 입력 화면을 그리는 데 쓰는 도구도 있습니다. 같은 일을 하는 다른 언어로 ShEx(Shape Expressions)가 있는데, 문법이 더 짧고 W3C 커뮤니티 그룹에서 만들어졌으며 생명과학과 Wikidata에서 쓰입니다. 표준 권고안은 SHACL 쪽입니다.' },
      { myths: [
        { wrong: "SHACL 검사를 통과했으니 데이터가 사실이다.", right: "형태가 맞는다는 뜻입니다. 이름이 하나 있다는 것은 확인해도, 그 이름이 맞는지는 알 수 없습니다." },
        { wrong: "SHACL은 OWL처럼 하위 클래스를 따라가지 않는다.", right: "대상을 고를 때 데이터 그래프의 `rdfs:subClassOf`를 따라 올라갑니다. 다만 추론으로 새 사실을 만들지는 않습니다." },
      ] },
      { key: '온톨로지를 고를 때 SHACL 형태를 함께 배포하는지 보세요. 그 온톨로지로 데이터를 "어떻게 채워야 하는지"를 알려 주는 가장 구체적인 안내서입니다. 나라나 기관이 DCAT을 자기 용도에 맞춰 필수 항목을 정한 사용 지침(응용 프로파일)들이 이런 방식으로 배포됩니다.' },
      { see: [{ slug: 'shacl', note: 'SHACL 자체의 용어 목록.' }] },
      { refs: [W3.shacl, W3.shaclAf, W3.shex] },
    ],
  },
  {
    slug: 'skos-and-mappings', part: 'design',
    title: 'SKOS와 매핑: 개념 체계를 잇기',
    summary: '분류체계의 개념은 클래스가 아니다. 서로 다른 체계의 용어를 연결하는 방법.',
    blocks: [
      { p: '도서관의 주제어 "고양이"는 고양이들의 집합이 아니라 고양이에 관한 자료를 묶는 주제입니다. 어떤 책이 이 주제에 속한다고 해서 그 책이 고양이인 것은 아닙니다. 이런 주제어·분류 항목을 SKOS에서는 개념(Concept)이라고 부르고 클래스와 구분합니다.' },
      { code: SKOS },
      { step: 0 },
      { step: 1 },
      { table: { head: ['SKOS 용어', '뜻'], rows: [
        ['skos:ConceptScheme', '개념 체계 하나 (시소러스, 분류표)'],
        ['skos:prefLabel / altLabel', '대표 이름 / 다른 이름. 언어별로 붙인다'],
        ['skos:broader / narrower', '더 넓은 / 더 좁은 개념'],
        ['skos:related', '상하 관계는 아니지만 관련된 개념'],
        ['skos:definition, skos:scopeNote', '뜻풀이와 사용 범위 안내'],
      ] } },
      { p: '`skos:broader`는 `rdfs:subClassOf`보다 느슨합니다. "서울"의 넓은 개념이 "한국"이어도 서울이 한국의 일종인 것은 아닙니다. 그래서 SKOS는 추론을 거의 요구하지 않고, 기존 분류체계를 손쉽게 웹으로 옮기는 데 쓰입니다.' },
      { step: 2 },
      { h: '서로 다른 체계의 용어 잇기' },
      { table: { head: ['속성', '얼마나 같은가', '주의'], rows: [
        ['skos:exactMatch', '거의 모든 상황에서 바꿔 써도 된다', '이행적: A=B, B=C이면 A=C'],
        ['skos:closeMatch', '일부 상황에서 바꿔 쓸 수 있다', '이어 붙이면 안 된다'],
        ['skos:broadMatch / narrowMatch', '상대가 더 넓다 / 좁다', ''],
        ['skos:relatedMatch', '관련이 있다', ''],
        ['owl:equivalentClass, owl:sameAs', '논리적으로 완전히 같다', '추론기가 양쪽의 모든 사실을 합친다'],
      ] } },
      { p: '매핑은 누가, 어떤 근거로, 얼마나 확신하고 만들었는지가 중요합니다. 이 정보를 표 형태로 함께 주고받는 커뮤니티 표준이 SSSOM입니다.' },
      { step: 3 },
      { myths: [
        { wrong: "`skos:broader`는 `rdfs:subClassOf`와 같다.", right: "`skos:broader`는 \"더 넓은 주제\"라는 뜻일 뿐 아무것도 추론하지 않습니다. 주제 분류에는 SKOS, 종류의 계층에는 RDFS·OWL을 씁니다." },
        { wrong: "`skos:exactMatch`로 이으면 두 체계의 데이터가 합쳐진다.", right: "링크만 생깁니다. 양쪽의 사실을 하나로 합치는 것은 `owl:sameAs`이고, 그래서 더 조심해서 씁니다." },
      ] },
      { key: '이 사이트의 "유사도 후보"는 매핑이 아닙니다. 단어가 겹친다는 신호일 뿐이며, 사람이 확인해 위 속성 중 하나로 적어야 비로소 매핑이 됩니다.' },
      { see: [{ slug: 'skos', note: 'SKOS 용어 전체.' }, { slug: 'dpv', note: 'SKOS로 개념 계층을 표현하는 어휘.' }] },
      { refs: [W3.skos, W3.sssom] },
    ],
  },
  {
    slug: 'design-and-upper', part: 'design',
    title: '온톨로지를 만드는 법과 상위 온톨로지',
    summary: '답해야 할 질문에서 출발하고, 재사용하고, 오래 유지되게 배포한다.',
    blocks: [
      { p: '온톨로지를 새로 만들어야 할 때 가장 흔한 실수는 세상의 모든 것을 담으려는 것입니다. 좋은 온톨로지는 범위가 분명합니다.' },
      { h: '답해야 할 질문부터 적는다' },
      { p: '"이 데이터셋은 어떤 센서가 측정했나?", "이 정책이 금지하는 행위는 무엇인가?"처럼, 완성된 온톨로지와 데이터로 답할 수 있어야 하는 질문을 먼저 씁니다. 이것을 역량 질문이라고 합니다. 질문에 등장하는 명사가 클래스 후보, 동사가 속성 후보입니다. 질문에 나오지 않는 것은 넣지 않습니다.' },
      { step: 0 },
      { step: 1 },
      { step: 2 },
      { h: '그다음은 재사용' },
      { ul: [
        '시간, 장소, 사람, 출처처럼 흔한 것은 이미 좋은 어휘가 있다. 새로 정의하지 않고 가져다 쓴다.',
        '전체를 가져올 필요가 없으면 필요한 용어의 IRI만 쓴다.',
        '자주 나오는 구조는 온톨로지 설계 패턴으로 정리되어 있다. 앞에서 본 "관계를 점으로 바꾸기"가 그 예다.',
      ] },
      { h: '상위 온톨로지는 무엇인가' },
      { p: '상위 온톨로지는 분야와 무관한 가장 일반적인 구분을 제공합니다. 예를 들어 생명과학에서 널리 쓰는 상위 온톨로지 BFO는 모든 것을 시간이 지나도 그대로 존재하는 것(continuant: 사람, 세포)과 시간 속에서 벌어지는 것(occurrent: 수술, 세포 분열)으로 나눕니다. 여러 온톨로지가 같은 상위 온톨로지 아래에 있으면 서로 맞물리기 쉽습니다. 생명과학 온톨로지 모음인 OBO Foundry의 온톨로지들이 BFO를 공유하는 이유입니다.' },
      { h: '오래 쓰이게 배포한다' },
      { table: { head: ['할 일', '이유'], rows: [
        ['용어마다 레이블과 정의를 붙인다', '이름만으로는 뜻이 전달되지 않는다'],
        ['영구 IRI를 쓴다 (w3id.org, purl.org)', '서버가 바뀌어도 데이터의 의미가 유지된다'],
        ['버전을 표시한다 (owl:versionIRI, owl:versionInfo)', '어떤 판을 썼는지 확인할 수 있다'],
        ['라이선스를 파일 안에 적는다', '재사용해도 되는지 알 수 있다'],
        ['한번 공개한 용어는 지우지 않고 폐기 표시한다', '기존 데이터가 깨지지 않는다'],
      ] } },
      { p: '연구 데이터 분야에서는 이 일들을 FAIR 원칙으로 묶어 부릅니다. 찾을 수 있고(Findable), 접근할 수 있고(Accessible), 함께 쓸 수 있고(Interoperable), 다시 쓸 수 있어야(Reusable) 한다는 것입니다. 영구 식별자, 표준 형식, 공유된 어휘, 분명한 라이선스가 각각에 대응하며, 온톨로지는 그 가운데 "함께 쓸 수 있음"을 맡습니다. 시간처럼 여러 분야에 공통인 개념은 새로 만들지 말고 OWL-Time 같은 W3C 어휘를 재사용합니다.' },
      { myths: [
        { wrong: "온톨로지 설계는 분야의 모든 개념을 모으는 데서 시작한다.", right: "답해야 할 질문(역량 질문)부터 적고, 그 질문에 필요한 개념만 만듭니다. 범위가 끝없이 커지는 것을 막아 줍니다." },
        { wrong: "상위 온톨로지를 반드시 써야 한다.", right: "여러 분야의 온톨로지를 함께 맞춰야 할 때 도움이 됩니다. 작은 어휘에는 오히려 부담이 될 수 있습니다." },
      ] },
      { key: '이 사이트의 온톨로지 상세 화면에 버전, 라이선스 표기, 파일 확인 상태가 나오는 이유가 위 표입니다. 비어 있는 칸이 많을수록 재사용할 때 직접 확인할 것이 많습니다.' },
      { see: [{ slug: 'bfo', note: '35개 클래스로 된 상위 온톨로지. 계층 트리로 전체를 볼 수 있습니다.' }, { slug: 'dolce-dul', note: '또 다른 상위 온톨로지.' }, { slug: 'owl-time', note: '시간 표현은 새로 만들지 말고 재사용.' }] },
      { refs: [W3.owlPrimer, W3.dwbp, W3.cool, W3.nary, W3.fair, W3.time] },
    ],
  },
  {
    slug: 'knowledge-graphs', part: 'apply',
    title: '실제로는 어디에 쓰이나: 지식 그래프와 저장소',
    summary: '트리플 저장소와 SPARQL 엔드포인트, 연합 질의, 그리고 분야별 쓰임.',
    blocks: [
      { p: '온톨로지와 그것을 따르는 데이터를 합쳐 지식 그래프라고 부릅니다. 설계도만으로는 아무 일도 일어나지 않고, 데이터가 실리고 질의가 돌아갈 때 쓸모가 생깁니다.' },
      { h: '담아 두는 곳' },
      { p: 'RDF를 저장하고 SPARQL로 답하는 데이터베이스를 트리플 저장소라고 합니다. 질의를 받는 웹 주소를 SPARQL 엔드포인트라고 하며, 공개된 엔드포인트에는 누구나 질문을 보낼 수 있습니다.' },
      { h: '여러 곳에 한 번에 묻기' },
      { p: 'SPARQL은 질의 도중에 다른 엔드포인트로 넘어가 이어서 물을 수 있습니다. 양쪽이 같은 IRI를 쓰고 있다면 데이터를 한곳에 모으지 않아도 이어집니다. 링크드 데이터 원칙이 실제로 값을 하는 순간입니다.' },
      { code: FED },
      { h: '쓰이는 곳' },
      { table: { head: ['분야', '하는 일', '쓰는 것'], rows: [
        ['웹 검색', '페이지의 상품·행사·리뷰를 이해해 검색 결과에 표시', 'schema.org'],
        ['생명과학', '유전자·질병·표현형 데이터를 연구실을 넘어 통합', 'Gene Ontology 등 OBO 온톨로지'],
        ['공공 데이터', '기관마다 다른 데이터 목록을 한 형식으로 공개', 'DCAT'],
        ['데이터 관리', '데이터가 어디서 왔고 어떻게 가공됐는지 추적', 'PROV-O'],
        ['IoT·건물', '센서와 설비의 측정값을 장비 종류에 상관없이 해석', 'SOSA/SSN, SAREF, BOT'],
      ] } },
      { myths: [
        { wrong: "지식 그래프는 특정 제품의 이름이다.", right: "온톨로지와 그것을 따르는 데이터를 합친 것을 가리키는 일반적인 말입니다. 어느 저장소에 담아도 됩니다." },
        { wrong: "여러 곳의 데이터를 함께 물으려면 한곳에 모아야 한다.", right: "연합 질의는 질문 도중에 다른 엔드포인트로 넘어가 이어서 묻습니다. 같은 IRI를 쓰고 있다면 모으지 않아도 이어집니다." },
      ] },
      { key: '지식 그래프는 설계도(온톨로지), 데이터, 질의가 함께 있을 때 쓸모가 생깁니다. 이어지는 수업에서 웹 페이지, 데이터 통합, 언어 모델이라는 세 가지 쓰임을 하나씩 봅니다.' },
      { see: [{ slug: 'schema-org', note: '웹 검색에 쓰이는 어휘.' }, { slug: 'go', note: '생명과학의 대표 온톨로지.' }, { slug: 'sosa', note: '센서 관측을 표현하는 온톨로지.' }] },
      { refs: [W3.sparql, W3.fed, W3.update, W3.dcat, W3.provo] },
    ],
  },
];

export const MORE_EN: Lesson[] = [
  {
    slug: 'formats', part: 'representation',
    title: 'One graph, many file formats',
    summary: 'Turtle, JSON-LD, RDF/XML and N-Triples are different notations for the same triples.',
    blocks: [
      { p: 'A tune is the same tune whether it is written in staff notation or tablature. RDF is like that. There is one graph, and several syntaxes for writing it to a file. Whichever format you save, reading it back gives the same triples.' },
      { table: { head: ['Format', 'Extension', 'When it is used'], rows: [
        ['Turtle', '.ttl', 'Easy for people to read and write. The most common way to publish an ontology'],
        ['N-Triples', '.nt', 'One triple per line, nothing abbreviated. Long, but good for bulk processing and diffing'],
        ['JSON-LD', '.jsonld', 'Plain JSON that drops into web development. Widely used for structured data in web pages'],
        ['RDF/XML', '.rdf, .owl', 'The oldest format. Common in OWL tools and in life-science (OBO) ontologies'],
        ['TriG, N-Quads', '.trig, .nq', 'Also carry named graphs (next lesson)'],
      ] } },
      { h: 'The same two sentences, three ways' },
      { p: '"Nabi is a cat. Nabi is called Nabi." N-Triples writes every IRI in full.' },
      { code: en(NT) },
      { step: 0 },
      { step: 1 },
      { p: 'JSON-LD is ordinary JSON plus an `@context` that says which IRI each short key stands for. `@id` is the subject and `@type` is `rdf:type`.' },
      { code: en(JSONLD) },
      { step: 2 },
      { step: 3 },
      { lab: { text: 'In the analyser you can convert a sample ontology between Turtle, N-Triples and TriG and see that the text changes while the number of triples does not.', href: '/make/check?sample=1&tab=convert', cta: 'Try converting formats' } },
      { myths: [
        { wrong: "Converting to Turtle can change what an RDF/XML file says.", right: "A format is packaging. Once read, the triples are the same. What changes is how easy it is to read and how large the file is." },
        { wrong: "JSON-LD is a data model separate from RDF.", right: "JSON-LD is one of the formats for writing RDF. The `@context` turns JSON keys into IRIs." },
      ] },
      { key: 'A file format is only packaging. A .owl file contains RDF triples, and a .ttl file is not guaranteed to be an ontology. This site does not trust extensions; it records what actually parsed.' },
      { see: [{ slug: 'schema-org', note: 'The vocabulary most used with JSON-LD in web pages.' }, { slug: 'dcat', note: 'An example of a definition file published as Turtle.' }] },
      { refs: [W3.turtle, W3.ntriples, W3.jsonld, W3.primer] },
    ],
  },
  {
    slug: 'named-graphs', part: 'representation',
    title: 'Who said so: named graphs and statements about statements',
    summary: 'Ways to attach source and time to a triple: named graphs, intermediate nodes, RDF 1.2.',
    blocks: [
      { p: 'A triple says "Minji keeps Nabi" and stops there. In practice you soon need "who said that?" and "since when?". A triple has no fourth slot, so three techniques are used.' },
      { h: 'Technique 1. Name a bundle of triples' },
      { p: 'Group some triples and give the group an IRI, and you have a named graph. You can then record source and collection time per group. A triple written with its graph name as a fourth element is called a quad.' },
      { code: en(TRIG) },
      { h: 'Technique 2. Turn the relation into a node' },
      { p: 'When one relation carries a value, as in "has kept since 2021", make the relation itself a node and hang properties on it. PROV-O, the W3C ontology for recording provenance, attaches details such as "when" and "in what role" this way.' },
      { code: en(NARY) },
      { step: 0 },
      { step: 1 },
      { step: 2 },
      { h: 'Technique 3. Point at the triple itself (RDF 1.2)' },
      { p: 'The next version, RDF 1.2, lets a triple be the object of another triple. This is the proposal once known as RDF-star, now on the standards track. It is not yet a Recommendation, the final stage of a W3C standard, so check what each tool supports.' },
      { code: en(RDF12) },
      { h: 'Nodes without a name: blank nodes' },
      { p: 'A node with no IRI is a blank node. In Turtle it is written as `[ ... ]`. If nothing ever needs to refer to the `ex:keeping1` of technique 2, it could be written without a name, as `[ a ex:Keeping ; ex:since 2021 ]`. A blank node works inside the file and cannot be referred to from outside. Use it for things nobody needs to point at, such as the parts of an address, and give an IRI to anything others must reference.' },
      { myths: [
        { wrong: "Attaching a source to a triple always requires RDF 1.2.", right: "A source for a bundle can already be written with a named graph, and a value per relation with an intermediate node. RDF 1.2 is one more option." },
        { wrong: "A blank node can be pointed at from another file.", right: "A blank node only works inside its own file. Anything others need to refer to gets an IRI." },
      ] },
      { key: 'Per-bundle source: named graph. A value that differs per relation: intermediate node. RDF 1.2 is a new option between the two.' },
      { see: [{ slug: 'prov-o', note: 'Uses qualified properties to attach time and role to a relation.' }] },
      { refs: [W3.trig, W3.nary, W3.rdf12, W3.rdf12turtle] },
    ],
  },
  {
    slug: 'linked-data', part: 'representation',
    title: 'Linked data: data that connects like the web',
    summary: 'Use IRIs as addresses, return a description when one is opened, and link elsewhere.',
    blocks: [
      { p: 'Linked data is the idea that data should connect by links the way web documents do. The four principles written down by Tim Berners-Lee are still the working rules.' },
      { ul: [
        'Use IRIs as names for things.',
        'Make those IRIs open over HTTP, so a name is also an address you can visit.',
        'When one is opened, return a useful description in a standard form such as RDF.',
        'Include links to other IRIs, so more can be discovered.',
      ] },
      { h: 'One address, different answers' },
      { p: 'A person opening `http://www.w3.org/ns/prov#Activity` in a browser gets a readable document. A program asking for Turtle gets the definition file. This is content negotiation, and it is how the collector behind this site fetches definition files.' },
      { h: 'Five-star open data' },
      { table: { head: ['Stars', 'Condition', 'Example'], rows: [
        ['★', 'On the web under an open licence, any format', 'A PDF report'],
        ['★★', 'Machine-readable structured data', 'A spreadsheet'],
        ['★★★', 'A non-proprietary format', 'CSV'],
        ['★★★★', 'IRIs for things, so others can point at them', 'RDF'],
        ['★★★★★', 'Linked to other data', 'RDF that links to other ontologies and datasets'],
      ] } },
      { h: 'Be careful saying two things are the same' },
      { p: '`owl:sameAs` declares that two IRIs name exactly the same thing: whatever is true of one becomes true of the other. For "roughly the same" that is too strong; use the SKOS mapping properties covered in a later lesson.' },
      { step: 0 },
      { step: 1 },
      { step: 2 },
      { myths: [
        { wrong: "An IRI is only a name, so it does not matter whether it opens.", right: "The linked data principles ask that opening an IRI over HTTP returns a useful description. It has to open for others to check what it means." },
        { wrong: "Similar things are best linked with `owl:sameAs`.", right: "`owl:sameAs` is a strong statement that every fact is shared. For merely similar things, use the SKOS mapping properties." },
      ] },
      { key: 'Data keeps its meaning only while the ontology IRIs it uses stay alive. That is why persistent identifier services such as w3id.org and purl.org are so common. They keep one address pointing at the file even when the server holding it changes.' },
      { see: [{ slug: 'dcat', note: 'A vocabulary for describing catalogues of open data.' }, { slug: 'void', note: 'A vocabulary for describing links between datasets.' }] },
      { refs: [W3.ld, W3.ldbp, W3.cool, W3.dwbp] },
    ],
  },
  {
    slug: 'rdf-vs-lpg', part: 'representation',
    title: 'RDF graphs and property graphs (LPG)',
    summary: 'Both are graphs; they differ in how edges carry values, in identifiers and in standards.',
    blocks: [
      { p: '"Graph database" covers two models. One is RDF, as seen so far. The other is the labelled property graph (LPG) used by products such as Neo4j. An LPG calls a dot a node and an arrow an edge or relationship. Draw the same fact, "Minji has kept Nabi since 2021", both ways.' },
      { demo: 'model' },
      { h: 'What differs' },
      { table: { head: ['', 'RDF', 'LPG'], rows: [
        ['Basic unit', 'Triple (subject, predicate, object)', 'Nodes and edges, both with key-value properties'],
        ['Names', 'Global IRIs; data from other organisations merges as is', 'Internal ids and labels inside one database'],
        ['Properties on an edge', 'Not directly; use an intermediate node or RDF 1.2', 'Directly on the edge'],
        ['Schema and meaning', 'W3C standards: RDFS, OWL, SHACL', 'Constraints that differ by product. No standard rules for interpreting meaning'],
        ['Query', 'SPARQL (W3C)', 'Cypher, which began at Neo4j, and the ISO standard GQL'],
        ['Inference', 'Defined by the standards', 'Not part of the model; strong at path traversal and graph algorithms'],
        ['Good fit', 'Integrating many sources, shared vocabularies, open data', 'Path analysis inside one system, recommendation, fraud detection'],
      ] } },
      { h: 'One question, two languages' },
      { p: '"Who has kept a cat since before 2022" written in both languages. The LPG reads the value straight off the edge `k`, and RDF goes through the intermediate node `?k`.' },
      { code: CYPHER },
      { code: en(SPARQL_NARY) },
      { h: 'Do you have to choose?' },
      { p: 'No. An ontology is the blueprint that fixes what is what; where you store data that follows it is a separate choice. Tools exist that bring an RDF ontology into an LPG as labels and relationship names, and RDF 1.2 narrows the gap on edge values.' },
      { p: 'LPGs now have a standard too. GQL, published in 2024 as ISO/IEC 39075, grew out of Cypher and similar languages and aims to let many products share one syntax, as SQL does.' },
      { h: 'Moving between the two' },
      { p: 'Moving data across usually goes like this: RDF classes become LPG labels, properties with literal values become key-value pairs on nodes, and properties pointing at things become relationships. Going the other way, key-value pairs on relationships move to an intermediate node or an RDF 1.2 annotation. Keep the IRI as a property on each LPG node so the data can be merged again later.' },
      { myths: [
        { wrong: "With a property graph database you cannot use an ontology.", right: "An ontology is a vocabulary, and where the data is stored is a separate choice. Classes can become labels and properties can become relationship names." },
        { wrong: "RDF has no way at all to attach values to an edge.", right: "Not directly, but an intermediate node does it, and RDF 1.2 adds a syntax for attaching values to a triple itself." },
      ] },
      { key: 'To combine data from many places so that meanings line up, RDF is the easier path. To traverse and analyse data in one place quickly, LPG is. An ontology serves as the shared vocabulary for both.' },
      { refs: [W3.concepts, W3.rdf12, W3.nary, W3.sparql, W3.gql] },
    ],
  },
  {
    slug: 'tables-to-graphs', part: 'representation',
    title: 'From tables to graphs: R2RML and mappings',
    summary: 'Rules that turn relational databases and CSV into triples that fit an ontology.',
    blocks: [
      { p: 'Most of the world\'s data sits in tables. Choosing an ontology does not turn it into a graph. You need rules that say "this column of this table is that property of the ontology". Those rules are a mapping.' },
      { demo: 'mapping' },
      { h: 'Two W3C standards' },
      { table: { head: ['Standard', 'How', 'Result'], rows: [
        ['Direct Mapping', 'No rules to write. Tables become classes, rows subjects, columns properties', 'A graph shaped like the database'],
        ['R2RML', 'You write the rules: the shape of IRIs and which ontology terms to use', 'A graph that fits the ontology you chose'],
      ] } },
      { h: 'How to read R2RML' },
      { p: 'One mapping (a TriplesMap) has three parts: where to read from (logicalTable), how to build the subject IRI from a row (subjectMap), and which column goes to which property (predicateObjectMap). The mapping is itself written in RDF.' },
      { code: en(R2RML) },
      { h: 'Copy the data, or translate on demand' },
      { p: 'Running the mapping to produce a file of triples is called materialisation. The alternative leaves the data in the database and rewrites each incoming SPARQL query to SQL through the mapping. That is a virtual knowledge graph, also called ontology-based data access (OBDA).' },
      { h: 'When the table is not in a database' },
      { p: 'R2RML covers relational databases only. RML extends the same approach to CSV, JSON and XML; it is a community specification. For attaching meaning to the columns of a CSV file there is a separate W3C standard, CSVW.' },
      { myths: [
        { wrong: "Direct Mapping produces a graph that fits your ontology.", right: "Direct Mapping produces a graph that mirrors the database structure. To fit a chosen ontology, write the rules in R2RML." },
        { wrong: "Using the data as a graph means moving it into a triple store.", right: "A virtual knowledge graph leaves the data in the database and translates each query as it arrives." },
      ] },
      { key: 'The ontology is the destination and the mapping is the road. When choosing an ontology, ask which of its properties each of your columns could map to; fit shows up quickly.' },
      { see: [{ slug: 'csvw', note: 'A vocabulary for metadata about CSV.' }] },
      { refs: [W3.r2rml, W3.dm, W3.csvw, W3.rml] },
    ],
  },
  {
    slug: 'owl-in-depth', part: 'design',
    title: 'OWL, one step further: property characteristics and class definitions',
    summary: 'Inverses, transitivity, disjointness and restrictions let a reasoner conclude more.',
    blocks: [
      { p: 'RDFS can say "a cat is a mammal". OWL can say how a property behaves, and what conditions put something in a class.' },
      { table: { head: ['Declaration', 'Meaning', 'What follows'], rows: [
        ['owl:inverseOf', 'The relation reversed', 'Minji keeps Nabi → Nabi is kept by Minji'],
        ['owl:TransitiveProperty', 'Can be chained', 'A finger is part of a hand, a hand part of an arm → a finger is part of an arm'],
        ['owl:SymmetricProperty', 'Holds both ways', 'Minji is a friend of Junho → Junho is a friend of Minji'],
        ['owl:FunctionalProperty', 'At most one value (a functional property)', 'Two birth dates are concluded to be the same value'],
        ['owl:disjointWith', 'Classes that never overlap (disjoint)', 'Something that is both a cat and a dog is a contradiction'],
        ['owl:equivalentClass', 'Classes that mean the same', 'A member of one is a member of the other'],
      ] } },
      { code: en(OWL) },
      { step: 0 },
      { step: 1 },
      { step: 2 },
      { h: 'Defining a class by a condition' },
      { p: 'The last statement in the example above is a definition: a cat owner is a person who keeps at least one cat. With that written, a reasoner (a program that does the inferring) classifies anyone who keeps a cat as a cat owner without being told. In reverse, someone only stated to be a cat owner is taken to keep some cat, unnamed.' },
      { h: 'Still inference, not validation' },
      { p: 'Two values on a functional property are not an error; they are inferred to be equal. A contradiction arises only when something you declared impossible, such as disjoint classes, is violated. To check value counts, use SHACL in the next lesson.' },
      { h: 'Counts and chains' },
      { table: { head: ['Declaration', 'Meaning', 'Example'], rows: [
        ['`owl:minCardinality`, `owl:maxCardinality`, `owl:cardinality`', 'A condition on how many values', '"An animal with exactly four legs"'],
        ['`owl:qualifiedCardinality` + `owl:onClass`', 'How many values of a given kind', '"A person who keeps two or more cats"'],
        ['`owl:propertyChainAxiom`', 'Defines a new relation by joining two arrows', 'A parent\'s sibling → an uncle or aunt'],
      ] } },
      { p: 'A count is not a check either. With "four legs" and only three stated, a fourth is assumed to exist somewhere. With five stated, two of them are inferred to be the same leg. Only five values stated to be different from each other make a contradiction.' },
      { h: 'Using a class as an individual too' },
      { p: '`ex:Cat` is a class, yet sometimes you want to state facts about the species itself, such as "the cat species was described in 1758". OWL 2 allows the same IRI to be used as a class and as an individual. This is called punning, and a reasoner treats the two uses as separate. So a fact stated about the species does not pass to each individual cat.' },
      { h: 'Profiles: trading expressiveness for speed' },
      { p: 'Using every OWL feature can make reasoning over a large ontology too slow to finish. So three subsets are defined that give up some features in return for guaranteed speed. These are called profiles.' },
      { table: { head: ['Profile', 'Good fit'], rows: [
        ['OWL 2 EL', 'Classifying large terminologies with hundreds of thousands of classes; common in the life sciences'],
        ['OWL 2 QL', 'Answering queries by rewriting them to SQL; pairs with the virtual knowledge graphs of the Part 2 lesson on tables'],
        ['OWL 2 RL', 'Implementing inference with a rule engine'],
      ] } },
      { myths: [
        { wrong: "Two values on a functional property cause an error.", right: "Not an error: the two values are inferred to be the same. Only when they are stated to be different is there a contradiction." },
        { wrong: "The more OWL features an ontology uses, the better it is.", right: "More features mean slower reasoning and more room for mistakes. Use only as much as the inferences you need." },
      ] },
      { key: 'More OWL is not better. Decide which inferences you need and use that much. Most reusable vocabularies are RDFS plus a handful of OWL declarations.' },
      { see: [{ slug: 'owl', note: 'Find the declarations above in the list of OWL terms.' }, { slug: 'ro', note: 'The Relation Ontology defines inverses and transitivity extensively.' }, { slug: 'go', note: 'A large ontology classified within OWL EL.' }] },
      { refs: [W3.owlPrimer, W3.owlProfiles] },
    ],
  },
  {
    slug: 'shacl', part: 'design',
    title: 'SHACL: checking that data has the right shape',
    summary: 'Write required properties, counts and value types as shapes, and get violations reported.',
    blocks: [
      { p: 'An ontology says what is true. It does not check that the data arrived complete. A requirement such as "a person must have exactly one name" is written in SHACL, and the written requirement is called a shape.' },
      { demo: 'shape' },
      { h: 'Writing a shape' },
      { p: 'A shape says two things: what to check (the target) and what must hold (the constraints).' },
      { code: en(SHAPE) },
      { step: 0 },
      { step: 1 },
      { table: { head: ['Constraint', 'Meaning'], rows: [
        ['sh:minCount, sh:maxCount', 'How many values'],
        ['sh:datatype', 'The kind of value: string, integer, date'],
        ['sh:class', 'The class the value must belong to'],
        ['sh:pattern, sh:minLength', 'The form of a string'],
        ['sh:in', 'A list of allowed values'],
        ['sh:closed', 'No properties other than those listed'],
      ] } },
      { step: 2 },
      { step: 3 },
      { h: 'The result is a report' },
      { p: 'The outcome is RDF too. It says whether everything passed (`sh:conforms`) and, per violation, which node (`sh:focusNode`), which property (`sh:resultPath`) and which constraint.' },
      { h: 'Think the opposite way to OWL' },
      { p: 'OWL treats what is not stated as unknown. SHACL judges only what is in the graph now. This is the difference between the open world and the closed world from the reasoning lesson. If a name is missing, OWL assumes it exists somewhere; SHACL reports a violation. So they are used together: the ontology fixes meaning, shapes protect quality.' },
      { h: 'More than checking' },
      { p: 'Checking is the core of SHACL, but its Advanced Features document also covers attaching SPARQL queries to shapes for more complex conditions, and rules (`sh:rule`) that produce new triples. Some tools draw data-entry forms from shapes. ShEx (Shape Expressions) is another language for the same job, with a shorter syntax, made in a W3C community group and used in the life sciences and on Wikidata. The W3C Recommendation is SHACL.' },
      { myths: [
        { wrong: "Passing SHACL validation means the data is true.", right: "It means the shape is right. It can confirm there is exactly one name, not that the name is correct." },
        { wrong: "SHACL ignores subclasses, unlike OWL.", right: "When selecting targets it follows `rdfs:subClassOf` in the data graph. It does not, however, create new facts by inference." },
      ] },
      { key: 'When choosing an ontology, see whether shapes are published with it. They are the most concrete guide to how data for that ontology should be filled in. The application profiles of DCAT, in which a country or an organisation fixes the required fields for its own use, are published this way.' },
      { see: [{ slug: 'shacl', note: 'The terms of SHACL itself.' }] },
      { refs: [W3.shacl, W3.shaclAf, W3.shex] },
    ],
  },
  {
    slug: 'skos-and-mappings', part: 'design',
    title: 'SKOS and mappings: connecting concept schemes',
    summary: 'A concept in a taxonomy is not a class. How to connect terms across schemes.',
    blocks: [
      { p: 'The library subject heading "Cats" is not the set of all cats. It is a topic that groups material about cats; a book filed under it is not a cat. SKOS calls such headings and classification entries concepts, and keeps them apart from classes.' },
      { code: SKOS_EN },
      { step: 0 },
      { step: 1 },
      { table: { head: ['SKOS term', 'Meaning'], rows: [
        ['skos:ConceptScheme', 'One scheme: a thesaurus or classification'],
        ['skos:prefLabel / altLabel', 'Preferred name / other names, per language'],
        ['skos:broader / narrower', 'A broader / narrower concept'],
        ['skos:related', 'Related, but not above or below'],
        ['skos:definition, skos:scopeNote', 'Definition and guidance on use'],
      ] } },
      { p: '`skos:broader` is looser than `rdfs:subClassOf`. "Korea" can be broader than "Seoul" without Seoul being a kind of Korea. So SKOS asks for almost no inference, and is used to move existing classifications onto the web with little effort.' },
      { step: 2 },
      { h: 'Connecting terms across schemes' },
      { table: { head: ['Property', 'How alike', 'Note'], rows: [
        ['skos:exactMatch', 'Interchangeable in nearly every context', 'Transitive: A=B and B=C give A=C'],
        ['skos:closeMatch', 'Interchangeable in some contexts', 'Must not be chained'],
        ['skos:broadMatch / narrowMatch', 'The other is broader / narrower', ''],
        ['skos:relatedMatch', 'Related', ''],
        ['owl:equivalentClass, owl:sameAs', 'Logically identical', 'A reasoner merges every fact on both sides'],
      ] } },
      { p: 'For a mapping it matters who made it, on what evidence, and how confident they were. SSSOM is a community standard for exchanging mappings as tables together with that information.' },
      { step: 3 },
      { myths: [
        { wrong: "`skos:broader` is the same as `rdfs:subClassOf`.", right: "`skos:broader` only means \"a broader topic\" and infers nothing. Use SKOS for subject classification and RDFS or OWL for a hierarchy of kinds." },
        { wrong: "Linking with `skos:exactMatch` merges the data of two schemes.", right: "Only a link appears. Merging the facts of both sides is what `owl:sameAs` does, which is why it is used with more care." },
      ] },
      { key: 'The "similarity candidates" on this site are not mappings. They signal shared words only. A mapping exists once a person has checked it and stated it with one of the properties above.' },
      { see: [{ slug: 'skos', note: 'All SKOS terms.' }, { slug: 'dpv', note: 'A vocabulary that expresses its concept hierarchy with SKOS.' }] },
      { refs: [W3.skos, W3.sssom] },
    ],
  },
  {
    slug: 'design-and-upper', part: 'design',
    title: 'Building an ontology, and upper ontologies',
    summary: 'Start from the questions to answer, reuse, and publish so it lasts.',
    blocks: [
      { p: 'When you do have to write a new ontology, the commonest mistake is trying to cover everything. A good ontology has a clear scope.' },
      { h: 'Write the questions first' },
      { p: 'Write the questions the finished ontology and data must be able to answer: "which sensor measured this dataset?", "which actions does this policy prohibit?". These are competency questions. The nouns in them are candidate classes and the verbs candidate properties. What no question mentions stays out.' },
      { step: 0 },
      { step: 1 },
      { step: 2 },
      { h: 'Then reuse' },
      { ul: [
        'Common things such as time, place, people and provenance already have good vocabularies. Use them instead of redefining.',
        'If you do not need a whole ontology, use only the IRIs of the terms you need.',
        'Recurring structures are documented as ontology design patterns. "Turn the relation into a node", seen earlier, is one.',
      ] },
      { h: 'What an upper ontology is' },
      { p: 'An upper ontology supplies the most general distinctions, independent of any field. BFO, an upper ontology widely used in the life sciences, splits everything into what persists through time (continuants: a person, a cell) and what happens in time (occurrents: an operation, a cell division). Ontologies under the same upper ontology fit together more easily, which is why the ontologies of the OBO Foundry, a collection of life-science ontologies, share BFO.' },
      { h: 'Publish so it lasts' },
      { table: { head: ['Do this', 'Because'], rows: [
        ['Give every term a label and a definition', 'A name alone does not carry the meaning'],
        ['Use persistent IRIs (w3id.org, purl.org)', 'Data keeps its meaning when servers change'],
        ['State the version (owl:versionIRI, owl:versionInfo)', 'Users can tell which edition they used'],
        ['State the licence inside the file', 'Users can tell whether reuse is allowed'],
        ['Deprecate published terms instead of deleting them', 'Existing data does not break'],
      ] } },
      { p: 'In research data these duties are grouped as the FAIR principles: data should be Findable, Accessible, Interoperable and Reusable. Persistent identifiers, standard formats, shared vocabularies and a clear licence answer to each, and ontologies carry the Interoperable part. Concepts common to many fields, such as time, should not be reinvented; reuse a W3C vocabulary such as OWL-Time.' },
      { myths: [
        { wrong: "Designing an ontology starts with collecting every concept in the field.", right: "Start with the questions it must answer (competency questions) and build only the concepts those questions need. This keeps the scope from growing without end." },
        { wrong: "Every ontology must use an upper ontology.", right: "It helps when many domain ontologies have to fit together. For a small vocabulary it can be more burden than help." },
      ] },
      { key: 'That table is why an ontology page on this site shows version, licence statement and file check status. The more of those cells are empty, the more you will have to verify yourself before reuse.' },
      { see: [{ slug: 'bfo', note: 'An upper ontology of 35 classes; the hierarchy tree shows all of it.' }, { slug: 'dolce-dul', note: 'Another upper ontology.' }, { slug: 'owl-time', note: 'Reuse this for time instead of writing your own.' }] },
      { refs: [W3.owlPrimer, W3.dwbp, W3.cool, W3.nary, W3.fair, W3.time] },
    ],
  },
  {
    slug: 'knowledge-graphs', part: 'apply',
    title: 'Where it is used: knowledge graphs and stores',
    summary: 'Triple stores and SPARQL endpoints, federated queries, and use by field.',
    blocks: [
      { p: 'An ontology together with data that follows it is called a knowledge graph. A blueprint alone does nothing; the value appears once data is loaded and queries run.' },
      { h: 'Where it is kept' },
      { p: 'A database that stores RDF and answers SPARQL is a triple store. The web address that accepts queries is a SPARQL endpoint, and anyone can send a question to a public one.' },
      { h: 'Asking several places at once' },
      { p: 'A SPARQL query can step out to another endpoint and continue there. If both sides use the same IRIs, the data joins without being copied into one place. This is where the linked data principles pay off.' },
      { code: en(FED) },
      { h: 'Where it is used' },
      { table: { head: ['Field', 'What it does', 'Uses'], rows: [
        ['Web search', 'Understands products, events and reviews on a page and shows them in results', 'schema.org'],
        ['Life sciences', 'Integrates gene, disease and phenotype data across laboratories', 'Gene Ontology and other OBO ontologies'],
        ['Public data', 'Publishes each agency\'s data catalogue in one form', 'DCAT'],
        ['Data management', 'Tracks where data came from and how it was processed', 'PROV-O'],
        ['IoT and buildings', 'Interprets sensor and equipment readings regardless of device type', 'SOSA/SSN, SAREF, BOT'],
      ] } },
      { myths: [
        { wrong: "A knowledge graph is the name of a particular product.", right: "It is a general term for an ontology together with the data that follows it. Any store can hold one." },
        { wrong: "Asking about data from several places means gathering it in one place.", right: "A federated query moves to another endpoint partway through. If both sides use the same IRIs, nothing has to be gathered." },
      ] },
      { key: 'A knowledge graph earns its keep when the blueprint (the ontology), the data and the queries are all present. The next lessons take three uses in turn: web pages, data integration and language models.' },
      { see: [{ slug: 'schema-org', note: 'The vocabulary used in web search.' }, { slug: 'go', note: 'The best-known ontology in the life sciences.' }, { slug: 'sosa', note: 'An ontology for sensor observations.' }] },
      { refs: [W3.sparql, W3.fed, W3.update, W3.dcat, W3.provo] },
    ],
  },
];

export const BASIC_REFS: Record<string, { title: string; url: string }[]> = {
  'what-is-an-ontology': [W3.primer, W3.owlPrimer],
  triples: [W3.primer, W3.concepts],
  'classes-and-properties': [{ title: 'RDF Schema 1.1', url: 'https://www.w3.org/TR/rdf-schema/' }, W3.provo],
  languages: [{ title: 'RDF Schema 1.1', url: 'https://www.w3.org/TR/rdf-schema/' }, W3.owlPrimer, W3.skos, W3.shacl],
  reasoning: [{ title: 'RDF 1.1 Semantics', url: 'https://www.w3.org/TR/rdf11-mt/' }, { title: 'SPARQL 1.1 Entailment Regimes', url: 'https://www.w3.org/TR/sparql11-entailment/' }],
  'query-and-reuse': [W3.sparql, W3.dcat],
};
