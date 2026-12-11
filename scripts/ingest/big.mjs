// 큰 정의 파일을 통째로 읽는다. 기본 수집(run.mjs)은 파일을 메모리에 올려 읽어 크기 상한(64MB)을 두고, 넘으면 OLS에서 표본 500개만 받는다.
// 이 스크립트는 그런 온톨로지의 원본 파일을 디스크로 받고, 흘려 읽으며(OBO는 줄 단위, RDF/XML·Turtle은 스트림 파서) 이름, 상위, 폐기 여부만 남긴다.
// 결과: data-cache/big/<slug>.ndjson.gz (용어 한 줄에 하나) 와 data-cache/big/status.json. term-source.mjs 가 이것을 먼저 읽는다.
//   node --max-old-space-size=14000 scripts/ingest/big.mjs            대상 전부
//   node ... scripts/ingest/big.mjs go hp ncbitaxon                  고른 것만
// 받은 원본은 data-cache/big-dl/ 에 남겨 두고, 다음에는 크기가 같으면 다시 받지 않는다.
import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import { promisify } from 'node:util';
import { createReadStream, createWriteStream, existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { rename } from 'node:fs/promises';
import path from 'node:path';
import readline from 'node:readline';
import { Readable, Transform } from 'node:stream';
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
const RDF = 'http://www.w3.org/1999/02/22-rdf-syntax-ns#', RDFS = 'http://www.w3.org/2000/01/rdf-schema#', OWL = 'http://www.w3.org/2002/07/owl#', SKOS = 'http://www.w3.org/2004/02/skos/core#', SKOSXL = 'http://www.w3.org/2008/05/skos-xl#';
const UA = { 'User-Agent': 'axioth-ingest (+https://www.axioth.com)' };
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);

const catalog = JSON.parse(readFileSync(path.join(ROOT, 'data/catalog.json'), 'utf8'));
const only = process.argv.slice(2).filter((a) => !a.startsWith('-'));
// 대상: OLS 표본만 받은 것, 그리고 크기 때문에 막힌 것.
// --retry-failed: 기본 수집에서 용어를 하나도 얻지 못한 것(확인하지 않음, 네트워크 오류, 시간 초과, 읽기 실패)을 다시 해 본다.
// 파일에 정의가 없다고 확인된 것은 다시 하지 않는다.
const retry = process.argv.includes('--retry-failed');
// --again: 이 수집기가 지난번에 실패한 것만 다시 한다.
const again = process.argv.includes('--again');
const failedBefore = (r) => r.check?.status !== 'parsed' && !(r.check?.status === 'blocked' && /large/.test(r.check?.error || ''));
const prevStatus = existsSync(path.join(ROOT, 'data-cache/big/status.json')) ? JSON.parse(readFileSync(path.join(ROOT, 'data-cache/big/status.json'), 'utf8')) : {};
const targets = catalog.resources.filter((r) => (only.length ? only.includes(r.slug) : again ? !!prevStatus[r.slug]?.error : retry ? failedBefore(r) : (r.stats?.basis === 'ols4' || (r.check?.status === 'blocked' && /large/.test(r.check?.error || '')))));
const statusFile = path.join(OUT, 'status.json');
const status = existsSync(statusFile) ? JSON.parse(readFileSync(statusFile, 'utf8')) : {};
const save = () => writeFileSync(statusFile, JSON.stringify(status, null, 1));

const oboId = (r) => ((r.check?.note || '').match(/ols4:(\S+)/)?.[1] || r.prefix || r.slug).toLowerCase();
// 크기 묻기와 받기는 curl로 한다. Node의 fetch는 일부 서버(NTNU)에 연결하지 못하고, 큰 파일이 도중에 끊기면(EBI의 ChEBI) 이어 받지 못한다.
const run = promisify(execFile);
async function head(url) {
  try {
    // 첫 바이트만 받아 Content-Range에서 전체 크기를 읽는다(HEAD를 거절하는 서버가 있다).
    const { stdout } = await run('curl', ['-sSL', '-r', '0-0', '-A', UA['User-Agent'], '--max-time', '40', '-D', '-', '-o', '/dev/null', '-w', '%{http_code} %{url_effective}', url], { maxBuffer: 1 << 20 });
    const lines = stdout.trim().split('\n');
    const [code, eff] = lines.at(-1).split(' ');
    if (!/^2/.test(code)) return null;
    const range = [...stdout.matchAll(/content-range:\s*bytes \S+\/(\d+)/gi)].at(-1)?.[1];
    const len = [...stdout.matchAll(/content-length:\s*(\d+)/gi)].at(-1)?.[1];
    return { url: eff || url, size: Number(range || (code === '200' ? len : 0)) || -1 };
  } catch { return null; }
}
// 이 사이트들의 웹 화면은 정의 파일이 아니다.
const NOT_A_FILE = /ebi\.ac\.uk\/ols4\/ontologies\/[^/]+$|bioportal\.bioontology\.org\/ontologies\/[^/]+$/;
/** 받을 파일: OBO(가장 가볍다) → OWL → 레지스트리가 알려 준 배포 파일. */
async function pick(r) {
  const id = oboId(r);
  // OBO 주소는 OBO 온톨로지에만 쓴다. 다른 출처의 같은 접두어(TIB의 cco는 Common Core, OBO의 cco는 Cell Cycle)를 엉뚱한 파일로 받지 않게.
  const isObo = r.source === 'obo' || (r.namespace || '').startsWith(OBO);
  const tries = [...new Set([...(isObo ? [`${OBO}${id}.obo`, `${OBO}${id}.owl`] : []), ...(r.distributions || []).map((d) => d.url), r.check?.requestedUrl, r.check?.finalUrl].filter((u) => u && !NOT_A_FILE.test(u)))];
  for (const u of tries) { const h = await head(u); if (h && h.size !== 0) return { url: u, finalUrl: h.url, size: Math.max(0, h.size) }; }
  return null;
}
async function download(src) {
  const name = createHash('sha1').update(src.url).digest('hex').slice(0, 16) + path.extname(new URL(src.finalUrl).pathname).toLowerCase().replace(/[^.a-z]/g, '');
  const file = path.join(DL, name);
  if (existsSync(file) && src.size && statSync(file).size === src.size) return file;
  // 끊기면 받은 데까지 이어서 다시 받는다(-C -), 다섯 번까지.
  await run('curl', ['-fsSL', '--retry', '5', '--retry-delay', '10', '--retry-all-errors', '-C', '-', '-A', UA['User-Agent'], '--max-time', String(3 * 3600), '-o', file + '.part', src.url], { maxBuffer: 1 << 20 });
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
  const s = head.toString('utf8').replace(/^\uFEFF/, '').trimStart();
  if (/^<!doctype html|^<html/i.test(s)) throw new Error('got a web page, not a definition file');
  const fmt = /^format-version:|^\[Term\]|^ontology:/m.test(s.slice(0, 3000)) ? 'obo' : s.startsWith('<') ? 'rdfxml' : 'turtle';
  return { gz, fmt };
}
// XML이 허용하지 않는 제어 문자를 지운다(AGROVOC 원본에 하나 섞여 있어 엄격한 파서가 멈춘다). 남기는 내용에는 영향이 없다.
const clean = () => new Transform({ transform(chunk, _e, cb) { cb(null, Buffer.from(chunk.toString('latin1').replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, ''), 'latin1')); } });
const input = (file, gz) => (gz ? createReadStream(file).pipe(createGunzip()) : createReadStream(file)).pipe(clean());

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
  const imports = new Set();
  const xlOf = new Map(), xlText = new Map();
  const parser = fmt === 'rdfxml' ? new RdfXmlParser() : new StreamParser();
  await new Promise((resolve, reject) => {
    parser.on('data', (q) => {
      const s = q.subject, p = q.predicate.value, o = q.object;
      if (s.termType !== 'NamedNode') return;
      if (p === RDF + 'type' && o.termType === 'NamedNode') {
        // SKOS 개념 체계(MeSH 등)는 개념을 클래스로, skos:broader를 상위로 읽는다(기본 수집과 같은 규칙).
        if (o.value === OWL + 'Class' || o.value === RDFS + 'Class' || o.value === SKOS + 'Concept') get(s.value).kind = 'class';
        else if (o.value === OWL + 'ObjectProperty' || o.value === OWL + 'DatatypeProperty' || o.value === RDF + 'Property' || o.value === OWL + 'AnnotationProperty') get(s.value).kind = 'property';
      } else if (p === RDFS + 'label' && o.termType === 'Literal') {
        // 영어나 언어 표시 없는 이름을 고른다.
        const rank = o.language === 'en' ? 0 : !o.language ? 1 : 2;
        if (!labelRank.has(s.value) || rank < labelRank.get(s.value)) { labelRank.set(s.value, rank); get(s.value).label = o.value; }
      } else if ((p === RDFS + 'subClassOf' || p === RDFS + 'subPropertyOf' || p === SKOS + 'broader') && o.termType === 'NamedNode') get(s.value).parents.push(o.value);
      else if (p === SKOS + 'prefLabel' && o.termType === 'Literal') { const rank = o.language === 'en' ? 0 : !o.language ? 1 : 2; if (!labelRank.has(s.value) || rank < labelRank.get(s.value)) { labelRank.set(s.value, rank); get(s.value).label = o.value; } }
      else if (p === OWL + 'deprecated' && o.termType === 'Literal' && o.value === 'true') get(s.value).deprecated = true;
      else if (p === OWL + 'imports' && o.termType === 'NamedNode') imports.add(o.value);
      // SKOS-XL(AGROVOC): 이름이 따로 된 노드의 skosxl:literalForm 에 있다. 개념 → 이름 노드, 이름 노드 → 글자를 모아 두었다가 끝에서 잇는다.
      else if (p === SKOSXL + 'prefLabel' && o.termType !== 'Literal') xlOf.set(s.value, [...(xlOf.get(s.value) || []), o.value]);
      else if (p === SKOSXL + 'literalForm' && o.termType === 'Literal') { const rank = o.language === 'en' ? 0 : !o.language ? 1 : 2; const prev = xlText.get(s.value); if (!prev || rank < prev[1]) xlText.set(s.value, [o.value, rank]); }
      else if (p === RDFS + 'domain' && o.termType === 'NamedNode') (get(s.value).domain ||= []).push(o.value);
      else if (p === RDFS + 'range' && o.termType === 'NamedNode') (get(s.value).range ||= []).push(o.value);
    });
    parser.on('error', reject);
    parser.on('end', resolve);
    stream.on('error', reject);
    stream.pipe(parser);
  });
  for (const [iri, t] of terms) if (!t.kind) terms.delete(iri);
  for (const [iri, t] of terms) if (!t.label && xlOf.has(iri)) { const best = xlOf.get(iri).map((n) => xlText.get(n)).filter(Boolean).sort((a, b) => a[1] - b[1])[0]; if (best) t.label = best[0]; }
  terms.imports = [...imports];
  return terms;
}

// 자체 용어: OBO 아이디 공간(GO_ 등) 또는 카탈로그의 이름공간. 둘 다 안 맞으면 가장 흔한 이름공간.
function ownTest(r, terms) {
  const test = ownByNamespace(r, terms);
  // 통합 온톨로지(CCO, GeXO 등)는 다른 곳의 주소(identifiers.org)를 쓴 클래스가 내용 전부라 이름공간으로는 자기 것을 가를 수 없다.
  // 이름공간으로 고른 것이 절반에 못 미치는데 파일의 클래스 수가 레지스트리가 알려 준 수와 거의 같으면(10% 안), 파일 전체를 그 온톨로지의 것으로 본다.
  const classes = [...terms.values()].filter((t) => t.kind === 'class' && !t.deprecated);
  const matched = classes.filter((t) => test(t.iri)).length;
  const said = r.stats?.classes || 0;
  if (said && matched < classes.length / 2 && Math.abs(classes.length - said) <= said * 0.1) return () => true;
  return test;
}
function ownByNamespace(r, terms) {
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

// zip 묶음이면 가장 큰 파일 하나를 풀어 그것을 읽는다(AGROVOC 등).
async function unzipIfNeeded(file) {
  const fd = createReadStream(file, { start: 0, end: 3 });
  let buf = Buffer.alloc(0);
  for await (const c of fd) buf = Buffer.concat([buf, c]);
  if (!(buf[0] === 0x50 && buf[1] === 0x4b && buf[2] === 0x03 && buf[3] === 0x04)) return file;
  const out = file + '.unzipped';
  if (existsSync(out)) return out;
  const { stdout } = await run('unzip', ['-Z1', file], { maxBuffer: 1 << 24 });
  const names = stdout.split('\n').filter((n) => n && !n.endsWith('/'));
  const { stdout: sizes } = await run('unzip', ['-l', file], { maxBuffer: 1 << 24 });
  const size = (n) => Number(sizes.split('\n').find((l) => l.trim().endsWith(' ' + n))?.trim().split(/\s+/)[0] || 0);
  const pickName = names.sort((a, b) => size(b) - size(a))[0];
  await pipeline((await import('node:child_process')).spawn('unzip', ['-p', file, pickName]).stdout, createWriteStream(out + '.part'));
  await rename(out + '.part', out);
  return out;
}
async function readFile1(slug, src) {
  log(`${slug}: downloading ${src.url} (${(src.size / 1e6).toFixed(0)} MB)`);
  const file = await unzipIfNeeded(await download(src));
  const { gz, fmt } = await sniff(file);
  log(`${slug}: parsing ${fmt}${gz ? ' (gzip)' : ''}`);
  let terms;
  try { terms = fmt === 'obo' ? await parseObo(input(file, gz)) : await parseRdf(input(file, gz), fmt); }
  catch (e) {
    if (fmt === 'obo') throw e;
    log(`${slug}: ${fmt} failed (${String(e.message).slice(0, 60)}), trying the other RDF syntax`);
    try { terms = await parseRdf(input(file, gz), fmt === 'rdfxml' ? 'turtle' : 'rdfxml'); }
    catch (e2) {
      // 둘 다 안 되면 ROBOT(OWL API)으로 Turtle로 바꿔 읽는다. OWL/XML, 함수형 구문, 조금 어긋난 RDF/XML을 읽는다. 기본 수집과 같은 도구.
      const robot = process.env.ROBOT_JAR || path.join(process.env.HOME || '', '.local/share/axioth-tools/robot.jar');
      const java = process.env.JAVA || readdirSync(path.join(process.env.HOME || '', '.local/share/axioth-tools')).filter((d) => d.startsWith('jdk-')).map((d) => path.join(process.env.HOME || '', '.local/share/axioth-tools', d, 'bin/java'))[0];
      if (!java || !existsSync(robot)) throw e2;
      log(`${slug}: converting with ROBOT`);
      const out = file + '.robot.ttl';
      await run(java, ['-Xmx8g', '-jar', robot, 'convert', '--input', file, '--format', 'ttl', '--output', out], { timeout: 1800000, maxBuffer: 1 << 24 });
      terms = await parseRdf(createReadStream(out), 'turtle');
    }
  }
  return { terms, fmt, bytes: statSync(file).size };
}
// 같은 파일을 쓰는 온톨로지(pr과 ao-pr 등)는 한 번만 받아 읽는다.
const parsedByUrl = new Map();
async function one(r) {
  const t0 = Date.now();
  const src = await pick(r);
  if (!src) throw new Error('no downloadable file');
  if (!parsedByUrl.has(src.url)) parsedByUrl.set(src.url, (async () => {
    const got = await readFile1(r.slug, src);
    // 정의는 없고 owl:imports만 있는 파일(모듈을 묶어 두는 파일)은 가져온 파일까지 읽는다. 두 단계까지, 서른 개까지.
    const has = (m) => [...m.values()].some((x) => x.kind === 'class' || x.kind === 'property');
    if (!has(got.terms) && got.terms.imports?.length) {
      const seen = new Set([src.url]);
      let wave = got.terms.imports;
      for (let depth = 0; depth < 2 && wave.length; depth++) {
        const next = [];
        for (const u of wave.slice(0, 30)) {
          if (seen.has(u)) continue;
          seen.add(u);
          const h = await head(u);
          if (!h) { log(`${r.slug}: import not reachable ${u}`); continue; }
          try { const sub = await readFile1(r.slug, { url: u, finalUrl: h.url, size: Math.max(0, h.size) }); for (const [k, v] of sub.terms) if (!got.terms.has(k)) got.terms.set(k, v); next.push(...(sub.terms.imports || [])); got.bytes += sub.bytes; }
          catch (e) { log(`${r.slug}: import failed ${u}: ${String(e.message).slice(0, 60)}`); }
        }
        wave = next;
      }
      log(`${r.slug}: followed ${seen.size - 1} imports`);
    }
    return got;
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
