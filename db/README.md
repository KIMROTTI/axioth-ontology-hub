# Hub DB

수집 용어는 axioth_hub에서 관리한다. scripts/store/db는 이전 경로 호환용 링크다.

- 새 설치에서는 scripts/store/db.mjs의 적재 절차가 migrations/schema.sql과 migrations/indexes.sql을 사용한다.
- 기존 hub 설치는 [전환 절차](../docs/adr/0019-terms-in-postgres.md)에 따라 migrations/rename-hub.sql을 한 번만 적용한다. 전환 후에는 기존 조회용 뷰 4개를 유지한다.
- migrations/rollback-hub.sql은 전환 취소용이다. 디렉터리 전체를 일괄 실행하지 않는다.
- bash db/migrations/test-rename.sh로 독립적인 PostgreSQL 17에서 검증한다.
