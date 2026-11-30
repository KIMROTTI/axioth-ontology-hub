// 세부 분야: 레지스트리의 분야가 너무 넓은 경우, 이름과 설명의 키워드 규칙으로 나눈다.
// 공식 분류가 아니라 사이트가 만든 자동 분류이며 화면에도 그렇게 표시한다. 규칙은 위에서부터 처음 맞는 것을 쓴다.
const RULES: Record<string, [code: string, pattern: RegExp][]> = {
  'anatomy-and-development': [
    ['anat-insect', /insect|drosophil|hymenoptera|coleoptera|lepidoptera|collembola|mosquito|\btick\b|spider|arthropod|\bfly\b/i],
    ['anat-fish-amphibian', /zebrafish|medaka|teleost|xenopus|amphibian|\bfish\b/i],
    ['anat-mammal-human', /mouse|human|mammal|\brat\b/i],
    ['anat-plant-fungi', /plant|cereal|maize|fung/i],
    ['anat-invertebrate', /amphioxus|ctenophore|echinoderm|porifera|planaria|cephalopod|clytia|platynereis|elegans|dictyostelium|bilateria|plasmodium/i],
    ['anat-cell', /\bcell|subcellular|tissue/i],
  ],
  health: [
    ['health-mental', /mental|emotion/i],
    ['health-drug-vaccine', /drug|vaccine|adverse event|pddi/i],
    ['health-disease', /disease|alzheimer|epilepsy|hypertension|sickle|cardiovascular|malaria|influenza|coronavirus|infectious|symptom|patholog|\bpain\b|oral health|dysfunction/i],
    ['health-clinical', /clinical|medical|medicine|trial|trauma|obstetric|surveillance|epidemiolog|exposure|exercise|biomarker|measurement/i],
  ],
  'chemistry-and-biochemistry': [
    ['chem-protein-sequence', /protein|\brna\b|mirna|sequence|glycan|lipid|\bmhc\b|alignment|genetic interval|gene regulation/i],
    ['chem-chemical', /chemical|chebi|reaction|molecul|physico|toxic|pharmaco|drug|cross-link/i],
  ],
  phenotype: [
    ['pheno-plant-microbe', /plant|flora|yeast|ascomycete|microbial|prokaryot|pathogen|\bgall\b/i],
    ['pheno-animal', /mammal|human|zebrafish|xenopus|drosophila|elegans|vertebrate|planarian/i],
  ],
  organisms: [
    ['org-taxonomy', /taxonom|classification|\brank\b|strain|breed/i],
    ['org-population', /population|ancestry|cohort|gender|microbiome|collections/i],
  ],
  investigations: [
    ['inv-methods', /imaging|mass spectrometry|\bnmr\b|microarray|sequencing|sample processing|molecular interactions/i],
    ['inv-evidence-biobank', /evidence|consent|biobank|provenance/i],
  ],
};
const GENERAL: Record<string, string> = { 'anatomy-and-development': 'anat-general', health: 'health-general', 'chemistry-and-biochemistry': 'chem-general', phenotype: 'pheno-general', organisms: 'org-general', investigations: 'inv-general' };

export function areasOf(domain: string): string[] {
  return RULES[domain] ? [...RULES[domain].map((r) => r[0]), GENERAL[domain]] : [domain];
}
export function areaOf(r: { domain: string; name: string; description: string | null }): string {
  const rules = RULES[r.domain];
  if (!rules) return r.domain;
  const name = rules.find(([, re]) => re.test(r.name));
  if (name) return name[0];
  const desc = rules.find(([, re]) => re.test(r.description || ''));
  return desc ? desc[0] : GENERAL[r.domain];
}
export const isSplit = (domain: string) => domain in RULES;
