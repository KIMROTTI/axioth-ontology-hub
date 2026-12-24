# Axioth Ontology Hub

[English](README.md) | 한국어

공개 온톨로지를 찾고, 서로 어떻게 이어지는지 보고, 무엇을 뜻하는지 읽고, 그 바탕 개념을 배우는 웹사이트입니다.

공개 레지스트리에서 온톨로지와 어휘를 모아 관련 논문·표준·저장소와 연결하고, 클래스와 관계를 그림으로 보여 주며, 내 온톨로지를 카탈로그에 비춰 볼 수 있게 합니다.

![실시간 온톨로지 지도가 있는 홈 화면](docs/images/home.png)

## 할 수 있는 것

- **카탈로그 탐색**: 온톨로지·어휘 약 2,630개를 분야, 수집원, 라이선스 표기, 파싱 상태, 최근 1년 안에 바뀌었는지로 검색하고 걸러 봅니다. 페이지마다 저장소나 정의 파일이 마지막으로 바뀐 날을 보여 줍니다.
- **용어로 찾기**: `Patient`, `hasPart` 같은 개념 이름을 넣으면 그것을 정의한 모든 온톨로지를 정의·상위 클래스와 함께 나란히, 많이 재사용되는 순으로 보여 줍니다(파싱한 2,389개 온톨로지의 이름 약 110만 개, 동의어 포함).
- **분야별 기본 세트**: 분야마다 그 분야 온톨로지들이 카탈로그 전체보다 유난히 많이 가져다 쓰는 온톨로지를 보여 줍니다(보건: OGMS, BFO, OBI, RO / 센서·건물: SAREF, SOSA, Time). 어느 분야에서나 쓰는 메타데이터 어휘는 따로 모았습니다.
- **근거 있는 연결 보기**: 정의 파일과 레지스트리에서 뽑은 관계 약 21,000건(가져오기, 의존, 용어 재사용)을 출처와 함께 보여 줍니다. 카탈로그의 3분의 1가량(약 950개)은 소스 저장소와, 약 300개는 논문·표준 508건과 연결되어 있으며 논문 대부분에 저자·연도·게재처가 있습니다.
- **한눈에 읽기**: 정의 파일을 파싱한 약 2,320개에 대해 중심 클래스, 예시 문장, 클래스 계층 트리, SVG·PNG로 저장할 수 있는 클래스 그래프를 제공합니다. 모든 온톨로지 페이지는 재사용 준비도 신호(라이선스, 영구 네임스페이스, 버전 IRI, 파일 읽힘, 라벨·정의가 있는 용어 비율, 저장소)를 보여 주고, 바로 복사해 쓸 수 있는 시작 코드(Turtle 가져오기, SPARQL 질의, Python rdflib 불러오기, `/badge/<slug>.svg` 로 제공하는 README 배지)도 제공합니다. 클래스 사이의 관계는 속성의 정의역·치역과 OWL 클래스 제약에서 읽습니다.
- **지도**: 온톨로지 하나가 점 하나이고 53개 분야로 모여 있습니다. 분야를 고르면 그 분야의 온톨로지와 키워드가 나옵니다.
- **내 온톨로지 분석하기**: Turtle 파일(또는 공개된 파일의 주소)을 넣으면 같은 읽기·트리·그래프와 함께, 카탈로그의 어떤 온톨로지를 이미 가져다 쓰는지, 거기서 가져다 쓴 용어가 실제로 있는지 알려 줍니다(철자가 틀린 `foaf:Name`, 지어낸 `prov:Actvity`, 폐기된 용어를 가장 가까운 실제 이름과 함께 표시). 품질 점검은 라벨·정의·정의역·치역 누락, 내 네임스페이스에서 선언 없이 쓴 용어, 고립된 클래스, 계층 순환, 이름 규칙, 헤더 정보 같은 흔한 실수를 보여 줍니다. 내 용어와 이름이 같은 허브 온톨로지의 용어를 정의와 함께 정렬 후보로 보여 주고, 정말 맞는 것에 SKOS 매핑 관계를 골라 SSSOM으로 내보낼 수 있습니다. 모든 클래스와 속성을 정의·계층·정의역·치역과 함께 담고 용어마다 앵커가 있는 문서 페이지(HTML 파일 하나)도 내려받을 수 있습니다. 분석은 링크로 공유할 수 있습니다. 주소로 불러온 파일은 그 주소로, 붙여 넣은 파일은 링크의 `#` 뒤에 담아 보내므로 서버에 아무것도 저장하지 않습니다. 트리플 패턴이나 SPARQL 1.1로 질의하고 Turtle·N-Triples·TriG·N-Quads로 변환할 수 있습니다. 파싱은 [N3.js](https://github.com/rdfjs/N3.js)로, SPARQL은 [Oxigraph](https://github.com/oxigraph/oxigraph)로 브라우저 안에서 합니다.
- **전문가 없이 역량 질문 만들기**: 온톨로지의 목적을 적으면 언어 모델로 질문 후보를 만들고, 질문마다 그 개념을 정의한 관련 온톨로지 수를 보여 주며, 범위 질문과 검증 질문을 나누고, 답이 공리가 되는 설계 결정 질문을 덧붙입니다. 온톨로지와 예시 데이터를 붙여 넣으면 검증 질문을 SPARQL 테스트로 돌리고, 답으로 만든 SHACL 형태로 데이터를 검사합니다. 전문가용 검토지, Turtle 뼈대, SHACL 형태, SPARQL 테스트, 커밋할 때마다 그 테스트를 돌리는 GitHub Actions 작업 파일, 논문 방법 절용 기록으로 내보낼 수 있습니다.
- **데이터로 온톨로지 만들기**: `/make/from-data` 에 SQL 스키마(외래키가 있는 CREATE TABLE, 원하면 COMMENT ON과 INSERT 몇 줄)를 붙여 넣으면, 테이블은 클래스로, 열은 속성으로, 외래키는 관계로, 순수 연결 테이블은 두 클래스 사이의 관계로, 자기 열이 있는 연결 테이블은 그 자체를 클래스로 만듭니다. Turtle 초안, 기본키로 IRI를 만드는 W3C R2RML 매핑, RDF로 바꾼 샘플 데이터, 그리고 인스턴스 수·관계 따라가기·없는 대상을 가리키는 외래키를 확인하는 브라우저 테스트가 나옵니다. 모델링 제안은 코드 목록(ENUM, CHECK IN, 종류가 적은 샘플 값 → SKOS 개념 체계), 식별자(`owl:hasKey`), 열 이름에서 읽은 단위(QUDT), 사건, 기간이 있는 관계, 역할, 자기 참조를 짚고 설계 패턴으로 이어 주며, 적용할 수 있는 것은 클릭 한 번으로 온톨로지·매핑·테스트를 함께 바꿉니다. 재사용 후보는 허브의 용어 색인에서 찾고, 원하면 AI가 스키마만 보고 이름·라벨·정의를 다듬습니다. 샘플 데이터는 브라우저 밖으로 나가지 않습니다.
- **설명으로 검색**: 이름 대신 문장을 넣으면 설명이 비슷한 온톨로지를 목록에 덧붙여 보여 줍니다.
- **활용 사례 보기**: 공개 사례 14건(웹 검색의 Schema.org, Wikidata, Gene Ontology, CELLxGENE, Europeana, BBC 등)에 대해 무엇을 만들었고 왜 의미가 있었는지 정리했고, OBO 레지스트리에 보고된 사용처도 함께 보여 줍니다.
- **왜 온톨로지인가부터**: "RDB로 조인하면 되지 않나", "벡터 DB나 더 큰 모델이면 되지 않나"라는 흔한 반론에 그림, 벤치마크와 그 한계를 들어 답하고, 온톨로지가 필요 없는 경우도 알려 줍니다. 소개 페이지는 사이트가 하는 일, 데이터의 출처, 하지 않는 일을 설명합니다.
- **패턴으로 모델링하기**: 설계 패턴 여섯 가지(n항 관계, 시간에 따라 바뀌는 관계, 역할, 부분-전체, 단위가 있는 양, 코드 목록)를 분석 도구에서 바로 열 수 있는 Turtle, 답할 수 있는 질문, 피할 수 있는 실수와 함께 보여 줍니다. 영구·버전 IRI 붙이는 법도 안내합니다.
- **개념 배우기**: 다섯 부(기초, 표현과 연결, 묻기, 설계와 품질, 활용)로 나눈 24개 수업과 85개 용어집, 더 읽을 논문·책·명세 40건이 있습니다. 수업마다 따라 쓰는 코드 패널이 있고, 목차에는 읽는 사람에 맞춘 시작 경로가 있습니다.

화면은 영어, 한국어, 일본어, 중국어 간체로 제공됩니다.

| 분야별로 모은 지도 | 온톨로지 상세 |
| --- | --- |
| ![분야별로 모은 온톨로지 지도](docs/images/map.png) | ![PROV-O 상세 화면](docs/images/detail.png) |

![분석 도구에서 PROV-O에 트리플 패턴으로 질문하는 화면](docs/images/lab.png)

수치는 2026-12-09 수집 기준이며 수집할 때마다 달라집니다.

[공개 도구](https://www.axioth.com/ko/make)에서 로그인 없이 시작합니다. 통합 작업대에서 **Workspace에서 이어가기**를 눌러 새 탭으로 초안을 보낸 뒤 **초안 가져오기**를 선택하세요. [전체 도구와 프로젝트 기능의 구분](docs/adr/0022-public-tools.md)

### 브라우저에 저장한 초안 찾기

작업할 때 쓴 허브 주소와 브라우저 프로필에서 [프로젝트](https://www.axioth.com/ko/make/flow) 또는 [질문](https://www.axioth.com/ko/make/questions)을 열어 프로젝트 JSON이나 `questions.json`을 내려받습니다. Workspace에 로그인해도 브라우저의 자료가 옮겨지지 않습니다. 다른 도구와 이전 주소는 [경로 목록](docs/adr/0021-workspace-login.md)에 있습니다.

## 시작하기

필요한 것: Node.js 20.9 이상 (Node 24에서 개발했습니다).

```bash
git clone https://github.com/KIMROTTI/axioth-ontology-hub.git
cd axioth-ontology-hub
pnpm install --frozen-lockfile
pnpm run ingest     # 카탈로그를 data/ 에 수집 (처음에는 25–35분, 네트워크 필요)
pnpm run dev        # http://localhost:3000
```

수집한 데이터는 저장소에 포함되어 있지 않으므로, `pnpm run ingest` 를 한 번 돌려야 사이트에 내용이 나옵니다. 프로젝트의 Blob 저장소에 접근할 수 있으면 `pnpm run data:pull` 로 마지막 수집본을 대신 내려받을 수 있습니다. 운영 빌드는 `pnpm run build && npm start` 입니다.

### 데이터 수집

`pnpm run ingest` 는 레지스트리 메타데이터와 정의 파일을 받아 파싱하고, 관계를 도출하고, 유사도를 계산해 `data/` 에 JSON으로 씁니다. 단계별로 건너뛸 수 있습니다.

| 옵션 | 효과 |
| --- | --- |
| `--skip-obo-files` | OBO 정의 파일을 받지 않고 파싱하지 않음 |
| `--skip-lov` | Linked Open Vocabularies 전체를 건너뜀 |
| `--skip-lov-files` | LOV 메타데이터만 받고 보관 파일은 파싱하지 않음 |
| `--skip-bioregistry` | Bioregistry 전체를 건너뜀 |
| `--skip-bioregistry-files` | Bioregistry 메타데이터만 받고 정의 파일은 파싱하지 않음 |
| `--skip-tib`, `--skip-tib-files` | TIB Terminology Service 전체, 또는 정의 파일만 건너뜀 |
| `--skip-aberowl`, `--skip-aberowl-files` | AberOWL 전체, 또는 미러 파일만 건너뜀 |
| `--skip-github` | GitHub API로 저장소 정보를 조회하지 않음 |

메타데이터만으로 빠르게 처음 돌려 보려면:

```bash
pnpm run ingest --skip-obo-files --skip-lov-files --skip-bioregistry-files --skip-tib-files --skip-aberowl-files
```

수집기는 HTTP(S)로만 받고, 내부 주소를 거부하며, 리다이렉트 횟수를 제한하고, 파일당 12MB에서 멈춥니다. 받은 것을 실행하지 않습니다.

### 역량 질문

`/make/questions` 화면은 온톨로지가 무엇에 답해야 하는지 물어볼 분야 전문가가 없을 때를 위한 것입니다. 맨 위에는 실제로 만든 결과를 그대로 실은 예시 세 가지(병원, 연구실, 공장)가 있고(`content/cq-samples.ts`), 누르면 그 목적이 입력란에 들어갑니다. 온톨로지를 무엇에 쓰는지 몇 문장으로 적고 버튼 하나를 누르면 됩니다.

1. 작은 모델이 목적을 영어 검색어로 바꾸고, 허브가 카탈로그 전체에서 관련 온톨로지를 찾습니다. 목적은 어느 언어로 적어도 됩니다.
2. 언어 모델이 목적만 보고 질문 후보를 씁니다.
3. 별도 호출이 질문마다 그 온톨로지들이 정의한 개념을 맞추고, 범위 질문인지 검증 질문인지, 검증 질문이면 데이터·스키마·공리 중 무엇으로 확인하는지 표시합니다. 허브는 고른 온톨로지 중 몇 개가 그 개념을 정의하는지 세고(카탈로그 전체에서 흔한 이름은 빼고), 그 뒤에 있는 표준과 가장 많이 재사용되는 온톨로지를 보여 줍니다.

**전문가 패널**(선택): 2단계 대신, 언어 모델이 목적에 맞춰 관점이 서로 다른 전문가 2~5명을 제안합니다. 예를 들면 데이터를 기록하는 사람, 그 데이터로 결정하는 사람, 시스템을 관리하는 사람, 감사하는 사람입니다. 역할과 관심사는 고칠 수 있습니다. 전문가들은 서로의 초안을 보지 않고 각자 질문을 쓰고, 이어서 호출 하나가 패널의 검토를 흉내 냅니다. 같은 것을 묻는 초안을 합치고, 빈 곳을 채우고, 질문마다 누가 제안하고 동의하고 반대했는지 남깁니다. 패널이 합의하지 못한 점(범위, 용어의 뜻, 모델링 방식)은 실제 전문가에게 확인할 쟁점으로 따로 모아 검토지에 넣습니다. 전문가는 모델이 흉내 내는 관점일 뿐 실제 사람이 아니며, 화면에도 그렇게 밝힙니다. 패널로 한 번 만드는 데 1분 정도 걸리고 생성 횟수를 두 번 씁니다. 코드는 `src/lib/cqpanel.ts`에 있습니다.

남긴 질문의 개념으로부터 설계 결정 질문도 틀로 만듭니다(언어 모델을 쓰지 않음). 클래스마다 상위 범주(BFO 지속체·발생체)와 경직성, 두 클래스가 겹칠 수 있는지, 속성마다 개체를 가리키는지 값을 가리키는지, 정의역·치역, 대칭, 이행, 하나 대 여럿, 셋 이상의 참여자를 묻고, 답은 공리가 됩니다. 질문 유형은 Keet와 Khan의 [Discerning and Characterising Types of Competency Questions for Ontologies](https://arxiv.org/abs/2412.13688)를 따랐습니다.

근거로 쓸 온톨로지를 바꾸고, 질문을 고치거나 빼고, 우선순위를 매기고, 겹치지 않게 더 만들 수 있습니다. 남긴 질문을 근거 온톨로지마다 얼마나 덮는지(온전히·일부) 순위로 보여 주고, 가장 많은 개념을 덮는 작은 조합도 제안합니다.

초안을 검증하려면 온톨로지와 예시 데이터를 Turtle로 붙여 넣습니다. 질문마다 기대는 개념 중 초안에 이미 있는 것을 보여 주고, 이어서 두 가지를 합니다.

- **SPARQL 테스트**: 모델이 검증 질문을 SELECT나 ASK 질의로 바꿉니다. 초안의 클래스·속성을 쓰고, 초안이 없으면 Turtle 뼈대의 이름을 씁니다. 보내는 것은 질문과 그 이름들뿐입니다. 질의는 브라우저에서 Oxigraph로 실행하며, 데이터가 답을 내면 통과입니다. 어휘로 표현할 수 없는 질문은 질의 없이 무엇이 빠졌는지 적어 둡니다. 질의는 고쳐서 다시 실행할 수 있습니다.
- **SHACL**: 설계 결정 답 중 SHACL Core로 적을 수 있는 것(정의역·치역, 값 하나, 개체·값, 겹침 불가)을 형태로 만들고, 이름이 맞으면 초안의 IRI를 씁니다. 데이터는 브라우저에서 [rdf-validate-shacl](https://github.com/zazuko/rdf-validate-shacl)로 검사하며, 형태 중 몇 개가 실제로 검사할 대상을 찾았는지 함께 보여 줘서 빈 통과를 막습니다.

내보내기는 전문가용 검토지(인쇄·PDF), Markdown, CSV, 공리와 기존 온톨로지의 같은 이름 용어를 재사용 후보로 담은 Turtle 뼈대, SHACL 형태, SPARQL 테스트, 커밋할 때마다 rdflib로 그 테스트를 돌려 답을 잃은 질문이 생기면 실패하는 GitHub Actions 작업 파일, 그리고 논문의 방법 절에 쓸 수 있도록 모델·프롬프트 판·근거 온톨로지·테스트·모든 수정 내역을 담은 JSON 기록입니다. 작업 내용은 브라우저에만 저장됩니다.

`scripts/eval/cq.mjs` 는 공개된 역량 질문 모음(온톨로지 5개, 질문 234개, [Wiśniewski 외](https://github.com/CQ2SPARQLOWL/Dataset)) 중 몇 개를 초안이 다시 만들어 내는지 잽니다. 개념 목록을 주고 거기에 맞춰 쓰게 했을 때는 14%로, 같은 모델에 목적만 준 35%보다 낮았습니다. 그래서 지금은 목적만 보고 쓴 뒤 개념을 따로 맞추며, 그 결과는 27%(같은 실행에서 목적만 준 경우 32%)입니다. 각 수치는 Claude Sonnet 5.5로 한 번 실행한 결과이고(지금 기본값인 Claude Haiku 5.5로는 아직 재지 않았습니다), 같은 질문인지는 모델이 판정했으며 사람이 검수하지 않았습니다.

설정:

| 변수 | 용도 |
| --- | --- |
| `OPENROUTER_API_KEY` | 질문 생성에 필요합니다. 없으면 관련 온톨로지와 그 개념까지만 보여 주고 질문은 만들지 않습니다 |
| `OPENROUTER_MODEL` | 질문과 SPARQL 테스트를 쓰는 모델 (기본값 `anthropic/claude-haiku-5.5`) |
| `OPENROUTER_FAST_MODEL` | 검색어 추출과 개념 맞추기에 쓰는 모델 (기본값 `anthropic/claude-haiku-5.5`) |
| `CQ_DRAFT_PER_10MIN`, `CQ_DRAFT_PER_DAY`, `CQ_PLAN_PER_10MIN` | 주소별 10분 생성 횟수(기본값 5), 하루 생성 횟수(20), 10분 검색 횟수(10) |
| `CQ_DAILY_LIMIT` | 사이트 전체의 하루 생성 횟수 (기본값 300) |
| `CQ_DISABLED` | `1`로 두면 코드를 바꾸지 않고 질문 생성을 멈춥니다. Vercel에서 환경 변수는 다음 배포부터 적용됩니다 |
| `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` | 선택. 요청 수를 Upstash Redis에서 세어 모든 서버 인스턴스가 같은 한도를 씁니다 (`KV_REST_API_URL`, `KV_REST_API_TOKEN` 도 됩니다) |

질문 한 번 생성에 모델 호출이 세 번 들어가므로, API(`src/lib/cqguard.ts`)가 모델까지 가는 요청을 제한합니다.

- 이 화면에서 보낸 요청만 받고, 본문은 24KB까지입니다.
- 목적은 10~500자, 8줄 이내여야 하고 대부분 글자로 되어 있어야 합니다.
- 질문 생성은 검색 단계에서 받은 표가 있어야 합니다. 표는 1시간 동안, 발급받은 주소와 같은 목적에만, 8번까지 쓸 수 있습니다.
- 같은 목적으로 다시 찾으면 앞서 뽑은 검색어를 쓰고 모델을 부르지 않습니다.
- 서버 인스턴스 하나에서 동시에 기다리는 모델 요청은 4개까지입니다.
- 더 만들 때 보내는 기존 질문 목록은 40개, 6,000자까지만 씁니다.

Upstash가 없으면 요청 수를 각 서버 인스턴스의 메모리에서 세므로, 인스턴스가 여럿 뜨면 한도도 그만큼 늘어납니다. OpenRouter 키에 사용 한도를 걸고, Vercel에서는 방화벽에 `/api/cq` 요청 제한 규칙을 걸어 두세요. 실제로 지켜지는 한도는 그것입니다.

### API와 MCP

읽기 전용이고 키가 필요 없으며, CORS가 열려 있고 주소마다 1분에 60번까지 받습니다. 화면과 같은 규칙을 씁니다.

| 주소 | 돌려주는 것 |
| --- | --- |
| `GET /api/v1/ontologies?q=provenance` | 이름·접두어·주제로 찾은 온톨로지와 네임스페이스, 라이선스, 규모, 재사용 수 |
| `GET /api/v1/ontologies/{slug}` | 온톨로지 하나와 가져오는 것, 클래스·속성 일부 |
| `GET /api/v1/terms?q=Patient` | 그 이름의 클래스·속성을 정의한 온톨로지와 IRI, 정의 |
| `GET /api/v1/check?iri=…` 또는 `POST /api/v1/check` `{"iris": [...]}` | IRI가 그 온톨로지에 실제로 있는지. 없거나 폐기된 것은 가장 가까운 실제 이름과 함께 |

`/api/mcp` 의 MCP 서버(Streamable HTTP, 상태 없음)는 같은 기능을 도구로 제공합니다: `search_ontologies`, `get_ontology`, `search_terms`, `check_iris`. MCP 클라이언트에 원격 HTTP 서버로 추가하면(예: `claude mcp add --transport http axioth https://www.axioth.com/api/mcp`) 코딩 에이전트가 RDF를 쓰기 전에 용어를 확인할 수 있습니다.

### 배포에 쓰는 데이터

수집할 때마다 정의 파일이 바뀐 온톨로지는 용어 목록 전체를 지난 수집과 견주어, 추가·삭제된 용어를 `data/history.json` 에 남깁니다(온톨로지 페이지의 '수집 사이의 변경'). 이를 위해 지난 수집의 `data/` 를 지우지 말고 두거나, 먼저 `data:pull` 로 받아 두세요.

배포된 사이트는 빌드하면서 수집하지 않습니다. 수집한 `data/` 폴더를 묶음 하나로 Vercel Blob 저장소에 올려 두고, 빌드가 그것을 내려받습니다.

```bash
pnpm run ingest      # 로컬에서 수집
pnpm run data:push   # data/를 묶어 Blob 저장소에 올림
pnpm run data:pull   # 내려받아 풂 (Vercel 빌드가 실행하는 명령)
```

Vercel 빌드는 프로젝트에 연결된 Blob 저장소로 인증합니다. 로컬에서는 `BLOB_READ_WRITE_TOKEN`을 `.env.local`에 적습니다. 사이트는 마지막으로 올린 데이터를 보여 주므로, 새로 수집한 내용은 `data:push` 후 다시 배포해야 반영됩니다.

### 수집 실행 (`pnpm run collect`)

`pnpm run collect`(= `bash scripts/collect.sh`)가 수집 한 번을 처음부터 끝까지 돌립니다. ROBOT과 Java 21을 `~/.local/share/axioth-tools`에 받아 두고(처음 한 번), 수집(ROBOT·OLS4·Wikidata 포함, 파일 상한 64MB) → 묶음 검사 → `data:push` → 재배포 순서로 진행합니다. 재배포는 `.env.local`에 `VERCEL_DEPLOY_HOOK`이 있으면 그 훅으로, 없고 `--redeploy-commit`을 주면 `prod`에 빈 커밋을 푸시해서 합니다. 원격 prod와 일치하는 prod 또는 분리된 HEAD에서만 재배포합니다. 훅도 prod를 대상으로 설정하세요. 수집 기록은 `data-collect.log`에 남습니다.

로컬 Orca의 "axioth 수집 봇"이 이 스크립트를 실행하고 결과를 그 봇 채팅에 보고합니다. 봇에 연결된 자동화 "axioth 데이터 수집"으로 실행합니다. 일정은 꺼 두었으므로 Orca의 자동화 화면에서 실행하거나 `orca automations run --id 31862b93-8c96-460d-a7ed-68b106fb4b5a`로 실행합니다. 배포된 사이트(Vercel)에서 돌리지 않는 이유는, 수집이 30–90분과 메모리 최대 12GB, Java(ROBOT)를 쓰는데 Vercel 함수는 한 번에 최대 약 13분, 메모리 4GB이고 Java를 쓸 수 없기 때문입니다.

`BIOPORTAL_API_KEY`, `AGROPORTAL_API_KEY`, `ECOPORTAL_API_KEY`, `MATPORTAL_API_KEY`를 `.env.local`에 넣으면 그 포털도 수집합니다(모두 무료 계정에서 발급).

### 수집기의 동작과 옵션

- **증분 수집**: 주소마다 ETag·Last-Modified·SHA-256을, 파일마다 추출 결과를 `data-cache/` 에 남깁니다. 서버가 "바뀌지 않음"이라 하거나 받은 파일이 같으면 다시 파싱하지 않습니다. `--no-cache` 로 끕니다.
- **다른 OWL 문법**: `ROBOT_JAR`(robot.jar 경로)와 Java가 있으면 OWL/XML, 함수형, 맨체스터, OBO 형식을 ROBOT으로 Turtle로 바꿔 읽습니다. 가져오기(imports)는 따라가지 않습니다.
- **파일 크기 상한**: 기본 12MB, `INGEST_MAX_MB` 로 늘립니다(`pnpm run collect`는 64MB).
- **EBI OLS4 보충**: 정의 파일을 읽지 못한 항목 중 OLS4에 있는 것은 규모와 상위 구조(클래스 최대 500개)를 OLS4 API에서 받습니다. `--skip-ols`.
- **Wikidata**: 공식 사이트 주소나 LOV 식별자가 같은 항목에서 한국어·일본어·중국어 이름과 Wikidata 링크를 붙입니다. `--skip-wikidata`.

## 데이터 출처

| 출처 | 가져오는 것 |
| --- | --- |
| [OBO Foundry 레지스트리](https://obofoundry.org) | 생명과학 온톨로지의 메타데이터, 문헌, 저장소, 의존 관계 |
| [Linked Open Vocabularies](https://lov.linkeddata.es/dataset/lov/) | 범용 어휘, 키워드, 재사용 집계, 보관된 버전 파일 |
| [Bioregistry](https://bioregistry.io) | 정의 파일이 있는 추가 온톨로지와 문헌·저장소·라이선스 |
| [TIB Terminology Service](https://terminology.tib.eu/ts/) | 공학·재료·화학·건축 분야 온톨로지와 라이선스·저장소 |
| [AberOWL](http://aber-owl.net/) | 다른 포털의 생의학 온톨로지 미러와 보고된 클래스 수 |
| [GitHub API](https://docs.github.com/en/rest) | 저장소 설명, 라이선스, 최근 변경일 (토큰이 있을 때만) |
| [Crossref](https://www.crossref.org), [DataCite](https://datacite.org), [PubMed](https://pubmed.ncbi.nlm.nih.gov) | DOI나 PubMed 번호로 조회한 논문의 저자, 연도, 게재처 |
| 발행처의 정의 파일 | 클래스, 속성, 버전, 라이선스 표기 |

카탈로그는 2,628개입니다. LOV 862, Bioregistry 713, AberOWL 644, OBO 269, TIB 90, 직접 고른 것 50입니다. 여러 출처에 있는 항목은 하나로 합칩니다(635개가 둘 이상의 출처에 등재). 기준은 네임스페이스 IRI이고, TIB는 제목이 같을 때, AberOWL은 약칭과 이름이 함께 맞을 때도 합칩니다. 수집원별 상태와 결과, API 키 필요 여부는 `docs/data-sources.md` 에 있습니다. 이름·정의·설명은 각 발행처의 것이며 해당 조건을 따릅니다. 이 프로젝트는 링크를 걸고 추출한 일부를 보여 줍니다.

### 데이터를 보여 주는 원칙

- 관계는 정의 파일이나 레지스트리에 적혀 있을 때만 기록하고, 출처를 함께 표시합니다.
- 유사도는 설명과 용어 라벨의 단어 겹침으로 계산합니다. 관계와 구분해 점선으로, 후보로만 보여 줍니다.
- 클래스·속성 수는 파일에 직접 적힌 것만 센 값입니다. 가져오기와 추론은 포함하지 않습니다.
- 파싱하지 않은 파일은 미확인으로 표시하고, 실패는 이유와 함께 기록합니다.
- 논문은 레지스트리나 정의 파일이 직접 가리킨 것만 연결합니다. 온톨로지 이름으로 검색해서 붙이지 않습니다.
- 정의 파일에서 읽은 DOI는 Crossref나 DataCite가 확인하고 논문·책·보고서로 분류한 것만 등록합니다.
- 파일을 파싱하지 못했지만 레지스트리가 규모를 알려 주는 경우, 그 수치는 직접 센 값이 아니라 보고된 값으로 표시합니다.
- 분야는 레지스트리가 주는 것이 있으면 그대로 씁니다. 없으면 키워드 규칙(`scripts/ingest/domains.mjs`)으로 정하고, 규칙으로 정해지지 않는 항목은 이름·설명·클래스 이름을 보고 직접 지정했습니다(`content/seeds/domain-overrides.json`). 지도에서 큰 분야를 더 잘게 나눈 것도 규칙 기반입니다(`src/lib/areas.ts`). 편의를 위한 것이며 공식 분류가 아닙니다. 근거가 없는 4개는 미분류로 남아 있습니다.

## 구성

| 위치 | 내용 |
| --- | --- |
| `src/app/[locale]/` | 화면: 홈, 온톨로지, 지도, 만들기(`/make`: 역량 질문, 데이터로 만들기, 내 온톨로지 분석), 사례(`/cases`: 실제 활용 사례와 데모 두 개), 논문·표준, 저장소, 비교, 학습, 블로그, 소개 |
| `src/app/api/cq/route.ts`, `src/lib/cq.ts`, `src/lib/cqdesign.ts`, `src/lib/cqguard.ts`, `src/lib/llm.ts`, `src/components/CqBuilder.tsx`, `src/components/CqSamples.tsx` | 역량 질문: 관련 온톨로지 찾기, 질문 작성과 개념 맞추기, SPARQL 테스트 작성, 설계 결정 질문 틀과 공리·SHACL 형태, 남용 방지, OpenRouter 호출, 화면과 예시 |
| `src/lib/rdfrun.ts` | 브라우저에서 SPARQL(Oxigraph, WebAssembly)과 SHACL 검증. 쓸 때만 불러옴 |
| `scripts/build/copy-wasm.mjs` | `dev`, `build` 전에 Oxigraph의 WebAssembly 파일을 `public/vendor/` 로 복사 |
| `scripts/build/term-index.mjs` | `dev`, `build` 전에 `data/terms/` 에서 용어 이름 색인(`data/term-index.json`)을 만듦 |
| `src/components/` | 지도, 클래스 그래프, 분석 도구, 학습 데모 |
| `src/lib/` | 카탈로그 로더, 다국어, 서버와 브라우저가 함께 쓰는 용어 분석 |
| `scripts/ingest/` | 수집기(`run.mjs`), RDF 추출(`extract.mjs`), 분야 규칙(`domains.mjs`), 유사도(`similarity.mjs`), 지도 배치(`map.mjs`), 용어 이름이 카탈로그 전체에서 얼마나 흔한지(`labels.mjs`) |
| `scripts/store/blob.mjs` | `data/` 를 묶음 하나로 압축해 Vercel Blob 저장소에 올리고 내려받음 |
| `scripts/eval/cq.mjs` | 역량 질문 초안을 공개된 질문 모음과 비교하는 평가 |
| `src/app/[locale]/make/board/`, `src/components/QuestionBoard.tsx` | 질문 보드 화면: 도구의 도서관 예제로 만든 예시 보드와, 내 파일을 넣어 브라우저 안에서 만드는 같은 보드 |
| `packages/core/` | `@axioth/core`: 명령줄 도구와 사이트가 함께 쓰는 순수 로직. 브라우저와 Node 양쪽에서 돈다. SQL DDL 파서와 온톨로지·R2RML 초안(`ddl.ts`, `draft.ts`), 질문 보드 계산(`cq/`), DB에서 읽은 스키마를 DDL로 내기(`db-schema.mjs`), R2RML 읽기와 실행 계획(`r2rml.mjs`, `r2rml-plan.mjs`, `r2rml-values.mjs`), 읽기 전용 SPARQL 검사(`sparql-read.mjs`), 추론 규칙 컴파일러(`inference.mjs`), 프로젝트 파일 종류(`file-kinds.mjs`)([README](packages/core/README.md)) |
| `packages/axioth/` | 명령줄 도구 `axioth`. `axioth cq`는 질문 보드로, 프로젝트의 역량 질문, 질의, 온톨로지, 제약을 읽어 답할 수 있는 질문, 아직 없는 개념, 어떤 질문도 닿지 않는 용어를 알려 준다. 내 컴퓨터에서만 돌고 아무것도 보내지 않는다. `axioth db`는 내 PostgreSQL에 읽기 전용으로 붙어 테이블, 키, 주석, 표본 행을 읽고 접속 정보를 이 컴퓨터에만 둔다. `axioth r2rml`은 R2RML 매핑을 그 DB에 실행해 N-Quads를 낸다. W3C RDB2RDF 테스트 케이스의 R2RML 케이스 63개를 PostgreSQL 16, 17, 18에서 모두 통과한다. 매핑의 SQL은 그대로 실행되므로 믿을 수 있는 매핑만, SELECT만 가진 역할로 실행한다. `axioth load`는 매핑을 실행해 바뀌지 않는 적재본을 이 컴퓨터에 만들고(N-Quads 파일, 내장 Oxigraph), `axioth loads`로 바꾸고 되돌리며, `axioth query`로 지금 쓰는 적재본에 읽기 전용 SPARQL을 실행한다. 적재할 때 추론(RDFS에 역관계·대칭·이행·동치·속성 연쇄)을 돌려 파생 사실을 따로 두고, `axioth explain`이 파생 사실이 어떤 규칙과 전제에서 나왔는지 보여 준다. `axioth mcp`는 에이전트(Claude Code, Claude Desktop, Cursor)가 모델과 로컬 그래프를 읽는 MCP 서버다. 행 값은 사용자가 켜기 전에는 내주지 않고, 프로그램 자신은 어떤 LLM도 부르지 않는다. `axioth cq run`은 프로젝트의 역량 질문을 지금 쓰는 적재본에 실행해 판정하고, 어떤 추론 설정에서 나온 판정인지와 함께 판정 보고서를 쓴다. `axioth serve`는 127.0.0.1에 읽기 전용 API를 열어, 터미널에 뜬 일회용 코드를 페이지에 입력하면 브라우저의 Workspace 페이지가 로컬 그래프에 질의하게 한다. `axioth connect`, `login`, `link`, `push` 등은 저장소를 Axioth Workspace 프로젝트에 잇는다([README](packages/axioth/README.md)) |
| `scripts/validate/licenses.mjs` | 의존성 라이선스 점검. CI에서 돈다(`pnpm run licenses`). 공개 패키지에는 좁은 허용 목록, 사이트에는 조금 넓은 목록을 쓰고 예외는 이유와 함께 적는다 |
| `docs/adr/` | 설계 결정 기록: 무엇을 왜 정했는가 |
| `scripts/build-messages.py` | UI 메시지 원본 표. `messages/{locale}.json` 을 생성 |
| `scripts/validate/messages.mjs` | 모든 locale의 키와 매개변수가 같은지 검사 |
| `content/seeds/curated.json` | 직접 고른 온톨로지와 공식 파일 위치, Crossref에 없는 논문 |
| `content/seeds/domain-overrides.json` | 규칙으로 분류되지 않은 항목에 직접 지정한 분야, 시험용 등록이라 뺀 항목 |
| `content/examples.ts` | `/cases` 의 실제 사례 (한국어, 영어) |
| `content/pages.ts` | '왜 온톨로지인가'와 '소개' 페이지의 글, 참고 문헌, 짧은 답 (4개 언어) |
| `content/cq-samples.ts` | 역량 질문 화면 위쪽의 예시. 실제로 만든 결과와 그 날짜·모델 (4개 언어) |
| `content/learn.ts`, `content/learn-more.ts`, `content/learn-extra.ts`, `content/glossary.ts` | 수업과 용어집 (한국어, 영어). 수업 순서, 먼저 읽을 수업, 시작 경로는 `learn.ts` 에서 정한다 |
| `content/reading.ts` | 수업 목차 아래의 더 읽을거리. 서지정보는 DOI의 Crossref·DataCite 기록에서 가져옴 |
| `content/walks.ts` | 따라 쓰기 단계. 결과는 `src/lib/walk.ts` 가 계산하고, 질의는 `src/lib/sparql.ts` 의 작은 SPARQL 엔진(OPTIONAL, FILTER, UNION, 집계, 속성 경로, ASK, CONSTRUCT)이 실행한다 |
| `docs/data-sources.md` | 데이터 수집원 정리: 상태, 수집 결과, API 키, 분야를 정하는 방식 |
| `docs/data-source-candidates.md` | 수집원 후보(2026-12-15 조사): 아직 수집하지 않는 원천의 등록 수, 카탈로그와 겹치는 정도, 제안 순서 |
| `docs/` | 이 프로젝트의 출발점이 된 기획 문서 |

Next.js(App Router), React, d3-force, N3.js로 만들었습니다. 데이터는 JSON 파일로 저장하며 데이터베이스는 없습니다.

### 언어 추가하기

1. `src/lib/locales.ts` 에 locale 코드를 추가합니다.
2. `scripts/build-messages.py` 에 해당 언어 열을 추가하고 `python3 scripts/build-messages.py` 를 실행합니다.
3. `pnpm run validate:messages` 를 실행합니다.

수업과 용어집은 현재 한국어와 영어만 있습니다. 다른 언어에서는 영어로 대체되고 화면에 그 사실이 표시됩니다.

## 알려진 한계

- 온톨로지 설명은 원문 언어(대부분 영어)로 표시합니다.
- 유사도(설명으로 검색, 유사도 후보)는 영어 단어 기준이며 약한 신호입니다.
- 2,628개 중 2,389개를 파싱했습니다. 2,170개는 정의 파일을 직접 읽었고(Turtle, N-Triples, RDF/XML, SKOS 개념 체계), 146개는 ROBOT으로 OWL/XML·함수형·맨체스터·OBO 문법을 바꿔 읽었으며, 73개는 EBI OLS4 API에서 규모와 상위 구조(클래스 최대 500개)만 받았습니다. 크기 상한(`pnpm run collect` 64MB)을 넘는 10개는 파싱하지 않으며, 파싱하지 못한 것 중 105개는 레지스트리가 알려 준 규모만 보여 줍니다.
- 같은 온톨로지가 두 번 들어 있는 경우가 있습니다. AberOWL에 잘 알려진 어휘(DCAT, DCMI Terms, Schema.org, QUDT, OM, SWEET)의 사본이 다른 이름이나 약칭으로 등록되어 있어 기존 항목과 합쳐지지 않았습니다.
- 여러 모듈로 나뉘어 배포되는 온톨로지 하나가 분야를 부풀립니다. SWEET가 환경 분야에 약 225개로 들어 있습니다.
- 분석 도구는 Turtle, TriG, N-Triples, N-Quads만 읽고 RDF/XML과 JSON-LD는 읽지 못합니다.
- 가져다 쓴 용어 확인은 허브가 그 온톨로지의 용어 목록을 전부 가진 경우에만 확실합니다. 2026-12-03 수집부터는 파싱한 모든 온톨로지의 목록을 전부 남깁니다. 그렇지 않은 경우 못 찾은 용어는 "허브가 가진 일부에 없음"으로 표시합니다.
- BioPortal과 AgroPortal은 아직 연결하지 않았습니다. 둘 다 API 키가 필요합니다. 수집원 전체와 각각 필요한 것은 `docs/data-sources.md` 에 있습니다.
- 저장소 정보는 `GITHUB_TOKEN` 에 GitHub 토큰이 있어야 조회합니다. 없으면 그 단계를 건너뜁니다.
- SPARQL 테스트(`/make/questions` 와 분석 도구)는 원하면 먼저 가벼운 추론을 적용할 수 있습니다: RDFS(하위 클래스·하위 속성·정의역·치역)와 OWL RL 일부(역·대칭·이행 속성, 같은 클래스·속성). 그 밖의 OWL 공리(제약, 수량, 서로소, `owl:sameAs`)는 추론하지 않고 모순도 검사하지 않습니다. SHACL 검사와 GitHub Actions 작업 파일은 언제나 적힌 트리플만 봅니다. 대칭·비대칭·이행성 답은 OWL 공리가 되지만 형태로는 만들지 않으며, SHACL-SPARQL 제약은 지원하지 않습니다.
- 역량 질문의 근거는 이름으로 개념을 맞추므로, 같은 이름이라도 온톨로지마다 뜻이 다를 수 있습니다. 큰 온톨로지는 연결이 많은 클래스 500개까지만 봅니다. 질문이 어느 개념에 기대는지, 범위 질문인지 검증 질문인지는 모델이 판단하며 검증하지 않았습니다.
- 논문이 연결된 항목은 약 300개뿐입니다. 레지스트리나 정의 파일이 가리킨 논문만 연결하며, LOV·TIB·AberOWL에서 온 어휘 대부분은 논문 정보가 없습니다.
- 기획 문서에 있는 편집·검토 절차, 자료 제안 양식, 버전 이력은 아직 없습니다.

## 기여하기

이슈와 풀 리퀘스트를 환영합니다. 특히 다음을 기다립니다.

- 잘못된 분야(항목 하나는 `content/seeds/domain-overrides.json`, 규칙은 `scripts/ingest/domains.mjs`), 잘못된 관계, 빠진 온톨로지나 논문(`content/seeds/curated.json`)
- 합쳐야 할 중복 항목
- 수집기에 붙일 새 데이터 출처
- 수업과 용어집의 번역

풀 리퀘스트를 열기 전에 아래를 실행해 주세요.

```bash
npx tsc --noEmit
pnpm run validate:messages
pnpm run build
```

UI 문구는 생성된 JSON이 아니라 `scripts/build-messages.py` 에 있으니 거기서 고쳐 주세요.

## 배포

Vercel용 `vercel.json` 이 들어 있습니다. 빌드는 수집하지 않습니다. 프로젝트에 연결된 Vercel Blob 저장소에서 마지막 수집본을 내려받아(`pnpm run data:pull`) 빌드하며, 1분 정도 걸립니다. 새 수집본을 반영하려면 로컬에서 `pnpm run ingest` 와 `pnpm run data:push` 를 실행한 뒤 다시 배포합니다(위의 '배포에 쓰는 데이터' 참고).

환경 변수는 모두 선택입니다.

| 변수 | 용도 |
| --- | --- |
| `NEXT_PUBLIC_WORKSPACE_URL` | 헤더의 로그인 링크에 쓰는 Workspace 주소. 기본값은 https://workspace.axioth.com/ 입니다 |
| `NEXT_PUBLIC_SITE_URL` | canonical 주소, sitemap, `llms.txt` 에 쓰는 사이트 주소. 자체 도메인을 쓸 때 지정합니다. 없으면 Vercel이 알려 주는 주소를 씁니다 |
| `GITHUB_TOKEN` | 수집기가 저장소 설명·라이선스·최근 변경일을 읽는 데 씁니다. 없으면 그 단계를 건너뜁니다. 빌드가 아니라 수집할 때 씁니다 |
| `BLOB_READ_WRITE_TOKEN` | Vercel 밖에서 `data:push`, `data:pull` 을 쓸 때만 필요합니다. Vercel에서는 연결된 Blob 저장소로 접근합니다 |
| `OPENROUTER_API_KEY`, `OPENROUTER_MODEL`, `OPENROUTER_FAST_MODEL` | 역량 질문 생성 (위 설명 참고) |

사이트는 `robots.txt`, `sitemap.xml`, `llms.txt` 를 제공하고, 페이지마다 구조화 데이터(JSON-LD)를 넣습니다.

## 라이선스

코드는 [MIT 라이선스](LICENSE)로 공개합니다.

이 라이선스는 저장소의 내용에만 적용됩니다. 사이트가 수집해 보여 주는 온톨로지, 어휘, 정의, 설명, 서지정보는 각 발행처의 것이며 그 조건을 따릅니다. 온톨로지 상세 화면에 찾아낸 라이선스 표기를 함께 보여 줍니다. 수집한 데이터(`data/`)는 저장소에 들어 있지 않으며 MIT 라이선스의 대상이 아닙니다.

## 문의

질문과 수정 제안은 이슈로 남기거나 kimrotti6239@gmail.com 으로 보내 주세요.

## 감사의 말

이 프로젝트는 OBO Foundry, Linked Open Vocabularies, Bioregistry, TIB Terminology Service, AberOWL, Crossref, DataCite, PubMed 커뮤니티의 작업, Keet와 Khan, Wiśniewski 외의 역량 질문 연구, 학습 코스의 바탕이 된 W3C 명세에 기대고 있습니다.
