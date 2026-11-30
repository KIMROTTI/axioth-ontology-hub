// 분야는 언어 독립 코드로 저장하고 표시 라벨은 메시지 사전(domain.*, area.*)에서 가져온다.
// 색은 코드 목록의 순서에서 계산하므로 서버와 브라우저에서 항상 같다.
export const DOMAINS = [
  'core-semantic-web', 'provenance-policy', 'metadata-catalog', 'people-org', 'space-time', 'iot-built', 'web-commerce', 'culture', 'security',
  'anatomy-and-development', 'health', 'chemistry-and-biochemistry', 'phenotype', 'organisms', 'investigations', 'information', 'environment',
  'biological-systems', 'diet-metabolomics-and-nutrition', 'upper', 'information-technology', 'simulation', 'agriculture', 'microbiology',
  'engineering-materials', 'services-api', 'methods', 'support', 'industry', 'society-government', 'events', 'transport-travel', 'media', 'publishing-academia', 'unclassified',
];
const hueOf = (domain: string) => {
  const i = DOMAINS.indexOf(domain);
  return ((i < 0 ? DOMAINS.length : i) * 137.508 + 20) % 360;
};
export function domainColor(domain: string): string {
  return domain === 'unclassified' ? 'hsl(0 0% 58%)' : `hsl(${hueOf(domain).toFixed(0)} 68% 50%)`;
}
// 세부 분야는 상위 분야의 색상에서 색조와 밝기를 조금씩 옮겨 같은 계열로 보이게 한다.
export function areaColor(domain: string, index: number, total: number): string {
  if (total <= 1) return domainColor(domain);
  const h = (hueOf(domain) + (index - (total - 1) / 2) * 9 + 360) % 360;
  return `hsl(${h.toFixed(0)} ${62 + (index % 2) * 12}% ${40 + (index % 3) * 10}%)`;
}
