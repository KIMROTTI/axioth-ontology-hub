// 상위 온톨로지 목록과 짧은 이름. 브라우저 쪽(초안 도구)에서도 쓰므로 서버 모듈과 나눠 둔다.
export const FOUNDATIONS = ['bfo', 'dolce-dul', 'gufo', 'gist', 'emmo'] as const;
export const FOUNDATION_NAME: Record<string, string> = { bfo: 'BFO', 'dolce-dul': 'DOLCE/DUL', gufo: 'gUFO', gist: 'gist', emmo: 'EMMO' };
// 상위 온톨로지에 기대지 않도록 만든 것으로 알려진 가벼운 어휘(직접 고른 목록). 기반을 "모름"이 아니라 "없음"으로 보여 준다.
// 가져오기 기록으로 상위 온톨로지가 확인되면 그쪽이 앞선다.
export const NO_UPPER = ['schema-org', 'foaf', 'dcterms', 'dce', 'skos', 'dcat', 'prov-o', 'vcard', 'org', 'owl-time', 'goodrelations', 'sioc', 'locn', 'adms', 'odrl', 'doap', 'cc'];
