import 'server-only';
// 기능이 실제로 쓰이는지 알기 위한 최소한의 익명 집계. 주소·세션·식별자는 남기지 않고, 날짜별 사건 수만 센다.
// 결과가 없는 용어 검색은 무엇이 빠졌는지 알아야 하므로 정규화한 이름(keyOf)만 달별로 센다.
// Upstash Redis(요청 수 세기와 같은 것)가 없으면 아무것도 하지 않는다. 읽기: pnpm run signals
const URL_ = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
const TOKEN = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;
const KEEP_SEC = 180 * 86_400;

// 브라우저가 보낼 수 있는 사건. 목록에 없는 이름은 받지 않는다.
export const EVENTS = [
  'reuse_find', // 재사용할 용어 찾기를 눌렀다
  'reuse_pick_close', 'reuse_pick_sub', 'reuse_pick_eq', // 후보를 골랐다(연결 방식별)
  'warn_upper_shown', // 서로 다른 상위 온톨로지 경고가 떴다
  'warn_infer_shown', // 가져온 속성이 내 클래스를 다른 클래스로 추론하게 한다는 경고가 떴다
  'close_after_warn', // 경고가 보이는 상태에서 '가까운 것으로'를 골랐다
] as const;
// MCP 도구 호출(서버에서 센다). 에이전트로 쓰는 사람은 화면 방문 기록에 잡히지 않는다.
export const MCP_TOOLS = ['search_ontologies', 'get_ontology', 'search_terms', 'check_iris', 'describe_iris'] as const;
export type SignalEvent = (typeof EVENTS)[number] | 'term_search_zero' | `mcp_${(typeof MCP_TOOLS)[number]}` | 'mcp_label_mismatch';

async function send(commands: (string | number)[][]) {
  if (!URL_ || !TOKEN) return;
  try {
    await fetch(`${URL_}/pipeline`, { method: 'POST', headers: { authorization: `Bearer ${TOKEN}`, 'content-type': 'application/json' }, body: JSON.stringify(commands), signal: AbortSignal.timeout(1500) });
  } catch { /* 집계는 실패해도 화면에 영향을 주지 않는다. */ }
}
const day = () => new Date().toISOString().slice(0, 10);

export function record(event: SignalEvent) {
  const k = `sig:${day()}`;
  return send([['HINCRBY', k, event, 1], ['EXPIRE', k, KEEP_SEC]]);
}
export function recordMiss(key: string) {
  const k = `sig:miss:${day().slice(0, 7)}`;
  return send([['HINCRBY', `sig:${day()}`, 'term_search_zero', 1], ['EXPIRE', `sig:${day()}`, KEEP_SEC], ['ZINCRBY', k, 1, key.slice(0, 60)], ['EXPIRE', k, KEEP_SEC]]);
}
