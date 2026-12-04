// 역량 질문 초안의 품질을 재 본다: 공개된 역량 질문 모음(온톨로지 5개)을 정답으로 삼아,
// 허브에 근거한 초안과 근거 없이 모델에만 물은 초안이 그 질문들을 얼마나 다시 만들어 내는지 비교한다.
//
//   node scripts/eval/cq.mjs [http://localhost:3000] > result.json
//
// 정답 자료: Wiśniewski 외, "Competency Questions and SPARQL-OWL Queries Dataset" (github.com/CQ2SPARQLOWL/Dataset). 실행할 때 내려받으며 저장소에는 넣지 않는다.
// 한계: (1) 목적 문장은 이 스크립트를 쓴 쪽이 각 온톨로지의 공개된 소개를 바탕으로 적었다. (2) 같은 질문인지는 언어 모델이 판정하며 사람이 검수하지 않았다.
// (3) 평가 대상 온톨로지 자체와 이름이 같은 계열은 근거에서 뺀다. 새 온톨로지를 만드는 상황을 흉내 내기 위해서다.
// 2026-12-01 결과 (Claude Sonnet 5.5, 방식마다 질문 50개, 정답 234개 중 다시 만든 수):
//   cq-2 개념 목록을 보여 주고 거기에 맞춰 쓰게 함   33 (14%)   같은 실행의 근거 없는 초안 81 (35%)
//   cq-3 목적만 보고 쓰고 개념은 따로 맞춤          64 (27%)   같은 실행의 근거 없는 초안 75 (32%)
// 근거 없는 초안끼리도 실행마다 35%와 32%로 달라지므로, 몇 %p 차이는 오차 안에 있을 수 있다.
// 2026-12-04 결과 (Claude Haiku 5.5, 판정 호출은 추론을 끔. 사례 4개(stuff 제외), 정답 223개 중 다시 만든 수, 방식마다 질문 50개):
//   grounded  허브 근거, 한 번에 씀            84 (38%)
//   panel     전문가 패널 검토 후              74 (33%)
//   panelDrafts 패널의 검토 전 초안(약 80개)   73 (33%)
//   plain     근거 없이 짧은 지시만             125 (56%)
// 판정 방식이 바뀌어 위의 12-01 수치와 바로 비교할 수 없다. 사례별 편차가 크고(awo·ontodt는 정답 14개), 패널은 awo·ontodt에서 높고 swo·demcare에서 낮았다.
// 패널이 쓰는 질문은 실무 세부(예외, 이력, 추적)로 가서, 일반적인 질문이 많은 이 정답 자료와는 덜 겹친다. 재현율은 이 정답 자료와의 겹침이지 질문의 좋고 나쁨이 아니다.
// stuff 사례는 grounded의 generate가 추론에 출력 한도를 다 써서 두 번 모두 bad_output으로 끝났다(기존 경로의 문제).
// panel: 전문가 패널(제안 → 각자 초안 → 검토)로 만든 것. panelDrafts: 검토 전 초안 전체로, 검토가 정답을 잃는지 본다.
// 패널은 실행마다 생성 한도를 두 번 쓰므로 한도를 올린 서버에 대고 돌린다:
//   CQ_DRAFT_PER_10MIN=100 CQ_DRAFT_PER_DAY=500 CQ_PLAN_PER_10MIN=100 npx next start -p 3211
//   EVAL_GAP_MS=0 node scripts/eval/cq.mjs http://localhost:3211 > result.json
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
for (const f of ['.env.local', '.env']) if (existsSync(path.join(ROOT, f))) process.loadEnvFile(path.join(ROOT, f));
const BASE = process.argv[2] || 'http://localhost:3000';
const KEY = process.env.OPENROUTER_API_KEY;
const MODEL = process.env.OPENROUTER_MODEL || 'anthropic/claude-haiku-5.5';
const PER_RUN = 25, RUNS = 2;
if (!KEY) throw new Error('OPENROUTER_API_KEY is not set');

const CASES = [
  { id: 'swo', exclude: /software ontology|\bswo\b/i, purpose: 'An ontology for describing software used in research, especially bioinformatics: what a piece of software does, the data and formats it reads and writes, its versions, licence, developers and how it can be obtained, so that researchers can find, compare and preserve software.' },
  { id: 'demcare', exclude: /dem@?care/i, purpose: 'An ontology for a system that monitors people with dementia at home and in a clinical lab using sensors and wearable devices, recording daily activities, sleep, clinical assessments and the protocol of an examination, to support clinicians in diagnosis and care.' },
  { id: 'awo', exclude: /african wildlife|\bawo\b/i, purpose: 'A small teaching ontology about African wildlife: kinds of animals and plants, what animals eat, which are carnivores or herbivores, and where they live.' },
  { id: 'ontodt', exclude: /ontodt|datatype/i, purpose: 'An ontology of datatypes in computing: the kinds of datatypes, how composite datatypes are built from others, the properties a datatype has, the values it can take and the operations defined on it.' },
  { id: 'stuff', exclude: /stuff/i, purpose: 'An ontology of kinds of matter: pure substances and mixtures, solutions, colloids and suspensions, the phases they occur in and what they are made of.' },
];

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
// 화면이 쓰는 것과 같은 경로로 부른다. 주소별 요청 제한(10분에 8번)에 걸리지 않게 사이를 둔다.
let lastCall = 0;
const GAP = Number(process.env.EVAL_GAP_MS ?? 80_000);
async function hub(body) {
  const wait = lastCall + GAP - Date.now();
  if (body.mode !== 'ground' && wait > 0) await sleep(wait);
  if (body.mode !== 'ground') lastCall = Date.now();
  const res = await fetch(`${BASE}/api/cq`, { method: 'POST', headers: { 'content-type': 'application/json', origin: BASE }, body: JSON.stringify(body) });
  const d = await res.json();
  if (!res.ok) throw new Error(`hub ${body.mode}: ${d.error}`);
  return d;
}
async function model(system, user, schema, maxTokens = 3000, temperature = 0.4) {
  for (let attempt = 0; ; attempt++) {
    const res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
      method: 'POST', headers: { authorization: `Bearer ${KEY}`, 'content-type': 'application/json', 'x-title': 'Ontology Hub evaluation' },
      body: JSON.stringify({ model: MODEL, max_tokens: maxTokens, temperature, reasoning: { enabled: false }, messages: [{ role: 'system', content: system }, { role: 'user', content: user }], response_format: { type: 'json_schema', json_schema: { name: 'out', strict: true, schema } } }),
    });
    // 추론하는 모델은 출력 한도를 추론에 써서 빈 답을 낼 수 있다. 추론을 끄고, 그래도 비면 다시 묻는다.
    const content = res.ok ? (await res.json()).choices?.[0]?.message?.content : null;
    if (content) return JSON.parse(content.replace(/<think>[\s\S]*?<\/think>/g, '').trim().replace(/^```(?:json)?\s*|\s*```$/g, ''));
    if (attempt >= 2) throw new Error(`model: ${res.ok ? 'empty answer' : `http ${res.status}`}`);
    await sleep(5000);
  }
}
const listSchema = { type: 'object', additionalProperties: false, required: ['questions'], properties: { questions: { type: 'array', items: { type: 'string' } } } };

async function gold() {
  const text = await (await fetch('https://raw.githubusercontent.com/CQ2SPARQLOWL/Dataset/master/Data/CQs%20only%20Dataset.csv')).text();
  const out = {};
  for (const line of text.replace(/^﻿/, '').split(/\r?\n/)) {
    const m = line.match(/^([a-z]+)_\d+,(.*)$/);
    if (!m) continue;
    const q = m[2].replace(/^"|"$/g, '').replace(/""/g, '"').replace(/,+$/, '').trim();
    if (q) (out[m[1]] ||= []).push(q);
  }
  return out;
}
// 근거 있는 초안: 화면과 같은 순서로, 두 번째부터는 앞의 질문과 겹치지 않게.
async function grounded(c, plan) {
  const sources = plan.ontologies.filter((o) => o.picked && !c.exclude.test(`${o.name} ${o.prefix}`));
  const questions = [];
  for (let i = 0; i < RUNS; i++) {
    const d = await hub({ mode: 'generate', purpose: c.purpose, lang: 'en', count: PER_RUN, slugs: sources.map((o) => o.slug), ticket: plan.ticket, avoid: questions });
    questions.push(...d.questions.map((q) => q.question));
  }
  return { questions, sources: sources.map((o) => o.name), dropped: plan.ontologies.filter((o) => o.picked && c.exclude.test(`${o.name} ${o.prefix}`)).map((o) => o.name) };
}
// 전문가 패널: 제안받은 패널을 고치지 않고 쓴다. 두 번째 실행은 앞의 질문과 겹치지 않게 초안을 쓴다.
async function panel(c, plan) {
  const sources = plan.ontologies.filter((o) => o.picked && !c.exclude.test(`${o.name} ${o.prefix}`)).map((o) => o.slug);
  const p = await hub({ mode: 'panel', purpose: c.purpose, lang: 'en', ticket: plan.ticket });
  const questions = [], drafts = [];
  for (let i = 0; i < RUNS; i++) {
    const d = await hub({ mode: 'drafts', purpose: c.purpose, lang: 'en', count: PER_RUN, panel: p.panel, ticket: plan.ticket, avoid: questions });
    drafts.push(...d.drafts.flatMap((x) => x.questions.map((q) => q.question)));
    const g = await hub({ mode: 'generate', purpose: c.purpose, lang: 'en', count: PER_RUN, slugs: sources, ticket: plan.ticket, panel: p.panel, drafts: d.drafts });
    questions.push(...g.questions.map((q) => q.question));
  }
  return { questions, drafts, experts: p.panel.map((x) => x.role) };
}
// 근거 없는 초안: 목적만 주고 같은 모델에 같은 수를 부탁한다.
async function plain(c) {
  const questions = [];
  for (let i = 0; i < RUNS; i++) {
    const d = await model('You write competency questions for ontology design: questions a finished ontology, populated with data, must be able to answer. Write each as one sentence in English.',
      `Purpose of the ontology: """${c.purpose}"""\nNumber of questions: ${PER_RUN}${questions.length ? `\n\nAlready written, do not repeat:\n${questions.map((q) => `- ${q}`).join('\n')}` : ''}`, listSchema);
    questions.push(...d.questions.slice(0, PER_RUN));
  }
  return questions;
}
// 정답 질문마다, 같은 정보를 묻는 초안 질문이 있는지 판정한다.
async function judge(goldQs, drafted) {
  const matched = new Map();
  for (let i = 0; i < goldQs.length; i += 30) {
    const chunk = goldQs.slice(i, i + 30);
    const d = await model(
      'You compare two lists of competency questions for the same ontology. For each reference question, decide whether some drafted question asks for the same information: the same kind of thing related in the same way. Wording, placeholders such as [this software] and the level of generality may differ, but the drafted question must be answerable from the same classes and relations. A question on the same topic that asks for something else is not a match. Answer with the number of the best matching drafted question, or 0 if none matches.',
      `Reference questions:\n${chunk.map((q, k) => `R${k + 1}. ${q}`).join('\n')}\n\nDrafted questions:\n${drafted.map((q, k) => `${k + 1}. ${q}`).join('\n')}`,
      { type: 'object', additionalProperties: false, required: ['matches'], properties: { matches: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['reference', 'drafted'], properties: { reference: { type: 'integer' }, drafted: { type: 'integer' } } } } } }, 2000, 0);
    for (const m of d.matches) if (m.reference >= 1 && m.reference <= chunk.length && m.drafted >= 1 && m.drafted <= drafted.length) matched.set(i + m.reference - 1, m.drafted - 1);
  }
  return matched;
}
const score = (goldQs, drafted, matched) => ({
  reference: goldQs.length, drafted: drafted.length, referenceMatched: matched.size, draftedUsed: new Set(matched.values()).size,
  recall: Math.round((matched.size / goldQs.length) * 1000) / 1000, draftedMatchingShare: Math.round((new Set(matched.values()).size / drafted.length) * 1000) / 1000,
});

// 고를 방식: EVAL_METHODS=grounded,panel,panelDrafts,plain (기본은 전부). panelDrafts는 panel과 함께만 나온다.
const METHODS = (process.env.EVAL_METHODS || 'grounded,panel,panelDrafts,plain').split(',');
const ONLY = process.env.EVAL_CASES ? process.env.EVAL_CASES.split(',') : null;
const all = await gold();
const result = { model: MODEL, perRun: PER_RUN, runs: RUNS, methods: METHODS, startedAt: new Date().toISOString(), cases: [] };
for (const c of CASES.filter((x) => !ONLY || ONLY.includes(x.id))) {
  const g = all[c.id];
  console.error(`${c.id}: ${g.length} reference questions`);
  const plan = await hub({ mode: 'plan', purpose: c.purpose });
  const lists = {};
  const entry = { id: c.id, purpose: c.purpose, reference: g };
  if (METHODS.includes('grounded')) { const a = await grounded(c, plan); lists.grounded = a.questions; entry.sources = a.sources; entry.droppedFromSources = a.dropped; }
  if (METHODS.includes('panel')) { const p = await panel(c, plan); lists.panel = p.questions; if (METHODS.includes('panelDrafts')) lists.panelDrafts = p.drafts; entry.experts = p.experts; }
  if (METHODS.includes('plain')) lists.plain = await plain(c);
  for (const [k, qs] of Object.entries(lists)) {
    const m = await judge(g, qs);
    entry[k] = score(g, qs, m);
    entry[`${k}Questions`] = qs;
    entry[`${k}Matches`] = [...m];
    console.error(`  ${k.padEnd(12)} ${JSON.stringify(entry[k])}`);
  }
  result.cases.push(entry);
}
const sum = (k, f) => result.cases.reduce((n, c) => n + c[k][f], 0);
result.total = Object.fromEntries(Object.keys(result.cases[0]).filter((k) => result.cases[0][k]?.recall !== undefined).map((k) => [k, { reference: sum(k, 'reference'), referenceMatched: sum(k, 'referenceMatched'), recall: Math.round((sum(k, 'referenceMatched') / sum(k, 'reference')) * 1000) / 1000, drafted: sum(k, 'drafted'), draftedUsed: sum(k, 'draftedUsed') }]));
result.finishedAt = new Date().toISOString();
console.error(JSON.stringify(result.total));
console.log(JSON.stringify(result, null, 1));
