# 0007. 브라우저와 CI에서 같은 SPARQL·SHACL 엔진을 쓴다

- 상태: 제안됨
- 날짜: 2026-12-09

## 맥락

지금 역량 질문 화면은 브라우저에서 Oxigraph(SPARQL)와 rdf-validate-shacl(SHACL Core)로 테스트를 돌린다(`src/lib/rdfrun.ts`). 같은 테스트를 내보낸 GitHub Actions 작업은 Python rdflib로 돌린다(`src/lib/cqci.ts`). 둘 다 SPARQL 1.1이라 "결과가 같아야 한다"고 적어 두었지만, 엔진이 다르면 빈 노드, 데이터 타입, 함수 구현 차이로 결과가 갈릴 수 있다. 화면에서 통과한 테스트가 CI에서 실패하면 도구를 믿지 않게 된다.

## 결정

- `npx axioth test`(0006)는 브라우저와 같은 라이브러리를 Node에서 쓴다: Oxigraph(npm `oxigraph`)와 rdf-validate-shacl.
- 내보내는 GitHub Actions 작업 파일은 Python 대신 이 명령을 부르게 바꾼다.
- 테스트 정의(질문, SPARQL, 기대 결과, SHACL 형태)는 저장소에 파일로 두고, 화면과 CLI가 같은 파일 형식을 읽고 쓴다.

## 결과

- 화면과 CI의 결과가 같다. 버그를 한 곳에서 고친다.
- 이미 rdflib 작업 파일을 내보내 쓰는 사용자가 있다면 바꿔야 한다. 지금은 내보내기 수를 세지 않으므로 몇 명인지 모른다. 옛 형식도 한동안 받는다.
- SHACL은 지금처럼 SHACL Core만 검사한다. SHACL-SPARQL이 필요해지면 다시 본다.

## 검토한 대안

- **rdflib를 유지하고 브라우저를 Pyodide로**: 브라우저가 무거워진다.
- **둘 다 두고 결과 차이를 문서로 알림**: 사용자가 차이를 직접 추적해야 한다.
