// 브라우저에서 SPARQL을 실행하는 Oxigraph의 WebAssembly 파일과 클래스 그래프 배치 엔진의 작업 스레드 파일을 public/vendor 로 복사한다.
// 번들러가 wasm 경로를 바꾸지 않도록 정적 파일로 두고, 실험실과 역량 질문 화면이 필요할 때만 받는다.
import { copyFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const require = createRequire(import.meta.url);
const from = path.join(path.dirname(require.resolve('oxigraph/package.json')), 'web_bg.wasm');
const to = path.join(ROOT, 'public/vendor/oxigraph_bg.wasm');
mkdirSync(path.dirname(to), { recursive: true });
copyFileSync(from, to);
console.log(`copied ${path.relative(ROOT, from)} -> ${path.relative(ROOT, to)}`);
// 클래스 그래프 배치 엔진(ELK)의 작업 스레드 파일. 배치 계산이 화면을 멈추지 않도록 별도 스레드에서 돌린다.
const elkFrom = path.join(path.dirname(require.resolve('elkjs/package.json')), 'lib/elk-worker.min.js');
const elkTo = path.join(ROOT, 'public/vendor/elk-worker.min.js');
copyFileSync(elkFrom, elkTo);
console.log(`copied ${path.relative(ROOT, elkFrom)} -> ${path.relative(ROOT, elkTo)}`);
