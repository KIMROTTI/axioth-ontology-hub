// 학습 코스에 나중에 더한 수업: 3부(묻기) 전체와 4부(설계와 품질)·5부(활용)의 뒤쪽 수업.
// W3C 명세가 있는 주제는 명세를 근거로 했고, 없는 주제(도구, Wikidata, 언어 모델)는 해당 프로젝트의 문서와 논문을 근거로 적었다.
import type { Lesson } from './learn';
import { W3 } from './learn-more';

const REF = {
  sparqlOverview: { title: 'SPARQL 1.1 Overview', url: 'https://www.w3.org/TR/sparql11-overview/' },
  negation: { title: 'SPARQL 1.1 Query Language: Negation', url: 'https://www.w3.org/TR/sparql11-query/#negation' },
  aggregates: { title: 'SPARQL 1.1 Query Language: Aggregates', url: 'https://www.w3.org/TR/sparql11-query/#aggregates' },
  paths: { title: 'SPARQL 1.1 Query Language: Property Paths', url: 'https://www.w3.org/TR/sparql11-query/#propertypaths' },
  construct: { title: 'SPARQL 1.1 Query Language: Query Forms', url: 'https://www.w3.org/TR/sparql11-query/#QueryForms' },
  rdfs: { title: 'RDF Schema 1.1', url: 'https://www.w3.org/TR/rdf-schema/' },
  dcterms: { title: 'DCMI Metadata Terms', url: 'https://www.dublincore.org/specifications/dublin-core/dcmi-terms/' },
  owlSyntax: { title: 'OWL 2 Structural Specification: Ontologies (ontology IRI and version IRI)', url: 'https://www.w3.org/TR/owl2-syntax/#Ontologies' },
  owlNew: { title: 'OWL 2 New Features and Rationale', url: 'https://www.w3.org/TR/owl2-new-features/' },
  vocabPub: { title: 'Best Practice Recipes for Publishing RDF Vocabularies', url: 'https://www.w3.org/TR/swbp-vocab-pub/' },
  oops: { title: 'OOPS! OntOlogy Pitfall Scanner (community tool)', url: 'https://oops.linkeddata.es/' },
  robot: { title: 'ROBOT: a tool for working with OWL ontologies (community tool)', url: 'https://robot.obolibrary.org/' },
  protege: { title: 'Protégé ontology editor (Stanford University)', url: 'https://protege.stanford.edu/' },
  rdfaPrimer: { title: 'RDFa 1.1 Primer', url: 'https://www.w3.org/TR/rdfa-primer/' },
  microdata: { title: 'HTML Standard: Microdata (WHATWG)', url: 'https://html.spec.whatwg.org/multipage/microdata.html' },
  schemaStart: { title: 'Getting started with schema.org', url: 'https://schema.org/docs/gs.html' },
  wdSparql: { title: 'Wikidata: SPARQL tutorial', url: 'https://www.wikidata.org/wiki/Wikidata:SPARQL_tutorial' },
  wdRdf: { title: 'Wikibase RDF Dump Format', url: 'https://www.mediawiki.org/wiki/Wikibase/Indexing/RDF_Dump_Format' },
  kgLlm: { title: 'Pan et al., Unifying Large Language Models and Knowledge Graphs: A Roadmap (2023)', url: 'https://arxiv.org/abs/2306.08302' },
  graphRag: { title: 'Edge et al., From Local to Global: A Graph RAG Approach to Query-Focused Summarization (2024)', url: 'https://arxiv.org/abs/2404.16130' },
};

const UNSAT = (ko: boolean) => `ex:Cat owl:disjointWith ex:Dog .

ex:CatDog rdfs:subClassOf ex:Cat , ex:Dog .   # ${ko ? '개체를 하나도 가질 수 없는 클래스' : 'a class that can never have a member'}
ex:nabi a ex:CatDog .                         # ${ko ? '이 줄에서 온톨로지 전체가 모순이 된다' : 'this line makes the whole ontology inconsistent'}`;

const HEADER = (ko: boolean) => `<https://example.org/pets> a owl:Ontology ;
  dcterms:title "${ko ? '반려동물 온톨로지' : 'Pet Ontology'}"@${ko ? 'ko' : 'en'} ;
  dcterms:description "${ko ? '반려동물과 보호자, 보호소를 기술한다.' : 'Describes pets, their keepers and shelters.'}"@${ko ? 'ko' : 'en'} ;
  dcterms:license <https://creativecommons.org/licenses/by/4.0/> ;
  dcterms:modified "2026-03-02"^^xsd:date ;
  owl:versionIRI <https://example.org/pets/1.2.0> ;   # ${ko ? '이 판만 가리키는 주소' : 'the address of this release only'}
  owl:versionInfo "1.2.0" ;
  vann:preferredNamespacePrefix "pet" .`;

const ROBOT = (ko: boolean) => `# ${ko ? '추론기를 돌려 모순과 빈 클래스가 없는지 확인한다' : 'run a reasoner and check for inconsistency and empty classes'}
robot reason --reasoner ELK --input pets.ttl --output pets-reasoned.ttl

# ${ko ? '흔한 실수를 점검해 보고서를 만든다' : 'check for common mistakes and write a report'}
robot report --input pets.ttl --output report.tsv

# ${ko ? '"있으면 안 되는 것"을 찾는 질의를 돌린다. 한 줄이라도 나오면 실패한다' : 'run queries that look for things that must not exist; any result is a failure'}
robot verify --input pets.ttl --queries no-label.rq`;

const DEPRECATE = (ko: boolean) => `ex:Kitten owl:deprecated true ;                  # ${ko ? '지우지 않고 폐기 표시만 한다' : 'not deleted, only marked'}
  dcterms:isReplacedBy ex:YoungCat ;
  rdfs:comment "${ko ? '1.2.0에서 폐기. ex:YoungCat 을 쓴다.' : 'Deprecated in 1.2.0. Use ex:YoungCat.'}"@${ko ? 'ko' : 'en'} .`;

const PAGE = (ko: boolean) => `<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@type": "Event",
  "name": "${ko ? '고양이 입양 행사' : 'Cat adoption day'}",
  "startDate": "2026-05-09T10:00",
  "location": { "@type": "Place", "name": "${ko ? '서울숲' : 'Seoul Forest'}" },
  "organizer": { "@id": "https://shelter.example.org/#org" }
}
</script>`;

const PAGE_TTL = (ko: boolean) => `@prefix schema: <https://schema.org/> .

[] a schema:Event ;                                   # ${ko ? '"@id"가 없으므로 빈 노드' : 'no "@id", so a blank node'}
   schema:name "${ko ? '고양이 입양 행사' : 'Cat adoption day'}" ;
   schema:startDate "2026-05-09T10:00" ;
   schema:location [ a schema:Place ; schema:name "${ko ? '서울숲' : 'Seoul Forest'}" ] ;
   schema:organizer <https://shelter.example.org/#org> .`;

const UNA = (ko: boolean) => `ex:birthMother a owl:FunctionalProperty .   # ${ko ? '낳아 준 어미는 하나뿐이다' : 'there is only one birth mother'}
ex:nabi ex:birthMother ex:mimi , ex:cat42 .

# ${ko ? '오류가 아니다. 추론기는 ex:mimi owl:sameAs ex:cat42 라고 결론짓는다.' : 'Not an error. A reasoner concludes ex:mimi owl:sameAs ex:cat42.'}

ex:mimi owl:differentFrom ex:cat42 .        # ${ko ? '이 줄이 있어야 비로소 모순이 된다' : 'only this line turns it into a contradiction'}`;

const WIKIDATA = (ko: boolean) => `# ${ko ? 'Wikidata 질의 서비스(query.wikidata.org)에서 실행한다' : 'Run on the Wikidata Query Service (query.wikidata.org)'}
SELECT ?cat ?catLabel WHERE {
  ?cat wdt:P31 wd:Q146 .        # ${ko ? 'P31 = "~의 한 예이다", Q146 = 집고양이' : 'P31 = "instance of", Q146 = house cat'}
  SERVICE wikibase:label { bd:serviceParam wikibase:language "${ko ? 'ko,en' : 'en'}" . }
}`;

const TEXT2SPARQL = (ko: boolean) => `# ${ko ? '질문: "민지가 키우는 동물은 몇 마리인가?"' : 'Question: "How many animals does Minji keep?"'}
# ${ko ? '모델에게 함께 준 것: ex:Person, ex:Animal, ex:keeps (사람이 동물을 키운다)' : 'Given to the model: ex:Person, ex:Animal, ex:keeps (a person keeps an animal)'}
PREFIX ex: <https://example.org/>

SELECT (COUNT(?pet) AS ?n) WHERE {
  ex:minji ex:keeps ?pet .
}`;

export const EXTRA_KO: Lesson[] = [
  {
    slug: 'sparql-patterns', part: 'query',
    title: 'SPARQL 한 걸음 더: 없어도 되는 것, 걸러 내기, 합치기',
    summary: 'OPTIONAL, FILTER, UNION, 정렬로 원하는 줄만 꺼내고, "없는 것"을 물을 때의 함정을 본다.',
    blocks: [
      { p: '1부에서는 트리플 모양의 패턴만으로 물었습니다. 실제 데이터는 빈칸이 많고, 질문에는 조건이 붙습니다. 이 수업의 데이터에는 반려동물이 셋 있는데, 그중 `ex:kong`에게는 레이블(`rdfs:label`)가 없습니다. 이 빈칸 하나가 수업 내내 결과를 바꿉니다.' },
      { step: 0 },
      { h: '없어도 되는 것은 OPTIONAL' },
      { p: '패턴에 적은 줄은 모두 "반드시 있어야 한다"는 뜻입니다. 한 줄이라도 맞지 않으면 그 대상은 결과에서 통째로 빠집니다. `OPTIONAL { }` 안에 적은 줄은 있으면 채우고 없으면 빈칸으로 둡니다. SQL을 써 본 분이라면 LEFT JOIN과 같은 역할이라고 보면 됩니다.' },
      { step: 1 },
      { h: 'FILTER로 값을 걸러 낸다' },
      { p: '패턴은 그래프의 모양을 맞추고, `FILTER`는 그렇게 찾은 값을 비교합니다. 조건이 참인 줄만 남습니다.' },
      { table: { head: ['쓰는 법', '남는 것'], rows: [
        ['`FILTER (?age >= 3)`', '나이가 3 이상인 줄'],
        ['`FILTER (LANG(?name) = "ko")`', '이름이 한국어로 적힌 줄'],
        ['`FILTER (CONTAINS(STR(?name), "나"))`', '이름에 "나"가 들어간 줄'],
        ['`FILTER (?a != ?b)`', '두 변수가 서로 다른 대상인 줄'],
        ['`FILTER (BOUND(?name))`', '`?name`에 값이 채워진 줄'],
      ] } },
      { step: 2 },
      { h: '둘 중 하나면 되는 것은 UNION' },
      { p: '패턴을 나란히 적으면 "그리고"입니다. "또는"이 필요하면 중괄호 묶음 둘을 `UNION`으로 잇습니다. 양쪽에서 찾은 줄이 한 결과로 합쳐집니다.' },
      { step: 3 },
      { h: '"없는 것"을 묻기' },
      { p: '레이블이 없는 동물을 찾고 싶다면 `FILTER NOT EXISTS { }`를 씁니다. 중괄호 안의 모양이 그래프에서 찾아지지 않는 줄만 남습니다.' },
      { step: 4 },
      { p: '이 결과를 읽을 때 조심할 점이 있습니다. 답은 "콩이는 이름이 없다"가 아니라 "이 그래프에는 콩이의 이름이 적혀 있지 않다"입니다. 온톨로지는 열린 세계 가정을 따르지만, SPARQL은 지금 주어진 그래프만 보고 답합니다. 다른 곳의 데이터를 합치면 답이 달라질 수 있습니다.' },
      { h: '순서와 개수' },
      { p: '그래프에는 순서가 없으므로 결과의 줄 순서도 정해져 있지 않습니다. 순서가 필요하면 `ORDER BY`를 적고, 앞에서 몇 줄만 받으려면 `LIMIT`을 붙입니다. 같은 줄이 여러 번 나올 때는 `SELECT DISTINCT`로 한 번만 남깁니다.' },
      { step: 5 },
      { myths: [
        { wrong: 'OPTIONAL로 받은 값에 대한 조건은 어디에 적어도 결과가 같다.', right: '`FILTER (LANG(?name) = "ko")`를 OPTIONAL 밖에 적으면, 이름이 비어 있는 `ex:kong`의 줄은 비교할 값이 없어 함께 빠집니다. 빈칸을 남기려면 조건을 OPTIONAL의 중괄호 안에 적습니다.' },
        { wrong: 'NOT EXISTS로 찾은 것은 실제로 없는 것이다.', right: '질의한 그래프에 적혀 있지 않다는 뜻입니다. 없다는 사실을 확정하려면 데이터가 빠짐없이 모였다는 보장이 따로 있어야 합니다.' },
        { wrong: '결과는 파일에 적은 순서대로 나온다.', right: '`ORDER BY`가 없으면 순서는 저장소 마음대로이고, 같은 질의도 실행할 때마다 달라질 수 있습니다.' },
      ] },
      { key: '패턴은 "있어야 하는 모양", OPTIONAL은 "있으면 채우는 모양", FILTER는 "값의 조건", NOT EXISTS는 "이 그래프에 없는 모양"입니다.' },
      { refs: [W3.sparql, REF.sparqlOverview, REF.negation] },
    ],
  },
  {
    slug: 'sparql-aggregates-paths', part: 'query',
    title: '세고, 따라가고, 새로 만들기: 집계, 속성 경로, CONSTRUCT',
    summary: '몇 개인지 세고, 화살표를 여러 번 따라가고, 답을 표가 아닌 그래프로 받는다.',
    blocks: [
      { p: '앞 수업의 질의는 맞는 줄을 찾아 그대로 보여 주었습니다. 이번에는 찾은 줄을 묶어서 세고, 화살표 여러 개를 한 번에 따라가고, 결과를 새 트리플로 만들어 봅니다.' },
      { h: '세기: COUNT와 GROUP BY' },
      { p: '`COUNT`는 찾은 줄을 셉니다. 이렇게 여러 줄을 값 하나로 요약하는 함수를 집계 함수라고 합니다. 계산한 값에는 `AS`로 변수 이름을 붙여야 결과에 나옵니다.' },
      { step: 0 },
      { p: '사람별로 세려면 `GROUP BY`로 줄을 묶습니다. 같은 사람의 줄이 한 묶음이 되고, 집계 함수는 묶음마다 한 번씩 계산됩니다.' },
      { step: 1 },
      { p: '묶음에 조건을 걸 때는 `FILTER`가 아니라 `HAVING`을 씁니다. FILTER는 묶기 전의 줄에, HAVING은 묶은 뒤의 결과에 적용됩니다.' },
      { step: 2 },
      { table: { head: ['함수', '하는 일'], rows: [
        ['`COUNT(?x)`, `COUNT(*)`', '값이 있는 것의 개수, 줄의 개수'],
        ['`COUNT(DISTINCT ?x)`', '서로 다른 값의 개수'],
        ['`SUM`, `AVG`', '합계, 평균'],
        ['`MIN`, `MAX`', '가장 작은 값, 가장 큰 값'],
        ['`GROUP_CONCAT`', '묶음 안의 값을 한 문자열로 이어 붙인다'],
        ['`SAMPLE`', '묶음에서 아무 값이나 하나'],
      ] } },
      { h: '화살표를 이어서 따라가기: 속성 경로' },
      { p: '"민지가 키우는 동물의 종류"를 물으려면 화살표 두 개를 지나야 합니다. 중간 변수를 두어 두 줄로 적어도 되지만, 서술어 자리에 경로를 적으면 한 줄로 끝납니다.' },
      { table: { head: ['표기', '뜻', '예'], rows: [
        ['`p/q`', 'p를 따라간 뒤 q를 따라간다', '`ex:keeps/a`'],
        ['`p|q`', 'p 또는 q', '`rdfs:label|skos:prefLabel`'],
        ['`^p`', 'p를 거꾸로 따라간다', '`^ex:keeps` (누가 키우는가)'],
        ['`p*`', 'p를 0번 이상 따라간다', '`rdfs:subClassOf*`'],
        ['`p+`', 'p를 1번 이상 따라간다', '`ex:partOf+`'],
        ['`p?`', 'p를 0번 또는 1번 따라간다', '`rdfs:subClassOf?`'],
      ] } },
      { step: 3 },
      { step: 4 },
      { p: '`a/rdfs:subClassOf*`는 실무에서 가장 자주 보는 경로입니다. 추론을 켜지 않은 저장소에서도 "동물의 모든 하위 종류에 속한 것"을 찾아 줍니다. 다만 새 사실을 만들어 두는 것이 아니라 이 질의 안에서만 화살표를 따라간다는 점이 추론과 다릅니다.' },
      { h: '답을 그래프로 받기: CONSTRUCT' },
      { p: '`SELECT`의 답은 표입니다. `CONSTRUCT`는 찾은 줄마다 틀에 값을 채워 새 트리플을 만들고, 그 묶음을 그래프로 돌려줍니다. 한 어휘로 적힌 데이터를 다른 어휘로 옮기거나, 큰 그래프에서 필요한 부분만 떠낼 때 씁니다.' },
      { step: 5 },
      { h: '네 가지 질의 형태' },
      { table: { head: ['형태', '답', '쓰는 곳'], rows: [
        ['`SELECT`', '변수와 값의 표', '대부분의 조회'],
        ['`ASK`', '참 또는 거짓', '조건이 성립하는지 확인, 테스트'],
        ['`CONSTRUCT`', '새로 만든 그래프', '변환, 부분 그래프 추출'],
        ['`DESCRIBE`', '대상에 대한 설명 그래프', '무엇을 돌려줄지는 저장소가 정한다'],
      ] } },
      { step: 6 },
      { myths: [
        { wrong: '속성 경로의 `*`는 추론과 같다.', right: '경로는 이 질의가 답을 찾는 동안만 화살표를 따라갑니다. 추론은 새 트리플을 만들어서 다른 질의와 규칙도 그것을 보게 합니다.' },
        { wrong: '`COUNT(?x)`는 줄 수를 센다.', right: '`?x`에 값이 있는 줄만 셉니다. OPTIONAL 때문에 비어 있는 줄은 빠집니다. 줄 수는 `COUNT(*)`로 셉니다.' },
        { wrong: 'GROUP BY를 써도 SELECT에는 아무 변수나 적을 수 있다.', right: 'GROUP BY에 적은 변수와 집계 함수의 결과만 적을 수 있습니다. 한 묶음에 값이 여러 개인 변수는 어느 것을 보여 줄지 정할 수 없기 때문입니다.' },
      ] },
      { key: '집계는 줄을 묶어 요약하고, 경로는 화살표 여러 개를 한 줄로 따라가고, CONSTRUCT는 답을 다시 그래프로 만듭니다.' },
      { refs: [REF.aggregates, REF.paths, REF.construct, REF.sparqlOverview] },
    ],
  },
  {
    slug: 'naming-and-docs', part: 'design',
    title: '이름과 설명 붙이기: 레이블, 정의, 온톨로지 머리말',
    summary: '사람이 읽을 이름과 정의를 달고, 온톨로지 자체의 제목·버전·라이선스를 적는다.',
    blocks: [
      { p: '클래스와 속성을 잘 나누어 두어도, `ex:C0042`라는 IRI만 보고는 그것이 무엇인지 알 수 없습니다. 이름과 정의는 추론에는 쓰이지 않지만, 남이 이 온톨로지를 가져다 쓸지는 대개 여기서 갈립니다. 이 사이트의 온톨로지 화면에 보이는 이름과 설명도 모두 정의 파일에 적힌 이 정보를 읽은 것입니다.' },
      { h: '레이블과 정의를 다는 속성' },
      { table: { head: ['속성', '쓰임'], rows: [
        ['`rdfs:label`', '화면에 보여 줄 이름'],
        ['`rdfs:comment`', '사람이 읽을 설명'],
        ['`skos:prefLabel`, `skos:altLabel`', '대표 이름과, 찾을 때 쓰는 다른 이름'],
        ['`skos:definition`', '뜻을 한정하는 정의'],
        ['`skos:scopeNote`, `skos:example`', '어디까지 포함하는지, 쓰는 예'],
        ['`rdfs:seeAlso`, `rdfs:isDefinedBy`', '더 읽을 곳, 이 용어를 정의한 온톨로지'],
        ['`owl:deprecated`', '더는 쓰지 않는 용어라는 표시'],
      ] } },
      { step: 0 },
      { step: 1 },
      { step: 2 },
      { p: 'OWL은 이런 속성을 주석 속성이라고 부릅니다. 추론기는 주석 속성을 읽지 않으므로, 여기에 무엇을 적든 추론 결과는 달라지지 않습니다.' },
      { h: '언어 태그' },
      { p: '`"고양이"@ko`, `"Cat"@en`처럼 문자열 뒤에 언어를 붙입니다. 화면은 사용자의 언어에 맞는 이름을 고르고, 없으면 다른 언어로 대체합니다. 태그가 없는 `"Cat"`과 태그가 있는 `"Cat"@en`은 서로 다른 값이므로 한 온톨로지 안에서는 방식을 통일합니다.' },
      { step: 3 },
      { h: '좋은 정의를 쓰는 법' },
      { ul: [
        '"A는 이러이러한 B이다"의 꼴로 적습니다. 상위 개념을 밝히고, 형제 개념과 구별되는 점을 적습니다.',
        '이름을 되풀이하지 않습니다. "고양이 주인: 고양이의 주인"은 정의가 아닙니다.',
        '무엇을 포함하고 무엇을 빼는지는 정의에 섞지 말고 범위 주석으로 따로 적습니다.',
        '출처가 있으면 함께 적습니다. 표준이나 사전에서 가져온 정의는 근거가 됩니다.',
      ] },
      { h: 'IRI의 이름 짓기' },
      { table: { head: ['방식', '예', '장단점'], rows: [
        ['읽을 수 있는 이름', '`ex:Cat`, `schema:Person`', '쓰기 편하다. 이름을 고치고 싶어지면 IRI가 바뀌므로 곤란하다'],
        ['뜻 없는 번호', '`GO_0008150` (Gene Ontology), `Q146` (Wikidata)', '레이블만 고치면 된다. 용어가 많고 여러 언어를 쓰는 체계에 맞는다'],
      ] } },
      { p: '읽을 수 있는 이름을 쓸 때는 클래스를 대문자로 시작하고(`ex:CatOwner`) 속성을 소문자로 시작하는(`ex:keptBy`) 관례를 따르는 경우가 많습니다.' },
      { h: '온톨로지 머리말' },
      { p: '용어뿐 아니라 온톨로지 자체도 설명이 필요합니다. 온톨로지의 IRI를 주어로 삼아 제목, 설명, 라이선스, 버전을 적습니다.' },
      { code: HEADER(true) },
      { p: '`dcterms:`와 `vann:`은 제목, 라이선스, 권장 접두어 같은 머리말 항목을 제공하는 공개 어휘의 접두어입니다. 이 사이트의 수집기는 이 머리말에서 제목, 설명, 라이선스, 버전, 수정일을 읽습니다. 머리말이 비어 있는 온톨로지는 목록에서 해당 칸이 비어 보입니다.' },
      { myths: [
        { wrong: '레이블을 잘 지으면 프로그램이 뜻을 이해한다.', right: '프로그램에게 레이블은 문자열일 뿐입니다. 뜻은 클래스 계층과 속성의 선언에서 나오고, 레이블은 사람을 위한 것입니다.' },
        { wrong: '레이블이 같으면 같은 개념이다.', right: '무엇이 같은지는 IRI가 정합니다. 서로 다른 온톨로지의 "Event"는 이름만 같고 범위가 다른 경우가 많습니다.' },
        { wrong: '정의, 예시, 변경 이력을 `rdfs:comment` 하나에 모아 적으면 된다.', right: '나누어 적어야 도구가 정의만 골라 보여 줄 수 있습니다. 정의는 `skos:definition`, 범위는 `skos:scopeNote`에 적습니다.' },
      ] },
      { key: '이름과 정의는 추론이 아니라 재사용을 위한 것입니다. 용어마다 레이블과 정의를, 온톨로지에는 제목·라이선스·버전을 적습니다.' },
      { see: [
        { slug: 'skos', note: '대표 이름, 다른 이름, 정의를 다는 속성을 제공합니다.' },
        { slug: 'dcterms', note: '제목, 설명, 라이선스, 수정일처럼 머리말에 쓰는 속성.' },
        { slug: 'vann', note: '권장 접두어와 네임스페이스를 적는 어휘.' },
      ] },
      { refs: [REF.rdfs, W3.skos, W3.owlPrimer, REF.dcterms, W3.cool] },
    ],
  },
  {
    slug: 'quality-checks', part: 'design',
    title: '품질 점검하기: 흔한 실수와 자동 검사',
    summary: '모순과 빈 클래스를 추론기로 찾고, 역량 질문을 테스트로 돌리고, 흔한 설계 실수를 목록으로 점검한다.',
    blocks: [
      { p: '온톨로지도 소프트웨어처럼 틀립니다. 다만 실행하다 멈추는 일이 없어서, 틀린 채로 오래 쓰이기 쉽습니다. 점검은 세 층으로 나누어 합니다. 논리가 맞는가, 답하려던 질문에 답하는가, 남들이 쓰기 좋게 관례를 지켰는가.' },
      { h: '1. 논리: 추론기에게 묻는다' },
      { table: { head: ['문제', '뜻', '예'], rows: [
        ['모순', '적힌 것이 모두 참일 수는 없다', '나비가 고양이이면서 개인데, 둘은 서로소로 선언되어 있다'],
        ['충족 불가능 클래스', '개체를 하나도 가질 수 없는 클래스', '서로소인 두 클래스 모두의 하위 클래스'],
        ['의도하지 않은 추론', '모순은 아니지만 원하지 않은 결론', '정의역 때문에 서울이 사람으로 분류된다'],
      ] } },
      { code: UNSAT(true) },
      { p: '충족 불가능한 클래스만 있을 때는 아직 모순이 아닙니다. 그 클래스에 개체가 하나 적히는 순간 온톨로지 전체가 모순이 됩니다. 모순된 온톨로지에서는 어떤 결론이든 따라 나오므로 추론 결과를 믿을 수 없게 됩니다. 추론기는 이 두 가지를 찾아 주지만, 마지막 줄의 "의도하지 않은 추론"은 사람이 결과를 읽어 보아야 알 수 있습니다.' },
      { h: '2. 요구: 역량 질문을 테스트로 쓴다' },
      { p: '설계 수업에서 가장 먼저 적었던 질문을 SPARQL 파일로 남겨 두고, 온톨로지를 고칠 때마다 다시 돌립니다. `ASK`로 적으면 답이 참 또는 거짓이어서 그대로 통과와 실패가 됩니다.' },
      { step: 0 },
      { step: 1 },
      { p: '같은 방법으로 "있으면 안 되는 것"도 찾습니다. 결과가 한 줄이라도 나오면 고칠 곳이 있다는 뜻입니다.' },
      { step: 2 },
      { h: '3. 관례: 흔한 실수 목록' },
      { table: { head: ['실수', '왜 문제인가', '고치는 법'], rows: [
        ['레이블이나 정의가 없는 용어', '쓰는 사람이 뜻을 추측한다', '모든 용어에 레이블과 정의를 단다'],
        ['부분을 하위 클래스로 적는다', '"바퀴는 자동차의 하위 클래스"면 모든 바퀴가 자동차가 된다', '`ex:partOf` 같은 속성으로 잇는다'],
        ['개체를 클래스로 적는다', '"서울"은 여러 개가 있을 수 없다', '"이것의 예가 여러 개 있는가"를 묻는다'],
        ['정의역과 치역을 좁게 잡는다', '검사가 아니라 추론이어서 엉뚱한 분류가 생긴다', '넓게 잡거나 비워 두고, 검사는 SHACL로 한다'],
        ['계층이 돌아온다', 'A가 B의 하위이고 B가 A의 하위이면 둘은 같은 클래스가 된다', '의도한 것이면 `owl:equivalentClass`로 적는다'],
        ['서로소를 선언하지 않는다', '잘못 분류된 데이터가 있어도 모순이 드러나지 않는다', '겹칠 수 없는 형제 클래스에 서로소를 단다'],
        ['이미 있는 용어를 새로 만든다', '같은 뜻의 IRI가 늘어 데이터가 합쳐지지 않는다', '먼저 찾아보고 재사용한다'],
      ] } },
      { p: '이런 목록을 자동으로 점검해 주는 도구가 있습니다. OOPS!는 웹에서 온톨로지를 올리면 흔한 실수를 찾아 주고, 생명과학 온톨로지에서 널리 쓰는 ROBOT에도 같은 성격의 보고 기능이 있습니다.' },
      { h: '데이터의 품질은 따로 본다' },
      { p: '여기까지는 설계도 자체의 점검입니다. 그 설계도를 따르는 데이터가 필수 값을 갖추었는지, 값의 종류가 맞는지는 SHACL 수업에서 본 형태 검사로 확인합니다. 설계도가 옳아도 데이터는 틀릴 수 있고, 그 반대도 마찬가지입니다.' },
      { myths: [
        { wrong: '추론기가 오류 없이 끝났으니 온톨로지가 맞다.', right: '서로 충돌하는 선언이 없다는 뜻일 뿐입니다. 현실과 맞는지, 필요한 질문에 답하는지는 역량 질문과 사람의 검토로 확인합니다.' },
        { wrong: '모순은 데이터가 잘못 들어갔을 때만 생긴다.', right: '클래스 정의끼리 충돌해도 생깁니다. 충족 불가능 클래스는 데이터가 한 줄도 없을 때 이미 찾을 수 있습니다.' },
        { wrong: '서로소 선언은 굳이 필요 없다.', right: '서로소가 없으면 추론기가 잡아낼 충돌 자체가 없습니다. 고양이이면서 개인 데이터가 조용히 통과합니다.' },
      ] },
      { key: '추론기는 논리를, 역량 질문은 요구를, 실수 목록은 관례를 봅니다. 셋을 온톨로지를 고칠 때마다 함께 돌립니다.' },
      { refs: [W3.owlPrimer, W3.sparql, W3.shacl, REF.oops, REF.robot] },
    ],
  },
  {
    slug: 'tools-and-workflow', part: 'design',
    title: '도구와 작업 흐름: 편집, 추론, 버전, 배포',
    summary: '편집기와 추론기로 만들고, 파일을 코드처럼 관리하고, 버전을 붙여 오래 쓰이게 내보낸다.',
    blocks: [
      { p: '지금까지는 Turtle을 손으로 적었습니다. 용어가 수백 개로 늘고 여러 사람이 함께 고치기 시작하면 도구와 절차가 필요합니다. 특정 제품보다 한 바퀴가 어떻게 도는지를 먼저 봅니다.' },
      { h: '한 바퀴의 흐름' },
      { table: { head: ['단계', '하는 일', '흔히 쓰는 것'], rows: [
        ['편집', '클래스, 속성, 정의를 적는다', 'Protégé, 텍스트 편집기, 표로 적어 변환하는 템플릿'],
        ['추론', '모순과 빈 클래스를 확인하고 계층을 계산한다', 'HermiT, ELK 같은 추론기'],
        ['검사', '흔한 실수와 역량 질문을 점검한다', 'ROBOT, SPARQL, SHACL'],
        ['변환과 병합', '형식을 바꾸고 가져온 온톨로지를 합친다', 'ROBOT, Apache Jena, RDFLib'],
        ['배포', '버전을 붙여 공개하고 읽을 문서를 만든다', '영구 IRI, 문서 생성기'],
      ] } },
      { p: 'Protégé는 스탠퍼드 대학이 만든 무료 편집기로, 클래스 계층을 트리로 고치고 그 안에서 추론기를 돌릴 수 있습니다. 편집기가 저장하는 것도 결국 지금까지 본 것과 같은 RDF 파일입니다.' },
      { h: '파일은 코드처럼 관리한다' },
      { p: '정의 파일은 텍스트이므로 Git 같은 버전 관리 도구로 변경 이력을 남기고, 고칠 때마다 검사가 자동으로 돌게 합니다. 아래는 ROBOT으로 앞 수업의 세 가지 점검을 명령줄에서 돌리는 예입니다.' },
      { code: ROBOT(true) },
      { p: '한 가지 주의할 점이 있습니다. 같은 그래프라도 도구가 줄 순서를 바꿔 저장하면 변경 내역이 크게 보입니다. 저장 형식과 정렬 방식을 하나로 정해 두면 실제로 바뀐 줄만 보입니다.' },
      { h: '큰 온톨로지를 통째로 가져오지 않는다' },
      { p: '`owl:imports`는 상대 온톨로지를 전부 포함합니다. 용어 몇 개만 필요하면 IRI만 빌려 쓰거나, 필요한 용어와 그 상위 계층만 잘라 낸 모듈을 만들어 가져옵니다. 수십만 클래스짜리 온톨로지를 통째로 가져오면 추론과 편집이 모두 느려집니다.' },
      { h: '버전을 붙인다' },
      { table: { head: ['속성', '뜻'], rows: [
        ['온톨로지 IRI', '언제나 최신판을 가리키는 주소'],
        ['`owl:versionIRI`', '이 판만 가리키는 주소. 날짜나 번호를 넣는다'],
        ['`owl:versionInfo`', '사람이 읽는 판 번호'],
        ['`owl:priorVersion`', '바로 앞 판'],
        ['`owl:deprecated`', '용어를 지우지 않고 폐기되었다고 표시'],
      ] } },
      { p: '공개한 용어의 IRI는 지우지 않고, 뜻도 바꾸지 않습니다. 이미 그 IRI로 적힌 데이터가 세상에 있기 때문입니다. 뜻이 달라져야 한다면 새 IRI를 만들고, 옛 용어에는 폐기 표시와 대신 쓸 용어를 적습니다.' },
      { code: DEPRECATE(true) },
      { h: '배포한다' },
      { ul: [
        'w3id.org 같은 영구 식별자 뒤에 실제 파일을 둡니다. 서버를 옮겨도 IRI는 그대로입니다.',
        '같은 주소에서 사람에게는 읽을 문서를, 프로그램에는 Turtle을 내줍니다(내용 협상).',
        '라이선스를 머리말에 적습니다. 라이선스가 없으면 재사용해도 되는지 알 수 없습니다.',
        'Linked Open Vocabularies, OBO Foundry 같은 레지스트리에 등록합니다. 이 사이트가 온톨로지를 모아 오는 곳들입니다.',
      ] },
      { myths: [
        { wrong: '온톨로지는 전용 편집기로만 만들 수 있다.', right: '온톨로지는 텍스트 파일입니다. 작은 어휘는 편집기 없이 Turtle로 직접 적는 경우가 많습니다.' },
        { wrong: '잘못 만든 용어는 지우면 된다.', right: '지우면 그 IRI를 쓴 데이터가 뜻을 잃습니다. 폐기 표시를 하고 대신 쓸 용어를 알려 줍니다.' },
        { wrong: '새 판을 내면 용어의 IRI도 새 판 번호로 바뀐다.', right: '바뀌는 것은 버전 IRI뿐입니다. 용어의 IRI는 판이 올라가도 그대로여야 기존 데이터가 계속 통합니다.' },
      ] },
      { key: '편집, 추론, 검사, 배포를 한 바퀴로 묶고, 공개한 IRI는 지우지도 뜻을 바꾸지도 않습니다.' },
      { see: [
        { slug: 'go', note: '날짜가 들어간 버전 IRI로 정기적으로 배포하는 예.' },
        { slug: 'omo', note: '폐기, 대체 용어 같은 관리용 주석 속성을 모은 OBO 메타데이터 온톨로지.' },
        { slug: 'dcterms', note: '`dcterms:isReplacedBy`처럼 판과 대체 관계를 적는 속성.' },
      ] },
      { refs: [REF.owlSyntax, REF.vocabPub, W3.cool, REF.protege, REF.robot] },
    ],
  },
  {
    slug: 'json-ld-and-web', part: 'apply',
    title: '웹 페이지에 넣기: JSON-LD와 schema.org',
    summary: '페이지 안에 구조화 데이터를 넣어 검색엔진과 프로그램이 내용을 읽게 한다.',
    blocks: [
      { p: '온톨로지가 가장 널리 쓰이는 곳은 뜻밖에도 평범한 웹 페이지입니다. 검색 결과에 행사 날짜나 상품의 별점이 함께 보이는 것은, 그 페이지 안에 사람 눈에는 보이지 않는 작은 그래프가 들어 있기 때문입니다. 이것을 구조화 데이터라고 부릅니다.' },
      { h: '페이지 안의 작은 그래프' },
      { code: PAGE(true) },
      { p: '브라우저는 이 블록을 화면에 그리지 않습니다. 검색엔진이나 다른 프로그램이 페이지를 읽을 때 이 부분을 데이터로 받아 갑니다.' },
      { h: '@context가 하는 일' },
      { table: { head: ['키', '뜻'], rows: [
        ['`@context`', '짧은 키를 IRI로 바꿔 주는 사전. 여기서는 `name`이 `https://schema.org/name`이 된다'],
        ['`@type`', '이 대상의 클래스. Turtle의 `a`와 같다'],
        ['`@id`', '이 대상의 IRI. 적지 않으면 빈 노드가 된다'],
        ['중첩된 객체', '또 하나의 점과, 거기로 가는 화살표'],
      ] } },
      { p: '형식 수업에서 본 것처럼 형식은 포장입니다. 위 JSON을 읽으면 아래 Turtle과 똑같은 트리플이 됩니다.' },
      { code: PAGE_TTL(true) },
      { p: '쓰는 쪽은 익숙한 JSON을 적고, 읽는 쪽은 그래프로 받습니다. `@context`만 바꾸면 같은 JSON 구조를 다른 어휘에 맞출 수 있고, 한 문서에 여러 어휘를 섞어 쓸 수도 있습니다.' },
      { h: '페이지에 넣는 세 가지 방법' },
      { table: { head: ['방식', '어떻게 적나', '특징'], rows: [
        ['JSON-LD', '`script` 블록 하나에 모아 적는다', 'HTML과 분리되어 관리하기 쉽다. 주요 검색엔진이 권장한다'],
        ['RDFa', 'HTML 태그에 `property`, `typeof` 속성을 붙인다', '화면에 보이는 글과 데이터가 한곳에 있다'],
        ['Microdata', 'HTML 태그에 `itemscope`, `itemprop`을 붙인다', 'HTML 표준에 정의된 방식'],
      ] } },
      { h: 'schema.org는 어떤 어휘인가' },
      { p: 'schema.org는 2011년에 검색엔진 회사들이 함께 시작한 어휘로, 행사, 상품, 사람, 기관, 글 같은 웹의 흔한 대상을 다룹니다. 엄격한 추론보다 많은 사람이 쉽게 쓰는 쪽을 택했습니다. 그래서 정의역과 치역 대신 "이 속성은 보통 이런 종류에 쓴다"는 뜻의 `schema:domainIncludes`, `schema:rangeIncludes`를 씁니다. 여기서는 종류가 추론되지 않습니다.' },
      { h: '이 사이트도 쓴다' },
      { p: '지금 읽고 있는 이 페이지의 원본에도 JSON-LD가 들어 있습니다. 이 수업은 `LearningResource`로, 온톨로지 상세 화면은 `DefinedTermSet`으로 표시되어 있습니다. 브라우저에서 페이지 원본을 열어 `application/ld+json`을 찾아보세요.' },
      { myths: [
        { wrong: 'JSON-LD는 JSON이므로 RDF와는 별개다.', right: 'JSON-LD는 RDF를 적는 형식 가운데 하나입니다. Turtle로 바꾸어도 트리플은 같습니다.' },
        { wrong: '구조화 데이터를 넣으면 검색 순위가 오른다.', right: '순위가 아니라 검색엔진이 내용을 이해하고 보여 주는 방식에 쓰입니다. 넣었다고 해서 결과에 반드시 표시되는 것도 아닙니다.' },
        { wrong: '페이지에는 schema.org 용어만 쓸 수 있다.', right: '`@context`에 다른 어휘를 더하면 함께 쓸 수 있습니다. 데이터 포털은 DCAT을, 연구 데이터는 분야 온톨로지를 섞어 씁니다.' },
      ] },
      { key: 'JSON-LD는 JSON 모양으로 적은 RDF입니다. `@context`가 키를 IRI로 바꾸고, schema.org가 그 IRI의 뜻을 정합니다.' },
      { see: [
        { slug: 'schema-org', note: '웹 페이지 구조화 데이터의 사실상 표준 어휘.' },
        { slug: 'dcat', note: '데이터 포털이 데이터셋을 기술할 때 JSON-LD로 자주 내보내는 어휘.' },
      ] },
      { refs: [W3.jsonld, REF.rdfaPrimer, REF.microdata, REF.schemaStart] },
    ],
  },
  {
    slug: 'identity-and-integration', part: 'apply',
    title: '같은 것을 찾아 합치기: 식별, 통합, Wikidata',
    summary: '이름이 달라도 같은 대상일 수 있다. 여러 출처의 데이터를 같은 것끼리 잇는 방법과 주의점.',
    blocks: [
      { p: '첫 수업의 두 병원으로 돌아갑니다. 온톨로지로 "진단명"과 "상병"이 같은 뜻임을 맞추었다고 합시다. 그래도 병원 A의 `patient1`과 병원 B의 `patient7`이 같은 사람인지는 여전히 모릅니다. 용어를 맞추는 일과 대상을 맞추는 일은 따로 풀어야 합니다.' },
      { h: '이름이 다르다고 다른 것은 아니다' },
      { p: '데이터베이스에서는 키가 다르면 다른 행입니다. RDF와 OWL은 그렇게 보지 않습니다. IRI가 달라도 같은 대상일 수 있다고 열어 두며, 이것을 "고유 이름 가정을 하지 않는다"고 말합니다. 여러 곳에서 각자 이름을 붙이는 웹에서는 이쪽이 자연스럽습니다. 두 IRI가 다른 대상이라고 말하려면 `owl:differentFrom`으로 직접 적어야 합니다.' },
      { code: UNA(true) },
      { h: '같은 것을 찾는 세 가지 방법' },
      { table: { head: ['방법', '어떻게', '주의할 점'], rows: [
        ['공유 식별자', 'ISBN, DOI, ORCID처럼 바깥에서 관리하는 번호가 같으면 같은 대상으로 본다', '가장 믿을 만하다. 번호가 없는 대상이 많다'],
        ['키 선언', '`owl:hasKey` 같은 선언으로 "이 값이 같으면 같은 개체"라고 온톨로지에 적어 둔다', '오타 하나가 엉뚱한 병합을 만든다'],
        ['유사도 비교', '이름, 주소, 날짜가 얼마나 비슷한지 점수를 매긴다', '결과는 후보다. 사람이 확인하거나 기준 점수를 정한다'],
      ] } },
      { p: '세 번째 방식은 이 사이트의 "유사한 온톨로지"와 성격이 같습니다. 자동으로 계산한 점수는 살펴볼 후보이고, 확인된 관계와는 구분해서 적습니다.' },
      { h: '찾은 뒤에는 어떻게 적나' },
      { table: { head: ['표현', '뜻', '따라 나오는 것'], rows: [
        ['`owl:sameAs`', '완전히 같은 대상', '양쪽에 적힌 사실이 전부 한 대상의 것이 된다'],
        ['`skos:exactMatch`, `skos:closeMatch`', '개념이 같다, 가깝다', '링크만 생기고 사실은 합쳐지지 않는다'],
        ['따로 적은 매핑 표', '누가 어떤 근거로 얼마나 확신하는지 함께 적는다', '데이터를 건드리지 않고 검토하고 고칠 수 있다'],
      ] } },
      { p: '`owl:sameAs`는 조심해서 씁니다. 도시 "서울"과 기관 "서울시청"을 같다고 이으면 인구와 직원 수가 한 대상에 붙습니다. 게다가 이 관계는 사슬처럼 이어지므로, 잘못된 링크 하나가 멀리 있는 대상들까지 하나로 묶습니다.' },
      { h: '허브에 걸어 두기: Wikidata' },
      { p: '출처가 열 곳이면 서로 짝을 맞출 조합이 마흔다섯 가지입니다. 모두가 한 곳을 가리키면 열 번이면 됩니다. Wikidata는 이런 허브로 가장 널리 쓰이는 공개 지식 그래프입니다. 항목마다 Q 번호를, 속성마다 P 번호를 주고, 다른 데이터베이스의 식별자를 항목에 모아 둡니다.' },
      { code: WIKIDATA(true) },
      { p: 'Wikidata는 문장마다 한정어(언제부터, 어떤 자격으로 같은 부가 정보)와 출처를 붙이는 자체 모델을 쓰고, 그것을 RDF로도 내보냅니다. 위 질의의 `wdt:`는 한정어를 건너뛰고 값만 바로 잇는 지름길 속성입니다.' },
      { myths: [
        { wrong: 'IRI가 다르면 다른 대상이다.', right: '같은 대상에 여러 곳이 각자 IRI를 붙였을 수 있습니다. 다르다고 확정하려면 `owl:differentFrom`이 필요합니다.' },
        { wrong: '`owl:sameAs`는 "관련 있다"는 뜻으로 써도 된다.', right: '모든 사실을 공유한다는 뜻입니다. 가깝거나 관련된 정도라면 SKOS 매핑 속성을 씁니다.' },
        { wrong: '유사도 점수가 높으면 합쳐도 된다.', right: '점수는 후보를 줄여 줄 뿐입니다. 동명이인처럼 점수는 높지만 다른 대상인 경우가 늘 있습니다.' },
      ] },
      { key: '용어를 맞추는 것은 온톨로지의 일이고, 대상을 맞추는 것은 따로 해야 하는 일입니다. 확실한 식별자를 먼저 쓰고, 추정으로 찾은 것은 후보로 남깁니다.' },
      { see: [
        { slug: 'wikibase', note: 'Wikidata가 문장, 한정어, 출처를 RDF로 적는 데 쓰는 온톨로지.' },
        { slug: 'skos', note: 'exactMatch, closeMatch 같은 매핑 속성.' },
        { slug: 'semapv', note: '매핑을 어떤 방법으로 만들었는지 적는 어휘.' },
      ] },
      { refs: [W3.owlPrimer, REF.owlNew, W3.skos, W3.sssom, REF.wdSparql, REF.wdRdf] },
    ],
  },
  {
    slug: 'kg-and-llm', part: 'apply',
    title: 'LLM과 지식 그래프: 근거, 질의 생성, 추출',
    summary: '언어 모델에 그래프를 근거로 주고, 질문을 SPARQL로 바꾸고, 문서에서 뽑은 사실을 온톨로지에 맞춘다.',
    blocks: [
      { p: '언어 모델은 문장을 잘 다루지만 사실의 출처를 보장하지 못합니다. 지식 그래프는 반대입니다. 출처가 분명한 사실을 담고 있지만 사람의 말로 묻기 어렵습니다. 그래서 둘을 붙이는 방식이 늘고 있습니다. 이 분야에는 아직 W3C 표준이 없고 빠르게 바뀌므로, 여기서는 오래 갈 뼈대 세 가지만 봅니다.' },
      { h: '1. 그래프를 근거로 준다' },
      { p: '모델이 답하기 전에 관련 자료를 찾아 함께 주는 방식을 검색 증강 생성(RAG)이라고 합니다. 보통은 문서 조각을 찾아 주지만, 그래프를 쓰면 질문에 나온 대상을 먼저 찾고 거기서 화살표를 몇 걸음 따라가 얻은 트리플을 줍니다. "민지가 키우는 동물은 어느 보호소에서 왔나"처럼 사실 여러 개를 이어야 하는 질문에 강합니다. 문서에서 그래프를 먼저 만들어 두고 쓰는 방식까지 묶어 GraphRAG라고 부르기도 합니다.' },
      { h: '2. 질문을 질의로 바꾼다' },
      { p: '모델이 사람의 질문을 SPARQL로 옮기고, 실행은 저장소가 합니다. 답이 데이터에서 직접 나오므로 개수를 세거나 조건으로 거르는 질문에 정확합니다. 모델이 맞는 IRI를 쓰려면 온톨로지의 클래스, 속성, 레이블을 함께 알려 주어야 합니다.' },
      { code: TEXT2SPARQL(true) },
      { p: '생성된 질의는 틀릴 수 있습니다. 실행하기 전에 문법을 확인하고, 온톨로지에 없는 IRI가 들어 있으면 돌려보냅니다.' },
      { h: '3. 문서에서 사실을 뽑아 온톨로지에 맞춘다' },
      { p: '모델에게 문장을 주고 트리플을 뽑게 할 수 있습니다. 기준 없이 뽑으면 "키운다", "기른다", "돌본다"가 서로 다른 관계가 되어 그래프가 이어지지 않습니다. 온톨로지가 그 기준입니다.' },
      { table: { head: ['단계', '온톨로지와 관련 표준의 역할'], rows: [
        ['추출', '쓸 수 있는 클래스와 속성의 목록을 주고 그 안에서만 고르게 한다'],
        ['대상 맞추기', '같은 대상이 같은 IRI를 갖게 한다. 앞 수업의 내용이다'],
        ['검증', 'SHACL 형태로 필수 값과 값의 종류를 확인해 어긋난 것을 걸러 낸다'],
        ['출처 기록', 'PROV-O로 어느 문서에서 어떤 모델이 뽑았는지 남긴다'],
      ] } },
      { h: '무엇을 조심하나' },
      { ul: [
        '모델은 그럴듯한 IRI를 지어낼 수 있습니다. 온톨로지와 데이터에 실제로 있는 IRI만 받아들입니다.',
        '모델이 뽑은 사실과 사람이 확인한 사실을 구분해 저장합니다. 이름 붙은 그래프를 나누어 쓰면 편합니다.',
        '그래프가 틀리면 근거도 틀립니다. 근거를 준다고 해서 품질 점검이 필요 없어지지 않습니다.',
        '뜻이 비슷한 글을 찾아 주는 임베딩 검색과 그래프 탐색은 함께 씁니다. 비슷한 말로 시작점을 찾고, 화살표를 따라가 관련 사실을 모읍니다.',
      ] },
      { myths: [
        { wrong: '지식 그래프를 붙이면 모델이 틀리지 않는다.', right: '틀릴 여지가 줄고, 답의 근거를 확인할 수 있게 될 뿐입니다. 모델은 받은 사실을 잘못 읽을 수도 있습니다.' },
        { wrong: '언어 모델이 있으니 온톨로지는 필요 없다.', right: '무엇을 뽑고 어떻게 이름 붙일지의 기준이 없으면, 뽑을 때마다 다른 그래프가 나옵니다.' },
        { wrong: '온톨로지를 통째로 프롬프트에 넣으면 된다.', right: '큰 온톨로지는 들어가지도 않고 모델을 흐리게 합니다. 질문과 관련된 클래스와 속성만 골라 줍니다.' },
      ] },
      { key: '여기까지 오셨다면 온톨로지 상세 화면의 거의 모든 항목을 읽을 수 있습니다. 관심 분야의 온톨로지를 하나 골라 계층 트리부터 펼쳐 보세요.' },
      { see: [
        { slug: 'prov-o', note: '뽑아낸 사실의 출처와 생성 과정을 적는 데 쓰는 온톨로지.' },
        { slug: 'schema-org', note: '웹 문서에서 사실을 뽑을 때 기준 어휘로 자주 쓰입니다.' },
      ] },
      { refs: [REF.kgLlm, REF.graphRag, W3.sparql, W3.shacl, W3.provo] },
    ],
  },
];

export const EXTRA_EN: Lesson[] = [
  {
    slug: 'sparql-patterns', part: 'query',
    title: 'SPARQL, one step further: optional parts, filters and unions',
    summary: 'Pull out exactly the rows you want with OPTIONAL, FILTER, UNION and ordering, and see the trap in asking for what is missing.',
    blocks: [
      { p: 'Part 1 asked questions with triple-shaped patterns only. Real data has gaps, and real questions have conditions. The data in this lesson has three pets, and one of them, `ex:kong`, has no name label (`rdfs:label`). That single gap changes the result all the way through.' },
      { step: 0 },
      { h: 'OPTIONAL for what may be absent' },
      { p: 'Every line in a pattern means "this must be there". If one line fails to match, that thing drops out of the result entirely. A line inside `OPTIONAL { }` is filled in when present and left blank when not. If you have used SQL, it plays the role of a LEFT JOIN.' },
      { step: 1 },
      { h: 'FILTER narrows by value' },
      { p: 'A pattern matches the shape of the graph. `FILTER` compares the values found that way and keeps only the rows where the condition is true.' },
      { table: { head: ['Written as', 'What stays'], rows: [
        ['`FILTER (?age >= 3)`', 'Rows where the age is 3 or more'],
        ['`FILTER (LANG(?name) = "en")`', 'Rows where the name is in English'],
        ['`FILTER (CONTAINS(STR(?name), "Na"))`', 'Rows where the name contains "Na"'],
        ['`FILTER (?a != ?b)`', 'Rows where the two variables are different things'],
        ['`FILTER (BOUND(?name))`', 'Rows where `?name` has a value'],
      ] } },
      { step: 2 },
      { h: 'UNION for either one' },
      { p: 'Patterns written side by side mean "and". For "or", join two brace groups with `UNION`. Rows found by either side end up in one result.' },
      { step: 3 },
      { h: 'Asking for what is missing' },
      { p: 'To find pets with no label, use `FILTER NOT EXISTS { }`. Only rows for which the shape inside the braces cannot be found in the graph remain.' },
      { step: 4 },
      { p: 'Read this result with care. The answer is not "Kong has no name". It is "this graph does not state a name for Kong". An ontology follows the open-world assumption, but SPARQL answers from the graph it is given and nothing else. Merge in data from elsewhere and the answer may change.' },
      { h: 'Order and count' },
      { p: 'A graph has no order, so the rows of a result have none either. Add `ORDER BY` when order matters and `LIMIT` to take only the first few rows. When the same row comes out several times, `SELECT DISTINCT` keeps one.' },
      { step: 5 },
      { myths: [
        { wrong: 'A condition on a value from an OPTIONAL gives the same result wherever it is written.', right: 'With `FILTER (LANG(?name) = "en")` outside the OPTIONAL, the row for `ex:kong`, whose name is blank, has nothing to compare and is dropped too. To keep the blanks, put the condition inside the braces of the OPTIONAL.' },
        { wrong: 'What NOT EXISTS finds really does not exist.', right: 'It means the queried graph does not state it. Concluding that something is absent needs a separate guarantee that the data is complete.' },
        { wrong: 'Results come out in the order the file was written.', right: 'Without `ORDER BY` the order is up to the store, and the same query may return rows differently each time.' },
      ] },
      { key: 'A pattern is "a shape that must be there", OPTIONAL is "a shape to fill in if there", FILTER is "a condition on values", and NOT EXISTS is "a shape this graph does not contain".' },
      { refs: [W3.sparql, REF.sparqlOverview, REF.negation] },
    ],
  },
  {
    slug: 'sparql-aggregates-paths', part: 'query',
    title: 'Count, follow and build: aggregates, property paths and CONSTRUCT',
    summary: 'Count how many, follow several arrows at once, and get the answer as a graph instead of a table.',
    blocks: [
      { p: 'The queries so far found matching rows and showed them as they were. This lesson groups the rows and counts them, follows several arrows in one step, and turns results into new triples.' },
      { h: 'Counting: COUNT and GROUP BY' },
      { p: '`COUNT` counts the rows found. A function that summarises many rows as one value like this is called an aggregate function. A computed value needs a variable name given with `AS` before it appears in the result.' },
      { step: 0 },
      { p: 'To count per person, group the rows with `GROUP BY`. Rows for the same person form one group, and an aggregate function is computed once per group.' },
      { step: 1 },
      { p: 'A condition on a group uses `HAVING`, not `FILTER`. FILTER applies to rows before grouping, HAVING to the results after it.' },
      { step: 2 },
      { table: { head: ['Function', 'What it does'], rows: [
        ['`COUNT(?x)`, `COUNT(*)`', 'How many have a value, how many rows'],
        ['`COUNT(DISTINCT ?x)`', 'How many different values'],
        ['`SUM`, `AVG`', 'Total, average'],
        ['`MIN`, `MAX`', 'Smallest value, largest value'],
        ['`GROUP_CONCAT`', 'Joins the values in a group into one string'],
        ['`SAMPLE`', 'Any one value from the group'],
      ] } },
      { h: 'Following arrows in a row: property paths' },
      { p: 'Asking "what kinds of animal does Minji keep" means crossing two arrows. You can write two lines joined by a variable in the middle, or put a path in the predicate position and finish in one line.' },
      { table: { head: ['Notation', 'Meaning', 'Example'], rows: [
        ['`p/q`', 'Follow p, then q', '`ex:keeps/a`'],
        ['`p|q`', 'p or q', '`rdfs:label|skos:prefLabel`'],
        ['`^p`', 'Follow p backwards', '`^ex:keeps` (who keeps it)'],
        ['`p*`', 'Follow p zero or more times', '`rdfs:subClassOf*`'],
        ['`p+`', 'Follow p one or more times', '`ex:partOf+`'],
        ['`p?`', 'Follow p zero times or once', '`rdfs:subClassOf?`'],
      ] } },
      { step: 3 },
      { step: 4 },
      { p: '`a/rdfs:subClassOf*` is the path seen most often in practice. Even on a store with reasoning turned off it finds "everything belonging to any kind of animal". Unlike inference, it does not create new facts and keep them. It only follows arrows inside this one query.' },
      { h: 'Getting a graph back: CONSTRUCT' },
      { p: 'The answer to a `SELECT` is a table. `CONSTRUCT` fills a template for each row found, producing new triples, and returns them as a graph. It is used to move data written in one vocabulary into another, or to cut the needed part out of a large graph.' },
      { step: 5 },
      { h: 'The four query forms' },
      { table: { head: ['Form', 'Answer', 'Used for'], rows: [
        ['`SELECT`', 'A table of variables and values', 'Most lookups'],
        ['`ASK`', 'True or false', 'Checking that a condition holds, tests'],
        ['`CONSTRUCT`', 'A newly built graph', 'Conversion, extracting a subgraph'],
        ['`DESCRIBE`', 'A graph describing a thing', 'What comes back is up to the store'],
      ] } },
      { step: 6 },
      { myths: [
        { wrong: 'The `*` in a property path is the same as inference.', right: 'A path follows arrows only while this query looks for its answer. Inference produces new triples that other queries and rules see as well.' },
        { wrong: '`COUNT(?x)` counts rows.', right: 'It counts the rows where `?x` has a value. Rows left blank by an OPTIONAL are not counted. `COUNT(*)` counts rows.' },
        { wrong: 'With GROUP BY, any variable can still go in the SELECT.', right: 'Only the variables named in GROUP BY and the results of aggregate functions can. A variable with several values in one group has no single value to show.' },
      ] },
      { key: 'Aggregates group rows and summarise them, paths follow several arrows in one line, and CONSTRUCT turns the answer back into a graph.' },
      { refs: [REF.aggregates, REF.paths, REF.construct, REF.sparqlOverview] },
    ],
  },
  {
    slug: 'naming-and-docs', part: 'design',
    title: 'Names and descriptions: labels, definitions and the ontology header',
    summary: 'Give terms names and definitions people can read, and record the title, version and licence of the ontology itself.',
    blocks: [
      { p: 'However well the classes and properties are divided, the IRI `ex:C0042` alone does not say what it is. Names and definitions play no part in inference, yet they usually decide whether anyone else adopts the ontology. The names and descriptions on the ontology pages of this site are all read from this information in the definition file.' },
      { h: 'Properties for naming and defining' },
      { table: { head: ['Property', 'Used for'], rows: [
        ['`rdfs:label`', 'The name to show on screen'],
        ['`rdfs:comment`', 'A description for people'],
        ['`skos:prefLabel`, `skos:altLabel`', 'The preferred name, and other names used for finding'],
        ['`skos:definition`', 'A definition that pins the meaning down'],
        ['`skos:scopeNote`, `skos:example`', 'What is included, and an example of use'],
        ['`rdfs:seeAlso`, `rdfs:isDefinedBy`', 'Further reading, and the ontology that defines the term'],
        ['`owl:deprecated`', 'A mark that the term is no longer to be used'],
      ] } },
      { step: 0 },
      { step: 1 },
      { step: 2 },
      { p: 'OWL calls these annotation properties. A reasoner does not read them, so whatever is written there leaves the inferences unchanged.' },
      { h: 'Language tags' },
      { p: 'A language is attached after the string, as in `"Cat"@en` and `"고양이"@ko`. A screen picks the name in the user\'s language and falls back to another when there is none. The untagged `"Cat"` and the tagged `"Cat"@en` are different values, so keep to one style within an ontology.' },
      { step: 3 },
      { h: 'Writing a good definition' },
      { ul: [
        'Use the form "An A is a B that …". Name the broader concept, then what sets this one apart from its siblings.',
        'Do not repeat the name. "Cat owner: the owner of a cat" is not a definition.',
        'Keep what is included and excluded out of the definition and put it in a scope note.',
        'Give the source when there is one. A definition taken from a standard or a dictionary is evidence.',
      ] },
      { h: 'Naming IRIs' },
      { table: { head: ['Style', 'Example', 'Trade-off'], rows: [
        ['Readable names', '`ex:Cat`, `schema:Person`', 'Easy to write. Awkward once you want to rename, because the IRI changes with the name'],
        ['Opaque numbers', '`GO_0008150` (Gene Ontology), `Q146` (Wikidata)', 'Only the label changes. Suits large, multilingual term systems'],
      ] } },
      { p: 'With readable names, the common convention is to start classes with a capital (`ex:CatOwner`) and properties with a lower-case letter (`ex:keptBy`).' },
      { h: 'The ontology header' },
      { p: 'The ontology itself needs describing, not only its terms. With the ontology IRI as the subject, state the title, description, licence and version.' },
      { code: HEADER(false) },
      { p: '`dcterms:` and `vann:` are prefixes of public vocabularies that supply header fields such as title, licence and preferred prefix. The collector behind this site reads the title, description, licence, version and modification date from this header. An ontology with an empty header shows empty cells in the listing.' },
      { myths: [
        { wrong: 'A well-chosen label lets a program understand the meaning.', right: 'To a program a label is only a string. Meaning comes from the class hierarchy and the property declarations. Labels are for people.' },
        { wrong: 'The same label means the same concept.', right: 'The IRI decides what is the same. An "Event" in two different ontologies often shares the name and differs in scope.' },
        { wrong: 'Definition, examples and change history can all go into one `rdfs:comment`.', right: 'Kept apart, a tool can show the definition on its own. Put the definition in `skos:definition` and the scope in `skos:scopeNote`.' },
      ] },
      { key: 'Names and definitions serve reuse, not inference. Give every term a label and a definition, and give the ontology a title, a licence and a version.' },
      { see: [
        { slug: 'skos', note: 'Provides the properties for preferred names, other names and definitions.' },
        { slug: 'dcterms', note: 'Properties used in headers, such as title, description, licence and modification date.' },
        { slug: 'vann', note: 'A vocabulary for stating the preferred prefix and namespace.' },
      ] },
      { refs: [REF.rdfs, W3.skos, W3.owlPrimer, REF.dcterms, W3.cool] },
    ],
  },
  {
    slug: 'quality-checks', part: 'design',
    title: 'Checking quality: common mistakes and automated checks',
    summary: 'Find contradictions and empty classes with a reasoner, run competency questions as tests, and go through a list of common design mistakes.',
    blocks: [
      { p: 'An ontology goes wrong just as software does. It never crashes, though, so it tends to stay wrong for a long time. Checking happens at three levels: is the logic sound, does it answer the questions it was built for, and does it follow the conventions that make it easy for others to use.' },
      { h: '1. Logic: ask a reasoner' },
      { table: { head: ['Problem', 'Meaning', 'Example'], rows: [
        ['Inconsistency', 'Not everything stated can be true at once', 'Nabi is a cat and a dog, and the two are declared disjoint'],
        ['Unsatisfiable class', 'A class that can never have a member', 'A subclass of two disjoint classes'],
        ['Unintended inference', 'Not a contradiction, yet not a conclusion you wanted', 'A domain classifies Seoul as a person'],
      ] } },
      { code: UNSAT(false) },
      { p: 'An unsatisfiable class on its own is not yet a contradiction. The moment one individual is stated to belong to it, the whole ontology becomes inconsistent. Anything at all follows from an inconsistent ontology, so no inference from it can be trusted. A reasoner finds these two. The third row, unintended inference, only shows up when a person reads the results.' },
      { h: '2. Requirements: competency questions as tests' },
      { p: 'Keep the questions written first in the design lesson as SPARQL files, and run them again every time the ontology changes. Written as `ASK`, the answer is true or false, which is a pass or a fail as it stands.' },
      { step: 0 },
      { step: 1 },
      { p: 'The same approach finds things that must not be there. Any row in the result is something to fix.' },
      { step: 2 },
      { h: '3. Conventions: a list of common mistakes' },
      { table: { head: ['Mistake', 'Why it matters', 'The fix'], rows: [
        ['Terms with no label or definition', 'Users guess at the meaning', 'Give every term a label and a definition'],
        ['A part written as a subclass', 'If "wheel is a subclass of car", every wheel is a car', 'Connect them with a property such as `ex:partOf`'],
        ['An individual written as a class', 'There cannot be several "Seoul"s', 'Ask whether there can be many examples of it'],
        ['Narrow domains and ranges', 'They infer rather than check, so odd classifications appear', 'Keep them broad or leave them out, and check with SHACL'],
        ['A hierarchy that loops', 'If A is under B and B is under A, the two become the same class', 'If intended, write `owl:equivalentClass`'],
        ['No disjointness declared', 'Misclassified data never shows up as a contradiction', 'Declare sibling classes that cannot overlap as disjoint'],
        ['Re-creating a term that exists', 'More IRIs for one meaning, and data that does not merge', 'Search first, then reuse'],
      ] } },
      { p: 'Tools check lists like this automatically. OOPS! takes an ontology on the web and reports common mistakes, and ROBOT, widely used for life-science ontologies, has a report command of the same kind.' },
      { h: 'Data quality is a separate matter' },
      { p: 'Everything so far checks the blueprint itself. Whether data that follows it has its required values and the right kinds of value is checked with shapes, as in the SHACL lesson. A sound blueprint can have wrong data, and the reverse is true as well.' },
      { myths: [
        { wrong: 'The reasoner finished without errors, so the ontology is right.', right: 'It means only that no declarations clash. Whether it matches reality and answers the questions needed is settled by competency questions and by people reviewing it.' },
        { wrong: 'A contradiction only arises when bad data gets in.', right: 'Class definitions can clash with each other too. An unsatisfiable class can be found before a single line of data exists.' },
        { wrong: 'Disjointness declarations are not really needed.', right: 'Without them a reasoner has no clash to catch. Data saying something is both a cat and a dog passes quietly.' },
      ] },
      { key: 'A reasoner looks at the logic, competency questions at the requirements, and the mistake list at the conventions. Run all three together on every change.' },
      { refs: [W3.owlPrimer, W3.sparql, W3.shacl, REF.oops, REF.robot] },
    ],
  },
  {
    slug: 'tools-and-workflow', part: 'design',
    title: 'Tools and workflow: editing, reasoning, versions and publishing',
    summary: 'Build with an editor and a reasoner, manage the file like code, and release with versions so it lasts.',
    blocks: [
      { p: 'So far the Turtle has been written by hand. Once there are hundreds of terms and several people changing them, tools and a routine are needed. The cycle matters more than any one product, so that comes first.' },
      { h: 'One turn of the cycle' },
      { table: { head: ['Stage', 'What happens', 'Commonly used'], rows: [
        ['Edit', 'Write classes, properties and definitions', 'Protégé, a text editor, templates filled in as tables'],
        ['Reason', 'Check for contradictions and empty classes, compute the hierarchy', 'Reasoners such as HermiT and ELK'],
        ['Check', 'Look for common mistakes and run competency questions', 'ROBOT, SPARQL, SHACL'],
        ['Convert and merge', 'Change formats and combine imported ontologies', 'ROBOT, Apache Jena, RDFLib'],
        ['Publish', 'Release with a version and produce readable documentation', 'Persistent IRIs, documentation generators'],
      ] } },
      { p: 'Protégé is a free editor from Stanford University. It lets you edit the class hierarchy as a tree and run a reasoner inside it. What the editor saves is, in the end, the same kind of RDF file seen throughout this course.' },
      { h: 'Manage the file like code' },
      { p: 'A definition file is text, so keep its history in a version control tool such as Git and have the checks run automatically on every change. The example below runs the three checks from the previous lesson on the command line with ROBOT.' },
      { code: ROBOT(false) },
      { p: 'One thing to watch. A tool that saves the same graph with its lines in a different order makes the change look large. Settle on one format and one ordering, and only the lines that really changed will show.' },
      { h: 'Do not import a large ontology whole' },
      { p: '`owl:imports` includes the entire other ontology. When only a few terms are needed, borrow just the IRIs, or build a module cut down to the terms needed and their ancestors and import that. Importing an ontology of several hundred thousand classes whole slows both reasoning and editing.' },
      { h: 'Add versions' },
      { table: { head: ['Property', 'Meaning'], rows: [
        ['Ontology IRI', 'The address that always points at the latest release'],
        ['`owl:versionIRI`', 'The address of this release only, carrying a date or a number'],
        ['`owl:versionInfo`', 'The release number people read'],
        ['`owl:priorVersion`', 'The release just before'],
        ['`owl:deprecated`', 'Marks a term as retired without deleting it'],
      ] } },
      { p: 'The IRI of a published term is never deleted, and its meaning is never changed, because data already written with that IRI exists in the world. If the meaning has to change, mint a new IRI, and mark the old term as deprecated with a pointer to its replacement.' },
      { code: DEPRECATE(false) },
      { h: 'Publish' },
      { ul: [
        'Put the real file behind a persistent identifier such as w3id.org. The IRI survives a move to another server.',
        'From one address, serve a readable document to people and Turtle to programs (content negotiation).',
        'State the licence in the header. Without one, nobody knows whether reuse is allowed.',
        'Register it in registries such as Linked Open Vocabularies or the OBO Foundry. These are where this site collects ontologies from.',
      ] },
      { myths: [
        { wrong: 'An ontology can only be made with a dedicated editor.', right: 'An ontology is a text file. Small vocabularies are often written directly in Turtle with no editor at all.' },
        { wrong: 'A term made by mistake can simply be deleted.', right: 'Delete it and the data that used its IRI loses its meaning. Mark it deprecated and say what to use instead.' },
        { wrong: 'A new release changes the term IRIs to the new version number.', right: 'Only the version IRI changes. Term IRIs must stay the same across releases so existing data keeps working.' },
      ] },
      { key: 'Tie editing, reasoning, checking and publishing into one cycle, and never delete a published IRI or change what it means.' },
      { see: [
        { slug: 'go', note: 'An example released regularly with dated version IRIs.' },
        { slug: 'omo', note: 'The OBO metadata ontology, collecting annotation properties for deprecation and replacement.' },
        { slug: 'dcterms', note: 'Properties such as `dcterms:isReplacedBy` for versions and replacements.' },
      ] },
      { refs: [REF.owlSyntax, REF.vocabPub, W3.cool, REF.protege, REF.robot] },
    ],
  },
  {
    slug: 'json-ld-and-web', part: 'apply',
    title: 'Putting it in a web page: JSON-LD and schema.org',
    summary: 'Embed structured data in a page so search engines and programs can read what it says.',
    blocks: [
      { p: 'The place ontologies are used most is, perhaps surprisingly, the ordinary web page. When a search result shows the date of an event or the rating of a product, it is because that page carries a small graph that people never see. This is called structured data.' },
      { h: 'A small graph inside the page' },
      { code: PAGE(false) },
      { p: 'A browser does not draw this block. A search engine or another program reading the page takes it as data.' },
      { h: 'What @context does' },
      { table: { head: ['Key', 'Meaning'], rows: [
        ['`@context`', 'A dictionary turning short keys into IRIs. Here `name` becomes `https://schema.org/name`'],
        ['`@type`', 'The class of this thing. The same as `a` in Turtle'],
        ['`@id`', 'The IRI of this thing. Left out, it is a blank node'],
        ['A nested object', 'Another node, and an arrow leading to it'],
      ] } },
      { p: 'As the formats lesson showed, a format is packaging. Read the JSON above and you get exactly the triples of the Turtle below.' },
      { code: PAGE_TTL(false) },
      { p: 'The writer uses familiar JSON and the reader receives a graph. Change only the `@context` and the same JSON structure maps onto a different vocabulary, and several vocabularies can be mixed in one document.' },
      { h: 'Three ways to embed' },
      { table: { head: ['Method', 'How it is written', 'Character'], rows: [
        ['JSON-LD', 'Gathered in one `script` block', 'Separate from the HTML and easy to maintain. Recommended by the major search engines'],
        ['RDFa', '`property` and `typeof` attributes on HTML tags', 'The visible text and the data sit in one place'],
        ['Microdata', '`itemscope` and `itemprop` on HTML tags', 'The method defined in the HTML standard'],
      ] } },
      { h: 'What kind of vocabulary schema.org is' },
      { p: 'schema.org was started jointly by search engine companies in 2011 and covers the common things of the web: events, products, people, organisations, articles. It chose wide and easy use over strict inference. So instead of domain and range it uses `schema:domainIncludes` and `schema:rangeIncludes`, meaning "this property is usually used on these kinds". No types are inferred from them.' },
      { h: 'This site uses it too' },
      { p: 'The source of the page you are reading contains JSON-LD. This lesson is marked up as a `LearningResource`, and each ontology page as a `DefinedTermSet`. Open the page source in your browser and look for `application/ld+json`.' },
      { myths: [
        { wrong: 'JSON-LD is JSON, so it has nothing to do with RDF.', right: 'JSON-LD is one of the formats for writing RDF. Converted to Turtle, the triples are the same.' },
        { wrong: 'Adding structured data raises the search ranking.', right: 'It is used for how a search engine understands and presents the content, not for ranking. Adding it does not guarantee it will be shown either.' },
        { wrong: 'Only schema.org terms can be used in a page.', right: 'Add another vocabulary to the `@context` and the two work together. Data portals mix in DCAT, and research data mixes in domain ontologies.' },
      ] },
      { key: 'JSON-LD is RDF written in the shape of JSON. The `@context` turns keys into IRIs, and schema.org says what those IRIs mean.' },
      { see: [
        { slug: 'schema-org', note: 'The de facto standard vocabulary for structured data in web pages.' },
        { slug: 'dcat', note: 'A vocabulary data portals often publish as JSON-LD to describe datasets.' },
      ] },
      { refs: [W3.jsonld, REF.rdfaPrimer, REF.microdata, REF.schemaStart] },
    ],
  },
  {
    slug: 'identity-and-integration', part: 'apply',
    title: 'Finding the same thing and merging: identity, integration and Wikidata',
    summary: 'Different names can mean one thing. How to connect matching things across sources, and what to watch for.',
    blocks: [
      { p: 'Back to the two hospitals of the first lesson. Suppose an ontology has settled that "diagnosis" and "condition" mean the same. It is still unknown whether `patient1` at Hospital A and `patient7` at Hospital B are the same person. Matching terms and matching things are two separate problems.' },
      { h: 'A different name is not a different thing' },
      { p: 'In a database, a different key is a different row. RDF and OWL do not take that view. Two different IRIs may still be one thing, which is described as "making no unique name assumption". On a web where many parties each choose their own names, this is the natural position. To say that two IRIs are different things, you have to state it with `owl:differentFrom`.' },
      { code: UNA(false) },
      { h: 'Three ways to find the same thing' },
      { table: { head: ['Method', 'How', 'Watch for'], rows: [
        ['Shared identifiers', 'The same externally managed number, such as an ISBN, DOI or ORCID, means the same thing', 'The most reliable. Many things have no such number'],
        ['Declared keys', 'A declaration such as `owl:hasKey` states in the ontology that "equal values mean the same individual"', 'One typo produces a wrong merge'],
        ['Similarity', 'Score how alike the names, addresses and dates are', 'The result is a candidate. A person confirms it, or a threshold is set'],
      ] } },
      { p: 'The third method has the same character as "similar ontologies" on this site. An automatically computed score is a candidate worth a look, and it is recorded apart from verified relations.' },
      { h: 'How to record what was found' },
      { table: { head: ['Expression', 'Meaning', 'What follows'], rows: [
        ['`owl:sameAs`', 'Exactly the same thing', 'Every fact stated on either side now belongs to one thing'],
        ['`skos:exactMatch`, `skos:closeMatch`', 'The concepts are the same, or close', 'Only a link appears. The facts are not merged'],
        ['A separate mapping table', 'Records who made the match, on what grounds and how confidently', 'Can be reviewed and corrected without touching the data'],
      ] } },
      { p: 'Use `owl:sameAs` with care. Link the city "Seoul" and the organisation "Seoul City Hall" as the same, and a population and a headcount attach to one thing. The relation also chains, so one wrong link ties together things far apart.' },
      { h: 'Hanging everything on a hub: Wikidata' },
      { p: 'Ten sources have forty-five pairs to match against each other. If all of them point at one place, ten links are enough. Wikidata is the public knowledge graph most widely used as that hub. Every item has a Q number, every property a P number, and each item gathers the identifiers other databases use for it.' },
      { code: WIKIDATA(false) },
      { p: 'Wikidata uses its own model in which each statement carries qualifiers (extra details such as since when, or in what capacity) and references, and it exports that as RDF as well. The `wdt:` in the query above is a shortcut property that skips the qualifiers and links straight to the value.' },
      { myths: [
        { wrong: 'A different IRI is a different thing.', right: 'Several parties may each have given the same thing an IRI. Settling that two are different takes `owl:differentFrom`.' },
        { wrong: '`owl:sameAs` can be used to mean "related".', right: 'It means every fact is shared. For close or related, use the SKOS mapping properties.' },
        { wrong: 'A high similarity score is enough to merge.', right: 'A score only narrows the candidates. There are always cases, such as two people with the same name, that score high and are different.' },
      ] },
      { key: 'Matching terms is the job of an ontology. Matching things is separate work. Use firm identifiers first, and keep what was found by estimation as candidates.' },
      { see: [
        { slug: 'wikibase', note: 'The ontology Wikidata uses to write statements, qualifiers and references as RDF.' },
        { slug: 'skos', note: 'Mapping properties such as exactMatch and closeMatch.' },
        { slug: 'semapv', note: 'A vocabulary for stating how a mapping was made.' },
      ] },
      { refs: [W3.owlPrimer, REF.owlNew, W3.skos, W3.sssom, REF.wdSparql, REF.wdRdf] },
    ],
  },
  {
    slug: 'kg-and-llm', part: 'apply',
    title: 'LLMs and knowledge graphs: grounding, query generation and extraction',
    summary: 'Give a language model a graph as grounding, turn questions into SPARQL, and fit facts extracted from documents to an ontology.',
    blocks: [
      { p: 'A language model handles sentences well and cannot vouch for where a fact came from. A knowledge graph is the reverse: it holds facts with clear sources and is hard to question in everyday language. So the two are increasingly combined. There is no W3C standard in this area yet and it moves fast, so this lesson covers only three patterns that are likely to last.' },
      { h: '1. Give the graph as grounding' },
      { p: 'Finding relevant material and handing it to the model before it answers is called retrieval-augmented generation (RAG). Usually the material is passages of documents. With a graph, the things named in the question are found first, and the triples reached by following a few arrows from them are handed over. This suits questions that need several facts joined, such as "which shelter did the animal Minji keeps come from". Together with approaches that first build a graph from documents, it also goes by the name GraphRAG.' },
      { h: '2. Turn the question into a query' },
      { p: 'The model translates a person\'s question into SPARQL and the store runs it. The answer comes straight from the data, so questions that count or filter by a condition are answered exactly. For the model to use the right IRIs, it has to be told the classes, properties and labels of the ontology.' },
      { code: TEXT2SPARQL(false) },
      { p: 'A generated query can be wrong. Check the syntax before running it, and send it back if it contains an IRI the ontology does not have.' },
      { h: '3. Extract facts from documents and fit them to an ontology' },
      { p: 'A model can be given sentences and asked for triples. Without a reference, "keeps", "owns" and "looks after" become three different relations and the graph does not connect. The ontology is that reference.' },
      { table: { head: ['Step', 'The role of the ontology and related standards'], rows: [
        ['Extraction', 'Provide the list of usable classes and properties and have the model choose only from it'],
        ['Matching things', 'Make the same thing carry the same IRI. This is the previous lesson'],
        ['Validation', 'Check required values and kinds of value with SHACL shapes and drop what does not fit'],
        ['Recording the source', 'Record with PROV-O which document a fact came from and which model extracted it'],
      ] } },
      { h: 'What to watch for' },
      { ul: [
        'A model can invent a plausible IRI. Accept only IRIs that really exist in the ontology and the data.',
        'Store facts extracted by a model apart from facts a person has confirmed. Separate named graphs make this easy.',
        'If the graph is wrong, the grounding is wrong. Grounding does not remove the need for quality checks.',
        'Embedding search, which finds text of similar meaning, and graph traversal work together. Similar wording finds the starting point, and following arrows gathers the related facts.',
      ] },
      { myths: [
        { wrong: 'With a knowledge graph attached, the model is never wrong.', right: 'There is less room for error, and the grounds for an answer can be checked. The model can still misread the facts it was given.' },
        { wrong: 'With language models around, ontologies are no longer needed.', right: 'Without a reference for what to extract and what to call it, every extraction produces a different graph.' },
        { wrong: 'Just put the whole ontology in the prompt.', right: 'A large ontology does not fit, and it blurs the model. Select the classes and properties relevant to the question.' },
      ] },
      { key: 'Having come this far, you can read nearly every item on an ontology page here. Pick an ontology in your field and start by opening its hierarchy tree.' },
      { see: [
        { slug: 'prov-o', note: 'The ontology for recording the source of an extracted fact and how it was produced.' },
        { slug: 'schema-org', note: 'Often used as the reference vocabulary when extracting facts from web documents.' },
      ] },
      { refs: [REF.kgLlm, REF.graphRag, W3.sparql, W3.shacl, W3.provo] },
    ],
  },
];
