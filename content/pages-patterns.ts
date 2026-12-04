// "설계 패턴" 화면의 글. 네 언어를 모두 쓴다. 예시 Turtle은 언어와 상관없이 같고, 화면에서 분석 도구로 바로 열 수 있다.
import type { Page, PageBlock } from './pages';

const NARY = `@prefix ex: <https://example.org/clinic#> .
@prefix owl: <http://www.w3.org/2002/07/owl#> .
@prefix rdfs: <http://www.w3.org/2000/01/rdf-schema#> .
@prefix xsd: <http://www.w3.org/2001/XMLSchema#> .

# The relation itself becomes a class, so it can carry more than two things.
ex:Diagnosis a owl:Class ; rdfs:label "Diagnosis" .
ex:Patient a owl:Class ; rdfs:label "Patient" .
ex:Disease a owl:Class ; rdfs:label "Disease" .
ex:Doctor a owl:Class ; rdfs:label "Doctor" .

ex:ofPatient a owl:ObjectProperty ; rdfs:domain ex:Diagnosis ; rdfs:range ex:Patient .
ex:ofDisease a owl:ObjectProperty ; rdfs:domain ex:Diagnosis ; rdfs:range ex:Disease .
ex:madeBy a owl:ObjectProperty ; rdfs:domain ex:Diagnosis ; rdfs:range ex:Doctor .
ex:certainty a owl:DatatypeProperty ; rdfs:domain ex:Diagnosis ; rdfs:range xsd:decimal .

ex:dx1 a ex:Diagnosis ; ex:ofPatient ex:kim ; ex:ofDisease ex:influenza ;
    ex:madeBy ex:drLee ; ex:certainty 0.8 .
ex:kim a ex:Patient . ex:influenza a ex:Disease . ex:drLee a ex:Doctor .`;

const TIME = `@prefix ex: <https://example.org/hr#> .
@prefix owl: <http://www.w3.org/2002/07/owl#> .
@prefix rdfs: <http://www.w3.org/2000/01/rdf-schema#> .
@prefix xsd: <http://www.w3.org/2001/XMLSchema#> .

# "Works for" changes over time, so each period is its own Employment.
ex:Employment a owl:Class ; rdfs:label "Employment" .
ex:Person a owl:Class ; rdfs:label "Person" .
ex:Organization a owl:Class ; rdfs:label "Organization" .

ex:employee a owl:ObjectProperty ; rdfs:domain ex:Employment ; rdfs:range ex:Person .
ex:employer a owl:ObjectProperty ; rdfs:domain ex:Employment ; rdfs:range ex:Organization .
ex:startDate a owl:DatatypeProperty ; rdfs:domain ex:Employment ; rdfs:range xsd:date .
ex:endDate a owl:DatatypeProperty ; rdfs:domain ex:Employment ; rdfs:range xsd:date .

ex:job1 a ex:Employment ; ex:employee ex:kim ; ex:employer ex:acme ;
    ex:startDate "2019-03-01"^^xsd:date ; ex:endDate "2023-06-30"^^xsd:date .
ex:job2 a ex:Employment ; ex:employee ex:kim ; ex:employer ex:globex ;
    ex:startDate "2023-07-01"^^xsd:date .
ex:kim a ex:Person . ex:acme a ex:Organization . ex:globex a ex:Organization .`;

const ROLE = `@prefix ex: <https://example.org/hospital#> .
@prefix owl: <http://www.w3.org/2002/07/owl#> .
@prefix rdfs: <http://www.w3.org/2000/01/rdf-schema#> .

# A person is not a subclass of "Patient": they play a patient role, sometimes several roles at once.
ex:Person a owl:Class ; rdfs:label "Person" .
ex:Role a owl:Class ; rdfs:label "Role" .
ex:PatientRole a owl:Class ; rdfs:subClassOf ex:Role ; rdfs:label "Patient role" .
ex:NurseRole a owl:Class ; rdfs:subClassOf ex:Role ; rdfs:label "Nurse role" .
ex:Hospital a owl:Class ; rdfs:label "Hospital" .

ex:plays a owl:ObjectProperty ; rdfs:domain ex:Person ; rdfs:range ex:Role .
ex:inContext a owl:ObjectProperty ; rdfs:domain ex:Role ; rdfs:range ex:Hospital .

ex:park a ex:Person ; ex:plays ex:park-nurse , ex:park-patient .
ex:park-nurse a ex:NurseRole ; ex:inContext ex:cityHospital .
ex:park-patient a ex:PatientRole ; ex:inContext ex:cityHospital .
ex:cityHospital a ex:Hospital .`;

const PART = `@prefix ex: <https://example.org/plant#> .
@prefix owl: <http://www.w3.org/2002/07/owl#> .
@prefix rdfs: <http://www.w3.org/2000/01/rdf-schema#> .

# partOf is transitive; directPartOf is not, and is a subproperty of it.
ex:partOf a owl:ObjectProperty , owl:TransitiveProperty ; rdfs:label "part of" .
ex:directPartOf a owl:ObjectProperty ; rdfs:subPropertyOf ex:partOf ; rdfs:label "direct part of" .
ex:hasPart a owl:ObjectProperty ; owl:inverseOf ex:partOf ; rdfs:label "has part" .

ex:Machine a owl:Class . ex:Assembly a owl:Class . ex:Component a owl:Class .

ex:bearing7 a ex:Component ; ex:directPartOf ex:gearbox2 .
ex:gearbox2 a ex:Assembly ; ex:directPartOf ex:press1 .
ex:press1 a ex:Machine .`;

const QUANTITY = `@prefix ex: <https://example.org/lab#> .
@prefix owl: <http://www.w3.org/2002/07/owl#> .
@prefix rdfs: <http://www.w3.org/2000/01/rdf-schema#> .
@prefix xsd: <http://www.w3.org/2001/XMLSchema#> .
@prefix qudt: <http://qudt.org/schema/qudt/> .
@prefix unit: <http://qudt.org/vocab/unit/> .

# The value and its unit travel together, instead of a property named "weightInKg".
ex:Sample a owl:Class ; rdfs:label "Sample" .
ex:mass a owl:ObjectProperty ; rdfs:domain ex:Sample ; rdfs:range qudt:QuantityValue .

ex:s1 a ex:Sample ; ex:mass [ a qudt:QuantityValue ; qudt:numericValue "2.5"^^xsd:decimal ; qudt:unit unit:KiloGM ] .
ex:s2 a ex:Sample ; ex:mass [ a qudt:QuantityValue ; qudt:numericValue "740"^^xsd:decimal ; qudt:unit unit:GM ] .`;

const CODES = `@prefix ex: <https://example.org/catalog#> .
@prefix owl: <http://www.w3.org/2002/07/owl#> .
@prefix rdfs: <http://www.w3.org/2000/01/rdf-schema#> .
@prefix skos: <http://www.w3.org/2004/02/skos/core#> .

# A list of codes that people pick from is a SKOS concept scheme, not a class hierarchy.
ex:colours a skos:ConceptScheme ; skos:prefLabel "Colours"@en .
ex:red a skos:Concept ; skos:inScheme ex:colours ; skos:prefLabel "red"@en , "빨강"@ko .
ex:crimson a skos:Concept ; skos:inScheme ex:colours ; skos:broader ex:red ; skos:prefLabel "crimson"@en .

ex:Product a owl:Class ; rdfs:label "Product" .
ex:colour a owl:ObjectProperty ; rdfs:domain ex:Product ; rdfs:range skos:Concept .
ex:p1 a ex:Product ; ex:colour ex:crimson .`;

const REFS: PageBlock = {
  refs: [
    { title: 'Defining N-ary Relations on the Semantic Web (W3C Working Group Note)', by: 'Noy, N., Rector, A.', year: 2006, url: 'https://www.w3.org/TR/swbp-n-aryRelations/' },
    { title: 'Simple part-whole relations in OWL Ontologies (W3C Editor’s Draft)', by: 'Rector, A., Welty, C.', year: 2005, url: 'https://www.w3.org/2001/sw/BestPractices/OEP/SimplePartWhole/' },
    { title: 'PROV-O: The PROV Ontology, qualified terms (W3C Recommendation)', by: 'Lebo, T., Sahoo, S., McGuinness, D. (eds.)', year: 2013, url: 'https://www.w3.org/TR/prov-o/#description-qualified-terms' },
    { title: 'SKOS Simple Knowledge Organization System Reference (W3C Recommendation)', by: 'Miles, A., Bechhofer, S.', year: 2009, url: 'https://www.w3.org/TR/skos-reference/' },
    { title: 'QUDT: Quantities, Units, Dimensions and Types', by: 'QUDT.org', year: 2024, url: 'https://www.qudt.org/' },
    { title: 'Ontology Design Patterns portal', by: 'Association for Ontology Design & Patterns', year: 2009, url: 'http://ontologydesignpatterns.org/' },
  ],
};

type Text = { title: string; lede: string; description: string; open: string; asks: string; avoid: string;
  p: Record<'nary' | 'time' | 'role' | 'part' | 'quantity' | 'codes', { h: string; when: string; cq: string[]; avoid: string[] }> };

const build = (x: Text): Page => ({
  title: x.title, lede: x.lede, description: x.description, published: '2026-12-03', updated: '2026-12-03',
  keywords: ['ontology design pattern', 'n-ary relation', 'part-whole', 'role pattern', 'QUDT', 'SKOS'],
  blocks: ([['nary', NARY], ['time', TIME], ['role', ROLE], ['part', PART], ['quantity', QUANTITY], ['codes', CODES]] as const).flatMap(([k, ttl]): PageBlock[] => [
    { h: x.p[k].h, id: k },
    { p: x.p[k].when },
    { code: ttl, lab: x.open },
    { p: x.asks },
    { ul: x.p[k].cq },
    { p: x.avoid },
    { ul: x.p[k].avoid },
  ]).concat([REFS]),
});

const EN = build({
  title: 'Ontology design patterns',
  lede: 'Six modelling problems that come up in almost every ontology, each with a pattern in Turtle you can open in the analyser, the questions it lets you answer, and the mistakes it avoids.',
  description: 'Ontology design patterns with Turtle examples: n-ary relations, relations that change over time, roles, part-whole, quantities with units and code lists.',
  open: 'Open in the analyser', asks: 'Questions it lets you answer:', avoid: 'What it avoids:',
  p: {
    nary: { h: 'A relation with more than two participants', when: 'A diagnosis links a patient and a disease, but also who made it and how certain it is. A property connects only two things, so the relation becomes a class of its own, with one property per participant (W3C n-ary relations, pattern 1).', cq: ['Which diagnoses of influenza did Dr Lee make with a certainty above 0.7?', 'Which patients have more than one diagnosis?'], avoid: ['Properties such as `hasDiseaseWithCertainty80`.', 'Annotations on triples that most tools ignore.'] },
    time: { h: 'A relation that changes over time', when: 'People change employers, devices move between rooms. A plain `worksFor` cannot say when, so each period becomes an individual with a start and an end. PROV-O uses the same idea in its qualified terms.', cq: ['Who worked for Acme on 1 January 2021?', 'Where does Kim work now?'], avoid: ['Overwriting the old value and losing history.', 'Several `worksFor` values with no way to tell which is current.'] },
    role: { h: 'Roles that come and go', when: 'Being a patient or a nurse is something a person does in a context, not what they are. Making `Patient` a subclass of `Person` breaks when one person is both, or stops being one. A role is a separate individual the person plays.', cq: ['Which nurses at City Hospital are also its patients?', 'What roles does Park play, and where?'], avoid: ['Multiple inheritance (`NursePatient`) for every combination.', 'Deleting a person’s type when a role ends.'] },
    part: { h: 'Part and whole', when: 'Some questions need every part at any depth, others only the direct parts. Declare a transitive `partOf` for the first and a non-transitive `directPartOf` as its subproperty for the second, with an inverse for the other direction.', cq: ['Which components are somewhere inside press 1? (needs reasoning)', 'What are the direct parts of gearbox 2?'], avoid: ['Using `rdfs:subClassOf` for parts (a wheel is not a kind of car).', 'A single transitive property that cannot list direct parts.'] },
    quantity: { h: 'A quantity with a unit', when: 'A number without its unit is ambiguous, and a unit in the property name (`weightInKg`) cannot be converted or compared. Keep the value and the unit together, using a shared unit vocabulary such as QUDT or OM.', cq: ['Which samples weigh more than 1 kg, whatever unit they were recorded in?', 'Which measurements lack a unit?'], avoid: ['One property per unit.', 'Units written as text inside the literal ("2.5 kg").'] },
    codes: { h: 'A list of codes: concepts, not classes', when: 'Colours, statuses or categories that people choose from are values, not kinds of things. Model them as SKOS concepts in a scheme, with labels in several languages and broader/narrower links, and point to them with an object property.', cq: ['Which products are any shade of red?', 'What is the Korean label of each colour?'], avoid: ['A class per code with no individuals.', 'Free-text values that drift ("Red", "red ", "RED").'] },
  },
});

const KO = build({
  title: '온톨로지 설계 패턴',
  lede: '거의 모든 온톨로지에서 마주치는 모델링 문제 여섯 가지입니다. 문제마다 분석 도구에서 바로 열 수 있는 Turtle 패턴, 그 패턴으로 답할 수 있는 질문, 피할 수 있는 실수를 정리했습니다.',
  description: 'Turtle 예시가 있는 온톨로지 설계 패턴: n항 관계, 시간에 따라 바뀌는 관계, 역할, 부분-전체, 단위가 있는 양, 코드 목록.',
  open: '분석 도구에서 열기', asks: '답할 수 있게 되는 질문:', avoid: '피할 수 있는 것:',
  p: {
    nary: { h: '참여자가 셋 이상인 관계', when: '진단은 환자와 질병을 잇지만, 누가 내렸는지와 얼마나 확실한지도 함께 적어야 합니다. 속성은 두 개만 이을 수 있으므로, 관계 자체를 클래스로 만들고 참여자마다 속성을 하나씩 둡니다(W3C n항 관계, 패턴 1).', cq: ['이 의사가 확신도 0.7 이상으로 내린 독감 진단은?', '진단이 둘 이상인 환자는?'], avoid: ['`hasDiseaseWithCertainty80` 같은 속성.', '대부분의 도구가 무시하는 트리플 주석.'] },
    time: { h: '시간에 따라 바뀌는 관계', when: '사람은 직장을 옮기고, 장비는 방을 옮깁니다. 그냥 `worksFor` 로는 언제인지 말할 수 없으므로, 기간마다 시작과 끝이 있는 개체를 만듭니다. PROV-O의 qualified 용어도 같은 방식입니다.', cq: ['2021년 1월 1일에 Acme에서 일한 사람은?', '지금 이 사람은 어디서 일하나?'], avoid: ['예전 값을 덮어써서 이력을 잃는 것.', '여러 `worksFor` 값 중 어느 것이 지금인지 모르는 것.'] },
    role: { h: '생겼다 사라지는 역할', when: '환자나 간호사는 사람이 어떤 맥락에서 하는 일이지 그 사람의 본질이 아닙니다. `Patient` 를 `Person` 의 하위 클래스로 두면, 한 사람이 둘 다이거나 더는 아닐 때 깨집니다. 역할은 사람이 맡는 별도의 개체로 둡니다.', cq: ['시립병원의 간호사 중 그 병원 환자이기도 한 사람은?', '이 사람은 어디서 어떤 역할을 맡나?'], avoid: ['조합마다 다중 상속(`NursePatient`)을 만드는 것.', '역할이 끝날 때 사람의 타입을 지우는 것.'] },
    part: { h: '부분과 전체', when: '어떤 질문은 깊이에 상관없이 모든 부분이 필요하고, 어떤 질문은 바로 아래 부분만 필요합니다. 앞의 것에는 이행적인 `partOf` 를, 뒤의 것에는 이행적이지 않은 `directPartOf` 를 그 하위 속성으로 두고, 반대 방향의 역속성도 둡니다.', cq: ['1번 프레스 안 어딘가에 있는 부품은? (추론 필요)', '2번 기어박스의 바로 아래 부품은?'], avoid: ['부분에 `rdfs:subClassOf` 를 쓰는 것(바퀴는 자동차의 한 종류가 아님).', '바로 아래 부분을 나열할 수 없는 이행 속성 하나만 두는 것.'] },
    quantity: { h: '단위가 있는 양', when: '단위 없는 숫자는 모호하고, 속성 이름에 넣은 단위(`weightInKg`)는 바꾸거나 견줄 수 없습니다. QUDT나 OM 같은 공용 단위 어휘를 써서 값과 단위를 함께 둡니다.', cq: ['어떤 단위로 기록했든 1kg보다 무거운 시료는?', '단위가 빠진 측정값은?'], avoid: ['단위마다 속성을 하나씩 만드는 것.', '리터럴 안에 글자로 쓴 단위("2.5 kg").'] },
    codes: { h: '코드 목록: 클래스가 아니라 개념', when: '사람이 골라 쓰는 색, 상태, 분류는 사물의 종류가 아니라 값입니다. 여러 언어의 라벨과 상하위 연결이 있는 SKOS 개념 체계로 만들고, 객체 속성으로 가리킵니다.', cq: ['빨간색 계열인 제품은?', '각 색의 한국어 이름은?'], avoid: ['개체 없이 코드마다 클래스를 만드는 것.', '조금씩 어긋나는 자유 입력 값("Red", "red ", "RED").'] },
  },
});

const JA = build({
  title: 'オントロジー設計パターン',
  lede: 'ほぼすべてのオントロジーで出会うモデリングの問題を六つ取り上げます。それぞれに分析ツールで開ける Turtle のパターン、答えられるようになる質問、避けられる誤りをまとめました。',
  description: 'Turtle の例付きのオントロジー設計パターン：n 項関係、時間とともに変わる関係、役割、部分と全体、単位付きの量、コード一覧。',
  open: '分析ツールで開く', asks: '答えられるようになる質問：', avoid: '避けられること：',
  p: {
    nary: { h: '参加者が三つ以上の関係', when: '診断は患者と病気を結びますが、誰が下したか、どれくらい確かかも記録したいものです。プロパティは二つしか結べないので、関係そのものをクラスにし、参加者ごとにプロパティを置きます（W3C の n 項関係、パターン 1）。', cq: ['この医師が確信度 0.7 以上で下したインフルエンザの診断は？', '診断が二つ以上ある患者は？'], avoid: ['`hasDiseaseWithCertainty80` のようなプロパティ。', '多くのツールが無視するトリプルへの注釈。'] },
    time: { h: '時間とともに変わる関係', when: '人は勤め先を変え、機器は部屋を移ります。単なる `worksFor` ではいつのことか言えないので、期間ごとに開始と終了を持つ個体を作ります。PROV-O の qualified な用語も同じ考え方です。', cq: ['2021 年 1 月 1 日に Acme で働いていたのは誰？', 'この人は今どこで働いている？'], avoid: ['古い値を上書きして履歴を失うこと。', '複数の `worksFor` のどれが現在か分からないこと。'] },
    role: { h: '生じては消える役割', when: '患者や看護師は、人がある文脈で担うことであって、その人が何であるかではありません。`Patient` を `Person` のサブクラスにすると、一人が両方であるときや役割が終わったときに破綻します。役割は人が担う別の個体にします。', cq: ['市立病院の看護師のうち、その病院の患者でもある人は？', 'この人はどこでどんな役割を担っている？'], avoid: ['組み合わせごとの多重継承（`NursePatient`）。', '役割が終わったときに人の型を消すこと。'] },
    part: { h: '部分と全体', when: 'どの深さの部分もすべて必要な質問もあれば、直下の部分だけが必要な質問もあります。前者には推移的な `partOf` を、後者には推移的でない `directPartOf` をそのサブプロパティとして置き、逆方向の逆プロパティも置きます。', cq: ['プレス 1 の中のどこかにある部品は？（推論が必要）', 'ギアボックス 2 の直下の部品は？'], avoid: ['部分に `rdfs:subClassOf` を使うこと（車輪は車の一種ではない）。', '直下の部分を列挙できない推移プロパティ一つだけにすること。'] },
    quantity: { h: '単位付きの量', when: '単位のない数は曖昧で、プロパティ名に入れた単位（`weightInKg`）は換算も比較もできません。QUDT や OM のような共通の単位語彙を使い、値と単位を一緒に持たせます。', cq: ['どの単位で記録されていても 1 kg より重い試料は？', '単位の抜けた測定値は？'], avoid: ['単位ごとにプロパティを作ること。', 'リテラルの中に文字で書いた単位（"2.5 kg"）。'] },
    codes: { h: 'コード一覧：クラスではなく概念', when: '人が選ぶ色・状態・区分は、物の種類ではなく値です。多言語のラベルと上位・下位のつながりを持つ SKOS の概念スキームとして作り、オブジェクトプロパティで指します。', cq: ['赤系統の製品は？', '各色の韓国語のラベルは？'], avoid: ['個体のないままコードごとにクラスを作ること。', '少しずつずれる自由入力の値（"Red", "red ", "RED"）。'] },
  },
});

const ZH = build({
  title: '本体设计模式',
  lede: '几乎每个本体都会遇到的六个建模问题。每个问题都给出可以在分析工具中直接打开的 Turtle 模式、借此能回答的问题，以及能避免的错误。',
  description: '带 Turtle 示例的本体设计模式：n 元关系、随时间变化的关系、角色、部分与整体、带单位的量、代码列表。',
  open: '在分析工具中打开', asks: '借此能回答的问题：', avoid: '能避免的问题：',
  p: {
    nary: { h: '参与者多于两个的关系', when: '诊断连接患者和疾病，但还需要记录是谁做出的诊断以及确定程度。属性只能连接两个事物，因此把关系本身建成一个类，每个参与者对应一个属性（W3C n 元关系，模式 1）。', cq: ['这位医生以 0.7 以上的确定度做出的流感诊断有哪些？', '有两个以上诊断的患者有哪些？'], avoid: ['类似 `hasDiseaseWithCertainty80` 的属性。', '大多数工具会忽略的三元组注释。'] },
    time: { h: '随时间变化的关系', when: '人会换工作，设备会换房间。简单的 `worksFor` 无法说明时间，因此为每个时期建立一个有开始和结束的个体。PROV-O 的 qualified 术语也采用同样的思路。', cq: ['2021 年 1 月 1 日谁在 Acme 工作？', '这个人现在在哪里工作？'], avoid: ['覆盖旧值而丢失历史。', '多个 `worksFor` 值中无法判断哪个是当前的。'] },
    role: { h: '会出现也会结束的角色', when: '患者或护士是一个人在某个情境中所承担的，而不是这个人是什么。把 `Patient` 设为 `Person` 的子类，在一个人同时是两者或不再是时就会出问题。角色应作为人所承担的独立个体。', cq: ['市立医院的护士中，同时也是该医院患者的有谁？', '这个人在哪里承担什么角色？'], avoid: ['为每种组合建立多重继承（`NursePatient`）。', '角色结束时删除人的类型。'] },
    part: { h: '部分与整体', when: '有的问题需要任意深度的所有部分，有的只需要直接部分。前者用传递的 `partOf`，后者用不传递的 `directPartOf` 作为其子属性，并为反方向设置逆属性。', cq: ['1 号冲压机内部任何位置的零件有哪些？（需要推理）', '2 号齿轮箱的直接部件有哪些？'], avoid: ['用 `rdfs:subClassOf` 表示部分（车轮不是汽车的一种）。', '只用一个无法列出直接部分的传递属性。'] },
    quantity: { h: '带单位的量', when: '没有单位的数字含义不清，写在属性名里的单位（`weightInKg`）无法换算或比较。使用 QUDT 或 OM 等通用单位词汇，让数值和单位一起出现。', cq: ['无论以何种单位记录，重量超过 1 kg 的样品有哪些？', '哪些测量值缺少单位？'], avoid: ['每种单位建一个属性。', '把单位当文字写在字面量里（"2.5 kg"）。'] },
    codes: { h: '代码列表：概念而不是类', when: '人们从中选择的颜色、状态、类别是值，而不是事物的种类。把它们建成带多语言标签和上下位链接的 SKOS 概念体系，并用对象属性指向它们。', cq: ['哪些产品属于红色系？', '每种颜色的韩语名称是什么？'], avoid: ['为每个代码建一个没有个体的类。', '逐渐走样的自由文本值（"Red"、"red "、"RED"）。'] },
  },
});

export const PATTERN_PAGES = { en: EN, ko: KO, ja: JA, 'zh-Hans': ZH };
