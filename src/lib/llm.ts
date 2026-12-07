// 언어 모델 호출. OpenRouter의 OpenAI 호환 /chat/completions를 쓴다.

export type Llm = { key: string; model: string; fastModel: string };
export type AskResult = { ok: true; data: unknown } | { ok: false; error: 'upstream_limit' | 'upstream_error' | 'bad_output' };

const API = 'https://openrouter.ai/api/v1/chat/completions';

// 키가 없으면 null. 그때 화면은 질문을 만들지 않고 관련 온톨로지까지만 보여 준다.
export function getLlm(env: Record<string, string | undefined> = process.env): Llm | null {
  const key = env.OPENROUTER_API_KEY;
  if (!key) return null;
  return {
    key,
    model: env.OPENROUTER_MODEL || 'anthropic/claude-haiku-5.5',
    fastModel: env.OPENROUTER_FAST_MODEL || 'anthropic/claude-haiku-5.5',
  };
}

// 생각 과정을 본문에 섞어 내는 모델과 코드 블록으로 감싸는 모델이 있어서 둘 다 걷어 낸다.
export function parseJson(raw: string): unknown {
  const s = raw.replace(/<think>[\s\S]*?<\/think>/g, '').trim().replace(/^```(?:json)?\s*|\s*```$/g, '');
  try {
    return JSON.parse(s);
  } catch {
    const a = s.indexOf('{'), b = s.lastIndexOf('}');
    if (a >= 0 && b > a) return JSON.parse(s.slice(a, b + 1));
    throw new SyntaxError('no json');
  }
}

// reasoning: OpenRouter의 추론 설정. 추론하는 모델은 출력 한도를 추론에 다 써서 답이 잘릴 수 있으므로, 긴 답을 받는 호출은 끈다.
// retryUntil: 답이 잘리거나 비면(bad_output) 이 시각(epoch ms)까지 남은 시간 안에서 한 번 더 묻는다.
type Opts = { model: string; system: string; user: string; name: string; schema: object; maxTokens: number; temperature: number; timeoutMs?: number; reasoning?: object; retryUntil?: number };

// JSON 스키마로 답을 받는다. 모델이 json_schema 형식을 받지 않으면(400) 스키마를 지시문에 적어 한 번 더 묻는다.
// 다시 물을 때는 추론 설정도 빼고 보낸다. 모델이 그 설정을 받지 않아 생긴 400일 수도 있기 때문이다.
export async function askJson(llm: Llm, o: Opts): Promise<AskResult> {
  let r = await askOnce(llm, o, o.timeoutMs ?? 55_000);
  // 추론하는 모델은 출력 한도를 추론에 다 써서 답이 잘릴 수 있다. 같은 요청을 다시 보내면 대개 끝까지 쓴다.
  if (!r.ok && r.error === 'bad_output' && o.retryUntil && o.retryUntil - Date.now() > 8_000) r = await askOnce(llm, o, o.retryUntil - Date.now());
  return r;
}

async function askOnce(llm: Llm, o: Opts, timeoutMs: number): Promise<AskResult> {
  const call = (strict: boolean) => fetch(API, {
    method: 'POST',
    headers: { authorization: `Bearer ${llm.key}`, 'content-type': 'application/json', 'x-title': 'Ontology Hub' },
    body: JSON.stringify({
      model: o.model, max_tokens: o.maxTokens, temperature: o.temperature, ...(strict && o.reasoning ? { reasoning: o.reasoning } : {}),
      messages: [
        { role: 'system', content: strict ? o.system : `${o.system}\nAnswer with one JSON object only, no other text, matching this JSON Schema:\n${JSON.stringify(o.schema)}` },
        { role: 'user', content: o.user },
      ],
      ...(strict ? { response_format: { type: 'json_schema', json_schema: { name: o.name, strict: true, schema: o.schema } } } : {}),
    }),
    signal: AbortSignal.timeout(timeoutMs),
  });
  try {
    let res = await call(true);
    if (res.status === 400) res = await call(false);
    if (!res.ok) return { ok: false, error: res.status === 402 || res.status === 429 ? 'upstream_limit' : 'upstream_error' };
    return { ok: true, data: parseJson(String((await res.json()).choices?.[0]?.message?.content ?? '')) };
  } catch (e) {
    return { ok: false, error: e instanceof SyntaxError ? 'bad_output' : 'upstream_error' };
  }
}
