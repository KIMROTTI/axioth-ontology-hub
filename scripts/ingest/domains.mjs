// 키워드·이름·설명에서 분야를 정하는 규칙. 위에서부터 처음 맞는 것을 쓴다. 레지스트리가 준 분야가 없을 때만 쓴다.
export const DOMAIN_RULES = [
  ['agriculture', /agricultur|botany|\bplants?\b|\bcrops?\b|dataplant|cultivo|cacao/], ['iot-built', /\biot\b|internet of things|digital planning and construction|civil engineering|fid baudigital|building (information|automation|topology|design)|smart (building|home)|wearable device/],
  ['engineering-materials', /engineering|material|battery|batteries|nfdi4ing|nfdi-matwerk|nfdi4energy|\benergy\b|worldavatar|manufactur|physics|fairmat|iso[- ]15926/],
  ['space-time', /iso 191\d\d|geograph|geospatial|landform|temporal objects/],
  ['chemistry-and-biochemistry', /chemi|nfdi4cat|compound|reaction|small molecule/], ['environment', /earth science|environment|\bess\b|geolog|ocean|cryosphere|hydrosphere|climate|realm|phenomena|ecolog|biodiversity|arctic|\blter\b|salmon/],
  ['health', /disease|medicine|medical|health|clinical|\bdrugs?\b|diagnos|patient|cancer|nursing|hospital|allerg|diabet|dementia|epileps|\bheart\b|cardio|dysplasia|covid|\bhiv\b|retinal|anemia|radiolog|radiation onco|dermatolog|disorder|syndrome|adverse|pregnan|childbirth|illness|injury|behaviou?r change|\bcare\b|hearing|oncolog|wellness|maladies|cognitive|emergency department|medication/],
  ['phenotype', /phenotype|\btraits?\b/], ['diet-metabolomics-and-nutrition', /\bfood|nutrition|metabol|dietary/],
  ['anatomy-and-development', /anatom|developmental stage|\bbrain\b|neuro|electrophysiolog/],
  ['biological-systems', /\bgenes?\b|genom|protein|sequence|pathway|life science|biolog|biomedical|\bcells?\b|molecular|glyc|lipid|amino acid|epigenetic|cytokine|biofilm|venom|\bbio/],
  ['publishing-academia', /\bloc\b|bibliograph|librar|bibliometric|educational|education|metascience|scholarly|nfdi4culture|faceted (access|application) of subject|datacite|thesaurus|iso 639/],
  ['metadata-catalog', /metadata|registry|repository|fair data|value sets?|controlled (vocabulary|lists?)|data (collection|harmoni[sz]ation|catalog)/], ['space-time', /\btime\b|\bspace\b/], ['society-government', /economic|government|legal|\blaw\b|social science|occupation|employment|terrorism|banking|ethnicity/],
  ['core-semantic-web', /semantic web|\brdf\b|w3c rec|computer science|\bw3\b|nfdixcs|linkml|knowledge graph/],
];
export const classifyDomain = (...texts) => { for (const t of texts) { const hit = DOMAIN_RULES.find(([, re]) => re.test(String(t || '').toLowerCase())); if (hit) return hit[0]; } return 'unclassified'; };
