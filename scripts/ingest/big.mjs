// 큰 정의 파일을 통째로 읽는다. 기본 수집(run.mjs)은 파일을 메모리에 올려 읽어 크기 상한(64MB)을 두고, 넘으면 OLS에서 표본 500개만 받는다.
// 이 스크립트는 그런 온톨로지의 원본 파일을 디스크로 받고, 흘려 읽으며(OBO는 줄 단위, RDF/XML·Turtle은 스트림 파서) 이름, 상위, 폐기 여부만 남긴다.
// 결과: data-cache/big/<slug>.ndjson.gz (용어 한 줄에 하나) 와 data-cache/big/status.json. full-terms.mjs 가 이것을 먼저 읽는다.
//   node --max-old-space-size=14000 scripts/ingest/big.mjs            대상 전부
//   node ... scripts/ingest/big.mjs go hp ncbitaxon                  고른 것만
// 받은 원본은 data-cache/big-dl/ 에 남겨 두고, 다음에는 크기가 같으면 다시 받지 않는다.
import { createHash } from 'node:crypto';
import { createReadStream, createWriteStream, existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { rename } from 'node:fs/promises';
import path from 'node:path';
import readline from 'node:readline';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { fileURLToPath } from 'node:url';
import { createGunzip, createGzip } from 'node:zlib';
import { RdfXmlParser } from 'rdfxml-streaming-parser';
import { StreamParser } from 'n3';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const OUT = path.join(ROOT, 'data-cache/big');
const DL = path.join(ROOT, 'data-cache/big-dl');
mkdirSync(OUT, { recursive: true });
mkdirSync(DL, { recursive: true });
const OBO = 'http://purl.obolibrary.org/obo/';
const RDF = 'http://www.w3.org/1999/02/22-rdf-syntax-ns#', RDFS = 'http://www.w3.org/2000/01/rdf-schema#', OWL = 'http://www.w3.org/2002/07/owl#';
const UA = { 'User-Agent': 'axioth-ingest (+https://www.axioth.com)' };
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);

const catalog = JSON.parse(readFileSync(path.join(ROOT, 'data/catalog.json'), 'utf8'));
const only = process.argv.slice(2).filter((a) => !a.startsWith('-'));
// 대상: OLS 표본만 받은 것, 그리고 크기 때문에 막힌 것.
// --retry-failed: 기본 수집에서 용어를 하나도 얻지 못한 것(확인하지 않음, 네트워크 오류, 시간 초과, 읽기 실패)을 다시 해 본다.
// 파일에 정의가 없다고 확인된 것은 다시 하지 않는다.
const retry = process.argv.includes('--retry-failed');
const failedBefore = (r) => r.check?.status !== 'parsed' && !/no class or property/.test(r.check?.error || '') && !(r.check?.status === 'blocked' && /large/.test(r.check?.error || ''));
const targets = catalog.resources.filter((r) => (only.length ? only.includes(r.slug) : retry ? failedBefore(r) : (r.stats?.basis === 'ols4' || (r.check?.status === 'blocked' && /large/.test(r.check?.error || '')))));
const statusFile = path.join(OUT, 'status.json');
const status = existsSync(statusFile) ? JSON.parse(readFileSync(statusFile, 'utf8')) : {};
const save = () => writeFileSync(statusFile, JSON.stringify(status, null, 1));

const oboId = (r) => ((r.check?.note || '').match(/ols4:(\S+)/)?.[1] || r.prefix || r.slug).toLowerCase();
async function head(url) {
  try { const res = await fetch(url, { method: 'HEAD', redirect: 'follow', headers: UA, signal: AbortSignal.timeout(30000) }); return res.ok ? { url: res.url, size: Number(res.headers.get('content-length')) || 0 } : null; } catch { return null; }
}
/** 받을 파일: OBO(가장 가볍다) → OWL → 레지스트리가 알려 준 배포 파일. */
async function pick(r) {
  const id = oboId(r);
  const tries = [...new Set([`${OBO}${id}.obo`, `${OBO}${id}.owl`, ...(r.distributions || []).map((d) => d.url), r.check?.requestedUrl, r.check?.finalUrl].filter(Boolean))];
  for (const u of tries) { const h = await head(u); if (h && h.size !== 0) return { url: u, finalUrl: h.url, size: h.size }; }
  return null;
}
async function download(src) {
  const name = createHash('sha1').update(src.url).digest('hex').slice(0, 16) + path.extname(new URL(src.finalUrl).pathname).toLowerCase().replace(/[^.a-z]/g, '');
  const file = path.join(DL, name);
  if (existsSync(file) && src.size && statSync(file).size === src.size) return file;
  const res = await fetch(src.url, { redirect: 'follow', headers: UA, signal: AbortSignal.timeout(3 * 3600 * 1000) });
  if (!res.ok || !res.body) throw new Error(`download ${res.status}`);
  await pipeline(Readable.fromWeb(res.body), createWriteStream(file + '.part'));
  await rename(file + '.part', file);
  return file;
}
// 파일 앞부분으로 형식을 정한다(주소의 확장자는 믿지 않는다).
async function sniff(file) {
  const fd = createReadStream(file, { start: 0, end: 4095 });
  let buf = Buffer.alloc(0);
  for await (const c of fd) buf = Buffer.concat([buf, c]);
  const gz = buf[0] === 0x1f && buf[1] === 0x8b;
  let head = buf;
  if (gz) { const g = createGunzip(); const out = []; g.on('data', (c) => out.push(c)); g.on('error', () => {}); g.write(buf); await new Promise((r) => setTimeout(r, 50)); head = Buffer.concat(out); }
  const s = head.toString('utf8').trimStart();
  const fmt = /^format-version:|^\[Term\]|^ontology:/m.test(s.slice(0, 3000)) ? 'obo' : s.startsWith('<') ? 'rdfxml' : 'turtle';
  return { gz, fmt };
}
const input = (file, gz) => (gz ? createReadStream(file).pipe(createGunzip()) : createReadStream(file));

// ── 파서: 용어마다 { iri, label, parents, deprecated, kind, domain, range } ──
const curieToIri = (id) => (/^https?:\/\//.test(id) ? id : id.includes(':') ? OBO + id.replace(':', '_') : null);
async function parseObo(stream) {
  const terms = new Map();
  let cur = null;
  const done = () => { if (cur?.iri) terms.set(cur.iri, cur); cur = null; };
  const rl = readline.createInterface({ input: stream, crlfDelay: Infinity });
  for await (const line of rl) {
    if (line.startsWith('[')) { done(); cur = line.startsWith('[Term]') ? { kind: 'class', parents: [] } : line.startsWith('[Typedef]') ? { kind: 'property', parents: [] } : null; continue; }
    if (!cur) continue;
    const i = line.indexOf(': ');
    if (i < 0) continue;
    const k = line.slice(0, i), v = line.slice(i + 2).replace(/\s+!.*$/, '').replace(/\s*\{.*\}\s*$/, '').trim();
    if (k === 'id') cur.iri = curieToIri(v) || (cur.kind === 'property' ? OBO + v : null);
    else if (k === 'name') cur.label = v;
    else if (k === 'is_a') { const p = curieToIri(v) || (cur.kind === 'property' ? OBO + v : null); if (p) cur.parents.push(p); }
    else if (k === 'is_obsolete' && v === 'true') cur.deprecated = true;
    else if (k === 'domain') cur.domain = [curieToIri(v)].filter(Boolean);
    else if (k === 'range') cur.range = [curieToIri(v)].filter(Boolean);
  }
  done();
  return terms;
}
// RDF/XML·Turtle: 필요한 서술어만 본다. 빈 노드 상위(제약)는 버린다.
async function parseRdf(stream, fmt) {
  const terms = new Map();
  const get = (iri) => { let t = terms.get(iri); if (!t) { t = { iri, parents: [] }; terms.set(iri, t); } return t; };
  const labelRank = new Map();
  const parser = fmt === 'rdfxml' ? new RdfXmlParser() : new StreamParser();
  await new Promise((resolve, reject) => {
    parser.on('data', (q) => {
      const s = q.subject, p = q.predicate.value, o = q.object;
      if (s.termType !== 'NamedNode') return;
      if (p === RDF + 'type' && o.termType === 'NamedNode') {
        if (o.value === OWL + 'Class' || o.value === RDFS + 'Class') get(s.value).kind = 'class';
        else if (o.value === OWL + 'ObjectProperty' || o.value === OWL + 'DatatypeProperty' || o.value === RDF + 'Property' || o.value === OWL + 'AnnotationProperty') get(s.value).kind = 'property';
      } else if (p === RDFS + 'label' && o.termType === 'Literal') {
        // 영어나 언어 표시 없는 이름을 고른다.
        const rank = o.language === 'en' ? 0 : !o.language ? 1 : 2;
        if (!labelRank.has(s.value) || rank < labelRank.get(s.value)) { labelRank.set(s.value, rank); get(s.value).label = o.value; }
      } else if ((p === RDFS + 'subClassOf' || p === RDFS + 'subPropertyOf') && o.termType === 'NamedNode') get(s.value).parents.push(o.value);
      else if (p === OWL + 'deprecated' && o.termType === 'Literal' && o.value === 'true') get(s.value).deprecated = true;
      else if (p === RDFS + 'domain' && o.termType === 'NamedNode') (get(s.value).domain ||= []).push(o.value);
      else if (p === RDFS + 'range' && o.termType === 'NamedNode') (get(s.value).range ||= []).push(o.value);
    });
    parser.on('error', reject);
    parser.on('end', resolve);
    stream.on('error', reject);
    stream.pipe(parser);
  });
  for (const [iri, t] of terms) if (!t.kind) terms.delete(iri);
  return terms;
}

// 자체 용어: OBO 아이디 공간(GO_ 등) 또는 카탈로그의 이름공간. 둘 다 안 맞으면 가장 흔한 이름공간.
function ownTest(r, terms) {
  const id = oboId(r);
  const classes = [...terms.values()].filter((t) => t.kind === 'class');
  const candidates = [r.namespace, ...(id ? [`${OBO}${id.toUpperCase()}_`, `${OBO}${id}_`] : [])].filter(Boolean);
  for (const ns of candidates) if (classes.some((t) => t.iri.startsWith(ns))) return (iri) => iri.startsWith(ns) || iri.toLowerCase().startsWith(ns.toLowerCase());
  const counts = new Map();
  for (const t of classes) { const ns = t.iri.replace(/[^#/_]*$/, ''); counts.set(ns, (counts.get(ns) || 0) + 1); }
  const top = [...counts].sort((a, b) => b[1] - a[1])[0]?.[0];
  return (iri) => !!top && iri.startsWith(top);
}
async function writeNdjson(slug, terms, own) {
  const file = path.join(OUT, slug + '.ndjson.gz');
  const gz = createGzip({ level: 6 });
  const ws = createWriteStream(file + '.part');
  const done = pipeline(gz, ws);
  let classes = 0, properties = 0;
  for (const t of terms.values()) {
    const o = own(t.iri);
    if (o && !t.deprecated) t.kind === 'class' ? classes++ : properties++;
    const line = JSON.stringify({ iri: t.iri, label: t.label || null, parents: [...new Set(t.parents)], own: o, deprecated: !!t.deprecated, kind: t.kind, ...(t.domain ? { domain: t.domain } : {}), ...(t.range ? { range: t.range } : {}) }) + '\n';
    if (!gz.write(line)) await new Promise((r) => gz.once('drain', r));
  }
  gz.end();
  await done;
  await rename(file + '.part', file);
  return { classes, properties };
}

// 같은 파일을 쓰는 온톨로지(pr과 ao-pr 등)는 한 번만 받아 읽는다.
const parsedByUrl = new Map();
async function one(r) {
  const t0 = Date.now();
  const src = await pick(r);
  if (!src) throw new Error('no downloadable file');
  if (!parsedByUrl.has(src.url)) parsedByUrl.set(src.url, (async () => {
    log(`${r.slug}: downloading ${src.url} (${(src.size / 1e6).toFixed(0)} MB)`);
    const file = await download(src);
    const { gz, fmt } = await sniff(file);
    log(`${r.slug}: parsing ${fmt}${gz ? ' (gzip)' : ''}`);
    const terms = fmt === 'obo' ? await parseObo(input(file, gz)) : await parseRdf(input(file, gz), fmt);
    return { terms, fmt, bytes: statSync(file).size, sha256: null };
  })());
  const { terms, fmt, bytes } = await parsedByUrl.get(src.url);
  if (![...terms.values()].some((x) => x.kind === 'class' || x.kind === 'property')) throw new Error('no class or property definitions in file');
  const own = ownTest(r, terms);
  const counts = await writeNdjson(r.slug, terms, own);
  status[r.slug] = { url: src.url, finalUrl: src.finalUrl, bytes, format: fmt, terms: terms.size, ...counts, parsedAt: new Date().toISOString(), seconds: Math.round((Date.now() - t0) / 1000) };
  save();
  log(`${r.slug}: ${counts.classes.toLocaleString('en')} classes, ${counts.properties.toLocaleString('en')} properties (registry said ${r.stats?.classes ?? '?'}) in ${status[r.slug].seconds}s`);
}

// 작은 것부터: 큰 파일 하나가 막혀도 나머지는 끝난다. 동시에 세 개.
const queue = [...targets].sort((a, b) => (a.stats?.classes || 1e9) - (b.stats?.classes || 1e9));
log(`${queue.length} ontologies to read in full`);
await Promise.all(Array.from({ length: 3 }, async () => {
  for (let r = queue.shift(); r; r = queue.shift()) {
    try { await one(r); } catch (e) { status[r.slug] = { error: String(e.message || e).slice(0, 200), at: new Date().toISOString() }; save(); log(`${r.slug}: FAILED ${status[r.slug].error}`); }
  }
}));
const ok = Object.values(status).filter((s) => !s.error).length;
log(`done: ${ok} read in full, ${Object.keys(status).length - ok} failed`);
