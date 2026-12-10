// 브라우저용 Oxigraph(oxigraph/web.js) 자리에 Node용을 끼운다. ts-loader.mjs 가 이 파일로 돌린다.
import ox from 'oxigraph';
export default async function init() {}
export const Store = ox.Store;
