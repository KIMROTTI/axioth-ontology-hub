// 수집 결과(data/)를 Vercel Blob에 묶음 하나로 올리고 내려받는다.
//   node scripts/store/blob.mjs push   수집한 뒤 로컬에서 실행한다.
//   node scripts/store/blob.mjs pull   빌드 전에 실행한다. 빌드는 수집을 하지 않는다.
//   node scripts/store/blob.mjs check  올리지 않고 묶음만 만들어 풀어 본다.
// 인증은 환경 변수로 한다: BLOB_STORE_ID와 VERCEL_OIDC_TOKEN(저장소를 프로젝트에 연결하면 Vercel 빌드에 들어온다),
// 또는 BLOB_READ_WRITE_TOKEN. 로컬에서는 OIDC 토큰이 개발 환경용이라 쓸 수 없으므로 BLOB_READ_WRITE_TOKEN을 .env.local에 적는다.
import { execFileSync } from 'node:child_process';
import { createReadStream, createWriteStream, existsSync, mkdtempSync, readFileSync, rmSync, statSync } from 'node:fs';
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
// 묶음에 실제 파일이 들어 있는지 본다. 링크만 든 묶음은 만든 컴퓨터에서는 풀려도 빌드에서는 비어 있다.
const verify = (file) => {
  const entries = execFileSync('tar', ['-tvzf', file], { maxBuffer: 256 * 1024 * 1024 }).toString().split('\n').filter(Boolean);
  const links = entries.filter((l) => l.startsWith('l') || l.startsWith('h'));
  if (links.length) throw new Error(`the bundle holds ${links.length} link(s) instead of files, e.g. ${links[0].replace(/^.*\d\d:\d\d /, '')}`);
  if (!entries.some((l) => l.startsWith('-') && /(^| )data\/catalog\.json$/.test(l))) throw new Error('the bundle has no data/catalog.json');
};
const pack = (file) => {
  const folders = FOLDERS.filter((f) => existsSync(path.join(ROOT, f)));
  console.log(summary(ROOT));
  // -h: 작업 폴더에서 data 와 public/map 이 다른 곳을 가리키는 링크여도 그 안의 파일을 담는다.
  execFileSync('tar', ['-czhf', file, ...folders], { cwd: ROOT });
  verify(file);
  console.log(`packed ${folders.join(', ')} (${(statSync(file).size / 1048576).toFixed(1)} MB)`);
};
const unpack = (file, into) => {
  verify(file);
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
        if (!r?.stream) throw new Error(`${NAME} was not found in the Blob store. Run "pnpm run ingest" and "pnpm run data:push" first.`);
        return r;
      });
      await pipeline(Readable.fromWeb(got.stream), createWriteStream(file));
      for (const f of FOLDERS) rmSync(path.join(ROOT, f), { recursive: true, force: true });
      unpack(file, ROOT);
      console.log(`downloaded ${NAME} (${(statSync(file).size / 1048576).toFixed(1)} MB)`);
    }
  } else {
    throw new Error('usage: node scripts/store/blob.mjs push | pull | check');
  }
} catch (e) {
  console.error(`data ${cmd || ''}: ${e.message}`);
  process.exitCode = 1;
} finally {
  rmSync(tmp, { recursive: true, force: true });
}
