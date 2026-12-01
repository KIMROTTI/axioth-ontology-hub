# Axioth Ontology Hub

[English](README.md) | 한국어

공개 온톨로지를 찾고, 서로 어떻게 이어지는지 보고, 무엇을 뜻하는지 읽고, 그 바탕 개념을 배우는 웹사이트입니다.

공개 레지스트리에서 온톨로지와 어휘를 모아 관련 논문·표준·저장소와 연결하고, 클래스와 관계를 그림으로 보여 주며, 내 온톨로지를 카탈로그에 비춰 볼 수 있게 합니다.

![실시간 온톨로지 지도가 있는 홈 화면](docs/images/home.png)

## 할 수 있는 것

- **카탈로그 탐색**: 온톨로지·어휘 약 2,630개를 분야, 수집원, 라이선스 표기, 파싱 상태로 검색하고 걸러 봅니다.
- **근거 있는 연결 보기**: 정의 파일과 레지스트리에서 뽑은 관계 약 17,800건(가져오기, 의존, 용어 재사용)을 출처와 함께 보여 줍니다. 카탈로그의 3분의 1가량(약 950개)은 소스 저장소와, 275개는 논문·표준과 연결되어 있습니다.
- **한눈에 읽기**: 정의 파일을 파싱한 약 2,060개에 대해 중심 클래스, 예시 문장, 클래스 계층 트리, 클래스 그래프를 제공합니다. 클래스 사이의 관계는 속성의 정의역·치역과 OWL 클래스 제약에서 읽습니다.
- **지도**: 온톨로지 하나가 점 하나이고 53개 분야로 모여 있습니다. 분야를 고르면 그 분야의 온톨로지와 키워드가 나옵니다.
- **실험실에서 내 온톨로지 분석하기**: Turtle 파일을 붙여 넣으면 같은 읽기·트리·그래프와 함께, 카탈로그의 어떤 온톨로지를 이미 가져다 쓰는지 알려 줍니다. 트리플 패턴으로 질문하고 Turtle·N-Triples·TriG·N-Quads로 변환할 수 있습니다. 파싱은 [N3.js](https://github.com/rdfjs/N3.js)로 브라우저 안에서 합니다.
- **설명으로 검색**: 이름 대신 문장을 넣으면 설명이 비슷한 온톨로지를 목록에 덧붙여 보여 줍니다.
- **활용 사례 보기**: 공개 사례 14건(웹 검색의 Schema.org, Wikidata, Gene Ontology, CELLxGENE, Europeana, BBC 등)에 대해 무엇을 만들었고 왜 의미가 있었는지 정리했고, OBO 레지스트리에 보고된 사용처도 함께 보여 줍니다.
- **개념 배우기**: 다섯 부(기초, 표현과 연결, 묻기, 설계와 품질, 활용)로 나눈 24개 수업과 85개 용어집이 있습니다. 수업마다 따라 쓰는 코드 패널이 있고, 목차에는 읽는 사람에 맞춘 시작 경로가 있습니다.

화면은 영어, 한국어, 일본어, 중국어 간체로 제공됩니다.

| 분야별로 모은 지도 | 온톨로지 상세 |
| --- | --- |
| ![분야별로 모은 온톨로지 지도](docs/images/map.png) | ![PROV-O 상세 화면](docs/images/detail.png) |

![실험실에서 PROV-O에 트리플 패턴으로 질문하는 화면](docs/images/lab.png)

수치는 2026-11-30 수집 기준이며 수집할 때마다 달라집니다.

## 시작하기

필요한 것: Node.js 20.9 이상 (Node 24에서 개발했습니다).

```bash
git clone https://github.com/KIMROTTI/axioth-ontology-hub.git
cd axioth-ontology-hub
npm install
npm run ingest     # 카탈로그를 data/ 에 수집 (약 25분, 네트워크 필요)
npm run dev        # http://localhost:3000
```

수집한 데이터는 저장소에 포함되어 있지 않으므로, `npm run ingest` 를 한 번 돌려야 사이트에 내용이 나옵니다. 운영 빌드는 `npm run build && npm start` 입니다.

### 데이터 수집

`npm run ingest` 는 레지스트리 메타데이터와 정의 파일을 받아 파싱하고, 관계를 도출하고, 유사도를 계산해 `data/` 에 JSON으로 씁니다. 단계별로 건너뛸 수 있습니다.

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
npm run ingest -- --skip-obo-files --skip-lov-files --skip-bioregistry-files --skip-tib-files --skip-aberowl-files
```

수집기는 HTTP(S)로만 받고, 내부 주소를 거부하며, 리다이렉트 횟수를 제한하고, 파일당 12MB에서 멈춥니다. 받은 것을 실행하지 않습니다.

### 역량 질문

`/questions` 화면은 [OpenRouter](https://openrouter.ai)를 거쳐 언어 모델로 역량 질문 초안을 만듭니다. `OPENROUTER_API_KEY`가 필요하며, 없으면 질문을 만들지 않습니다. `OPENROUTER_MODEL`, `OPENROUTER_FAST_MODEL`로 질문 작성과 검색어 추출에 쓰는 모델을 바꿀 수 있습니다.

요청 제한은 주소별로 메모리에서 세므로 서버 인스턴스가 여럿이면 합산되지 않습니다. OpenRouter 키에 사용 한도를 걸어 두세요. 실제로 지켜지는 한도는 그것입니다.

### 배포에 쓰는 데이터

배포된 사이트는 빌드하면서 수집하지 않습니다. 수집한 `data/` 폴더를 묶음 하나로 Vercel Blob 저장소에 올려 두고, 빌드가 그것을 내려받습니다.

```bash
npm run ingest      # 로컬에서 수집
npm run data:push   # data/를 묶어 Blob 저장소에 올림
npm run data:pull   # 내려받아 풂 (Vercel 빌드가 실행하는 명령)
```

Vercel 빌드는 프로젝트에 연결된 Blob 저장소로 인증합니다. 로컬에서는 `BLOB_READ_WRITE_TOKEN`을 `.env.local`에 적습니다. 사이트는 마지막으로 올린 데이터를 보여 주므로, 새로 수집한 내용은 `data:push` 후 다시 배포해야 반영됩니다.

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

카탈로그는 2,629개입니다. LOV 862, Bioregistry 714, AberOWL 644, OBO 269, TIB 90, 직접 고른 것 50입니다. 여러 출처에 있는 항목은 하나로 합칩니다(633개가 둘 이상의 출처에 등재). 기준은 네임스페이스 IRI이고, TIB는 제목이 같을 때, AberOWL은 약칭과 이름이 함께 맞을 때도 합칩니다. 수집원별 상태와 결과, API 키 필요 여부는 `docs/data-sources.md` 에 있습니다. 이름·정의·설명은 각 발행처의 것이며 해당 조건을 따릅니다. 이 프로젝트는 링크를 걸고 추출한 일부를 보여 줍니다.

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
| `src/app/[locale]/` | 화면: 홈, 온톨로지, 지도, 실험실, 논문·표준, 저장소, 활용 사례, 비교, 학습 |
| `src/components/` | 지도, 클래스 그래프, 실험실 도구, 학습 데모 |
| `src/lib/` | 카탈로그 로더, 다국어, 서버와 브라우저가 함께 쓰는 용어 분석 |
| `scripts/ingest/` | 수집기(`run.mjs`), RDF 추출(`extract.mjs`), 분야 규칙(`domains.mjs`), 유사도(`similarity.mjs`) |
| `scripts/build-messages.py` | UI 메시지 원본 표. `messages/{locale}.json` 을 생성 |
| `scripts/validate/messages.mjs` | 모든 locale의 키와 매개변수가 같은지 검사 |
| `content/seeds/curated.json` | 직접 고른 온톨로지와 공식 파일 위치, Crossref에 없는 논문 |
| `content/seeds/domain-overrides.json` | 규칙으로 분류되지 않은 항목에 직접 지정한 분야, 시험용 등록이라 뺀 항목 |
| `content/examples.ts` | 활용 사례 페이지의 실제 사례 (한국어, 영어) |
| `content/learn.ts`, `content/learn-more.ts`, `content/learn-extra.ts`, `content/glossary.ts` | 수업과 용어집 (한국어, 영어). 수업 순서, 먼저 읽을 수업, 시작 경로는 `learn.ts` 에서 정한다 |
| `content/walks.ts` | 따라 쓰기 단계. 결과는 `src/lib/walk.ts` 가 계산하고, 질의는 `src/lib/sparql.ts` 의 작은 SPARQL 엔진(OPTIONAL, FILTER, UNION, 집계, 속성 경로, ASK, CONSTRUCT)이 실행한다 |
| `docs/data-sources.md` | 데이터 수집원 정리: 상태, 수집 결과, API 키, 분야를 정하는 방식 |
| `docs/` | 이 프로젝트의 출발점이 된 기획 문서 |

Next.js(App Router), React, d3-force, N3.js로 만들었습니다. 데이터는 JSON 파일로 저장하며 데이터베이스는 없습니다.

### 언어 추가하기

1. `src/lib/locales.ts` 에 locale 코드를 추가합니다.
2. `scripts/build-messages.py` 에 해당 언어 열을 추가하고 `python3 scripts/build-messages.py` 를 실행합니다.
3. `npm run validate:messages` 를 실행합니다.

수업과 용어집은 현재 한국어와 영어만 있습니다. 다른 언어에서는 영어로 대체되고 화면에 그 사실이 표시됩니다.

## 알려진 한계

- 온톨로지 설명은 원문 언어(대부분 영어)로 표시합니다.
- 유사도(설명으로 검색, 유사도 후보)는 영어 단어 기준이며 약한 신호입니다.
- 12MB를 넘는 정의 파일(109개)과, Turtle·RDF/XML 이외의 형식은 파싱하지 않습니다. OWL/XML, 함수형, 맨체스터 문법의 OWL 파일은 읽지 못합니다. 2,629개 중 2,060개를 파싱했고, 나머지 중 383개는 레지스트리가 알려 준 규모만 보여 줍니다.
- 같은 온톨로지가 두 번 들어 있는 경우가 있습니다. AberOWL에 잘 알려진 어휘(DCAT, DCMI Terms, Schema.org, QUDT, OM, SWEET)의 사본이 다른 이름이나 약칭으로 등록되어 있어 기존 항목과 합쳐지지 않았습니다.
- 여러 모듈로 나뉘어 배포되는 온톨로지 하나가 분야를 부풀립니다. SWEET가 환경 분야에 약 225개로 들어 있습니다.
- 실험실은 Turtle, TriG, N-Triples, N-Quads만 읽고 RDF/XML과 JSON-LD는 읽지 못합니다.
- BioPortal과 AgroPortal은 아직 연결하지 않았습니다. 둘 다 API 키가 필요합니다. 수집원 전체와 각각 필요한 것은 `docs/data-sources.md` 에 있습니다.
- 저장소 정보는 `GITHUB_TOKEN` 에 GitHub 토큰이 있어야 조회합니다. 없으면 그 단계를 건너뜁니다.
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
npm run validate:messages
npm run build
```

UI 문구는 생성된 JSON이 아니라 `scripts/build-messages.py` 에 있으니 거기서 고쳐 주세요.

## 배포

Vercel용 `vercel.json` 이 들어 있습니다. 수집한 데이터가 저장소에 없으므로 빌드할 때 수집기를 먼저 돌립니다. 그래서 빌드 한 번에 약 25분이 걸리고, 그 시점에 각 레지스트리에 접속할 수 있어야 합니다.

환경 변수는 모두 선택입니다.

| 변수 | 용도 |
| --- | --- |
| `NEXT_PUBLIC_SITE_URL` | canonical 주소, sitemap, `llms.txt` 에 쓰는 사이트 주소. 자체 도메인을 쓸 때 지정합니다. 없으면 Vercel이 알려 주는 주소를 씁니다 |
| `GITHUB_TOKEN` | 수집기가 저장소 설명·라이선스·최근 변경일을 읽는 데 씁니다. 없으면 그 단계를 건너뜁니다 |

사이트는 `robots.txt`, `sitemap.xml`, `llms.txt` 를 제공하고, 페이지마다 구조화 데이터(JSON-LD)를 넣습니다.

## 라이선스

아직 라이선스를 정하지 않았습니다. 추가되기 전까지 코드는 읽고 논의하기 위해 공개된 것이며, 재사용 권한이 기본으로 주어지지 않습니다. 사이트가 보여 주는 제3자 온톨로지 내용은 각 발행처의 조건을 따릅니다.

## 문의

질문과 수정 제안은 이슈로 남기거나 kimrotti6239@gmail.com 으로 보내 주세요.

## 감사의 말

이 프로젝트는 OBO Foundry, Linked Open Vocabularies, Bioregistry, TIB Terminology Service, AberOWL, Crossref 커뮤니티의 작업과, 학습 코스의 바탕이 된 W3C 명세에 기대고 있습니다.
