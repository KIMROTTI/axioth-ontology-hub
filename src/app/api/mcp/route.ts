import { NextResponse } from 'next/server';
import { CORS, limited, options } from '@/lib/apiutil';
import { checkIris, getOntology, searchOntologies, searchTerms } from '@/lib/hubapi';

// MCP 서버(Streamable HTTP, 상태 없음). 코딩 에이전트가 온톨로지와 용어를 찾고, 쓰려는 IRI가 실제로 있는지 확인하게 한다.
// JSON-RPC 요청 하나 또는 묶음을 POST로 받아 JSON으로 답한다. 알림(id 없음)에는 202로 답한다.
const PROTOCOL = '2025-06-18';
const TOOLS = [
  { name: 'search_ontologies', description: 'Find public ontologies and vocabularies in Axioth Ontology Hub by name, prefix or topic. Returns slug, namespace, licence, size and how many ontologies reuse each.', inputSchema: { type: 'object', properties: { query: { type: 'string', description: 'Name, prefix or topic, e.g. "provenance" or "foaf"' }, limit: { type: 'number', description: 'At most 50, default 10' } }, required: ['query'] } },
  { name: 'get_ontology', description: 'Details of one ontology by slug (from search_ontologies): namespace, definition file, licence, imports and sample classes and properties with definitions.', inputSchema: { type: 'object', properties: { slug: { type: 'string' } }, required: ['slug'] } },
  { name: 'search_terms', description: 'Find which ontologies define a class or property with a given name (e.g. "Patient", "hasPart"), with IRIs and definitions, most reused ontologies first. Use it to reuse an existing term instead of inventing an IRI. ontology.foundations lists the upper ontologies (bfo, dolce-dul, gufo, gist, emmo) the defining ontology is built on; empty means unknown, not none. Reusing a term with rdfs:subClassOf or owl:equivalentClass commits you to that upper ontology\'s categories: keep such reuse within one upper ontology, and link terms from a different one with skos:closeMatch instead. brings shows what reusing it pulls in: superChain (parents up to the top), and for properties domain and range; when inferred is true, every subject (or value) of the property becomes an instance of those classes, so do not reuse it on things that are not.', inputSchema: { type: 'object', properties: { name: { type: 'string' }, limit: { type: 'number', description: 'At most 100, default 15' } }, required: ['name'] } },
  { name: 'check_iris', description: 'Check that IRIs you are about to write exist in their ontologies. Reports unknown or deprecated terms with the closest real name. Run it on every external IRI before emitting RDF.', inputSchema: { type: 'object', properties: { iris: { type: 'array', items: { type: 'string' }, description: 'Full IRIs, up to 500' } }, required: ['iris'] } },
];

type Rpc = { jsonrpc: '2.0'; id?: string | number | null; method: string; params?: Record<string, unknown> };
const ok = (id: Rpc['id'], result: unknown) => ({ jsonrpc: '2.0', id, result });
const fail = (id: Rpc['id'], code: number, message: string) => ({ jsonrpc: '2.0', id: id ?? null, error: { code, message } });
const text = (data: unknown) => ({ content: [{ type: 'text', text: JSON.stringify(data, null, 1) }], structuredContent: data && typeof data === 'object' && !Array.isArray(data) ? data : { results: data } });

async function handle(m: Rpc) {
  if (m.method === 'initialize') return ok(m.id, { protocolVersion: PROTOCOL, capabilities: { tools: { listChanged: false } }, serverInfo: { name: 'axioth-ontology-hub', version: '1.0.0' }, instructions: 'Look up public ontologies and terms, and check IRIs before writing RDF. Data is collected from public registries; names can match without meaning the same thing.' });
  if (m.method === 'ping') return ok(m.id, {});
  if (m.method === 'tools/list') return ok(m.id, { tools: TOOLS });
  if (m.method === 'tools/call') {
    const name = String(m.params?.name || ''), a = (m.params?.arguments || {}) as Record<string, unknown>;
    if (name === 'search_ontologies') return ok(m.id, text(await searchOntologies(String(a.query || ''), Number(a.limit) || 10)));
    if (name === 'get_ontology') { const o = await getOntology(String(a.slug || '')); return ok(m.id, o ? text(o) : { content: [{ type: 'text', text: 'No ontology with that slug.' }], isError: true }); }
    if (name === 'search_terms') return ok(m.id, text(await searchTerms(String(a.name || ''), Number(a.limit) || 15)));
    if (name === 'check_iris') return ok(m.id, text(await checkIris(Array.isArray(a.iris) ? a.iris.map(String) : [])));
    return fail(m.id, -32602, `Unknown tool: ${name}`);
  }
  return fail(m.id, -32601, `Method not found: ${m.method}`);
}

export async function POST(request: Request) {
  const block = limited(request); if (block) return block;
  let body: Rpc | Rpc[];
  try { body = await request.json(); } catch { return NextResponse.json(fail(null, -32700, 'Parse error'), { status: 400, headers: CORS }); }
  const list = Array.isArray(body) ? body : [body];
  const answers = (await Promise.all(list.filter((m) => m && m.id !== undefined && m.id !== null).map(handle)));
  if (!answers.length) return new NextResponse(null, { status: 202, headers: CORS });
  return NextResponse.json(Array.isArray(body) ? answers : answers[0], { headers: CORS });
}
export async function GET() {
  return NextResponse.json({ error: 'This MCP server answers JSON-RPC over POST (Streamable HTTP, stateless).' }, { status: 405, headers: { ...CORS, allow: 'POST, OPTIONS' } });
}
export const OPTIONS = options;
