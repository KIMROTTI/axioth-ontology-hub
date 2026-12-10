// 수집 결과(data/)를 Vercel Blob에 묶음 하나로 올리고 내려받는다.
//   node scripts/store/blob.mjs push   수집한 뒤 로컬에서 실행한다.
//   node scripts/store/blob.mjs pull   빌드 전에 실행한다. 빌드는 수집을 하지 않는다.
//   node scripts/store/blob.mjs check  올리지 않고 묶음만 만들어 풀어 본다.
//   node scripts/store/blob.mjs push-full [--dry-run]  자르지 않은 용어 파일(data/full)을 온톨로지별로 올린다.
// 인증은 환경 변수로 한다: BLOB_STORE_ID와 VERCEL_OIDC_TOKEN(저장소를 프로젝트에 연결하면 Vercel 빌드에 들어온다),
// 또는 BLOB_READ_WRITE_TOKEN. 로컬에서는 OIDC 토큰이 개발 환경용이라 쓸 수 없으므로 BLOB_READ_WRITE_TOKEN을 .env.local에 적는다.
import { execFileSync } from 'node:child_process';
import { createReadStream, createWriteStream, existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const NAME = 'catalog/data.tar.gz';
// 수집이 만드는 폴더. 없는 것은 건너뛴다.
const FOLDERS = ['data', 'public/map'];
for (const f of ['.env.local', '.env']) if (existsSync(path.join(ROOT, f))) process.loadEnvFile(path.join(ROOT, f));

const summary = (root) => {
  const c = JSON.parse(readFileSync(path.join(root, 'data/catalog.json'), 'utf8'));
  if (!c.resources?.length) throw new Error('data/catalog.json has no resources');
  return `collected ${c.generatedAt}: ${c.resources.length} resources, ${c.publications.length} publications, ${c.relations.length} relations`;
};
const pack = (file) => {
  const folders = FOLDERS.filter((f) => existsSync(path.join(ROOT, f)));
  console.log(summary(ROOT));
  // 자르지 않은 용어 파일(data/full)은 묶음에 넣지 않는다. 온톨로지별로 따로 올린다(push-full).
  execFileSync('tar', ['-czf', file, '--exclude=data/full', ...folders], { cwd: ROOT });
  console.log(`packed ${folders.join(', ')} (${(statSync(file).size / 1048576).toFixed(1)} MB)`);
};
const unpack = (file, into) => {
  execFileSync('tar', ['-xzf', file], { cwd: into });
  console.log(summary(into));
};
// 저장소가 공개형인지 비공개형인지에 따라 access 값이 달라야 한다. 정해 두지 않았으면 비공개부터 시도한다.
const withAccess = async (run) => {
  const order = process.env.BLOB_ACCESS ? [process.env.BLOB_ACCESS] : ['private', 'public'];
  let last;
  for (const access of order) {
    try { return await run(access); } catch (e) { last = e; }
  }
  throw last;
};

const cmd = process.argv[2];
const tmp = mkdtempSync(path.join(tmpdir(), 'hub-data-'));
const file = path.join(tmp, 'data.tar.gz');
try {
  if (cmd === 'check') {
    pack(file);
    unpack(file, tmp);
  } else if (cmd === 'push' || cmd === 'pull') {
    if (!process.env.BLOB_READ_WRITE_TOKEN && !(process.env.BLOB_STORE_ID && process.env.VERCEL_OIDC_TOKEN)) throw new Error('No Blob credentials. On Vercel, connect the Blob store to the project. Locally, put BLOB_READ_WRITE_TOKEN in .env.local.');
    const blob = await import('@vercel/blob');
    if (cmd === 'push') {
      pack(file);
      const res = await withAccess((access) => blob.put(NAME, createReadStream(file), { access, allowOverwrite: true, addRandomSuffix: false, multipart: true, contentType: 'application/gzip' }));
      console.log(`uploaded ${res.pathname}`);
    } else {
      const got = await withAccess(async (access) => {
        const r = await blob.get(NAME, { access, useCache: false });
        if (!r?.stream) throw new Error(`${NAME} was not found in the Blob store. Run "npm run ingest" and "npm run data:push" first.`);
        return r;
      });
      await pipeline(Readable.fromWeb(got.stream), createWriteStream(file));
      for (const f of FOLDERS) rmSync(path.join(ROOT, f), { recursive: true, force: true });
      unpack(file, ROOT);
      console.log(`downloaded ${NAME} (${(statSync(file).size / 1048576).toFixed(1)} MB)`);
    }
  } else if (cmd === 'push-full') {
    // 자르지 않은 용어 파일(data/full, scripts/ingest/full-terms.mjs 가 만든다)을 온톨로지별로 올린다. 서버가 실행 중에 하나씩 읽는다.
    // 지난번과 내용이 같은 파일은 건너뛴다(올려 둔 manifest 의 SHA-256 과 비교).
    if (!process.env.BLOB_READ_WRITE_TOKEN && !(process.env.BLOB_STORE_ID && process.env.VERCEL_OIDC_TOKEN)) throw new Error('No Blob credentials.');
    const dir = path.join(ROOT, 'data/full');
    const local = JSON.parse(readFileSync(path.join(dir, 'manifest.json'), 'utf8'));
    const blob = await import('@vercel/blob');
    let remote = {}, access = null;
    for (const a of process.env.BLOB_ACCESS ? [process.env.BLOB_ACCESS] : ['private', 'public']) {
      try { const r = await blob.get('full/manifest.json', { access: a, useCache: false }); access = a; if (r?.stream) remote = JSON.parse(await new Response(r.stream).text()).files || {}; break; } catch { /* 다른 접근 방식으로 다시 */ }
    }
    const todo = Object.entries(local.files).filter(([slug, f]) => remote[slug]?.sha256 !== f.sha256).map(([slug]) => slug);
    // 올릴 파일: 작은 온톨로지는 <slug>.json.gz 하나, 큰 온톨로지는 <slug>/ 폴더의 조각 전부.
    const filesOf = (slug) => local.files[slug].sharded ? readdirSync(path.join(dir, slug)).map((f) => `${slug}/${f}`) : [`${slug}.json.gz`];
    const uploads = todo.flatMap(filesOf);
    // 형식이 바뀐 것(파일 하나 ↔ 조각)은 예전 것을 지운다. 지우지 않으면 읽는 쪽이 예전 파일을 먼저 찾는다. 지우기는 요금이 없다.
    const stale = todo.filter((s) => remote[s] && !!remote[s].sharded !== !!local.files[s].sharded);
    const gone = Object.keys(remote).filter((s) => !local.files[s]);
    const dry = process.argv.includes('--dry-run');
    const bytes = todo.reduce((n, s) => n + local.files[s].bytes, 0);
    console.log(`${Object.keys(local.files).length} ontologies locally, ${todo.length} changed: ${uploads.length} files to upload (${(bytes / 1048576).toFixed(1)} MB); ${stale.length} changed layout, ${gone.length} no longer published${dry ? '; dry run' : ''}`);
    if (!dry) {
      const put = (name, body, contentType) => (access ? blob.put(name, body, { access, allowOverwrite: true, addRandomSuffix: false, contentType }) : withAccess(async (a) => { const r = await blob.put(name, body, { access: a, allowOverwrite: true, addRandomSuffix: false, contentType }); access = a; return r; }));
      const removeOld = async (slug, sharded) => {
        if (!sharded) { await blob.del(`full/${slug}.json.gz`).catch(() => {}); return; }
        for (let cursor; ;) { const r = await blob.list({ prefix: `full/${slug}/`, cursor }); if (r.blobs.length) await blob.del(r.blobs.map((b) => b.url)); if (!r.hasMore) break; cursor = r.cursor; }
      };
      for (const s of stale) await removeOld(s, !!remote[s].sharded);
      for (const s of gone) await removeOld(s, !!remote[s].sharded);
      let done = 0;
      const queue = [...uploads];
      await Promise.all(Array.from({ length: 8 }, async () => {
        for (let name = queue.shift(); name; name = queue.shift()) {
          await put(`full/${name}`, readFileSync(path.join(dir, name)), 'application/gzip');
          if (++done % 500 === 0) console.log(`  ${done} / ${uploads.length}`);
        }
      }));
      // 목록은 마지막에 올린다. 중간에 끊기면 다음에 남은 것만 다시 올린다.
      await put('full/manifest.json', JSON.stringify(local), 'application/json');
      console.log(`uploaded ${done} files and full/manifest.json (${access}); removed ${stale.length + gone.length} old layouts`);
    }
  } else {
    throw new Error('usage: node scripts/store/blob.mjs push | pull | check | push-full [--dry-run]');
  }
} catch (e) {
  console.error(`data ${cmd || ''}: ${e.message}`);
  process.exitCode = 1;
} finally {
  rmSync(tmp, { recursive: true, force: true });
}
