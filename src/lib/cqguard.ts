import 'server-only';
import { createHash, createHmac, timingSafeEqual } from 'node:crypto';

// 역량 질문 API의 남용 방지. 언어 모델 호출은 돈이 들므로 입력 크기, 요청 수, 동시 실행 수를 모두 제한한다.
//
// 요청 수는 Upstash Redis(REST)가 설정되어 있으면 거기서 세어 모든 서버 인스턴스가 같은 한도를 쓴다.
// 설정이 없거나 접속에 실패하면 인스턴스 메모리에서 센다. 이때는 인스턴스가 여럿 뜨면 한도가 그만큼 늘어나므로,
// OpenRouter 키의 사용 한도와 Vercel 방화벽 규칙을 함께 거는 것을 전제로 한다.

const num = (v: string | undefined, d: number) => (v && Number.isFinite(Number(v)) && Number(v) >= 0 ? Number(v) : d);
export const LIMITS = {
  purposeMin: 10,
  purposeMax: 500,
  purposeLines: 8,
  avoidItems: 40,
  avoidItemChars: 300,
  avoidTotalChars: 6000,
  /** 전문가 패널의 초안(최대 40개)을 돌려보낼 때 한글이면 글자당 3바이트라 넉넉히 둔다. 모델에 넘기는 양은 항목별 한도로 따로 자른다. */
  bodyBytes: 64_000,
  /** 주소 하나가 10분 동안 할 수 있는 검색(검색어 추출)과 생성 횟수. */
  planPer10Min: num(process.env.CQ_PLAN_PER_10MIN, 10),
  draftPer10Min: num(process.env.CQ_DRAFT_PER_10MIN, 5),
  /** 주소 하나가 하루에 할 수 있는 생성 횟수. */
  draftPerDay: num(process.env.CQ_DRAFT_PER_DAY, 20),
  /** 사이트 전체가 하루에 할 수 있는 생성 횟수. */
  draftsPerDayTotal: num(process.env.CQ_DAILY_LIMIT, 300),
  /** 표 하나(검색 한 번)로 할 수 있는 생성 횟수. */
  draftsPerTicket: 8,
  ticketTtlMs: 3600_000,
  /** 인스턴스 하나에서 동시에 기다릴 수 있는 언어 모델 요청 수. */
  concurrent: 4,
};

export type Refusal = { error: string; status: number; retryAfter?: number };

export const paused = () => process.env.CQ_DISABLED === '1' || process.env.CQ_DISABLED === 'true';

/** 요청을 보낸 주소. Vercel은 x-real-ip와 x-forwarded-for를 직접 채운다. */
export function clientIp(request: Request): string {
  return request.headers.get('x-real-ip') || (request.headers.get('x-forwarded-for') || '').split(',')[0].trim() || 'unknown';
}
const ipKey = (ip: string) => createHash('sha256').update(`cq-ip:${ip}`).digest('hex').slice(0, 20);

/** 다른 사이트의 화면이나 스크립트에서 보낸 요청은 받지 않는다. */
export function sameSite(request: Request): boolean {
  const origin = request.headers.get('origin');
  if (!origin) return false;
  try {
    return new URL(origin).host === (request.headers.get('x-forwarded-host') || request.headers.get('host'));
  } catch {
    return false;
  }
}

/** 본문 크기를 먼저 확인하고 JSON으로 읽는다. */
export async function readBody<T>(request: Request, maxBytes = LIMITS.bodyBytes): Promise<T | Refusal> {
  if (Number(request.headers.get('content-length') || 0) > maxBytes) return { error: 'too_large', status: 413 };
  const text = await request.text();
  if (Buffer.byteLength(text) > maxBytes) return { error: 'too_large', status: 413 };
  try {
    return JSON.parse(text) as T;
  } catch {
    return { error: 'invalid_body', status: 400 };
  }
}

/** 목적 문장을 정리하고 확인한다. 글자가 아닌 것이 대부분이거나 같은 글자가 반복되는 입력은 받지 않는다. */
export function cleanPurpose(raw: unknown): string | Refusal {
  const text = String(raw ?? '');
  if (text.length > LIMITS.purposeMax * 2 || text.split('\n').length > LIMITS.purposeLines) return { error: 'purpose_too_long', status: 400 };
  const purpose = text.replace(/\s+/g, ' ').trim();
  if (purpose.length < LIMITS.purposeMin) return { error: 'purpose_too_short', status: 400 };
  if (purpose.length > LIMITS.purposeMax) return { error: 'purpose_too_long', status: 400 };
  const letters = (purpose.match(/\p{L}/gu) || []).length;
  if (letters < purpose.replace(/\s/g, '').length * 0.5 || /(.)\1{9,}/u.test(purpose)) return { error: 'purpose_invalid', status: 400 };
  return purpose;
}

/** 이미 만든 질문 목록(겹치지 않게 더 만들 때 보냄)을 개수와 전체 길이로 자른다. */
export function cleanAvoid(raw: unknown): string[] {
  const out: string[] = [];
  let total = 0;
  for (const q of Array.isArray(raw) ? raw.slice(0, LIMITS.avoidItems) : []) {
    const t = String(q).replace(/\s+/g, ' ').trim().slice(0, LIMITS.avoidItemChars);
    if (!t) continue;
    if (total + t.length > LIMITS.avoidTotalChars) break;
    total += t.length;
    out.push(t);
  }
  return out;
}

// ---------- 요청 수 세기 ----------
const REDIS_URL = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
const REDIS_TOKEN = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;
export const sharedCounting = () => !!(REDIS_URL && REDIS_TOKEN);

const memory = new Map<string, { n: number; until: number }>();
function countInMemory(key: string, windowSec: number): number {
  const now = Date.now();
  if (memory.size > 20_000) for (const [k, v] of memory) if (v.until <= now) memory.delete(k);
  const e = memory.get(key);
  if (!e || e.until <= now) { memory.set(key, { n: 1, until: now + windowSec * 1000 }); return 1; }
  return ++e.n;
}
/** 고정 창 방식으로 센다. 창 안에서 이번 요청이 몇 번째인지 돌려준다. */
async function count(key: string, windowSec: number): Promise<number> {
  const k = `cq:${key}:${Math.floor(Date.now() / 1000 / windowSec)}`;
  if (sharedCounting()) {
    try {
      const res = await fetch(`${REDIS_URL}/pipeline`, {
        method: 'POST', headers: { authorization: `Bearer ${REDIS_TOKEN}`, 'content-type': 'application/json' },
        body: JSON.stringify([['SET', k, '0', 'EX', String(windowSec + 5), 'NX'], ['INCR', k]]),
        signal: AbortSignal.timeout(2000),
      });
      if (res.ok) {
        const n = Number((await res.json())[1]?.result);
        if (Number.isFinite(n)) return n;
      }
    } catch { /* 공유 저장소에 닿지 않으면 메모리에서 센다. */ }
  }
  return countInMemory(k, windowSec);
}
const secondsLeft = (windowSec: number) => windowSec - (Math.floor(Date.now() / 1000) % windowSec);

/** 모델을 부르지 않는 요청(이름 검색, 근거 계산) 한도. */
export async function allowCheap(ip: string): Promise<Refusal | null> {
  if (countInMemory(`cheap:${ipKey(ip)}:${Math.floor(Date.now() / 60_000)}`, 60) > 60) return { error: 'rate_limited', status: 429, retryAfter: secondsLeft(60) };
  return null;
}
/** 검색(검색어 추출) 요청 한도. */
export async function allowPlan(ip: string): Promise<Refusal | null> {
  if ((await count(`plan:${ipKey(ip)}`, 600)) > LIMITS.planPer10Min) return { error: 'rate_limited', status: 429, retryAfter: secondsLeft(600) };
  return null;
}
/** 생성 요청 한도: 주소별 10분, 주소별 하루, 사이트 전체 하루, 표 하나당. */
export async function allowDraft(ip: string, ticket: string): Promise<Refusal | null> {
  const id = ipKey(ip);
  if ((await count(`draft:${id}`, 600)) > LIMITS.draftPer10Min) return { error: 'rate_limited', status: 429, retryAfter: secondsLeft(600) };
  if ((await count(`day:${id}`, 86_400)) > LIMITS.draftPerDay) return { error: 'daily_limit', status: 429, retryAfter: secondsLeft(86_400) };
  if ((await count('day:all', 86_400)) > LIMITS.draftsPerDayTotal) return { error: 'site_limit', status: 429, retryAfter: secondsLeft(86_400) };
  if ((await count(`ticket:${createHash('sha256').update(ticket).digest('hex').slice(0, 20)}`, Math.ceil(LIMITS.ticketTtlMs / 1000))) > LIMITS.draftsPerTicket) return { error: 'expired', status: 403 };
  return null;
}

// ---------- 동시 실행 ----------
let running = 0;
/** 동시에 기다리는 언어 모델 요청이 많으면 바로 거절한다. 끝나면 release를 부른다. */
export function acquire(): (() => void) | null {
  if (running >= LIMITS.concurrent) return null;
  running++;
  let done = false;
  return () => { if (!done) { done = true; running--; } };
}

// ---------- 표 ----------
// 생성은 검색 단계에서 받은 표가 있어야 한다. 표에는 발급 시각, 주소, 목적 문장의 지문이 들어 있어
// 다른 주소에서 쓰거나 목적을 바꿔 쓰면 받지 않는다.
const fingerprint = (purpose: string) => createHash('sha256').update(purpose).digest('hex').slice(0, 16);
const sign = (secret: string, body: string) => createHmac('sha256', `cq:${secret}`).update(body).digest('hex');
export function issueTicket(secret: string, ip: string, purpose: string): string {
  const body = `${Date.now()}.${ipKey(ip)}.${fingerprint(purpose)}`;
  return `${body}.${sign(secret, body)}`;
}
export function checkTicket(secret: string, ticket: unknown, ip: string, purpose: string): boolean {
  const parts = String(ticket || '').split('.');
  if (parts.length !== 4) return false;
  const [ts, who, what, mac] = parts;
  if (!(Date.now() - Number(ts) < LIMITS.ticketTtlMs) || who !== ipKey(ip) || what !== fingerprint(purpose)) return false;
  const a = Buffer.from(mac), b = Buffer.from(sign(secret, `${ts}.${who}.${what}`));
  return a.length === b.length && timingSafeEqual(a, b);
}

// ---------- 검색 결과 재사용 ----------
// 같은 목적으로 다시 검색하면 언어 모델을 부르지 않고 앞의 검색어를 쓴다.
const planCache = new Map<string, { keywords: string[]; until: number }>();
export function cachedKeywords(purpose: string): string[] | null {
  const e = planCache.get(fingerprint(purpose));
  return e && e.until > Date.now() ? e.keywords : null;
}
export function cacheKeywords(purpose: string, keywords: string[]) {
  if (planCache.size > 2000) planCache.clear();
  planCache.set(fingerprint(purpose), { keywords, until: Date.now() + 3600_000 });
}
