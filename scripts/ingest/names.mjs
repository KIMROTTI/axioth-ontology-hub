// 용어 이름을 온톨로지 사이에서 견주기 위한 정규화. 수집 배치, 서버, 브라우저가 같은 규칙을 쓴다.
/** 대소문자, 복수형, 구분 기호의 차이를 지운 비교용 이름. status, process, analysis처럼 -us, -ss, -is로 끝나는 말은 복수형이 아니므로 그대로 둔다. */
export const keyOf = (s) => String(s).replace(/([a-z0-9])([A-Z])/g, '$1 $2').replace(/[_\-./]+/g, ' ').toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim().replace(/(?<=[a-z]{2})ies$/, 'y').replace(/(ss|x|ch|sh)es$/, '$1').replace(/(?<=[a-z]{2}[a-hj-rtv-z])s$/, '');
/** 식별자처럼 생긴 라벨(예: GO_0008150)은 사람이 읽는 개념 이름이 아니다. */
export const readable = (l) => /[a-zA-Z]{3}/.test(l) && l.length <= 60 && !/^[A-Za-z]+[_:]\d+$/.test(l) && !/\d{4,}/.test(l);
