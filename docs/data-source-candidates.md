# 수집원 후보 (2026-12-15 조사)

| 항목 | 내용 |
| --- | --- |
| 작성일 | 2026-12-15 |
| 기준 | 등록 수는 2026-12-15에 각 사이트의 공개 API·페이지로 직접 센 값. "이미 있는 것"은 그날 수집본(리소스 2,629개)과 대조한 어림값 |
| 관련 문서 | [`data-sources.md`](data-sources.md) (지금 쓰는 수집원의 상태와 수집 결과) |
| 관련 코드 | `scripts/ingest/run.mjs` (수집), `content/seeds/curated.json` (시드) |

앞으로 추가할 만한 수집원을 조사한 기록이다. 등록 수는 2026-12-15에 각 사이트의 공개 API·페이지로 직접 센 값이고, "이미 있는 것"은 그날 수집본(리소스 2,629개)과 주소·약어로 대조한 어림값이다. "미확인"은 그날 조회하지 못해 이전에 알려진 값이거나 값이 없다는 뜻이다. 결정된 것은 없고 후보 목록이다.

## 1. 지금 쓰는 수집원

OBO Foundry, LOV, Bioregistry, TIB Terminology Service, AberOWL, 직접 고른 seed. 보강용으로 OLS4, Wikidata, GitHub, Crossref, DataCite, PubMed.

## 2. 코드가 이미 있는 것 (API 키만 필요)

`scripts/ingest/run.mjs` 의 OntoPortal 계열 수집기는 환경 변수에 키가 있을 때만 돈다. 무료 계정 키를 `.env.local` 에 넣으면 다음 수집부터 들어온다.

| 포털 | 환경 변수 | 비고 |
| --- | --- | --- |
| BioPortal | `BIOPORTAL_API_KEY` | 1,000개 이상(미확인). AberOWL(644개)이 미러라 겹침이 크고, 신규는 300~400개로 예상 |
| AgroPortal | `AGROPORTAL_API_KEY` | 등록 수 미확인 |
| EcoPortal | `ECOPORTAL_API_KEY` | 등록 수 미확인 |
| MatPortal | `MATPORTAL_API_KEY` | 등록 수 미확인 |

같은 API를 쓰는 IndustryPortal, EarthPortal, BiodivPortal 등은 포털 목록에 한 줄씩 추가하면 된다(등록 수 미확인).

## 3. 해외 후보 (예상 신규 건수 순)

| # | 원천 | 등록 수 | 이미 있는 것 | 예상 신규 | 성격·주의점 |
| --- | --- | --- | --- | --- | --- |
| 1 | BARTOC (bartoc.org) | 4,203 | 미측정 | 최대 4,000 안팎 | 온톨로지 802, 시소러스 853, 분류체계 1,112. 메타데이터 등록부라 파일 없는 항목이 많음. JSKOS API |
| 2 | prefix.cc | 3,648 | 1,332 | 약 2,300 | 네임스페이스 주소만 있음. 죽은 주소가 많아 발견용 |
| 3 | DBpedia Archivo | 약 1,800 (미확인) | 미측정 | 수백~1,000 | 조사일에 사이트 인증서 오류로 조회 실패. 온톨로지 파일 사본을 버전별로 보관하므로 원본 서버 실패 시 대체 다운로드 경로로도 쓸 수 있음 |
| 4 | EU Vocabularies (EU 출판국) | 1,103 | 미측정 | 약 1,000 | 출판국 SPARQL 엔드포인트의 SKOS 개념 체계 수. 행정·법률·다국어 |
| 5 | BioPortal | 1,000 이상 (미확인) | 대부분 | 300~400 | 위 "코드가 이미 있는 것" 참고 |
| 6 | Research Vocabularies Australia (ARDC) | 505 (공개 504) | 9 | 약 495 | API와 다운로드 제공 |
| 7 | DANTE (독일 GBV) | 517 | 미측정 | 약 500 | 문화유산·도서관 분류. JSKOS (BARTOC과 같은 형식) |
| 8 | NERC Vocabulary Server | 311 | 미측정 | 약 300 | 해양·지구과학 SKOS 컬렉션 |
| 9 | MMI ORR | 298 | 6 | 약 290 | 해양 온톨로지 저장소 |
| 10 | ESIP COR | 323 | 238 | 약 85 | 지구과학. 겹침이 큼 |
| 11 | Finto (핀란드) | 52 | 5 | 약 47 | 다국어 시소러스. REST API |
| 12 | GFBio Terminology Service | 29 | 미측정 | 20 이하 | 생물다양성 |
| 13 | NCI EVS | 27 | 16 | 0에 가까움 | 남은 것은 SNOMED, MedDRA 등 라이선스 제한 |
| 14 | OLS4 | 296 | 대부분 (표본 50개 중 49개) | 0에 가까움 | 이미 보강용으로 사용 중 |

수집원으로 맞지 않아 뺀 것:

- LOD Cloud(1,690), Smart Data Models(1,122): 온톨로지가 아니라 데이터셋·JSON 스키마.
- Wikidata(온톨로지 항목 909), GitHub 토픽 ontology+owl(저장소 604): 빠진 온톨로지를 찾는 발견용으로 적합.
- FAIRsharing, 미국 의회도서관(id.loc.gov), OGC, Getty, CESSDA: 로그인 필요나 접속 거부로 수를 세지 못함.
- 분야별 큐레이션 목록(시드용): BE-OLS(건설 환경 온톨로지 140여 개), CLARIAH/awesome-humanities-ontologies, Liquid-Legal-Institute/Legal-Ontologies.

## 4. 국내 후보 (예상 건수 순)

국내 원천은 OWL/SKOS 파일로 바로 받을 수 있는 것이 거의 없다. 대부분 분류체계·용어사전이라 CSV나 Open API를 SKOS로 변환하는 단계가 필요하다. 조사일 기준 카탈로그에 있는 한국 것은 4개다(국립중앙도서관 온톨로지 nlon, 도로명주소 juso-kr, 한국학중앙연구원 ekc·ekcd).

| # | 원천 | 예상 건수 | 형식 | 상태·주의점 |
| --- | --- | --- | --- | --- |
| 1 | BARTOC의 한국 항목 | 620개 | 메타데이터만 | 직접 셈. 분류체계 212, 용어집 223, 전문용어 136, 시소러스 11, 온톨로지 1. 파일이나 API가 달린 것은 1개 |
| 2 | 공공데이터포털 (data.go.kr) | 검색 결과 "분류체계" 2,950건, "표준용어" 672건, "온톨로지" 26건, "LOD" 27건, "시소러스" 9건 | CSV, Open API | 키워드 검색 수라 무관한 데이터셋이 많이 섞임. 선별 필요 |
| 3 | 서울시 LOD (lod.seoul.go.kr) | 데이터셋 99개 (2025년 1월 기준, 2차 자료) | RDF, SPARQL | 접속 확인. 변환 없이 지금 파이프라인으로 받을 수 있는 묶음 |
| 4 | 통계분류포털 (kssc.mods.go.kr:8443) | 분류 약 50종 | 웹, 파일 | 한국표준산업분류(KSIC), 한국표준직업분류, 한국표준질병·사인분류(KCD) 등. 접속 확인. RDF 없음 |
| 5 | 행정안전부 공공데이터 공통표준용어 | 어휘 1종, 용어 9,027개 (2024년 11월 기준) | CSV | 2025년 11월 개정본이 공공데이터포털에 있음(data.go.kr/data/15156379). 표준단어·표준도메인은 별도 데이터셋 |
| 6 | 국립국어원 사전 | 3종 (우리말샘, 표준국어대사전, 한국어기초사전) | Open API | 우리말샘은 CC BY-SA(2차 자료). 온톨로지가 아니라 사전. 어휘 수 미확인 |
| 7 | 국가서지 LOD (lod.nl.go.kr) | 온톨로지 1종 + 주제명·전거 약 2,700만 건 | RDF, SPARQL | 온톨로지는 이미 수집 중. 조사일에 접속 거부 |
| 8 | 시소러스류 | 3~4종 | 웹 | 국회도서관 시소러스(argos.nanet.go.kr, 접속 확인), 국사편찬위원회 한국역사용어 시소러스(한국사 LOD는 운영 불안정), 법원도서관 법률시소러스 |
| 9 | KOSTOM (보건의료용어표준, hins.or.kr) | 1종 | 미확인 | 접속만 확인. 내려받기 형식과 라이선스 미확인 |
| 10 | KISTI 과학기술 시소러스 | 1종 (2006년 기준 1만 5천 용어) | 미확인 | 공개 다운로드나 API를 찾지 못함 |

BARTOC 한국 항목 620개의 발행처 상위: 통계청·국가데이터처 약 52개(산업분류류), 국립민속박물관 약 46개(민속 사전류), 농촌진흥청 18개, 국립생물자원관 16개, 국립문화유산연구원 약 12개, 식품의약품안전처·건강보험심사평가원·행정안전부·소프트웨어정책연구소 각 10개 안팎.

## 5. awesome-ontology 목록 대조

대상은 `github.com/xav-db/awesome-ontology` 다. 목록의 온톨로지는 대부분 이미 카탈로그에 있다. 이름·주소 패턴으로 대조해 없는 것으로 나온 것:

- 상위 온톨로지: SUMO, YAMATO
- 보안: D3FEND (MITRE)
- 건물: Google Digital Buildings Ontology
- 상거래·뉴스: Product Types Ontology, rNews
- 어휘: 일본 IMI Core Vocabulary
- 대형 지식 그래프: KBpedia, YAGO, WordNet, ConceptNet (본체 수집보다 스키마만 등록하는 쪽이 맞음)

카탈로그에 있지만 조사일에 파싱 실패 상태였던 것: FIBO(금융), TIB 쪽 GFO·CCO 사본.

패턴 대조라서 다른 이름으로 이미 들어와 있는 것이 섞였을 수 있다.

## 6. 제안 순서

1. BioPortal 계열 API 키 넣기 (코드 변경 없음)
2. Research Vocabularies Australia, NERC Vocabulary Server, MMI ORR (합쳐 약 1,100개, 파일을 실제로 받을 수 있고 겹침이 거의 없음)
3. EU Vocabularies (약 1,000개, 행정·법률 분야 보강)
4. BARTOC: 온톨로지 유형 802개와 한국 항목 620개부터 메타데이터만 등록
5. 국내: 통계분류 3종(산업·직업·질병)과 공통표준용어를 SKOS로 변환해 수집, 서울시 LOD 온톨로지
6. awesome-ontology 에서 빠진 7개(SUMO, YAMATO, D3FEND, Digital Buildings, Product Types, rNews, IMI)를 seed 에 추가, FIBO 파싱 실패 원인 확인

## 7. 참고한 곳

- https://bartoc.org
- https://github.com/xav-db/awesome-ontology
- https://www.data.go.kr/data/15156379/fileData.do
- https://mois.go.kr/frt/sub/a06/b02/openData_3/screen.do
- https://wikidocs.net/276235 (서울시 LOD, 한국사 LOD 현황)
- https://wikidocs.net/265874 (국립중앙도서관 LOD 분석)
- https://www.accesson.kr/liss/v.57/3/311/60107?lang=ko (국가서지 LOD 분석 논문)
- https://www.data.go.kr/data/15159305/fileData.do (KSIC 분류내용보기)
- https://repository.kisti.re.kr/handle/10580/6184 (KISTI 과학기술 시소러스 구축 연구)
