# 데이터 수집원 정리

| 항목 | 내용 |
| --- | --- |
| 작성일 | 2026-11-30 (2026-12-03 수정) |
| 기준 | 수집 결과 수치는 2026-12-03 수집 실행, 접속 확인은 2026-11-30 결과 |
| 관련 코드 | `scripts/ingest/run.mjs` (수집), `scripts/ingest/extract.mjs` (RDF 추출), `scripts/ingest/domains.mjs` (분야 규칙) |
| 관련 시드 | `content/seeds/curated.json`, `content/seeds/domain-overrides.json` |

이 문서는 온톨로지·어휘·문헌·저장소 데이터를 어디서 가져올 수 있는지, 그리고 각 수집원에 API 키가 필요한지를 정리한다. "확인"이라고 적은 것은 2026-11-30에 실제로 접속하거나 수집해 본 결과이고, "미확인"은 접속해 보지 않았거나 기억에 의존한 내용이다.

## 1. 한눈에 보기

| 수집원 | 상태 | API 키 | 규모 | 얻는 것 |
| --- | --- | --- | --- | --- |
| OBO Foundry 레지스트리 | 연결됨 | 불필요 | 269개 | 생명과학 온톨로지 메타데이터, 문헌, 저장소, 의존 관계, 활용 사례 |
| Linked Open Vocabularies (LOV) 덤프 | 연결됨 | 불필요 | 916개 | 범용 어휘, 키워드, 재사용 집계, 보관된 버전 파일 |
| Bioregistry | 연결됨 | 불필요 | 3,010개 중 온톨로지 약 900개 | 추가 온톨로지, 문헌, 저장소, 라이선스 |
| TIB Terminology Service | 연결됨 | 불필요 | 289개 | 공학·화학·건축 분야 온톨로지, 라이선스, 저장소 |
| AberOWL | 연결됨 | 불필요 | 971개 | BioPortal 등의 생의학 온톨로지 미러, 보고된 클래스 수 |
| Crossref | 연결됨 | 불필요 | DOI 단위 | 논문 제목, 저자, 연도, 게재처 |
| DataCite | 연결됨 | 불필요 | DOI 단위 | Crossref에 없는 DOI(arXiv, Zenodo 등)의 제목, 저자, 연도 |
| PubMed (NCBI E-utilities) | 연결됨 | 불필요 | PubMed 번호 단위 | DOI 없이 PubMed 번호만 있는 문헌의 서지정보와 DOI |
| 발행처의 정의 파일 | 연결됨 | 불필요 | 온톨로지마다 1개 | 클래스, 속성, 버전, 라이선스 표기, 헤더가 인용한 문헌의 DOI |
| Wikidata | 연결 가능 | 불필요 | 약 930개 | 여러 분야의 온톨로지 이름, 공식 사이트, 다국어 라벨 |
| EBI OLS4 | 연결 가능 | 불필요 | 295개 | 큰 온톨로지의 용어 수, 최상위 클래스 |
| BioPortal | 키 필요 | **필요** | 약 1,000개 이상 (미확인) | 생의학 온톨로지, 클래스 수, 매핑 |
| GitHub API | 연결됨 (토큰이 있을 때) | **사실상 필요** | 저장소 550곳 | 저장소 설명, 라이선스, 최근 변경일 |
| BARTOC | 연결 가능 | 불필요 | 4,189개 | 분류체계·시소러스 등 지식 조직 체계의 메타데이터 |
| AgroPortal | 키 필요 | **필요** (미확인) | 미확인 | 농업, 식품, 환경 분야 온톨로지 |
| FAIRsharing | 계정 필요 | **필요** (미확인) | 미확인 | 표준·정책 레지스트리 |
| LOV API | 접속 불가 | — | — | 덤프 파일로 대체함 |
| DBpedia Archivo | 접속 불가 | 불필요 (미확인) | 미확인 | 온톨로지 버전 보관, 검사 결과 |
| prefix.cc | 접속 불가 | 불필요 | 미확인 | 접두어와 네임스페이스 대응 |

현재 카탈로그는 "연결됨"으로 표시한 곳에서 수집한 2,629개다. 합쳐진 항목은 먼저 등록된 쪽으로 센다.

| 수집원 | 카탈로그 항목 | 정의 파일 파싱 성공 |
| --- | --- | --- |
| LOV | 862 | 829 |
| Bioregistry | 714 | 573 |
| AberOWL | 644 | 409 |
| OBO Foundry | 269 | 142 |
| TIB Terminology Service | 90 | 62 |
| 시드 (직접 고른 것) | 50 | 48 |
| 합계 | 2,629 | 2,063 |

전체 상태는 파싱 성공 2,063, 실패 199, 미확인 121, 크기 초과로 차단 109, 지원하지 않는 형식 137이다. 파싱하지 못한 것 중 382개는 레지스트리가 알려 준 클래스 수를 "보고값"으로 보여 준다. 그 밖에 문헌 506건(연결된 항목 299개), 온톨로지 사이의 근거 있는 관계 18,408건, 라이선스 표기가 있는 항목 1,477개, 저장소가 연결된 항목 949개(저장소 550곳), 둘 이상의 수집원에 등재된 항목 633개다.

## 2. API 키가 필요 없는 수집원

### 2.1 이미 연결된 곳

| 수집원 | 접속 주소 | 수집 결과 | 건너뛰는 옵션 |
| --- | --- | --- | --- |
| OBO Foundry 레지스트리 | `https://obofoundry.org/registry/ontologies.jsonld` | 269개 등록. 활성 온톨로지의 OWL 파일을 받아 142개 파싱 | `--skip-obo-files` |
| LOV 덤프 | `https://lov.linkeddata.es/lov.n3.gz` | 916개 중 862개 추가, 54개는 기존 항목과 합침. 보관 파일 829개 파싱 | `--skip-lov`, `--skip-lov-files` |
| Bioregistry | `https://raw.githubusercontent.com/biopragmatics/bioregistry/main/exports/registry/registry.json` | 714개 추가, 413개 보강, 논문 302건 추가. 정의 파일 573개 파싱 | `--skip-bioregistry`, `--skip-bioregistry-files` |
| TIB Terminology Service | `https://api.terminology.tib.eu/api/ontologies?size=500` | 289개 중 90개 추가, 199개는 기존 항목과 합침. 정의 파일 62개 파싱 | `--skip-tib`, `--skip-tib-files` |
| AberOWL | `https://aber-owl.net/api/ontology/?format=json` | 971개 중 646개 추가, 325개는 기존 항목과 합침. 미러 파일 411개 파싱 | `--skip-aberowl`, `--skip-aberowl-files` |
| Crossref | `https://api.crossref.org/works/{DOI}`, 묶음은 `https://api.crossref.org/works?filter=doi:…` | 시드·레지스트리·정의 파일에서 얻은 DOI를 조회. 정의 파일에서 얻은 DOI는 확인되지 않으면 등록하지 않음 | 없음 |
| DataCite | `https://api.datacite.org/dois?ids=…` | Crossref에 없는 DOI만 조회 | 없음 |
| PubMed | `https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esummary.fcgi` | DOI 없이 PubMed 번호만 있는 문헌을 한 번에 조회 | 없음 |
| 발행처 정의 파일 | 시드 파일(`content/seeds/curated.json`)에 적은 주소 | 직접 고른 50개 중 48개 파싱 | 없음 |

수집할 때 지키는 것:

- HTTP(S)로만 받고 내부 주소는 거부한다.
- 파일 하나는 12MB까지만 받는다. 넘으면 "차단됨"으로 기록한다.
- Turtle과 RDF/XML만 파싱한다. 그 밖의 형식은 "지원하지 않는 형식"으로 기록한다.
- 같은 온톨로지는 하나로 합친다. 기준은 네임스페이스 IRI이고, Bioregistry는 OBO·LOV 대응 정보도, TIB는 제목 일치도, AberOWL은 약칭과 이름의 일치도 본다. 합칠 때는 먼저 등록된 쪽(시드, OBO, LOV, Bioregistry, TIB, AberOWL 순)을 남기고 뒤쪽의 정보로 빈칸만 채운다.
- 정의 파일에서는 클래스, 속성, 상하위 관계, 정의역·치역, 클래스 제약(owl:Restriction)으로 적힌 관계, 버전과 라이선스 표기를 읽는다. 가져오기(imports)는 따라가지 않고 추론도 하지 않는다.

각 수집원에서 알아 둘 점:

- **LOV**: 정의 파일은 발행처 원본이 아니라 LOV가 보관한 최신 버전이다. 논문·저장소 정보는 없다.
- **Bioregistry**: 3,010개 대부분은 온톨로지가 아니라 데이터베이스 식별자 체계다. 정의 파일 링크가 있는 것만 받고, 데이터베이스를 제3자가 OWL로 변환한 파일 65개는 제외한다. SWEET 온톨로지가 모듈 약 200개로 따로 등재되어 있어 환경 분야가 부풀어 보인다.
- **TIB Terminology Service**: 분류(컬렉션·주제)와 네임스페이스, 라이선스, 저장소 주소를 함께 준다. 대부분이 Bioregistry에 이미 등재되어 있어 순증가는 90개다.
- **AberOWL**: BioPortal 등에 등록된 온톨로지를 미러링하는 곳이라, BioPortal 키 없이도 그 범위의 상당 부분을 얻는다. 정의 파일은 발행처 원본이 아니라 AberOWL의 사본이다. 클래스가 4만 개를 넘는 것은 받지 않고 AberOWL이 알려 주는 클래스 수만 "보고값"으로 표시한다. 646개 중 108개는 RDF가 아닌 OWL 문법(OWL/XML 등)이라 "지원하지 않는 형식"으로, 79개는 파싱 실패로, 31개는 크기 초과로 남았다. 약칭만 같고 다른 온톨로지인 경우를 피하려고, 약칭이 같으면서 생명과학 수집원에서 온 항목이거나 이름까지 같을 때만 합친다.
- **Crossref**: 키는 필요 없지만 연락처 이메일을 요청에 넣으면 더 안정적인 대역으로 처리된다고 안내되어 있다. 지금은 이메일을 넣지 않는다. 이메일이 없으면 초당 1회로 제한되므로 DOI를 25개씩 묶어 조회한다.
- **문헌을 얻는 경로**: 온톨로지 이름으로 논문을 검색하지 않는다. (1) OBO Foundry와 Bioregistry가 적어 둔 문헌, (2) 정의 파일 헤더가 `dcterms:bibliographicCitation`, `dcterms:references`, `dcterms:isReferencedBy`, `dcterms:source`, `rdfs:seeAlso`, `schema:citation`, CiTO 속성으로 가리킨 DOI, (3) TIB가 같은 주석을 읽어 둔 값, (4) AberOWL의 publication 항목에 적힌 DOI만 쓴다. (2)~(4)는 Crossref나 DataCite가 확인하고 논문·책·보고서로 분류한 것만 등록한다. LOV는 문헌 정보를 주지 않으므로 LOV에서만 온 어휘는 정의 파일이 인용한 경우에만 문헌이 붙는다.

### 2.2 접속은 되지만 아직 연결하지 않은 곳

| 수집원 | 접속 주소 | 확인한 것 | 연결하면 얻는 것 | 주의할 점 |
| --- | --- | --- | --- | --- |
| Wikidata | `https://query.wikidata.org/sparql` | "온톨로지"로 분류된 항목 928개 | 생명과학·웹 밖의 분야, 다국어 이름 | 품질이 고르지 않고 정의 파일 링크가 없는 항목이 많다 |
| EBI OLS4 | `https://www.ebi.ac.uk/ols4/api/ontologies` | 295개 | 12MB를 넘어 파싱하지 못한 큰 온톨로지의 용어 수와 최상위 클래스 | OBO와 대부분 겹친다. 용어 수는 AberOWL과 TIB의 보고값으로 일부 이미 채워졌다 |
| BARTOC | `https://bartoc.org/api/voc` | 4,189개 | 분류체계·시소러스(개념 체계)의 이름, 언어, 라이선스, 주제 | 대부분 RDF 정의 파일이 없는 메타데이터다. 그대로 넣으면 카탈로그가 온톨로지보다 분류체계 위주가 된다 |
| Finto | `https://api.finto.fi/rest/v1/vocabularies` | 수십 개 (미확인) | 핀란드의 SKOS 어휘 | 규모가 작다 |

## 3. API 키가 필요한 수집원

| 수집원 | 키를 받는 곳 | 비용 | 환경 변수 이름 | 확인한 것 |
| --- | --- | --- | --- | --- |
| BioPortal | `bioportal.bioontology.org` 가입 후 Account 화면 | 무료 | `BIOPORTAL_API_KEY` | 키 없이 접속하면 401로 거부됨 |
| GitHub API | GitHub → Settings → Developer settings → Fine-grained token (공개 저장소 읽기 권한만) | 무료 | `GITHUB_TOKEN` (없으면 `GH_TOKEN`) | 토큰으로 저장소 497곳 조회 성공, 2곳 실패. 키 없이는 시간당 60회로 제한됨 |
| AgroPortal | `agroportal.lirmm.fr` 가입 후 Account 화면 | 무료 (미확인) | `AGROPORTAL_API_KEY` | 접속 시도가 시간 초과됨. 키 필요 여부는 직접 확인하지 못함 |
| FAIRsharing | `fairsharing.org` 가입 | 무료 (미확인) | `FAIRSHARING_TOKEN` | 접속해 보지 않음 |

키는 저장소에 올리지 않고 프로젝트 폴더의 `.env.local` 에 둔다. 이 파일은 `.gitignore` 에 들어 있다. Vercel에 배포할 때는 프로젝트 설정의 환경 변수에 같은 이름으로 넣는다.

```
BIOPORTAL_API_KEY=...
GITHUB_TOKEN=...
AGROPORTAL_API_KEY=...
```

`GITHUB_TOKEN` 은 수집기가 이미 읽는다. 토큰이 없으면 저장소 조회 단계만 건너뛴다. 나머지 세 이름은 앞으로 쓸 이름을 정해 둔 것이고, 그 수집원들을 읽는 코드는 아직 없다.

우선순위:

1. **BioPortal**: AberOWL로 상당 부분이 이미 들어왔으므로 우선순위가 낮아졌다. 직접 붙이면 발행처 정보와 매핑이 더 정확해진다.
2. **AgroPortal**: 농업 분야가 현재 74개다. 작물 온톨로지 위주라 식품·환경 쪽 보강에 쓸 수 있다.

## 4. 2026-11-30에 접속되지 않은 곳

| 수집원 | 증상 | 조치 |
| --- | --- | --- |
| LOV API (`/dataset/lov/api/v2/...`) | 404 | 같은 사이트의 덤프 파일로 대체해 수집 중 |
| DBpedia Archivo (`archivo.dbpedia.org`) | 연결 자체가 되지 않음 | 없음. 기획 문서에서 참고 사례로 든 곳이라 나중에 다시 확인할 가치가 있다 |
| prefix.cc | 인증서 만료 | 없음 |

## 5. 분야 분류

수집원마다 분야를 주는 방식이 달라 세 단계로 정한다.

| 단계 | 대상 | 근거 |
| --- | --- | --- |
| 1 | OBO, LOV, 시드 | 레지스트리나 시드가 준 분야·키워드를 그대로 옮긴다 |
| 2 | Bioregistry, TIB, AberOWL | 키워드, 이름, 설명에 단어 규칙을 적용한다 (`scripts/ingest/domains.mjs`) |
| 3 | 2단계에서 정해지지 않은 항목 | 이름·설명·클래스 이름을 보고 직접 지정한 값을 쓴다 (`content/seeds/domain-overrides.json`) |

2026-11-30 기준 3단계에서 261개를 지정했고, 근거가 전혀 없는 4개는 미분류로 남겼다. 시험용 등록으로 보이는 2개는 카탈로그에서 뺐다. 2단계와 3단계는 사이트가 붙인 분류이며 공식 분류가 아니다.

## 6. 규모를 더 늘릴 때 같이 바꿔야 하는 것

- **중복 합치기**: 지금 규칙으로 잡히지 않는 중복이 있다. AberOWL에 DCAT(일본어 제목으로 등록), DCMI Terms, Schema.org, QUDT, OM, SWEET 등의 사본이 다른 이름이나 약칭으로 들어 있어 기존 항목과 합쳐지지 않았다. AberOWL 항목은 네임스페이스가 없어서, 파싱한 파일의 온톨로지 IRI나 가장 많이 쓰인 네임스페이스로 기존 항목과 대조하는 단계가 필요하다.
- **모듈로 나뉜 온톨로지**: SWEET가 약 225개 모듈로 따로 등재되어 환경 분야가 부풀어 있다. 하나로 묶어 보여 줄지 정해야 한다.
- **지원하지 않는 OWL 문법**: RDF가 아닌 OWL 문법(OWL/XML 등)이라 읽지 못한 파일이 137개(AberOWL 108개, Bioregistry 27개 등)다. 읽으려면 OWL API 같은 별도 파서가 필요하다.
- **파일 크기 한도**: 12MB를 넘는 파일 109개가 차단되고 있다. 한도를 올리거나 OLS4에서 요약만 받는 방식으로 보완한다.
- **수집 시간**: 전체 수집이 약 23분 걸린다(2026-11-30 측정). 바뀐 것만 다시 받는 방식이 필요한 시점이다.
- **저장 방식**: 지금은 JSON 파일(약 126MB)이다. 화면용 용어 파일은 온톨로지마다 클래스 500개까지만 담아 크기를 줄였다. 5,000개를 넘기면 기획 문서대로 PostgreSQL로 옮기는 편이 낫다.
- **배포**: 빌드 중에는 수집하지 않는다. 로컬에서 `npm run ingest` 후 `npm run data:push` 로 `data/` 압축본을 Vercel Blob에 올리고, Vercel 빌드는 `npm run data:pull` 로 그것을 받아 쓴다. 새 수집 결과는 다시 배포해야 사이트에 반영된다. 수집은 지금 수동으로 돌린다. Vercel Cron은 함수 실행 시간 한도(Pro 약 13분)보다 수집이 길어 그대로는 쓸 수 없고, 자동화한다면 GitHub Actions 예약 작업이 맞다. 데이터 파일이 서버 함수에 함께 묶이므로 함수 크기 한도(250MB)도 살펴야 한다.
