// 수집 → 파싱 → 관계 후보 → 유사도 계산 → data/*.json 기록.
// 외부 호출은 이 배치에서만 하고, 웹 페이지 요청은 생성된 JSON만 읽는다 (기획 문서 14장).
import { createHash } from 'node:crypto';
import { mkdir, mkdtemp, readFile, writeFile, rm } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { execFile } from 'node:child_process';
import { tmpdir } from 'node:os';
import { promisify } from 'node:util';
import { isIP } from 'node:net';
import { lookup } from 'node:dns/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DataFactory, Parser as N3Parser } from 'n3';
import { RdfXmlParser } from 'rdfxml-streaming-parser';
import { buildIndex } from './similarity.mjs';
import { extract, findDois, NS } from './extract.mjs';
import { classifyDomain } from './domains.mjs';
import { buildMap } from './map.mjs';
import { buildLabelStats } from './labels.mjs';
import { labelRows, writeLabels } from './iri-labels.mjs';
import net from 'node:net';
import { gunzipSync, gzipSync } from 'node:zlib';

net.setDefaultAutoSelectFamilyAttemptTimeout(8000); // 느린 호스트에서 IPv4 연결 시도가 조기 종료되지 않게 한다.

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const DATA = path.join(ROOT, 'data');
const UA = 'ontology-hub-ingest/0.1';
// 정의 파일 크기 상한. 통째로 메모리에 올려 읽으므로 로컬 기본값은 12MB, npm run collect(scripts/collect.sh)는 INGEST_MAX_MB=64로 늘린다.
const MAX_BYTES = Math.max(1, Number(process.env.INGEST_MAX_MB) || 12) * 1024 * 1024;
// ROBOT(OBO 표준 변환 도구)이 있으면 OWL/XML·함수형·맨체스터·OBO 형식을 Turtle로 바꿔 읽는다. ROBOT_JAR에 robot.jar 경로, JAVA에 java 경로(없으면 PATH의 java).
const ROBOT_JAR = process.env.ROBOT_JAR && existsSync(process.env.ROBOT_JAR) ? process.env.ROBOT_JAR : null;
const JAVA = process.env.JAVA || 'java';
// 받지 않는 파일 형식(주소의 확장자로 판단): 압축 묶음과 JSON 계열. OBO는 ROBOT이 있을 때만 받는다.
const SKIP_EXT = new RegExp(`\\.(zip|jsonld|json${ROBOT_JAR ? '' : '|obo'})(\\?|$)`, 'i');
const now = () => new Date().toISOString();

// ---------- 안전한 수집 (9.4절) ----------
function isPrivateAddress(ip) {
  if (ip.includes(':')) {
    const v = ip.toLowerCase();
    return v === '::1' || v === '::' || v.startsWith('fc') || v.startsWith('fd') || v.startsWith('fe80') || v.startsWith('::ffff:');
  }
  const [a, b] = ip.split('.').map(Number);
  return a === 10 || a === 127 || a === 0 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 100 && b >= 64 && b <= 127) || a >= 224;
}
async function assertPublic(u) {
  const url = new URL(u);
  if (!['http:', 'https:'].includes(url.protocol)) throw new Error('blocked: protocol');
  const host = url.hostname.replace(/^\[|\]$/g, '');
  const addrs = isIP(host) ? [{ address: host }] : await lookup(host, { all: true });
  if (addrs.some((a) => isPrivateAddress(a.address))) throw new Error('blocked: internal address');
}
// 증분 수집용 캐시(data-cache/, 배포 묶음에는 넣지 않는다): 주소마다 ETag·Last-Modified·SHA-256을, 파일마다 추출 결과를 남긴다.
// 다음 수집에서 서버가 "바뀌지 않음(304)"이라 하거나 받은 파일의 해시가 같으면 다시 파싱하지 않는다. --no-cache로 끈다.
const CACHE = path.join(ROOT, 'data-cache');
const USE_CACHE = !process.argv.includes('--no-cache');
let fetchCache = {};
const cacheStats = { notModified: 0, sameFile: 0, parsed: 0 };
async function loadCache() {
  if (!USE_CACHE) return;
  try { fetchCache = JSON.parse(await readFile(path.join(CACHE, 'fetch.json'), 'utf8')); } catch { fetchCache = {}; }
  await mkdir(path.join(CACHE, 'ex'), { recursive: true });
}
async function saveCache() { if (USE_CACHE) await writeFile(path.join(CACHE, 'fetch.json'), JSON.stringify(fetchCache)); }
// 파싱 규칙이 바뀌면 PARSER_VERSION을 올린다. ROBOT이 있느냐에 따라 읽을 수 있는 파일이 달라지므로 그것도 키에 넣는다.
const PARSER_VERSION = 3; // 3: 동의어(synonyms)를 뽑는다
const exKey = (sha, ns) => `${sha}-${createHash('sha1').update(`${ns || ''}|v${PARSER_VERSION}|${process.env.ROBOT_JAR ? 'robot' : ''}`).digest('hex').slice(0, 10)}`;
async function readEx(key) {
  if (!USE_CACHE) return null;
  try { const x = JSON.parse(gunzipSync(await readFile(path.join(CACHE, 'ex', `${key}.json.gz`))).toString()); return { ...x, refs: new Map(x.refs) }; } catch { return null; }
}
async function writeEx(key, ex) {
  if (USE_CACHE) await writeFile(path.join(CACHE, 'ex', `${key}.json.gz`), gzipSync(JSON.stringify({ ...ex, refs: [...ex.refs] })));
}

async function safeFetch(u, accept, extraHeaders = {}) {
  let url = u;
  for (let hop = 0; hop < 6; hop++) {
    await assertPublic(url);
    const res = await fetch(url, { redirect: 'manual', headers: { accept, 'user-agent': UA, ...extraHeaders }, signal: AbortSignal.timeout(120000) });
    if (res.status >= 300 && res.status < 400 && res.headers.get('location')) {
      url = new URL(res.headers.get('location'), url).href;
      continue;
    }
    if (res.status === 304) return { finalUrl: url, notModified: true };
    if (!res.ok) throw new Error(`http ${res.status}`);
    const len = Number(res.headers.get('content-length') || 0);
    if (len > MAX_BYTES) { await res.body?.cancel(); throw new Error('blocked: response too large'); }
    const chunks = [];
    let total = 0;
    for await (const chunk of res.body) {
      total += chunk.length;
      if (total > MAX_BYTES) throw new Error('blocked: response too large');
      chunks.push(chunk);
    }
    const buf = Buffer.concat(chunks);
    return { finalUrl: url, buf, contentType: res.headers.get('content-type') || '', etag: res.headers.get('etag'), lastModified: res.headers.get('last-modified') };
  }
  throw new Error('blocked: too many redirects');
}

// ---------- RDF 파싱 (9.3절: Turtle, RDF/XML만) ----------
function parseTurtle(text, baseIRI) {
  return new N3Parser({ baseIRI }).parse(text);
}
function parseRdfXml(text, baseIRI) {
  return new Promise((resolve, reject) => {
    const quads = [];
    const p = new RdfXmlParser({ baseIRI });
    p.on('data', (q) => quads.push(q));
    p.on('error', reject);
    p.on('end', () => resolve(quads));
    p.write(text);
    p.end();
  });
}
const SKOS_CONCEPT = 'http://www.w3.org/2004/02/skos/core#Concept';
function skosAsClasses(quads) {
  const { quad, namedNode } = DataFactory;
  const T = 'http://www.w3.org/1999/02/22-rdf-syntax-ns#type', BROADER = 'http://www.w3.org/2004/02/skos/core#broader';
  return quads.map((q) =>
    q.predicate.value === T && q.object.value === SKOS_CONCEPT ? quad(q.subject, q.predicate, namedNode('http://www.w3.org/2002/07/owl#Class'), q.graph)
      : q.predicate.value === BROADER ? quad(q.subject, namedNode('http://www.w3.org/2000/01/rdf-schema#subClassOf'), q.object, q.graph) : q);
}
const robotStats = { converted: 0, failed: 0 };
// ROBOT으로 Turtle로 바꾼다. 형식은 ROBOT(OWL API)이 알아서 판단하며, OBO 형식만 확장자로 알려 준다.
async function robotConvert(buf, obo) {
  const dir = await mkdtemp(path.join(tmpdir(), 'robot-'));
  try {
    const input = path.join(dir, obo ? 'in.obo' : 'in.owl'), output = path.join(dir, 'out.ttl');
    await writeFile(input, buf);
    // 가져오기(imports)는 모두 빈 온톨로지로 돌려, 변환 중에 다른 서버로 접속하지 않고 이 파일만 읽게 한다.
    const text = buf.toString('utf8');
    const imports = new Set([...text.matchAll(/<Import>([^<]+)<\/Import>|owl:imports\s+rdf:resource="([^"]+)"|Import\(\s*<([^>]+)>\s*\)|Import:\s*<([^>]+)>|^import:\s*(\S+)/gm)].map((m) => m.slice(1).find(Boolean)));
    await writeFile(path.join(dir, 'empty.owl'), '<?xml version="1.0"?><rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#" xmlns:owl="http://www.w3.org/2002/07/owl#"><owl:Ontology rdf:about="urn:empty"/></rdf:RDF>');
    const attr = (v) => v.replace(/&(?!(amp|lt|gt|quot|apos);)/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
    await writeFile(path.join(dir, 'catalog.xml'), `<?xml version="1.0" encoding="UTF-8"?><catalog prefer="public" xmlns="urn:oasis:names:tc:entity:xmlns:xml:catalog">${[...imports].map((i) => `<uri name="${attr(i)}" uri="empty.owl"/>`).join('')}</catalog>`);
    await promisify(execFile)(JAVA, ['-Xmx6g', '-jar', ROBOT_JAR, 'convert', '--catalog', path.join(dir, 'catalog.xml'), '--input', input, '--format', 'ttl', '--output', output], { timeout: 300000, maxBuffer: 1 << 24 });
    robotStats.converted++;
    // 언어 태그 없이 rdf:langString 타입만 붙은 문자열(원본의 잘못된 표기)은 일반 문자열로 바꾼다. N3 파서가 거부한다.
    return (await readFile(output, 'utf8')).replace(/"\^\^(rdf:langString|<http:\/\/www\.w3\.org\/1999\/02\/22-rdf-syntax-ns#langString>)/g, '"');
  } catch (e) {
    robotStats.failed++;
    throw new Error(`unsupported: ROBOT could not convert (${String(e.stderr || e.message).split('\n').find((l) => l.trim()) || ''})`.slice(0, 200));
  } finally { await rm(dir, { recursive: true, force: true }); }
}
async function parseAny(buf0, baseIRI) {
  // gzip으로 압축된 파일은 풀어서 읽는다.
  const buf = buf0[0] === 0x1f && buf0[1] === 0x8b ? gunzipSync(buf0, { maxOutputLength: MAX_BYTES * 4 }) : buf0;
  const text = buf.toString('utf8');
  // 외부 엔터티·DOCTYPE로 원격 자원을 끌어오지 않는다: 파서는 네트워크 접근을 하지 않는다.
  const head = text.slice(0, 2000).trimStart();
  const oboFormat = /^format-version:\s/m.test(head) && /^\[Term\]|^ontology:\s/m.test(text.slice(0, 200000));
  const owlOther = (/<Ontology[\s>]/.test(head) && !head.includes('<rdf:RDF')) || /^(Prefix|Ontology)\s*\(/m.test(head) || /^Prefix:\s/m.test(head);
  if (owlOther || oboFormat) {
    if (!ROBOT_JAR) throw new Error(`unsupported: ${oboFormat ? 'OBO format' : 'OWL syntax other than RDF (OWL/XML, functional or Manchester)'}`);
    const ttl = await robotConvert(buf, oboFormat);
    return { format: oboFormat ? 'OBO (via ROBOT)' : 'OWL (via ROBOT)', parser: 'robot+n3', quads: parseTurtle(ttl, baseIRI) };
  }
  const looksXml = head.startsWith('<?xml') || /^<(rdf:RDF|!DOCTYPE|!--)/.test(head) || head.includes('<rdf:RDF');
  const order = looksXml ? ['rdfxml', 'turtle'] : ['turtle', 'rdfxml'];
  let lastErr;
  for (const fmt of order) {
    try {
      const quads = fmt === 'turtle' ? parseTurtle(text, baseIRI) : await parseRdfXml(text, baseIRI);
      if (quads.length) return { format: fmt === 'turtle' ? 'Turtle' : 'RDF/XML', parser: fmt === 'turtle' ? 'n3' : 'rdfxml-streaming-parser', quads };
    } catch (e) {
      lastErr = e;
    }
  }
  throw new Error(`parse failed: ${String(lastErr?.message || 'no triples').slice(0, 160)}`);
}

// ---------- 본 작업 ----------
const slugify = (s) => s.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const fmtOf = (url) => ({ owl: 'OWL (RDF/XML)', obo: 'OBO', json: 'OBO Graphs JSON', ttl: 'Turtle', rdf: 'RDF/XML', db: 'SQLite' })[url.split('.').pop().toLowerCase()] || 'unknown';

// 정의 파일 한 건을 수집·파싱하고 시도 기록을 남긴다 (9.3절).
async function fetchDefinition(urls, namespace, note) {
  const attempt = { requestedUrl: null, finalUrl: null, status: 'not_checked', format: null, sha256: null, size: null, checkedAt: now(), parser: null, error: null, note: note || null };
  let ex = null;
  for (const u of urls) {
    attempt.requestedUrl = u;
    const c = USE_CACHE ? fetchCache[u] : null;
    try {
      const accept = 'text/turtle, application/rdf+xml;q=0.9, */*;q=0.1';
      const cond = c?.sha256 ? { ...(c.etag ? { 'if-none-match': c.etag } : {}), ...(c.lastModified ? { 'if-modified-since': c.lastModified } : {}) } : {};
      let got = await safeFetch(u, accept, cond);
      let sha, size, finalUrl;
      if (got.notModified) {
        sha = c.sha256; size = c.size; finalUrl = c.finalUrl || got.finalUrl;
        cacheStats.notModified++;
      } else {
        sha = createHash('sha256').update(got.buf).digest('hex'); size = got.buf.length; finalUrl = got.finalUrl;
        fetchCache[u] = { etag: got.etag || null, lastModified: got.lastModified || null, sha256: sha, size, finalUrl };
      }
      attempt.finalUrl = finalUrl;
      attempt.size = size;
      attempt.sha256 = sha;
      attempt.status = 'fetched';
      // 같은 파일이면 지난 결과를 그대로 쓴다(실패했던 파일은 같은 이유로 실패).
      const key = exKey(sha, namespace);
      const prior = c?.sha256 === sha ? c.result?.[key] : null;
      if (prior?.error) { if (!got.notModified) cacheStats.sameFile++; throw new Error(prior.error); }
      let cached = prior ? await readEx(key) : null;
      if (cached) { if (!got.notModified) cacheStats.sameFile++; ex = cached; attempt.format = prior.format; attempt.parser = prior.parser; }
      else {
        if (got.notModified) { got = await safeFetch(u, accept); finalUrl = got.finalUrl; attempt.finalUrl = finalUrl; }
        try {
          const parsed = await parseAny(got.buf, finalUrl);
          attempt.format = parsed.format;
          attempt.parser = parsed.parser;
          let got2 = extract(parsed.quads, namespace);
          // 클래스도 속성도 없는 SKOS 어휘(개념 체계)는 개념을 용어로, skos:broader를 상위로 읽는다.
          if (!got2.classes.length && !got2.properties.length && parsed.quads.some((q) => q.object.value === SKOS_CONCEPT)) {
            got2 = extract(skosAsClasses(parsed.quads), namespace);
            if (got2.classes.length) attempt.format = `${attempt.format}, SKOS concepts`;
          }
          if (!got2.classes.length && !got2.properties.length) throw new Error('no class or property definitions in file');
          ex = got2;
          cacheStats.parsed++;
          if (fetchCache[u]) { fetchCache[u].result = { ...(fetchCache[u].result || {}), [key]: { format: attempt.format, parser: attempt.parser } }; await writeEx(key, ex); }
        } catch (e) {
          if (fetchCache[u] && !String(e.message).startsWith('blocked')) fetchCache[u].result = { ...(fetchCache[u].result || {}), [key]: { error: String(e.message).slice(0, 200) } };
          throw e;
        }
      }
      attempt.status = 'parsed';
      attempt.error = null;
      break;
    } catch (e) {
      attempt.error = String(e.message).slice(0, 200);
      attempt.status = attempt.error.startsWith('blocked') ? 'blocked' : attempt.error.includes('unsupported:') ? 'unsupported' : 'failed';
      attempt.format = null;
      attempt.parser = null;
      ex = null;
    }
  }
  return { attempt, ex };
}
const statsOf = (ex) => {
  const live = (t) => !t.deprecated;
  return {
    classes: ex.classes.filter((c) => c.own && live(c)).length, properties: ex.properties.filter((p) => p.own && live(p)).length,
    externalClasses: ex.classes.filter((c) => !c.own).length, externalProperties: ex.properties.filter((p) => !p.own).length,
    triples: ex.tripleCount, basis: 'direct',
  };
};
// 용어 파일과 IRI → 라벨 표를 함께 쓴다. 용어 파일은 잘라 두지만, 라벨 표에는 자체 용어를 모두 남긴다(scripts/ingest/iri-labels.mjs).
async function saveTerms(slug, ex, maxClasses) {
  await writeFile(path.join(DATA, 'terms', `${slug}.json`), JSON.stringify({ slug, ...trimTerms(ex, maxClasses) }));
  await writeLabels(DATA, slug, labelRows(ex));
}
// 화면용 용어 파일은 크기를 제한한다. 통계는 자르기 전의 전체 값이다.
function trimTerms(ex, maxClasses = 500) {
  const deg = new Map();
  for (const c of ex.classes) for (const p of c.parents) { deg.set(c.iri, (deg.get(c.iri) || 0) + 1); deg.set(p, (deg.get(p) || 0) + 1); }
  for (const p of ex.properties) for (const i of [...(p.domain || []), ...(p.range || [])]) deg.set(i, (deg.get(i) || 0) + 1);
  const own = ex.classes.filter((c) => c.own && !c.deprecated).sort((a, b) => (deg.get(b.iri) || 0) - (deg.get(a.iri) || 0)).slice(0, maxClasses);
  const need = new Set(own.slice(0, 200).flatMap((c) => c.parents));
  const ext = ex.classes.filter((c) => !c.own && need.has(c.iri)).slice(0, 300);
  const short = (t) => ({ ...t, comment: t.comment ? t.comment.slice(0, 200) : null, ...(t.rel ? { rel: t.rel.slice(0, 12) } : {}) });
  // 화면용 목록은 잘라 두지만, 실험실의 외부 용어 확인을 위해 정의된 용어의 IRI는 모두 남긴다.
  const defined = [...ex.classes, ...ex.properties].filter((t) => t.own);
  return {
    classes: [...own, ...ext].map(short), properties: ex.properties.filter((p) => !p.deprecated).slice(0, 300).map(short),
    all: defined.slice(0, 60000).map((t) => t.iri), deprecated: defined.filter((t) => t.deprecated).map((t) => t.iri),
  };
}

// ---------- 서지정보 조회 (DOI·PubMed 번호 묶음) ----------
const TIB_CITE_KEYS = new Set(['bibliographiccitation', 'citation', 'references', 'isreferencedby', 'seealso', 'source']);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const cleanText = (s) => String(s || '').replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&(apos|#39|#x27);/g, "'").replace(/\s+/g, ' ').trim();
async function fetchJson(url, tries = 3) {
  for (let i = 0; ; i++) {
    try {
      return JSON.parse((await safeFetch(url, 'application/json')).buf.toString('utf8'));
    } catch (e) {
      if (i >= tries - 1 || /http 40[04]/.test(e.message)) throw e;
      await sleep(5000 * (i + 1));
    }
  }
}
// Crossref가 논문·책·보고서로 분류한 종류. 데이터셋, 구성 요소, 심사 기록, 연구비 등은 문헌으로 등록하지 않는다.
const CROSSREF_PAPER = new Set(['journal-article', 'proceedings-article', 'book-chapter', 'book', 'monograph', 'edited-book', 'reference-book', 'reference-entry', 'posted-content', 'report', 'dissertation']);
const crossrefMeta = (m) => ({
  title: cleanText(m.title?.[0]),
  authors: (m.author || []).map((a) => [a.given, a.family].filter(Boolean).join(' ') || a.name).filter(Boolean),
  year: m.issued?.['date-parts']?.[0]?.[0] || null,
  venue: cleanText(m['container-title']?.[0]) || null,
  paper: CROSSREF_PAPER.has(m.type),
});
// 익명 사용자는 초당 1회로 제한되므로 DOI를 묶어서 묻는다. 묶음이 거절되면 하나씩 다시 묻는다.
async function crossrefWorks(dois, log) {
  const found = new Map();
  const select = 'DOI,type,title,author,issued,container-title';
  let failed = 0;
  const single = async (doi) => {
    try { found.set(doi, crossrefMeta((await fetchJson(`https://api.crossref.org/works/${encodeURIComponent(doi)}?select=${select}`)).message)); } catch (e) { if (!/http 404/.test(e.message)) failed++; }
    await sleep(1100);
  };
  const batchable = dois.filter((d) => !d.includes(','));
  for (let i = 0; i < batchable.length; i += 25) {
    const chunk = batchable.slice(i, i + 25);
    try {
      const q = new URLSearchParams({ filter: chunk.map((d) => `doi:${d}`).join(','), rows: '100', select });
      for (const m of (await fetchJson(`https://api.crossref.org/works?${q}`)).message.items) found.set(m.DOI.toLowerCase(), crossrefMeta(m));
      await sleep(1100);
    } catch {
      await sleep(1100);
      for (const d of chunk) await single(d);
    }
  }
  for (const d of dois.filter((x) => x.includes(','))) await single(d);
  log.push(`crossref: ${found.size} of ${dois.length} DOIs confirmed${failed ? `, ${failed} lookups failed` : ''}`);
  return found;
}
// Crossref에 없는 DOI(arXiv, Zenodo 등)는 DataCite에 묻는다. 글로 분류된 것만 문헌으로 본다.
const DATACITE_PAPER = new Set(['Preprint', 'JournalArticle', 'ConferencePaper', 'ConferenceProceeding', 'BookChapter', 'Book', 'Report', 'Dissertation']);
async function dataciteWorks(dois, log) {
  const found = new Map();
  let failed = 0;
  const batchable = dois.filter((d) => !d.includes(','));
  for (let i = 0; i < batchable.length; i += 40) {
    const chunk = batchable.slice(i, i + 40);
    try {
      const q = new URLSearchParams({ ids: chunk.join(','), 'page[size]': '100' });
      for (const d of (await fetchJson(`https://api.datacite.org/dois?${q}`)).data || []) {
        const a = d.attributes || {};
        const t = a.types || {};
        const publisher = typeof a.publisher === 'string' ? a.publisher : a.publisher?.name;
        found.set(String(a.doi).toLowerCase(), {
          title: cleanText(a.titles?.[0]?.title),
          authors: (a.creators || []).map((c) => (c.givenName && c.familyName ? `${c.givenName} ${c.familyName}` : c.name)).filter(Boolean),
          year: Number(a.publicationYear) || null,
          venue: cleanText(a.container?.title || publisher) || null,
          paper: DATACITE_PAPER.has(t.resourceTypeGeneral) || (t.resourceTypeGeneral === 'Text' && /article|paper|preprint|report|thesis|dissertation|book|proceeding/i.test(t.resourceType || '')),
        });
      }
    } catch { failed += chunk.length; }
    await sleep(500);
  }
  log.push(`datacite: ${found.size} of ${dois.length} DOIs confirmed${failed ? `, ${failed} lookups failed` : ''}`);
  return found;
}
async function pubmedWorks(pmids, log) {
  const found = new Map();
  for (let i = 0; i < pmids.length; i += 150) {
    const chunk = pmids.slice(i, i + 150);
    try {
      const res = (await fetchJson(`https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esummary.fcgi?db=pubmed&retmode=json&id=${chunk.join(',')}`)).result || {};
      for (const id of chunk) {
        const m = res[id];
        if (!m || m.error || !m.title) continue;
        found.set(id, {
          title: cleanText(m.title).replace(/\.$/, ''),
          authors: (m.authors || []).filter((a) => a.authtype === 'Author').map((a) => a.name).filter(Boolean),
          year: Number(String(m.pubdate || '').slice(0, 4)) || null,
          venue: m.fulljournalname || m.source || null,
          doi: (m.articleids || []).find((x) => x.idtype === 'doi')?.value?.toLowerCase() || null,
        });
      }
    } catch (e) { log.push(`pubmed: ${e.message}`); }
    await sleep(500);
  }
  if (pmids.length) log.push(`pubmed: ${found.size} of ${pmids.length} records confirmed`);
  return found;
}

const normNs = (u) => String(u).toLowerCase().replace(/^https?:\/\/(www\.)?/, '').replace(/[#/]+$/, '');
const normName = (n) => String(n).toLowerCase().replace(/\b(the|ontology|vocabulary|of|for|and)\b/g, '').replace(/[^a-z0-9]+/g, '');

// ---------- 변경 이력 ----------
// 온톨로지마다 정의된 용어 IRI 전체(all)를 지난 수집과 견준다. 두 번 모두 전체 목록이 있을 때만 적는다.
async function snapshotTerms() {
  const out = { date: null, versions: new Map(), all: new Map() };
  try {
    const prev = JSON.parse(await readFile(path.join(DATA, 'catalog.json'), 'utf8'));
    out.date = prev.generatedAt;
    for (const r of prev.resources) out.versions.set(r.slug, { sha: r.check?.sha256 || null, version: r.version?.info || r.version?.iri || null });
  } catch { return out; }
  const { readdir } = await import('node:fs/promises');
  let files = [];
  try { files = await readdir(path.join(DATA, 'terms')); } catch { return out; }
  for (const f of files) {
    try { const t = JSON.parse(await readFile(path.join(DATA, 'terms', f), 'utf8')); if (Array.isArray(t.all)) out.all.set(t.slug, t.all); } catch { /* 읽을 수 없는 파일은 건너뛴다 */ }
  }
  return out;
}
async function recordHistory(previous, catalog) {
  const file = path.join(DATA, 'history.json');
  let history = {};
  try { history = JSON.parse(await readFile(file, 'utf8')); } catch { /* 처음 수집 */ }
  let changed = 0, compared = 0;
  for (const r of catalog.resources) {
    const before = previous.all.get(r.slug);
    if (!before || !r.check?.sha256 || previous.versions.get(r.slug)?.sha === r.check.sha256) continue;
    let now;
    try { now = JSON.parse(await readFile(path.join(DATA, 'terms', `${r.slug}.json`), 'utf8')).all; } catch { continue; }
    if (!Array.isArray(now)) continue;
    compared++;
    const a = new Set(before), b = new Set(now);
    const added = now.filter((x) => !a.has(x)), removed = before.filter((x) => !b.has(x));
    if (!added.length && !removed.length) continue;
    changed++;
    const entry = { from: previous.date, to: catalog.generatedAt, versionBefore: previous.versions.get(r.slug)?.version || null, versionAfter: r.version?.info || r.version?.iri || null, added: added.length, removed: removed.length, addedSample: added.slice(0, 20), removedSample: removed.slice(0, 20) };
    history[r.slug] = [entry, ...(history[r.slug] || [])].slice(0, 10);
  }
  await writeFile(file, JSON.stringify(history));
  return { compared, changed };
}

// 네임스페이스를 모르거나 레지스트리에 적힌 것이 파일과 맞지 않아 자체 용어가 하나도 없으면,
// 파일에서 가장 많이 쓰인 네임스페이스 중 다른 자원의 것이 아닌 것을 쓴다(예: LOV는 …/dpv/pd#, 파일은 …/dpv/dpv-pd#).
function fixNamespace(r, ex, byNs) {
  if (ex.classes.some((c) => c.own) || ex.properties.some((p) => p.own)) return;
  const count = new Map();
  for (const t of [...ex.classes, ...ex.properties]) { const n = t.iri.match(/^http:\/\/purl\.obolibrary\.org\/obo\/[A-Za-z]+_/)?.[0] ?? t.iri.replace(/[^#/]*$/, ''); count.set(n, (count.get(n) || 0) + 1); }
  const best = [...count].filter(([n]) => { const o = byNs.get(normNs(n)); return (!o || o === r) && !/w3\.org\/(1999|2000|2002|2004)\//.test(n); }).sort((a, b) => b[1] - a[1])[0]?.[0];
  if (best) { r.namespace = best; byNs.set(normNs(best), r); for (const t of [...ex.classes, ...ex.properties]) t.own = t.iri.startsWith(best); }
}

// ---------- OntoPortal 계열 ----------
const ONTOPORTALS = [
  { id: 'bioportal', name: 'BioPortal', api: 'https://data.bioontology.org', ui: 'https://bioportal.bioontology.org/ontologies/', env: 'BIOPORTAL_API_KEY', life: true },
  { id: 'agroportal', name: 'AgroPortal', api: 'https://data.agroportal.eu', ui: 'https://agroportal.lirmm.fr/ontologies/', env: 'AGROPORTAL_API_KEY' },
  { id: 'ecoportal', name: 'EcoPortal', api: 'https://data.ecoportal.lifewatch.eu', ui: 'https://ecoportal.lifewatch.eu/ontologies/', env: 'ECOPORTAL_API_KEY' },
  { id: 'matportal', name: 'MatPortal', api: 'https://rest.matportal.org', ui: 'https://matportal.org/ontologies/', env: 'MATPORTAL_API_KEY' },
];
const usedPortals = [];
async function portalJson(portal, key, pathAndQuery) {
  const { buf } = await safeFetch(`${portal.api}${pathAndQuery}`, 'application/json', { authorization: `apikey token=${key}` });
  return JSON.parse(buf.toString('utf8'));
}
async function ontoportal(portal, key, resources, cited) {
  const q = 'display_links=false&display_context=false';
  const onts = await portalJson(portal, key, `/ontologies?${q}&display=acronym,name,viewingRestriction,summaryOnly`);
  const subs = await portalJson(portal, key, `/submissions?${q}&display=ontology,description,version,homepage,publication,status,released,hasOntologyLanguage`).catch(() => []);
  const metrics = await portalJson(portal, key, `/metrics?${q}`).catch(() => []);
  const subOf = new Map(), metricOf = new Map();
  for (const x of subs) { const acr = x.ontology?.acronym || String(x.ontology?.['@id'] || x.ontology || '').split('/').pop(); if (acr) subOf.set(acr, x); }
  for (const m of metrics) { const acr = String(m['@id'] || '').match(/ontologies\/([^/]+)\//)?.[1]; if (acr) metricOf.set(acr, m); }
  const byKey = new Map();
  for (const r of resources) { byKey.set(r.slug.toLowerCase(), r); byKey.set((r.prefix || '').toLowerCase(), r); }
  const byName = new Map(resources.map((r) => [normName(r.name), r]));
  const taken = new Set(resources.map((r) => r.slug));
  let added = 0, merged = 0, skipped = 0;
  for (const o of onts) {
    if (!o.acronym || !o.name || o.viewingRestriction === 'private') { skipped++; continue; }
    const sub = subOf.get(o.acronym) || {};
    const m = metricOf.get(o.acronym);
    const reported = m?.classes ? { classes: m.classes, properties: m.properties || 0, source: portal.id } : null;
    const url = `${portal.ui}${o.acronym}`;
    const pubs = Array.isArray(sub.publication) ? sub.publication.join(' ') : sub.publication || '';
    const k = byKey.get(o.acronym.toLowerCase());
    // 약칭이 같아도 다른 온톨로지일 수 있으므로, 이름까지 같거나(생명과학 포털이면) 생명과학 수집원의 것일 때만 합친다.
    const target = (k && (normName(k.name) === normName(o.name) || (portal.life && ['obo', 'bioregistry', 'aberowl'].includes(k.source))) ? k : null) || byName.get(normName(o.name));
    const cite = (r) => { for (const doi of findDois(pubs)) cited.push({ doi, to: r.slug, type: 'registry_publication', basis: portal.id, evidence: url }); };
    if (target) {
      cite(target);
      target.alsoIn = [...new Set([...(target.alsoIn || []), portal.id])];
      if (!target.stats && !target.reported && reported) target.reported = reported;
      if (!target.description && sub.description) { target.description = String(sub.description).slice(0, 1200); target.descriptionSource = portal.id; }
      if (!target.homepage && sub.homepage) target.homepage = sub.homepage;
      merged++;
      continue;
    }
    let slug = slugify(o.acronym);
    if (taken.has(slug)) slug = `${portal.id.slice(0, 2)}-${slug}`;
    if (taken.has(slug)) { skipped++; continue; }
    taken.add(slug);
    const res = {
      slug, source: portal.id, kind: 'ontology', name: o.name, prefix: o.acronym, namespace: url,
      domain: classifyDomain(portal.life ? 'life sciences' : portal.name, `${o.name} ${sub.description || ''}`), tags: [], status: 'listed',
      description: sub.description ? String(sub.description).slice(0, 1200) : null, descriptionSource: sub.description ? portal.id : null, fileTitle: null, summaryKo: null,
      homepage: sub.homepage || null, spec: null, standard: null, repository: null, license: null,
      version: sub.version ? { info: String(sub.version), iri: null, modified: sub.released || null } : null, ontologyIri: null,
      distributions: [], check: { requestedUrl: null, finalUrl: null, status: 'not_checked', format: null, sha256: null, size: null, checkedAt: null, parser: null, error: null, note: `${portal.id}: metrics only` },
      stats: null, reported, links: [], contact: null, usages: [], registryUrl: url,
    };
    resources.push(res);
    cite(res);
    byName.set(normName(o.name), res);
    added++;
  }
  return { listed: onts.length, added, merged, skipped };
}

// ---------- Wikidata ----------
async function wikidataNames(resources) {
  const query = `SELECT ?item ?site ?lov (GROUP_CONCAT(DISTINCT CONCAT(LANG(?l), "=", STR(?l)); separator="\\u001f") AS ?ls) WHERE {
  { ?item wdt:P31/wdt:P279* wd:Q324254 ; wdt:P856 ?site } UNION { ?item wdt:P13001 ?lov }
  OPTIONAL { ?item rdfs:label ?l . FILTER(LANG(?l) IN ("ko", "ja", "zh-hans", "zh-cn", "zh")) }
} GROUP BY ?item ?site ?lov`;
  const res = await fetch(`https://query.wikidata.org/sparql?query=${encodeURIComponent(query)}`, {
    headers: { accept: 'application/sparql-results+json', 'user-agent': 'axioth-ontology-hub-ingest/0.2 (https://github.com/KIMROTTI/axioth-ontology-hub)' }, signal: AbortSignal.timeout(120000),
  });
  if (!res.ok) throw new Error(`http ${res.status}`);
  const rows = (await res.json()).results.bindings;
  const n = (u) => (u || '').toLowerCase().replace(/^https?:\/\/(www\.)?/, '').replace(/[/#]+$/, '');
  const byUrl = new Map(), byPrefix = new Map();
  for (const r of resources) {
    for (const u of [r.homepage, r.namespace, r.ontologyIri]) if (u && n(u).length > 8) byUrl.set(n(u), r);
    if (r.source === 'lov' || r.alsoIn?.includes('lov')) byPrefix.set((r.prefix || '').toLowerCase(), r);
  }
  const stat = { items: rows.length, matched: 0, named: 0 };
  const seen = new Set();
  for (const row of rows) {
    const r = (row.site && byUrl.get(n(row.site.value))) || (row.lov && byPrefix.get(row.lov.value.toLowerCase()));
    if (!r || seen.has(r.slug)) continue;
    seen.add(r.slug);
    const qid = row.item.value.split('/').pop();
    const labels = Object.fromEntries((row.ls?.value || '').split('\u001f').filter(Boolean).map((x) => { const i = x.indexOf('='); return [x.slice(0, i), x.slice(i + 1)]; }));
    const zh = labels['zh-hans'] || labels['zh-cn'] || labels.zh;
    const names = Object.fromEntries(Object.entries({ ko: labels.ko, ja: labels.ja, 'zh-Hans': zh }).filter(([, v]) => v && v.toLowerCase() !== r.name.toLowerCase() && /[\u3040-\u30ff\u3400-\u9fff\uac00-\ud7af]/.test(v)));  // 그 언어의 글자로 쓴 이름만
    r.wikidata = qid;
    if (Object.keys(names).length) { r.names = names; stat.named++; }
    if (!r.links.some((l) => l.url.includes('wikidata.org'))) r.links.push({ title: 'Wikidata', url: `https://www.wikidata.org/wiki/${qid}` });
    stat.matched++;
  }
  return stat;
}

// ---------- EBI OLS4 보충 ----------
const OLS = 'https://www.ebi.ac.uk/ols4/api';
const enc2 = (iri) => encodeURIComponent(encodeURIComponent(iri));
const first = (v) => (Array.isArray(v) ? v[0] : v);
const textOf = (v) => { const x = first(v); return typeof x === 'string' ? x : x?.value ?? null; };
async function olsSupplement(resources) {
  const ids = new Map();
  for (let page = 0; page < 20; page++) {
    const d = await fetchJson(`${OLS}/ontologies?size=100&page=${page}`);
    for (const o of d?._embedded?.ontologies || []) ids.set(o.ontologyId.toLowerCase(), o);
    if (!d || page >= d.page.totalPages - 1) break;
  }
  // 접두어만 같고 다른 온톨로지인 경우가 있다(TIB의 cco는 Common Core, OLS의 cco는 Cell Cycle; Polifonia의 ma와 OBO의 MA).
  // OBO 온톨로지이거나, 이름공간이 OLS가 알려 준 기본 주소와 맞을 때만 OLS로 채운다.
  const sameOntology = (r, o) => r.source === 'obo' || (r.namespace || '').startsWith('http://purl.obolibrary.org/obo/') || (o?.config?.baseUris || []).some((u) => r.namespace && (r.namespace.startsWith(u) || u.startsWith(r.namespace)));
  const todo = resources.filter((r) => r.check.status !== 'parsed' && (ids.has((r.prefix || '').toLowerCase()) || ids.has(r.slug.toLowerCase())) && sameOntology(r, ids.get((r.prefix || '').toLowerCase()) || ids.get(r.slug.toLowerCase())));
  const stat = { candidates: todo.length, filled: 0, reused: 0, failed: 0 };
  if (USE_CACHE) await mkdir(path.join(CACHE, 'ols'), { recursive: true });
  const worker = async () => {
    for (let r = todo.shift(); r; r = todo.shift()) {
      const o = ids.get((r.prefix || '').toLowerCase()) || ids.get(r.slug.toLowerCase());
      const id = o.ontologyId;
      try {
        const cacheFile = path.join(CACHE, 'ols', `${id}.json.gz`);
        let got = null;
        if (USE_CACHE) try { const c = JSON.parse(gunzipSync(await readFile(cacheFile)).toString()); if (c.loaded === o.loaded) { got = c; stat.reused++; } } catch { /* 처음 */ }
        if (!got) {
          got = await olsTop(id, 500);
          got.loaded = o.loaded;
          if (USE_CACHE) await writeFile(cacheFile, gzipSync(JSON.stringify(got)));
        }
        if (!got.classes.length) throw new Error('no classes from OLS4');
        const v2 = await fetchJson(`${OLS}/v2/ontologies/${id}`);
        const ns = r.namespace || o.config?.baseUris?.[0] || null;
        const own = (iri) => (ns ? iri.startsWith(ns) : true);
        const classes = got.classes.map((c) => ({ ...c, own: own(c.iri) }));
        if (!r.namespace && o.config?.baseUris?.[0]) r.namespace = o.config.baseUris[0];
        r.stats = { classes: Number(v2?.numberOfClasses) || classes.length, properties: Number(v2?.numberOfProperties) || 0, externalClasses: 0, externalProperties: 0, triples: null, basis: 'ols4' };
        r.check = { ...r.check, status: 'parsed', format: 'OLS4 API', parser: 'ols4-api', error: null, note: `ols4:${id}`, finalUrl: `https://www.ebi.ac.uk/ols4/ontologies/${id}`, checkedAt: now() };
        if (!r.version?.info && o.config?.version) r.version = { info: o.config.version, iri: o.config.versionIri || null, modified: null };
        await writeFile(path.join(DATA, 'terms', `${r.slug}.json`), JSON.stringify({ slug: r.slug, classes: classes.map((c) => ({ ...c, comment: c.comment ? c.comment.slice(0, 200) : null })), properties: [], source: 'ols4' }));
        stat.filled++;
      } catch (e) {
        stat.failed++;
        r.check = { ...r.check, note: `ols4 failed: ${String(e.message).slice(0, 120)}` };
      }
    }
  };
  await Promise.all(Array.from({ length: 4 }, worker));
  return stat;
}
// 자체 뿌리 클래스에서 시작해, 자손이 많은 클래스부터 자식을 펼쳐 상위 구조를 모은다.
async function olsTop(id, limit) {
  const byIri = new Map();
  const add = (e, parent) => {
    const iri = e.iri;
    const x = byIri.get(iri) || { iri, label: textOf(e.label) || iri.replace(/^.*[#/_]/, ''), labels: {}, comment: textOf(e.definition) || textOf(e.description), parents: [], n: Number(e.numDescendants ?? e.num_descendants ?? 0) };
    if (parent && !x.parents.includes(parent)) x.parents.push(parent);
    byIri.set(iri, x);
    return x;
  };
  const roots = await fetchJson(`${OLS}/ontologies/${id}/terms/roots?size=500`);
  let top = (roots?._embedded?.terms || []).filter((t) => t.is_defining_ontology && !t.is_obsolete);
  if (!top.length) top = (roots?._embedded?.terms || []).filter((t) => !t.is_obsolete).slice(0, 20);
  for (const t of top) add({ iri: t.iri, label: t.label, definition: t.description, numDescendants: 0 }, null);
  const queue = [...byIri.values()];
  const expanded = new Set();
  let requests = 0;
  // 자손이 많은 가지 6개씩을 동시에 펼친다.
  while (queue.length && byIri.size < limit && requests < 90) {
    queue.sort((a, b) => b.n - a.n);
    const batch = [];
    while (queue.length && batch.length < 6) { const node = queue.shift(); if (!expanded.has(node.iri)) { expanded.add(node.iri); batch.push(node); } }
    requests += batch.length;
    const pages = await Promise.all(batch.map((node) => fetchJson(`${OLS}/v2/ontologies/${id}/classes/${enc2(node.iri)}/children?size=100`).then((d) => [node, d], () => [node, null])));
    for (const [node, d] of pages) for (const e of d?.elements || []) {
      if (e.isObsolete) continue;
      if (byIri.size >= limit && !byIri.has(e.iri)) break;
      const x = add(e, node.iri);
      if (e.hasDirectChildren || e.hasHierarchicalChildren) queue.push(x);
    }
  }
  return { classes: [...byIri.values()].map(({ n, ...c }) => c) };
}

async function main() {
  const seed = JSON.parse(await readFile(path.join(ROOT, 'content/seeds/curated.json'), 'utf8'));
  // 지난 수집의 용어 목록을 지우기 전에 남겨 둔다. 수집이 끝나면 새 목록과 견주어 변경 이력(data/history.json)에 적는다.
  const previous = await snapshotTerms();
  await loadCache();
  await rm(path.join(DATA, 'terms'), { recursive: true, force: true });
  await rm(path.join(DATA, 'labels'), { recursive: true, force: true });
  await mkdir(path.join(DATA, 'terms'), { recursive: true });

  const resources = [];
  const publications = new Map();
  const relations = [];
  // 기록마다 수집을 시작한 뒤 지난 시간을 붙여, 어느 단계가 오래 걸리는지 보이게 한다.
  const started = Date.now();
  const log = [];
  const rawPush = log.push.bind(log);
  log.push = (...xs) => rawPush(...xs.map((x) => `${x} (+${Math.round((Date.now() - started) / 1000)}s)`));
  // 레지스트리나 정의 파일이 DOI만 알려 준 문헌 후보. 서지정보가 확인된 것만 3-i 단계에서 등록한다.
  const cited = [];
  const addPub = (p) => {
    const ex = publications.get(p.slug);
    if (ex) return ex;
    publications.set(p.slug, p);
    return p;
  };

  // 1) 큐레이션 자원: 정의 파일 수집·파싱
  const refsBySlug = new Map();
  for (const r of seed.resources) {
    const { attempt, ex } = await fetchDefinition(r.defUrls, r.namespace, r.defNote);
    log.push(`${r.slug}: ${attempt.status}${ex ? ` classes=${ex.classes.length} props=${ex.properties.length}` : ` (${attempt.error})`}`);
    const h = ex?.header;
    const res = {
      slug: r.slug, source: 'curated', kind: r.kind, name: r.name, prefix: r.prefix, namespace: r.namespace,
      domain: r.domain, tags: [], status: 'active',
      description: h?.description?.trim() || null, descriptionSource: h?.description?.trim() ? 'definition_file' : null,
      fileTitle: h?.title || null,
      summaryKo: r.summaryKo || null,
      homepage: r.spec, spec: r.spec, standard: r.standard || null, repository: r.repo || null,
      license: h?.license ? { label: h.license, url: /^https?:/.test(h.license) ? h.license : null, basis: 'definition_file' } : null,
      version: h ? { info: h.versionInfo, iri: h.versionIri, modified: h.modified } : null,
      ontologyIri: h?.ontologyIri || null,
      distributions: [{ title: '정의 파일', url: attempt.finalUrl || r.defUrls[0], format: attempt.format || 'unknown' }],
      check: attempt,
      stats: ex ? statsOf(ex) : null,
      links: r.links || [], usages: [], contact: null,
    };
    resources.push(res);
    if (ex) {
      refsBySlug.set(r.slug, ex);
      await saveTerms(r.slug, ex, 1200);
    }
    if (r.standard) {
      const p = addPub({ slug: `std-${r.slug}`, kind: 'standard', title: `${r.name} (${r.standard})`, url: r.spec, doi: null, year: null, authors: [], venue: r.standard, verifiedBy: 'curated' });
      relations.push({ from: `pub:${p.slug}`, to: r.slug, type: 'specifies', evidence: r.spec, basis: 'curated', checkedAt: now() });
    }
    for (const l of r.links || []) {
      // 시드에 서지정보를 직접 적은 문헌(예: Crossref에 없는 arXiv 논문)은 그 값을 쓰고, 어디서 확인했는지 남긴다.
      const p = addPub({ slug: l.slug || slugify(l.title).slice(0, 60), kind: 'paper', title: l.title, url: l.url, doi: l.doi || null, year: l.year || null, authors: l.authors || [], venue: l.venue || null, verifiedBy: l.verifiedBy || 'curated' });
      relations.push({ from: `pub:${p.slug}`, to: r.slug, type: l.type || 'related_publication', evidence: l.url, basis: 'curated', checkedAt: now() });
    }
  }

  // 2) Crossref로 DOI 서지정보 확인
  const crossref = async (doi) => {
    try {
      const { buf } = await safeFetch(`https://api.crossref.org/works/${encodeURIComponent(doi)}`, 'application/json');
      const m = JSON.parse(buf.toString('utf8')).message;
      return {
        title: (m.title?.[0] || '').replace(/\s+/g, ' ').replace(/<[^>]+>/g, ''),
        authors: (m.author || []).map((a) => [a.given, a.family].filter(Boolean).join(' ') || a.name).filter(Boolean),
        year: m.issued?.['date-parts']?.[0]?.[0] || null,
        venue: m['container-title']?.[0] || null,
      };
    } catch (e) {
      log.push(`crossref ${doi}: ${e.message}`);
      return null;
    }
  };
  const doiJobs = [
    ...seed.resources.flatMap((r) => (r.dois || []).map((doi) => ({ doi, to: r.slug, type: 'introduces' }))),
    ...seed.catalogPapers.map((c) => ({ doi: c.doi, to: null })),
  ];
  for (const j of doiJobs) {
    const meta = await crossref(j.doi);
    if (!meta) continue; // 확인되지 않은 문헌은 등록하지 않는다.
    const p = addPub({ slug: slugify(j.doi), kind: 'paper', ...meta, url: `https://doi.org/${j.doi}`, doi: j.doi, verifiedBy: 'crossref', about: j.to ? undefined : 'catalog-design' });
    log.push(`doi ${j.doi} → ${meta.title} (${meta.year})`);
    if (j.to) relations.push({ from: `pub:${p.slug}`, to: j.to, type: j.type, evidence: `https://doi.org/${j.doi}`, basis: 'curated', checkedAt: now() });
  }

  // 3) OBO Foundry 레지스트리
  const taken = new Set(resources.map((r) => r.slug));
  const oboPrefix = new Map();
  try {
    const { buf, finalUrl } = await safeFetch('https://obofoundry.org/registry/ontologies.jsonld', 'application/json');
    const list = JSON.parse(buf.toString('utf8')).ontologies;
    const idToSlug = new Map(list.map((o) => [o.id, taken.has(o.id) ? `obo-${o.id}` : o.id]));
    for (const o of list) {
      const slug = idToSlug.get(o.id);
      const prefix = o.preferredPrefix || o.id.toUpperCase();
      oboPrefix.set(prefix, slug);
      resources.push({
        slug, source: 'obo', kind: 'ontology', name: o.title, prefix, namespace: `http://purl.obolibrary.org/obo/${prefix}_`,
        domain: o.domain ? slugify(o.domain) : 'unclassified', tags: o.tags || [],
        status: o.is_obsolete ? 'obsolete' : o.activity_status || 'unknown',
        replacedBy: o.replaced_by ? idToSlug.get(o.replaced_by) || null : null,
        description: o.description || null, descriptionSource: o.description ? 'obo_registry' : null,
        fileTitle: null, summaryKo: null,
        homepage: o.homepage || null, spec: null, standard: null, repository: o.repository || null,
        license: o.license ? { label: o.license.label, url: o.license.url || null, basis: 'obo_registry' } : null,
        version: null, ontologyIri: o.ontology_purl || null,
        distributions: (o.products || []).map((p) => ({ title: p.title || p.id, url: p.ontology_purl, format: fmtOf(p.ontology_purl || p.id) })).filter((d) => d.url),
        check: { requestedUrl: o.ontology_purl || null, finalUrl: null, status: 'not_checked', format: null, sha256: null, size: null, checkedAt: null, parser: null, error: null, note: null },
        stats: null, links: [], contact: o.contact?.label || null,
        usages: (o.usages || []).slice(0, 6).map((u) => ({ user: u.user, description: u.description || null })),
        registryUrl: `https://obofoundry.org/ontology/${o.id}.html`,
      });
      for (const pub of o.publications || []) {
        if (!pub.id) continue;
        const doi = pub.id.match(/doi\.org\/(10\..+)$/)?.[1] || null;
        const pmid = pub.id.match(/pubmed[^/]*\/(\d+)/)?.[1] || null;
        const pslug = doi ? slugify(doi) : pmid ? `pmid-${pmid}` : slugify(pub.id).slice(-60);
        const p = addPub({ slug: pslug, kind: 'paper', title: pub.title || pub.id, url: pub.id, doi, year: null, authors: [], venue: null, verifiedBy: 'obo_registry' });
        relations.push({ from: `pub:${p.slug}`, to: slug, type: 'registry_publication', evidence: `https://obofoundry.org/ontology/${o.id}.html`, basis: 'obo_registry', checkedAt: now() });
      }
      for (const d of o.dependencies || []) {
        const to = idToSlug.get(d.id);
        if (to) relations.push({ from: slug, to, type: 'depends_on', evidence: `https://obofoundry.org/ontology/${o.id}.html`, basis: 'obo_registry', checkedAt: now() });
      }
    }
    log.push(`obo registry: ${list.length} from ${finalUrl}`);
  } catch (e) {
    log.push(`obo registry failed: ${e.message}`);
  }

  // 3-b) OBO 정의 파일: 크기 제한 안에서 받을 수 있는 것만 파싱한다. 실패·차단은 그대로 기록한다.
  if (!process.argv.includes('--skip-obo-files')) {
    const queue = resources.filter((r) => r.source === 'obo' && r.status === 'active' && /\.owl$/.test(r.ontologyIri || ''));
    let done = 0;
    const worker = async () => {
      for (let r = queue.shift(); r; r = queue.shift()) {
        const { attempt, ex } = await fetchDefinition([r.ontologyIri], r.namespace, null);
        r.check = attempt;
        if (ex) {
          r.stats = statsOf(ex);
          const h = ex.header;
          if (h) r.version = { info: h.versionInfo, iri: h.versionIri, modified: h.modified };
          await saveTerms(r.slug, ex);
          // 큰 그래프를 메모리에 오래 두지 않도록 관계 계산에 필요한 것만 남긴다.
          refsBySlug.set(r.slug, { header: h, refs: ex.refs, classes: ex.classes.filter((c) => c.own).slice(0, 300), properties: ex.properties.filter((p) => p.own).slice(0, 100) });
        }
        log.push(`${r.slug}: ${attempt.status}${ex ? ` classes=${r.stats.classes} props=${r.stats.properties}` : ` (${attempt.error})`}`);
        if (++done % 20 === 0) console.error(`obo files ${done}`);
      }
    };
    await Promise.all(Array.from({ length: 4 }, worker));
  }

  // 3-c) Linked Open Vocabularies (LOV) 덤프: 범용 어휘 목록. 네임스페이스가 같은 기존 자원과는 합친다.
  if (!process.argv.includes('--skip-lov')) {
    try {
      const { buf, finalUrl } = await safeFetch('https://lov.linkeddata.es/lov.n3.gz', '*/*');
      const text = (buf[0] === 0x1f && buf[1] === 0x8b ? gunzipSync(buf) : buf).toString('utf8');
      const quads = new N3Parser({ baseIRI: 'https://lov.linkeddata.es/dataset/lov/' }).parse(text);
      const VOAF = 'http://purl.org/vocommons/voaf#', DCAT = 'http://www.w3.org/ns/dcat#', VANN = 'http://purl.org/vocab/vann/';
      const by = new Map();
      for (const q of quads) { if (!by.has(q.subject.value)) by.set(q.subject.value, []); by.get(q.subject.value).push(q); }
      const normNs = (u) => u.toLowerCase().replace(/^https?:\/\/(www\.)?/, '').replace(/[#/]+$/, '');
      const known = new Map(resources.map((r) => [normNs(r.namespace), r]));
      const takenSlugs = new Set(resources.map((r) => r.slug));
      // LOV 키워드 → 분야 코드. 일반적인 키워드는 더 구체적인 것이 없을 때만 쓴다.
      const KW = {
        Metadata: 'metadata-catalog', Catalogs: 'metadata-catalog', Vocabularies: 'metadata-catalog', Quality: 'metadata-catalog', Tag: 'metadata-catalog', CSV: 'metadata-catalog',
        RDF: 'core-semantic-web', 'W3C Rec': 'core-semantic-web', Rec: 'core-semantic-web', RML: 'core-semantic-web',
        Services: 'services-api', API: 'services-api', Methods: 'methods', Support: 'support', SSDesk: 'support',
        Industry: 'industry', PLM: 'industry', IoT: 'iot-built', Geography: 'space-time', Geometry: 'space-time', Time: 'space-time',
        Environment: 'environment', Water: 'environment', Society: 'society-government', Government: 'society-government', Contracts: 'society-government',
        People: 'people-org', Events: 'events', Transport: 'transport-travel', Travel: 'transport-travel',
        'General & Upper': 'upper', PROTON: 'upper', Biology: 'biological-systems', Health: 'health', Food: 'diet-metabolomics-and-nutrition',
        Music: 'culture', 'Cultural Heritage': 'culture', Multimedia: 'media', Image: 'media', Press: 'media', Games: 'media',
        FRBR: 'publishing-academia', SPAR: 'publishing-academia', Academy: 'publishing-academia', eBusiness: 'web-commerce', Security: 'security',
      };
      const GENERIC = new Set(['Methods', 'Support', 'Vocabularies', 'RDF', 'W3C Rec', 'Rec', 'Metadata', 'API', 'Services', 'General & Upper']);
      const queue = [];
      let added = 0, merged = 0;
      for (const [iri, qs] of by) {
        if (!qs.some((q) => q.predicate.value === NS.rdf + 'type' && q.object.value === VOAF + 'Vocabulary')) continue;
        const get = (p) => qs.filter((q) => q.predicate.value === p).map((q) => q.object);
        const lit = (p) => { const o = get(p); return (o.find((x) => x.language === 'en') || o.find((x) => !x.language) || o[0])?.value?.trim().replace(/\s+/g, ' ') || null; };
        const prefix = lit(VANN + 'preferredNamespacePrefix');
        const namespace = lit(VANN + 'preferredNamespaceUri') || iri;
        if (!prefix) continue;
        const keywords = get(DCAT + 'keyword').map((o) => o.value);
        const lovUrl = `https://lov.linkeddata.es/dataset/lov/vocabs/${prefix}`;
        const num = (p) => { const v = Number(get(VOAF + p)[0]?.value); return Number.isFinite(v) ? v : null; };
        const lovStats = { reusedByVocabularies: num('reusedByVocabularies'), reusedByDatasets: num('reusedByDatasets') };
        const ex0 = known.get(normNs(namespace));
        if (ex0) {
          // 이미 있는 자원: 기존 편집값은 그대로 두고 LOV 쪽 정보만 덧붙인다.
          ex0.alsoIn = [...new Set([...(ex0.alsoIn || []), 'lov'])];
          ex0.tags = [...new Set([...ex0.tags, ...keywords])];
          ex0.lovStats = lovStats;
          ex0.lovUrl = lovUrl;
          if (!ex0.description && lit(NS.dct + 'description')) { ex0.description = lit(NS.dct + 'description'); ex0.descriptionSource = 'lov'; }
          merged++;
          continue;
        }
        const kw = keywords.find((k) => !GENERIC.has(k) && KW[k]) || keywords.find((k) => KW[k]);
        let slug = slugify(prefix);
        if (takenSlugs.has(slug)) slug = `lov-${slug}`;
        if (takenSlugs.has(slug)) continue;
        takenSlugs.add(slug);
        const files = get(DCAT + 'distribution').map((o) => o.value).filter((u) => /^https?:/.test(u)).sort();
        const latest = files[files.length - 1] || null;
        const res = {
          slug, source: 'lov', kind: 'vocabulary', name: lit(NS.dct + 'title') || prefix, prefix, namespace,
          domain: kw ? KW[kw] : 'unclassified', tags: keywords, status: 'listed',
          description: lit(NS.dct + 'description'), descriptionSource: lit(NS.dct + 'description') ? 'lov' : null, fileTitle: null, summaryKo: null,
          homepage: lit('http://xmlns.com/foaf/0.1/homepage') || namespace, spec: null, standard: null, repository: null, license: null,
          version: lit(NS.dct + 'modified') ? { info: null, iri: null, modified: lit(NS.dct + 'modified') } : null, ontologyIri: namespace,
          distributions: latest ? [{ title: 'LOV archived version', url: latest, format: 'unknown' }] : [],
          check: { requestedUrl: latest, finalUrl: null, status: 'not_checked', format: null, sha256: null, size: null, checkedAt: null, parser: null, error: null, note: null },
          stats: null, links: [], contact: null, usages: [], registryUrl: lovUrl, lovStats, lovUrl,
        };
        resources.push(res);
        known.set(normNs(namespace), res);
        if (latest) queue.push(res);
        added++;
      }
      log.push(`lov dump: ${added} added, ${merged} merged with existing, from ${finalUrl}`);
      // LOV가 보관한 최신 버전 파일을 파싱한다. 발행처 원본이 아니라 LOV 보관본임을 기록한다.
      if (!process.argv.includes('--skip-lov-files')) {
        let done = 0;
        const lovByNs = new Map(resources.map((x) => [normNs(x.namespace), x]));
        const worker = async () => {
          for (let r = queue.shift(); r; r = queue.shift()) {
            const { attempt, ex } = await fetchDefinition([r.check.requestedUrl], r.namespace, 'lov_archive');
            r.check = attempt;
            if (attempt.format) r.distributions[0].format = attempt.format;
            if (ex) {
              fixNamespace(r, ex, lovByNs);
              r.stats = statsOf(ex);
              const h = ex.header;
              if (h) {
                r.version = { info: h.versionInfo, iri: h.versionIri, modified: h.modified || r.version?.modified || null };
                if (h.license) r.license = { label: h.license, url: /^https?:/.test(h.license) ? h.license : null, basis: 'definition_file' };
                if (!r.description && h.description) { r.description = h.description.trim(); r.descriptionSource = 'definition_file'; }
              }
              await saveTerms(r.slug, ex);
              refsBySlug.set(r.slug, { header: h, refs: ex.refs, classes: ex.classes.filter((c) => c.own).slice(0, 300), properties: ex.properties.filter((p) => p.own).slice(0, 100) });
            }
            if (++done % 100 === 0) console.error(`lov files ${done}`);
          }
        };
        await Promise.all(Array.from({ length: 3 }, worker));
        const st = {};
        for (const r of resources) if (r.source === 'lov') st[r.check.status] = (st[r.check.status] || 0) + 1;
        log.push(`lov files: ${JSON.stringify(st)}`);
      }
    } catch (e) {
      log.push(`lov dump failed: ${e.message}`);
    }
  }

  // 3-d) Bioregistry: 온톨로지 정의 파일 링크가 있는 항목만 받는다. 기존 자원에는 문헌·저장소·라이선스를 보탠다.
  if (!process.argv.includes('--skip-bioregistry')) {
    try {
      const { buf, finalUrl } = await safeFetch('https://raw.githubusercontent.com/biopragmatics/bioregistry/main/exports/registry/registry.json', 'application/json');
      const reg = JSON.parse(buf.toString('utf8'));
      const normNs = (u) => u.toLowerCase().replace(/^https?:\/\/(www\.)?/, '').replace(/[#/]+$/, '');
      const byNs = new Map(resources.map((r) => [normNs(r.namespace), r]));
      const bySlug = new Map(resources.map((r) => [r.slug, r]));
      const lovByPrefix = new Map(resources.filter((r) => r.source === 'lov').map((r) => [r.prefix.toLowerCase(), r]));
      const oboByPrefix = new Map(resources.filter((r) => r.source === 'obo').map((r) => [r.prefix.toLowerCase(), r]));
      const takenSlugs = new Set(resources.map((r) => r.slug));
      const pickUrl = (v) => { const d = v.download_owl || v.download_rdf; return typeof d === 'string' ? d : d?.url || null; };
      const queue = [];
      let added = 0, merged = 0, skipped = 0, pubsAdded = 0;
      for (const [prefix, v] of Object.entries(reg)) {
        const oboId = v.mappings?.obofoundry;
        const url = pickUrl(v);
        const ns = (v.rdf_uri_format || v.uri_format || '').replace(/\$1.*$/, '');
        let target = oboId ? oboByPrefix.get(oboId.toLowerCase()) || bySlug.get(oboId.toLowerCase()) : null;
        if (!target && v.mappings?.lov) target = lovByPrefix.get(String(v.mappings.lov).toLowerCase()) || null;
        if (!target && ns && url) target = byNs.get(normNs(ns)) || null;
        if (!target) {
          if (!url) continue; // 정의 파일이 없는 항목은 식별자 체계일 뿐이므로 받지 않는다.
          // 데이터베이스를 제3자가 OWL로 변환한 파일은 발행처의 정의가 아니므로 제외한다.
          if (/w3id\.org\/biopragmatics\/resources/.test(url)) { skipped++; continue; }
          let slug = slugify(prefix);
          if (takenSlugs.has(slug)) slug = `br-${slug}`;
          if (takenSlugs.has(slug)) continue;
          takenSlugs.add(slug);
          const kw = (v.keywords || []).join(' | ').toLowerCase();
          // 키워드로 못 정하면 이름과 설명에서 같은 규칙을 한 번 더 적용한다.
          const text = `${v.name || ''} ${v.description || ''}`.toLowerCase();
          const domain = classifyDomain(kw, text);
          const supported = !SKIP_EXT.test(url);
          target = {
            slug, source: 'bioregistry', kind: 'ontology', name: v.name || prefix, prefix: v.preferred_prefix || prefix, namespace: ns || url,
            domain, tags: (v.keywords || []).filter((k) => k !== 'ontology').slice(0, 8), status: v.deprecated ? 'obsolete' : 'listed',
            description: v.description || null, descriptionSource: v.description ? 'bioregistry' : null, fileTitle: null, summaryKo: null,
            homepage: v.homepage || null, spec: null, standard: null, repository: v.repository || null,
            license: v.license ? { label: v.license, url: null, basis: 'bioregistry' } : null,
            version: v.version ? { info: String(v.version), iri: null, modified: null } : null, ontologyIri: null,
            distributions: [{ title: 'Definition file', url, format: 'unknown' }],
            check: { requestedUrl: url, finalUrl: null, status: supported ? 'not_checked' : 'unsupported', format: null, sha256: null, size: null, checkedAt: null, parser: null, error: null, note: null },
            stats: null, links: [], contact: null, usages: [], registryUrl: `https://bioregistry.io/${prefix}`,
          };
          resources.push(target);
          if (ns) byNs.set(normNs(ns), target);
          if (supported && !v.deprecated) queue.push(target);
          added++;
        } else {
          target.alsoIn = [...new Set([...(target.alsoIn || []), 'bioregistry'])];
          if (!target.repository && v.repository) target.repository = v.repository;
          if (!target.license && v.license) target.license = { label: v.license, url: null, basis: 'bioregistry' };
          if (!target.description && v.description) { target.description = v.description; target.descriptionSource = 'bioregistry'; }
          target.bioregistryUrl = `https://bioregistry.io/${prefix}`;
          merged++;
        }
        for (const pub of v.publications || []) {
          if (!pub.title || (!pub.doi && !pub.pubmed)) continue;
          const existing = (pub.doi && publications.get(slugify(pub.doi))) || (pub.pubmed && publications.get(`pmid-${pub.pubmed}`));
          const p = existing || addPub({ slug: pub.doi ? slugify(pub.doi) : `pmid-${pub.pubmed}`, kind: 'paper', title: pub.title, url: pub.doi ? `https://doi.org/${pub.doi}` : `https://pubmed.ncbi.nlm.nih.gov/${pub.pubmed}`, doi: pub.doi || null, year: pub.year || null, authors: [], venue: null, verifiedBy: 'bioregistry' });
          if (existing) { if (!existing.year && pub.year) existing.year = pub.year; if (!existing.doi && pub.doi) existing.doi = pub.doi; } else pubsAdded++;
          if (!relations.some((r) => r.from === `pub:${p.slug}` && r.to === target.slug)) relations.push({ from: `pub:${p.slug}`, to: target.slug, type: 'registry_publication', evidence: `https://bioregistry.io/${prefix}`, basis: 'bioregistry', checkedAt: now() });
        }
      }
      log.push(`bioregistry: ${added} added, ${merged} merged, ${skipped} third-party conversions skipped, ${pubsAdded} publications added, from ${finalUrl}`);
      if (!process.argv.includes('--skip-bioregistry-files')) {
        let done = 0;
        const worker = async () => {
          for (let r = queue.shift(); r; r = queue.shift()) {
            const { attempt, ex } = await fetchDefinition([r.check.requestedUrl], r.namespace, null);
            r.check = attempt;
            if (attempt.format) r.distributions[0].format = attempt.format;
            if (ex) {
              // 네임스페이스가 식별자 URL 패턴이라 맞지 않는 경우, 파일에서 가장 많이 쓰인 네임스페이스를 기준으로 다시 센다.
              let got = ex;
              if (!ex.classes.some((c) => c.own) && !ex.properties.some((p) => p.own)) {
                const count = new Map();
                for (const t of [...ex.classes, ...ex.properties]) { const n = t.iri.replace(/[^#/]*$/, ''); count.set(n, (count.get(n) || 0) + 1); }
                // 다른 자원이 이미 쓰는 네임스페이스(dcterms 등)를 내 것으로 잡지 않는다.
                const best = [...count].filter(([n]) => { const o = byNs.get(normNs(n)); return (!o || o === r) && !/w3\.org\/(1999|2000|2002|2004)\//.test(n); }).sort((a, b) => b[1] - a[1])[0]?.[0];
                if (best) { r.namespace = best; byNs.set(normNs(best), r); for (const t of [...ex.classes, ...ex.properties]) t.own = t.iri.startsWith(best); got = ex; }
              }
              r.stats = statsOf(got);
              const h = got.header;
              if (h) {
                r.version = { info: h.versionInfo || r.version?.info || null, iri: h.versionIri, modified: h.modified };
                r.ontologyIri = h.ontologyIri;
                if (h.license && r.license?.basis !== 'definition_file') r.license = { label: h.license, url: /^https?:/.test(h.license) ? h.license : null, basis: 'definition_file' };
              }
              await saveTerms(r.slug, got);
              refsBySlug.set(r.slug, { header: h, refs: got.refs, classes: got.classes.filter((c) => c.own).slice(0, 300), properties: got.properties.filter((p) => p.own).slice(0, 100) });
            }
            if (++done % 100 === 0) console.error(`bioregistry files ${done}`);
          }
        };
        await Promise.all(Array.from({ length: 4 }, worker));
        const st = {};
        for (const r of resources) if (r.source === 'bioregistry') st[r.check.status] = (st[r.check.status] || 0) + 1;
        log.push(`bioregistry files: ${JSON.stringify(st)}`);
      }
    } catch (e) {
      log.push(`bioregistry failed: ${e.message}`);
    }
  }

  // 여러 수집 단계가 함께 쓰는 정의 파일 처리: 받아서 파싱하고, 용어 파일과 관계 계산용 자료를 남긴다.
  const parseFiles = async (queue, concurrency, label, note) => {
    const byNs = new Map(resources.map((r) => [normNs(r.namespace), r]));
    let done = 0;
    const worker = async () => {
      for (let r = queue.shift(); r; r = queue.shift()) {
        const { attempt, ex } = await fetchDefinition([r.check.requestedUrl], r.namespace, note);
        r.check = attempt;
        if (attempt.format && r.distributions[0]) r.distributions[0].format = attempt.format;
        if (ex) {
          fixNamespace(r, ex, byNs);
          r.stats = statsOf(ex);
          const h = ex.header;
          if (h) {
            r.version = { info: h.versionInfo || r.version?.info || null, iri: h.versionIri, modified: h.modified };
            r.ontologyIri = h.ontologyIri;
            if (h.license && r.license?.basis !== 'definition_file') r.license = { label: h.license, url: /^https?:/.test(h.license) ? h.license : null, basis: 'definition_file' };
            if (!r.description && h.description) { r.description = h.description.trim(); r.descriptionSource = 'definition_file'; }
          }
          await saveTerms(r.slug, ex);
          refsBySlug.set(r.slug, { header: h, refs: ex.refs, classes: ex.classes.filter((c) => c.own).slice(0, 300), properties: ex.properties.filter((p) => p.own).slice(0, 100) });
        }
        if (++done % 100 === 0) console.error(`${label} files ${done}`);
      }
    };
    await Promise.all(Array.from({ length: concurrency }, worker));
  };
  const blank = (url) => ({ requestedUrl: url, finalUrl: null, status: 'not_checked', format: null, sha256: null, size: null, checkedAt: null, parser: null, error: null, note: null });
  const fileStatus = (source) => { const st = {}; for (const r of resources) if (r.source === source) st[r.check.status] = (st[r.check.status] || 0) + 1; return JSON.stringify(st); };

  // 3-e) TIB Terminology Service: 공학·화학·건축 등 분야의 온톨로지. 네임스페이스나 이름이 같은 기존 자원과는 합친다.
  if (!process.argv.includes('--skip-tib')) {
    try {
      // 이 주소는 가끔 연결이 끊기므로 몇 번 다시 시도한다. 실패하면 TIB에서만 오는 자원이 통째로 빠진다.
      const finalUrl = 'https://api.terminology.tib.eu/api/ontologies?size=500';
      const list = (await fetchJson(finalUrl, 4))._embedded?.ontologies || [];
      const byNs = new Map(resources.map((r) => [normNs(r.namespace), r]));
      const byName = new Map(resources.map((r) => [normName(r.name), r]));
      const taken = new Set(resources.map((r) => r.slug));
      const queue = [];
      let added = 0, merged = 0;
      for (const o of list) {
        const c = o.config || {};
        if (!c.title) continue;
        const uris = (c.baseUris || o.baseUris || []).filter(Boolean);
        const reported = o.numberOfTerms ? { classes: o.numberOfTerms, properties: o.numberOfProperties || 0, source: 'tib' } : null;
        const license = c.license?.url || c.license?.label ? { label: c.license.label || c.license.url, url: c.license.url || null, basis: 'tib' } : null;
        const target = uris.map((u) => byNs.get(normNs(u))).find(Boolean) || byName.get(normName(c.title));
        const tibUrl = `https://terminology.tib.eu/ts/ontologies/${c.id}`;
        // TIB가 온톨로지 헤더에서 읽어 둔 주석 가운데 문헌을 가리키는 것만 본다.
        const tibDois = [...new Set(Object.entries(c.annotations || {}).filter(([k]) => TIB_CITE_KEYS.has(k.toLowerCase().replace(/[^a-z]/g, ''))).flatMap(([, v]) => findDois([v].flat().join(' '))))];
        const cite = (r) => { for (const doi of tibDois) cited.push({ doi, to: r.slug, type: 'cited_by_definition', basis: 'tib', evidence: tibUrl }); };
        if (target) {
          cite(target);
          target.alsoIn = [...new Set([...(target.alsoIn || []), 'tib'])];
          if (!target.stats && !target.reported && reported) target.reported = reported;
          if (!target.repository && c.repoUrl) target.repository = c.repoUrl;
          if (!target.license && license) target.license = license;
          if (!target.description && c.description) { target.description = c.description; target.descriptionSource = 'tib'; }
          merged++;
          continue;
        }
        const cls = (c.classifications || []).flatMap((x) => Object.values(x).flat());
        let slug = slugify(c.id);
        if (taken.has(slug)) slug = `tib-${slug}`;
        if (taken.has(slug)) continue;
        taken.add(slug);
        const url = c.fileLocation && /^https?:/.test(c.fileLocation) ? c.fileLocation : null;
        const res = {
          slug, source: 'tib', kind: c.isSkos ? 'vocabulary' : 'ontology', name: c.title, prefix: c.preferredPrefix || c.id, namespace: uris[0] || url || tibUrl,
          domain: classifyDomain(cls.join(' | '), `${c.title} ${c.description || ''}`), tags: cls.slice(0, 8), status: 'listed',
          description: c.description || null, descriptionSource: c.description ? 'tib' : null, fileTitle: null, summaryKo: null,
          homepage: c.homepage || null, spec: null, standard: null, repository: c.repoUrl || null, license,
          version: o.version ? { info: String(o.version), iri: c.versionIri || null, modified: null } : null, ontologyIri: null,
          distributions: url ? [{ title: 'Definition file', url, format: 'unknown' }] : [], check: blank(url), stats: null, reported,
          links: [], contact: null, usages: [], registryUrl: tibUrl,
        };
        resources.push(res);
        cite(res);
        for (const u of uris) byNs.set(normNs(u), res);
        byName.set(normName(c.title), res);
        if (url && !SKIP_EXT.test(url)) queue.push(res); else if (url) res.check.status = 'unsupported';
        added++;
      }
      log.push(`tib: ${added} added, ${merged} merged, from ${finalUrl}`);
      if (!process.argv.includes('--skip-tib-files')) { await parseFiles(queue, 4, 'tib', null); log.push(`tib files: ${fileStatus('tib')}`); }
    } catch (e) {
      log.push(`tib failed: ${e.message}`);
    }
  }

  // 3-f) AberOWL: BioPortal 등에 등록된 생의학 온톨로지의 공개 미러. 용어 수를 함께 알려 준다.
  if (!process.argv.includes('--skip-aberowl')) {
    try {
      const { buf, finalUrl } = await safeFetch('http://aber-owl.net/api/ontology/?format=json', 'application/json');
      const list = JSON.parse(buf.toString('utf8'));
      const byKey = new Map();
      for (const r of resources) { byKey.set(r.slug.toLowerCase(), r); byKey.set(r.prefix.toLowerCase(), r); }
      const byName = new Map(resources.map((r) => [normName(r.name), r]));
      const taken = new Set(resources.map((r) => r.slug));
      const queue = [];
      let added = 0, merged = 0;
      for (const o of list) {
        const sub = o.submission || {};
        if (!o.acronym || !o.name) continue;
        const reported = sub.nb_classes ? { classes: sub.nb_classes, properties: sub.nb_properties || 0, source: 'aberowl' } : null;
        const aberUrl = `http://aber-owl.net/ontology/${o.acronym}/`;
        // 약칭이 같아도 다른 온톨로지일 수 있으므로, 생명과학 수집원에서 온 자원이거나 이름까지 같을 때만 합친다.
        const k = byKey.get(o.acronym.toLowerCase());
        const target = (k && (['obo', 'bioregistry'].includes(k.source) || normName(k.name) === normName(o.name)) ? k : null) || byName.get(normName(o.name));
        const cite = (r) => { for (const doi of findDois(sub.publication)) cited.push({ doi, to: r.slug, type: 'registry_publication', basis: 'aberowl', evidence: aberUrl }); };
        if (target) {
          cite(target);
          target.alsoIn = [...new Set([...(target.alsoIn || []), 'aberowl'])];
          if (!target.stats && !target.reported && reported) target.reported = reported;
          if (!target.description && sub.description) { target.description = sub.description; target.descriptionSource = 'aberowl'; }
          if (!target.homepage && sub.home_page) target.homepage = sub.home_page;
          merged++;
          continue;
        }
        let slug = slugify(o.acronym);
        if (taken.has(slug)) slug = `ao-${slug}`;
        if (taken.has(slug)) continue;
        taken.add(slug);
        const url = sub.download_url ? `http://aber-owl.net/${sub.download_url}` : null;
        const res = {
          slug, source: 'aberowl', kind: 'ontology', name: o.name, prefix: o.acronym, namespace: url || aberUrl,
          domain: classifyDomain((o.topics || []).join(' | '), `${o.name} ${sub.description || ''}`), tags: (o.topics || []).slice(0, 8), status: 'listed',
          description: sub.description || null, descriptionSource: sub.description ? 'aberowl' : null, fileTitle: null, summaryKo: null,
          homepage: sub.home_page || null, spec: null, standard: null, repository: null, license: null,
          version: sub.version ? { info: String(sub.version), iri: null, modified: null } : null, ontologyIri: null,
          distributions: url ? [{ title: 'AberOWL mirror', url, format: 'unknown' }] : [], check: blank(url), stats: null, reported,
          links: [], contact: null, usages: [], registryUrl: aberUrl,
        };
        resources.push(res);
        cite(res);
        byName.set(normName(o.name), res);
        // 클래스가 아주 많은 파일은 크기 한도(12MB)를 넘으므로 받지 않고, 보고된 용어 수만 보여 준다.
        if (url && (sub.nb_classes || 0) < 40000) queue.push(res);
        added++;
      }
      log.push(`aberowl: ${added} added, ${merged} merged, from ${finalUrl}`);
      if (!process.argv.includes('--skip-aberowl-files')) { await parseFiles(queue, 3, 'aberowl', 'aberowl_mirror'); log.push(`aberowl files: ${fileStatus('aberowl')}`); }
    } catch (e) {
      log.push(`aberowl failed: ${e.message}`);
    }
  }

  // 3-f1) OntoPortal 계열(BioPortal, AgroPortal 등): 같은 REST API를 쓰는 포털들. 무료 계정의 API 키가 환경 변수에 있을 때만 수집한다.
  //   온톨로지 목록, 최신 제출본의 설명·버전·홈페이지, 포털이 계산한 클래스·속성 수를 받는다. 파일은 받지 않는다(라이선스가 제각각이고 크다).
  for (const portal of ONTOPORTALS) {
    const key = process.env[portal.env];
    if (!key || process.argv.includes(`--skip-${portal.id}`)) continue;
    try { log.push(`ontoportal ${portal.id}: ${JSON.stringify(await ontoportal(portal, key, resources, cited))}`); usedPortals.push(portal); } catch (e) { log.push(`ontoportal ${portal.id} failed: ${e.message}`); }
  }

  // 3-f2) EBI OLS4: 정의 파일을 읽지 못한(너무 크거나 받을 주소가 없거나 형식이 달라) 항목 중 OLS4에 있는 것은
  //   OLS4 API에서 규모(클래스·속성 수)와 상위 구조(자체 뿌리에서 자손이 많은 가지부터 펼친 클래스 최대 500개)를 받는다.
  //   OLS4가 다시 적재하지 않았으면(loaded 시각이 같으면) 지난 결과를 쓴다.
  if (!process.argv.includes('--skip-ols')) {
    try { log.push(`ols4: ${JSON.stringify(await olsSupplement(resources))}`); } catch (e) { log.push(`ols4 failed: ${e.message}`); }
  }

  // 3-f3) Wikidata: 공식 사이트 주소(P856)나 LOV 식별자(P13001)가 같은 항목에서 한국어·일본어·중국어 이름과 Wikidata 링크를 붙인다.
  if (!process.argv.includes('--skip-wikidata')) {
    try { log.push(`wikidata: ${JSON.stringify(await wikidataNames(resources))}`); } catch (e) { log.push(`wikidata failed: ${e.message}`); }
  }

  // 3-g) GitHub: 저장소 설명·라이선스·최근 변경일. 토큰이 있을 때만 조회한다 (없으면 시간당 60회 제한에 걸린다).
  const repos = {};
  const ghToken = process.env.GITHUB_TOKEN || process.env.GH_TOKEN;
  if (ghToken && !process.argv.includes('--skip-github')) {
    const urls = [...new Set(resources.map((r) => r.repository).filter((u) => /^https?:\/\/github\.com\/[^/]+\/[^/]+/.test(u || '')).map((u) => u.replace(/\/$/, '').replace(/\.git$/, '')))];
    let ok = 0, failed = 0;
    const worker = async () => {
      for (let u = urls.shift(); u; u = urls.shift()) {
        const [, owner, name] = u.match(/github\.com\/([^/]+)\/([^/#?]+)/);
        try {
          const { buf } = await safeFetch(`https://api.github.com/repos/${owner}/${name}`, 'application/vnd.github+json', { authorization: `Bearer ${ghToken}` });
          const d = JSON.parse(buf.toString('utf8'));
          repos[u] = { description: d.description || null, license: d.license?.spdx_id && d.license.spdx_id !== 'NOASSERTION' ? d.license.spdx_id : null, pushedAt: d.pushed_at || null, archived: !!d.archived, fullName: d.full_name || `${owner}/${name}`, openIssues: Number.isFinite(d.open_issues_count) ? d.open_issues_count : null };
          ok++;
        } catch { failed++; }
      }
    };
    await Promise.all(Array.from({ length: 5 }, worker));
    log.push(`github: ${ok} repositories described, ${failed} failed`);
  } else log.push('github: skipped (no token)');

  // 3-h) 분야 보정: 규칙으로 정해지지 않은 항목에 시드의 지정값을 적용하고, 시험용 등록은 뺀다.
  try {
    const fix = JSON.parse(await readFile(path.join(ROOT, 'content/seeds/domain-overrides.json'), 'utf8'));
    const drop = new Set(fix.drop?.slugs || []);
    for (let i = resources.length - 1; i >= 0; i--) if (drop.has(resources[i].slug) && resources[i].source !== 'curated') { refsBySlug.delete(resources[i].slug); await rm(path.join(DATA, 'terms', `${resources[i].slug}.json`), { force: true }); await rm(path.join(DATA, 'labels', `${resources[i].slug}.json.gz`), { force: true }); resources.splice(i, 1); }
    let n = 0;
    for (const r of resources) if (r.domain === 'unclassified' && fix.overrides[r.slug]) { r.domain = fix.overrides[r.slug]; r.domainBasis = 'site_assigned'; n++; }
    log.push(`domain overrides: ${n} applied, ${resources.filter((r) => r.domain === 'unclassified').length} still unclassified`);
  } catch (e) {
    log.push(`domain overrides failed: ${e.message}`);
  }

  // 3-i) 문헌 보강: 정의 파일·TIB·AberOWL이 DOI로 가리킨 문헌을 등록하고, 이미 있는 문헌의 저자·연도·게재처를 채운다.
  try {
    const live = new Map(resources.map((r) => [r.slug, r]));
    const fromFiles = [];
    for (const [slug, ex] of refsBySlug) for (const c of ex.header?.citations || []) fromFiles.push({ doi: c.doi, to: slug, type: 'cited_by_definition', basis: 'definition_file', evidence: `<${c.predicate}> in ${live.get(slug)?.check.finalUrl || live.get(slug)?.check.requestedUrl}` });
    // 정의 파일에서 직접 읽은 것을 앞에 두어, 같은 문헌을 TIB도 알려 줄 때 정의 파일을 근거로 남긴다. 연구비 지원 기관 DOI는 문헌이 아니다.
    const candidates = [...fromFiles, ...cited].filter((c) => live.has(c.to) && !c.doi.startsWith('10.13039/'));
    const incomplete = (p) => !p.authors.length || !p.year || !p.venue;
    // DOI 없이 주소만 적힌 문헌 가운데 주소에서 DOI가 정해지는 것(arXiv, Zenodo, 주소에 DOI가 든 것)은 그 DOI로 조회한다.
    // 그 DOI의 문헌이 이미 있으면 같은 문헌이 두 번 등록된 것이므로 하나로 합친다.
    const known = new Map([...publications.values()].filter((p) => p.doi).map((p) => [p.doi.toLowerCase(), p]));
    const doiOf = new Map();
    let mergedByUrl = 0;
    for (const p of [...publications.values()]) {
      if (p.kind !== 'paper') continue;
      const arxiv = p.url.match(/arxiv\.org\/abs\/(\d{4}\.\d{4,5})/i)?.[1], zenodo = p.url.match(/zenodo\.org\/records?\/(\d+)/i)?.[1];
      const doi = p.doi?.toLowerCase() || (arxiv ? `10.48550/arxiv.${arxiv}` : zenodo ? `10.5281/zenodo.${zenodo}` : findDois(p.url)[0]);
      if (!doi) continue;
      const same = p.doi ? null : known.get(doi);
      if (same) {
        for (const r of relations) if (r.from === `pub:${p.slug}`) r.from = `pub:${same.slug}`;
        publications.delete(p.slug);
        mergedByUrl++;
      } else doiOf.set(p, doi);
    }
    const wanted = [...new Set([...[...doiOf].filter(([p]) => incomplete(p)).map(([, doi]) => doi), ...candidates.map((c) => c.doi)])];
    const crossrefFound = await crossrefWorks(wanted, log);
    const dataciteFound = await dataciteWorks(wanted.filter((d) => !crossrefFound.has(d)), log);
    const lookup = (doi) => (crossrefFound.has(doi) ? ['crossref', crossrefFound.get(doi)] : dataciteFound.has(doi) ? ['datacite', dataciteFound.get(doi)] : null);
    const fill = (p, src, m) => {
      if ((!p.title || /^https?:\/\//.test(p.title)) && m.title) p.title = m.title;
      if (!p.authors.length && m.authors.length) p.authors = m.authors;
      if (!p.year && m.year) p.year = m.year;
      if (!p.venue && m.venue) p.venue = m.venue;
      p.biblio = src;
    };
    let enriched = 0;
    for (const [p, doi] of doiOf) {
      const hit = incomplete(p) ? lookup(doi) : null;
      if (!hit) continue;
      fill(p, ...hit);
      if (!p.doi) p.doi = doi;
      enriched++;
    }
    // PubMed 번호만 있는 문헌: 서지정보와 DOI를 받아 오고, 같은 DOI의 문헌이 이미 있으면 하나로 합친다.
    const byDoi = new Map([...publications.values()].filter((p) => p.doi).map((p) => [p.doi.toLowerCase(), p]));
    const pmidOnly = [...publications.values()].filter((p) => !p.doi && /^pmid-\d+$/.test(p.slug));
    const pubmedFound = await pubmedWorks(pmidOnly.map((p) => p.slug.slice(5)), log);
    let fromPubmed = 0, mergedPubmed = 0;
    for (const p of pmidOnly) {
      const m = pubmedFound.get(p.slug.slice(5));
      if (!m) continue;
      const same = m.doi && byDoi.get(m.doi);
      if (same) {
        for (const r of relations) if (r.from === `pub:${p.slug}`) r.from = `pub:${same.slug}`;
        publications.delete(p.slug);
        mergedPubmed++;
        continue;
      }
      fill(p, 'pubmed', m);
      if (m.doi) { p.doi = m.doi; byDoi.set(m.doi, p); }
      fromPubmed++;
    }
    // 합치면서 같은 문헌–자원 쌍이 두 번 생겼으면 하나만 남긴다.
    const pubPairs = new Set();
    for (let i = 0; i < relations.length; i++) {
      const r = relations[i];
      if (!r.from.startsWith('pub:')) continue;
      if (pubPairs.has(`${r.from}|${r.to}`)) relations.splice(i--, 1); else pubPairs.add(`${r.from}|${r.to}`);
    }
    // 후보 등록: 서지정보가 확인되고 종류가 논문·책·보고서인 것만. 자원 하나에 12건까지.
    const perResource = new Map();
    let added = 0, linkedCount = 0, unverified = 0, notPaper = 0;
    for (const c of candidates) {
      let p = byDoi.get(c.doi);
      if (!p) {
        const hit = lookup(c.doi);
        if (!hit) { unverified++; continue; }
        const [src, m] = hit;
        if (!m.paper || !m.title) { notPaper++; continue; }
        p = addPub({ slug: slugify(c.doi), kind: 'paper', title: m.title, url: `https://doi.org/${c.doi}`, doi: c.doi, year: m.year, authors: m.authors, venue: m.venue, verifiedBy: src, biblio: src });
        if (p.doi?.toLowerCase() !== c.doi) continue; // 다른 DOI와 주소 이름이 겹치면 등록하지 않는다.
        byDoi.set(c.doi, p);
        added++;
      }
      if (pubPairs.has(`pub:${p.slug}|${c.to}`) || (perResource.get(c.to) || 0) >= 12) continue;
      pubPairs.add(`pub:${p.slug}|${c.to}`);
      perResource.set(c.to, (perResource.get(c.to) || 0) + 1);
      relations.push({ from: `pub:${p.slug}`, to: c.to, type: c.type, evidence: c.evidence, basis: c.basis, checkedAt: now() });
      linkedCount++;
    }
    log.push(`publications: ${candidates.length} cited DOIs (${fromFiles.length} from definition files, ${cited.length} from TIB and AberOWL) → ${added} added, ${linkedCount} links, ${unverified} not confirmed, ${notPaper} not a paper; details filled for ${enriched} by DOI and ${fromPubmed} by PubMed, ${mergedPubmed + mergedByUrl} duplicates merged`);
  } catch (e) {
    log.push(`publications failed: ${e.message}`);
  }

  // 4) 파싱 결과에서 imports·용어 재사용 관계 도출
  const nsIndex = resources.filter((r) => r.source !== 'obo').map((r) => [r.namespace, r.slug]);
  const resolveIri = (iri) => {
    const obo = iri.match(/^http:\/\/purl\.obolibrary\.org\/obo\/([A-Za-z]+)_/);
    if (obo) return oboPrefix.get(obo[1]) || oboPrefix.get(obo[1].toUpperCase()) || null;
    let best = null;
    for (const [ns, slug] of nsIndex) if (iri.startsWith(ns) && (!best || ns.length > best[0].length)) best = [ns, slug];
    return best?.[1] || null;
  };
  const LANG_CORE = new Set(['rdf-schema', 'owl']);
  for (const [slug, ex] of refsBySlug) {
    const imports = new Set();
    for (const imp of ex.header?.imports || []) {
      const to = resolveIri(imp) || resolveIri(imp + '#') || resolveIri(imp + '/');
      if (to && to !== slug) {
        imports.add(to);
        relations.push({ from: slug, to, type: 'imports', evidence: `owl:imports <${imp}>`, basis: 'definition_file', checkedAt: now() });
      }
    }
    const counts = new Map();
    for (const [iri, n] of ex.refs) {
      const to = resolveIri(iri);
      if (!to || to === slug) continue;
      const c = counts.get(to) || { terms: new Set(), n: 0 };
      c.terms.add(iri);
      c.n += n;
      counts.set(to, c);
    }
    for (const [to, c] of counts) {
      if (LANG_CORE.has(to) || imports.has(to)) continue; // RDFS/OWL은 모든 파일이 쓰므로 관계로 세지 않는다.
      relations.push({ from: slug, to, type: 'reuses_terms', count: c.terms.size, examples: [...c.terms].slice(0, 5), evidence: `정의 파일이 대상 네임스페이스의 용어 ${c.terms.size}개를 참조`, basis: 'definition_file', checkedAt: now() });
    }
  }

  // 5) 유사도 (자동 계산 후보; 확정 관계가 아님)
  const termsText = (slug) => {
    const ex = refsBySlug.get(slug);
    if (!ex) return '';
    return [...ex.classes, ...ex.properties].filter((t) => t.own).slice(0, 300).map((t) => `${t.label} ${t.label} ${(t.comment || '').slice(0, 200)}`).join(' ');
  };
  const docs = [
    ...resources.map((r) => ({ id: r.slug, kind: 'ontology', text: [r.name, r.name, r.description, r.domain.replace(/-/g, ' '), r.tags.join(' '), termsText(r.slug)].filter(Boolean).join(' ') })),
    ...[...publications.values()].map((p) => ({ id: `pub:${p.slug}`, kind: 'publication', text: `${p.title} ${p.title}` })),
  ];
  const index = buildIndex(docs);
  const linked = new Set(relations.map((r) => `${r.from}|${r.to}`));
  const similar = {};
  for (const d of docs) {
    const scored = index.neighbors(d.id);
    const pickTop = (kind, n) => scored.filter((s) => s.kind === kind && s.score >= 0.05 && !linked.has(`${d.id}|${s.id}`) && !linked.has(`${s.id}|${d.id}`)).slice(0, n).map((s) => ({ id: s.id, score: Math.round(s.score * 1000) / 1000, shared: s.shared }));
    similar[d.id] = { ontologies: pickTop('ontology', 8), publications: pickTop('publication', 5) };
  }

  // 6) 기록
  const catalog = {
    generatedAt: now(),
    sources: [
      { id: 'curated', label: 'Ontology Hub seed', url: null },
      { id: 'obo_registry', label: 'OBO Foundry registry', url: 'https://obofoundry.org/registry/ontologies.jsonld' },
      { id: 'crossref', label: 'Crossref REST API', url: 'https://api.crossref.org' },
      { id: 'datacite', label: 'DataCite REST API', url: 'https://api.datacite.org' },
      { id: 'pubmed', label: 'PubMed (NCBI E-utilities)', url: 'https://eutils.ncbi.nlm.nih.gov/entrez/eutils/' },
      { id: 'lov', label: 'Linked Open Vocabularies (LOV)', url: 'https://lov.linkeddata.es/dataset/lov/' },
      { id: 'bioregistry', label: 'Bioregistry', url: 'https://bioregistry.io' },
      { id: 'tib', label: 'TIB Terminology Service', url: 'https://terminology.tib.eu/ts/' },
      { id: 'aberowl', label: 'AberOWL', url: 'http://aber-owl.net/' },
      { id: 'github', label: 'GitHub API', url: 'https://api.github.com' },
      { id: 'ols4', label: 'EBI Ontology Lookup Service (OLS4)', url: 'https://www.ebi.ac.uk/ols4' },
      { id: 'wikidata', label: 'Wikidata', url: 'https://www.wikidata.org' },
      ...usedPortals.map((p) => ({ id: p.id, label: p.name, url: p.ui.replace(/ontologies\/$/, '') })),
    ],
    resources, publications: [...publications.values()], relations, collections: seed.collections, repos,
  };
  await writeFile(path.join(DATA, 'catalog.json'), JSON.stringify(catalog));
  try { log.push(`history: ${JSON.stringify(await recordHistory(previous, catalog))}`); } catch (e) { log.push(`history failed: ${e.message}`); }
  await writeFile(path.join(DATA, 'similar.json'), JSON.stringify(similar));
  await writeFile(path.join(DATA, 'similarity-index.json'), JSON.stringify(index.serialize()));
  // 지도용 좌표와 선을 미리 계산해 정적 파일로 남긴다.
  try { log.push(`map: ${JSON.stringify(await buildMap(ROOT))}`); } catch (e) { log.push(`map failed: ${e.message}`); }
  try { log.push(`labels: ${JSON.stringify(await buildLabelStats(ROOT))}`); } catch (e) { log.push(`labels failed: ${e.message}`); }
  await saveCache();
  log.push(`cache: ${USE_CACHE ? JSON.stringify(cacheStats) : 'off (--no-cache)'}`);
  log.push(`robot: ${ROBOT_JAR ? JSON.stringify(robotStats) : 'not available (set ROBOT_JAR to read OWL/XML, functional and OBO files)'}; size limit ${MAX_BYTES / 1048576} MB`);
  await writeFile(path.join(DATA, 'ingest-log.txt'), log.join('\n') + '\n');
  console.log(log.join('\n'));
  console.log(`\nresources=${resources.length} publications=${publications.size} relations=${relations.length}`);
}

// 다른 스크립트(시험)에서 불러올 때는 수집을 돌리지 않는다.
export { olsTop, parseAny, skosAsClasses, wikidataNames };
if (process.argv[1] === fileURLToPath(import.meta.url)) main().catch((e) => {
  console.error(e);
  process.exit(1);
});
