import 'server-only';
import { getLabels, type T } from './i18n';
import type { Locale } from './locales';

// 지도에 넘길 문구. 점·선 데이터는 수집할 때 만든 정적 파일(/map/map.json)을 브라우저가 직접 받는다.
export const mapStrings = (t: T) => ({
  nearby: t('map.nearby'), keys: t('map.keys'), open: t('map.open'), verified: t('map.verified'), candidates: t('map.candidates'), showCandidates: t('map.showCandidates'),
  zoomIn: t('graph.zoomIn'), zoomOut: t('graph.zoomOut'), reset: t('graph.reset'), none: t('common.none'), fallback: t('map.fallback'),
  cluster: t('map.cluster'), areas: t('map.areas', { count: '{count}' }), areasNote: t('map.areasNote'), showAll: t('map.showAll'),
  find: t('map.find'), findPlaceholder: t('map.findPlaceholder'), back: t('map.back'), matches: t('map.matches', { count: '{count}' }),
  listTitle: t('map.listTitle', { count: 2 }).replace('2', '{count}'), keywords: t('map.keywords'), autoTerms: t('map.autoTerms'), noKeywords: t('map.noKeywords'),
  keywordFilter: t('map.keywordFilter', { keyword: '{keyword}' }), clearKeyword: t('map.clearKeyword'), more: t('map.more'), onMap: t('map.onMap'), listHint: t('map.listHint'),
  loading: t('map.loading'), loadError: t('map.loadError'),
});
// 분야·세부 분야·관계 종류의 이름을 코드로 찾을 수 있게 넘긴다.
export const mapLabels = (locale: Locale) => getLabels(locale, ['domain.', 'area.', 'rel.']);
