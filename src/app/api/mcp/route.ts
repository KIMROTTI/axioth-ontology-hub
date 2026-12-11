import { NextResponse } from 'next/server';
import { CORS, limited, options } from '@/lib/apiutil';
import { after } from 'next/server';
import { checkIris, describeIris, relateIris, getOntology, longerNames, searchOntologies, searchTerms, type IriInput } from '@/lib/hubapi';
import { MCP_TOOLS, record } from '@/lib/signal';

// MCP 서버(Streamable HTTP, 상태 없음). 코딩 에이전트가 온톨로지와 용어를 찾고, 쓰려는 IRI가 실제로 있는지 확인하게 한다.
// JSON-RPC 요청 하나 또는 묶음을 POST로 받아 JSON으로 답한다. 알림(id 없음)에는 202로 답한다.
const PROTOCOL = '2025-06-18';
// 모든 도구는 읽기만 하고, 같은 입력에는 같은 답을 주며, 공개 데이터만 본다. 클라이언트가 승인 없이 부를 수 있게 알린다
// (MCP 도구 annotations. Codex 등은 이 표시가 없으면 호출마다 승인을 묻는다).
const READ_ONLY = { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false };
const TITLE = { search_ontologies: 'Search ontologies', get_ontology: 'Get an ontology', search_terms: 'Search terms by name', describe_iris: 'Describe IRIs', relate_iris: 'Relations of IRIs', check_iris: 'Check IRIs' };
const TOOLS = [
  { name: 'search_ontologies', annotations: { ...READ_ONLY, title: TITLE.search_ontologies }, description: 'Find public ontologies and vocabularies in Axioth Ontology Hub by name, prefix or topic. Returns slug, namespace, licence, size and how many ontologies reuse each.', inputSchema: { type: 'object', properties: { query: { type: 'string', description: 'Name, prefix or topic, e.g. "provenance" or "foaf"' }, limit: { type: 'number', description: 'At most 50, default 10' } }, required: ['query'] } },
  { name: 'get_ontology', annotations: { ...READ_ONLY, title: TITLE.get_ontology }, description: 'Details of one ontology by slug (from search_ontologies): namespace, definition file, licence, imports and sample classes and properties with definitions.', inputSchema: { type: 'object', properties: { slug: { type: 'string' } }, required: ['slug'] } },
  { name: 'search_terms', annotations: { ...READ_ONLY, title: TITLE.search_terms }, description: 'Find which ontologies define a class or property with a given name (e.g. "Patient", "hasPart"), with IRIs and definitions, most reused ontologies first. Use it to reuse an existing term instead of inventing an IRI. ontology.foundations lists the upper ontologies (bfo, dolce-dul, gufo, gist, emmo) the defining ontology is built on; empty means unknown, not none. Reusing a term with rdfs:subClassOf or owl:equivalentClass commits you to that upper ontology\'s categories: keep such reuse within one upper ontology, and link terms from a different one with skos:closeMatch instead. brings shows what reusing it pulls in: superChain (parents up to the top), and for properties domain and range; when inferred is true, every subject (or value) of the property becomes an instance of those classes, so do not reuse it on things that are not. Names match a label, the local name of the IRI or an exact synonym, exactly (case and spacing aside); matchedSynonym says when a synonym matched (aubergine finds eggplant in FoodOn): when the ontology you want has no result, try longerNames, the longer names that start with yours (FoodOn has no "coffee" but has "coffee beverage").', inputSchema: { type: 'object', properties: { name: { type: 'string' }, limit: { type: 'number', description: 'At most 100, default 15' } }, required: ['name'] } },
  { name: 'describe_iris', annotations: { ...READ_ONLY, title: TITLE.describe_iris }, description: 'What IRIs mean: label, the first 100 characters of the definition, and whether each is deprecated, for up to 500 IRIs at once, with exact synonyms when the ontology gives them. Accepts full IRIs and short forms (FOODON:00001261, foodon:00001261, FOODON_00001261, foaf:Person). Use it whenever you read or write an IRI whose local name is a number (OBO style, e.g. BFO_0000015): never guess what a number means. found is true when the term exists, false when Axioth holds every term of that ontology and this one is not among them, and null when Axioth holds only part of it (the largest ontologies such as GO or ChEBI); for null, follow lookElsewhere.', inputSchema: { type: 'object', properties: { iris: { type: 'array', items: { type: 'string' }, description: 'IRIs or short forms, up to 500' } }, required: ['iris'] } },
  { name: 'relate_iris', annotations: { ...READ_ONLY, title: TITLE.relate_iris }, description: 'How IRIs sit in their ontology: parent terms, child terms (up to 40, with the total), one path to the top, and for a property its domain and range, for up to 100 IRIs at once. Reads the whole ontology, not a sample; for a very large ontology only part is known and the result says partial: true. Accepts full IRIs and short forms like describe_iris.', inputSchema: { type: 'object', properties: { iris: { type: 'array', items: { type: 'string' }, maxItems: 100 } }, required: ['iris'] } },
  { name: 'check_iris', annotations: { ...READ_ONLY, title: TITLE.check_iris }, description: 'Check IRIs before you emit RDF. Reports IRIs that do not exist in their ontology or are deprecated. For a name-like IRI it suggests the closest real name; for a numeric IRI it suggests nothing, because a one-digit slip is usually another real term with a different meaning. So pass the label you mean with each numeric IRI, as {iri, label}: labelMismatches lists every IRI whose real label differs from yours, which is how a wrong number is caught. Run it on every external IRI before emitting RDF.', inputSchema: { type: 'object', properties: { iris: { type: 'array', items: { anyOf: [{ type: 'string' }, { type: 'object', properties: { iri: { type: 'string' }, label: { type: 'string', description: 'The label you mean, e.g. the one in your comment' } }, required: ['iri'] }] }, description: 'Up to 500 IRIs (or short forms), each a string or {iri, label}' } }, required: ['iris'] } },
];

// 요청 하나에 묶어 보낼 수 있는 호출 수. 요청 수 제한은 HTTP 요청 단위로 세므로, 묶음이 크면 제한을 우회해 데이터베이스를 많이 읽게 된다.
const MAX_BATCH = 10;

type Rpc = { jsonrpc: '2.0'; id?: string | number | null; method: string; params?: Record<string, unknown> };
const ok = (id: Rpc['id'], result: unknown) => ({ jsonrpc: '2.0', id, result });
const fail = (id: Rpc['id'], code: number, message: string) => ({ jsonrpc: '2.0', id: id ?? null, error: { code, message } });
const text = (data: unknown) => ({ content: [{ type: 'text', text: JSON.stringify(data, null, 1) }], structuredContent: data && typeof data === 'object' && !Array.isArray(data) ? data : { results: data } });

async function handle(m: Rpc) {
  if (m.method === 'initialize') return ok(m.id, { protocolVersion: PROTOCOL, capabilities: { tools: { listChanged: false } }, serverInfo: { name: 'axioth-ontology-hub', version: '1.0.0' }, instructions: 'Look up public ontologies and terms, and check IRIs before writing RDF. Data is collected from public registries; names can match without meaning the same thing. Numeric IRIs (OBO style, e.g. FOODON_00001261) cannot be read or remembered: get their labels with describe_iris and write each label as a comment next to the IRI, e.g. `rdfs:subClassOf obo:FOODON_00001261 . # vegetable food product`. Before you finish, pass every external IRI to check_iris, with the label from your comment for numeric ones, and fix any labelMismatches.' });
  if (m.method === 'ping') return ok(m.id, {});
  if (m.method === 'tools/list') return ok(m.id, { tools: TOOLS });
  if (m.method === 'tools/call') {
    const name = String(m.params?.name || ''), a = (m.params?.arguments || {}) as Record<string, unknown>;
    if ((MCP_TOOLS as readonly string[]).includes(name)) after(() => record(`mcp_${name as (typeof MCP_TOOLS)[number]}`));
    if (name === 'search_ontologies') return ok(m.id, text(await searchOntologies(String(a.query || ''), Number(a.limit) || 10)));
    if (name === 'get_ontology') { const o = await getOntology(String(a.slug || '')); return ok(m.id, o ? text(o) : { content: [{ type: 'text', text: 'No ontology with that slug.' }], isError: true }); }
    if (name === 'search_terms') {
      const q = String(a.name || '');
      const [results, longer] = await Promise.all([searchTerms(q, Number(a.limit) || 15), longerNames(q)]);
      return ok(m.id, text({ results, longerNames: longer }));
    }
    if (name === 'check_iris') {
      const r = await checkIris(Array.isArray(a.iris) ? (a.iris as IriInput[]).map((x) => (x && typeof x === 'object' ? x : String(x))) : []);
      if (r.labelMismatches.length) after(() => record('mcp_label_mismatch'));
      return ok(m.id, text(r));
    }
    if (name === 'describe_iris') return ok(m.id, text(await describeIris(Array.isArray(a.iris) ? a.iris.map(String) : [])));
    if (name === 'relate_iris') return ok(m.id, text(await relateIris(Array.isArray(a.iris) ? a.iris.map(String) : [])));
    return fail(m.id, -32602, `Unknown tool: ${name}`);
  }
  return fail(m.id, -32601, `Method not found: ${m.method}`);
}

export async function POST(request: Request) {
  const block = limited(request); if (block) return block;
  let body: Rpc | Rpc[];
  try { body = await request.json(); } catch { return NextResponse.json(fail(null, -32700, 'Parse error'), { status: 400, headers: CORS }); }
  const list = Array.isArray(body) ? body : [body];
  if (list.length > MAX_BATCH) return NextResponse.json(fail(null, -32600, `Batch too large: at most ${MAX_BATCH} calls per request`), { status: 400, headers: CORS });
  const answers = (await Promise.all(list.filter((m) => m && m.id !== undefined && m.id !== null).map(handle)));
  if (!answers.length) return new NextResponse(null, { status: 202, headers: CORS });
  return NextResponse.json(Array.isArray(body) ? answers : answers[0], { headers: CORS });
}
export async function GET() {
  return NextResponse.json({ error: 'This MCP server answers JSON-RPC over POST (Streamable HTTP, stateless).' }, { status: 405, headers: { ...CORS, allow: 'POST, OPTIONS' } });
}
export const OPTIONS = options;
