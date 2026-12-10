// 빌드 스크립트가 src/lib 의 TypeScript 모듈을 그대로 불러 쓰게 해 주는 작은 로더.
// 확장자 없는 상대 경로와 '@/…'를 .ts 로 풀고, JSON 을 모듈로 읽고, 브라우저용 Oxigraph 를 Node용으로 바꿔 준다.
// 쓰는 법: import { register } from 'node:module'; register('./ts-loader.mjs', import.meta.url);
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const OX_STUB = pathToFileURL(path.join(ROOT, 'scripts/build/oxigraph-node-stub.mjs')).href;

export async function resolve(specifier, context, next) {
  if (specifier === 'oxigraph/web.js') return { url: OX_STUB, shortCircuit: true };
  let file = null;
  if (specifier.startsWith('@/')) file = path.join(ROOT, 'src', specifier.slice(2));
  else if ((specifier.startsWith('./') || specifier.startsWith('../')) && context.parentURL && context.parentURL.startsWith('file:')) file = path.resolve(path.dirname(fileURLToPath(context.parentURL)), specifier);
  if (file && !path.extname(file)) {
    for (const ext of ['.ts', '.tsx', '/index.ts']) if (existsSync(file + ext)) return { url: pathToFileURL(file + ext).href, shortCircuit: true };
  }
  if (file && existsSync(file)) return { url: pathToFileURL(file).href, shortCircuit: true };
  return next(specifier, context);
}

export async function load(url, context, next) {
  if (url.endsWith('.json')) return { format: 'module', shortCircuit: true, source: 'export default ' + readFileSync(fileURLToPath(url), 'utf8') + ';' };
  return next(url, context);
}
