#!/usr/bin/env bash
# 로컬 수집 한 번: 도구 준비 → 수집(ROBOT·OLS4·Wikidata 포함) → 묶음 검사 → Blob 업로드 → 용어 데이터베이스 맞추기 → 재배포.
#   bash scripts/collect.sh                    재배포는 .env.local 의 VERCEL_DEPLOY_HOOK 이 있을 때만
#   bash scripts/collect.sh --redeploy-commit  훅이 없으면 빈 커밋을 prod에 푸시해 재배포
#   bash scripts/collect.sh --no-cache         캐시 없이 모든 파일을 다시 받음
# Orca 봇 "axioth 데이터 수집"이 이 스크립트를 실행한다. 지난 data/ 를 지우지 않아야 변경 이력이 이어진다.
set -euo pipefail
cd "$(dirname "$0")/.."

TOOLS="${AXIOTH_TOOLS:-$HOME/.local/share/axioth-tools}"
ROBOT_VERSION=v1.9.11
mkdir -p "$TOOLS"
if [ ! -f "$TOOLS/robot.jar" ]; then
  echo "ROBOT $ROBOT_VERSION 받는 중"
  curl -fsSL -o "$TOOLS/robot.jar" "https://github.com/ontodev/robot/releases/download/$ROBOT_VERSION/robot.jar"
fi
JAVA_BIN="$(ls -d "$TOOLS"/jdk-*/bin/java 2>/dev/null | head -1 || true)"
if [ -z "$JAVA_BIN" ]; then
  echo "Java 21 런타임 받는 중"
  curl -fsSL -o "$TOOLS/jre.tgz" "https://api.adoptium.net/v3/binary/latest/21/ga/linux/x64/jre/hotspot/normal/eclipse"
  tar -xzf "$TOOLS/jre.tgz" -C "$TOOLS" && rm "$TOOLS/jre.tgz"
  JAVA_BIN="$(ls -d "$TOOLS"/jdk-*/bin/java | head -1)"
fi

# 처음 받은 저장소라면 마지막 수집본부터 내려받아 변경 이력과 캐시 비교의 기준으로 삼는다.
if [ ! -f data/catalog.json ]; then pnpm -s run data:pull; fi

ARGS=()
for a in "$@"; do [ "$a" = "--no-cache" ] && ARGS+=("--no-cache"); done
START=$(date +%s)
ROBOT_JAR="$TOOLS/robot.jar" JAVA="$JAVA_BIN" INGEST_MAX_MB="${INGEST_MAX_MB:-64}" \
  node --max-old-space-size="${INGEST_HEAP_MB:-12000}" scripts/ingest/run.mjs "${ARGS[@]}" > data-collect.log 2>&1 || { tail -40 data-collect.log; echo "수집 실패 (data-collect.log)"; exit 1; }
echo "수집 완료: $(( ($(date +%s) - START) / 60 ))분"

node scripts/build/term-index.mjs
node scripts/store/blob.mjs check
pnpm -s run data:push

# 용어 데이터베이스(Supabase, ADR 0019)를 이번 수집에 맞춘다. 바뀐 온톨로지만 다시 넣는다.
# 변경이 너무 크면 sync가 멈춘다(수집이 잘못됐을 수 있다). 실패해도 파일 업로드와 재배포는 그대로 하고, 사이트는 지난번 데이터를 보여 준다.
DB_SYNC="건너뜀: .env.local 에 DATABASE_URL_DIRECT 가 없음"
if grep -qE '^DATABASE_URL_DIRECT=' .env.local 2>/dev/null; then
  if node --max-old-space-size="${INGEST_HEAP_MB:-12000}" scripts/store/db.mjs sync > data-db-sync.log 2>&1; then
    DB_SYNC="$(grep -E 'ontologies read' data-db-sync.log | sed -E 's/^[0-9:]+ //')"
  else
    DB_SYNC="실패 (data-db-sync.log): $(grep -E '^Error' data-db-sync.log | head -1)"
  fi
fi
echo "용어 데이터베이스: $DB_SYNC"

HOOK="${VERCEL_DEPLOY_HOOK:-$(grep -E '^VERCEL_DEPLOY_HOOK=' .env.local 2>/dev/null | cut -d= -f2- || true)}"
if [[ -n "$HOOK" || " $* " == *" --redeploy-commit "* ]]; then
  # 배포는 원격 prod와 일치하는 전용 체크아웃에서만 허용한다.
  auth_git() {
    GIT_TERMINAL_PROMPT=0 timeout 120 git -c credential.helper= -c credential.helper='!gh auth git-credential' "$@"
  }
  branch="$(git branch --show-current)"
  prod="$(auth_git ls-remote --exit-code origin refs/heads/prod | cut -f1)"
  if [[ ( -n "$branch" && "$branch" != prod ) || "$(git rev-parse HEAD)" != "$prod" ]]; then
    echo "재배포 생략: origin/prod와 일치하는 prod 또는 분리된 HEAD가 필요합니다."
  elif [[ -n "$HOOK" ]]; then
    curl -fsS -X POST "$HOOK" > /dev/null && echo "재배포 요청함 (prod 배포 훅)"
  else
    # 인덱스에 있는 다른 파일이 배포되지 않도록 prod 트리를 그대로 쓴다.
    revision="$(git commit-tree "$prod^{tree}" -p "$prod" -m "Redeploy with the collection of $(date +%Y-%m-%d)")"
    auth_git push -q origin "$revision:refs/heads/prod"
    git merge --ff-only --quiet "$revision"
    echo "재배포 요청함 (빈 커밋 $revision)"
  fi
else
  echo "재배포하지 않음: VERCEL_DEPLOY_HOOK 이 없음. 다음 배포 때 반영된다."
fi

echo "---- 요약 ----"
echo "용어 데이터베이스: $DB_SYNC"
grep -E '^(lov files|bioregistry files|tib files|aberowl files|ols4|wikidata|ontoportal|cache|robot|history|resources)' data/ingest-log.txt || true
node -e 'const c=require("./data/catalog.json");const s={};for(const r of c.resources)s[r.check.status]=(s[r.check.status]||0)+1;console.log("총",c.resources.length,"상태",JSON.stringify(s),"관계",c.relations.length,"문헌",c.publications.length,"수집 시각",c.generatedAt)'
