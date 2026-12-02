import type { Locale } from '@/lib/locales';

// 역량 질문 화면 위쪽의 예시. 목적 문장은 사람이 썼고, 질문과 근거 수치는 2026-12-02에 이 사이트의 /api/cq를
// Claude Haiku 5.5(기본 설정)로 실제로 불러 받은 결과에서 고른 것이다(예시마다 10개 중 검증 질문 4개, 유형이 겹치지 않게).
// 고친 글자는 없다. 카탈로그나 모델이 바뀌면 같은 목적으로도 결과가 달라진다.

export type SampleId = 'factory' | 'clinic' | 'research';
export type Sample = {
  title: string;
  purpose: string;
  read: number;
  total: number;
  sources: { slug: string; name: string }[];
  questions: { q: string; type: string; tier: 'common' | 'some' | 'none'; concepts: { label: string; count: number }[] }[];
};

export const SAMPLE_META = { date: '2026-12-02', model: 'Claude Haiku 5.5' };

export const SAMPLE_TEXT: Record<Locale, { title: string; note: string; purpose: string; read: string; shown: string; sources: string; use: string; concepts: string; countNote: string; tryTitle: string; starters: string }> = {
  en: { title: 'Examples with real results', note: 'Generated on {date} with {model}, exactly as returned; only some of the questions are shown. The same purpose gives somewhat different questions each time.', purpose: 'Purpose', read: 'Read {n} ontologies as evidence.', shown: 'Showing {n} of the {total} questions drafted.', sources: 'Closest matches:', use: 'Use this purpose', concepts: 'Concepts', countNote: '{label} {count}/{read}: {count} of the {read} ontologies read define this concept.', tryTitle: 'Try your own', starters: 'Start from an example:' },
  'zh-Hans': { title: '示例与实际结果', note: '于 {date} 用 {model} 生成，未作修改，只显示部分问题。同一目的每次生成的问题会略有不同。', purpose: '目的', read: '读取了 {n} 个本体作为依据。', shown: '下面是生成的 {total} 个问题中的 {n} 个。', sources: '最相关的有：', use: '使用这个目的', concepts: '依据概念', countNote: '{label} {count}/{read}：读取的 {read} 个本体中有 {count} 个定义了这个概念。', tryTitle: '自己试试', starters: '从示例开始：' },
  ja: { title: '例と実際の結果', note: '{date} に {model} で生成した結果をそのまま載せ、質問は一部だけ示します。同じ目的でも生成するたびに質問は少しずつ変わります。', purpose: '目的', read: '根拠として {n} 個のオントロジーを読みました。', shown: '作成した {total} 問のうち {n} 問を示します。', sources: '特に近いもの：', use: 'この目的を使う', concepts: '根拠の概念', countNote: '{label} {count}/{read}：読んだ {read} 個のオントロジーのうち {count} 個がこの概念を定義しています。', tryTitle: '自分で作ってみる', starters: '例から始める：' },
  ko: { title: '예시와 실제 결과', note: '{date}에 {model}로 실제로 만든 결과를 고치지 않고 싣고, 질문은 일부만 보여 줍니다. 같은 목적이라도 만들 때마다 질문은 조금씩 달라집니다.', purpose: '목적', read: '온톨로지 {n}개를 근거로 읽었습니다.', shown: '만든 질문 {total}개 중 {n}개를 보여 줍니다.', sources: '가장 가까운 것:', use: '이 목적 쓰기', concepts: '근거 개념', countNote: '{label} {count}/{read}: 읽은 온톨로지 {read}개 중 {count}개가 이 개념을 정의한다는 뜻입니다.', tryTitle: '직접 만들어 보기', starters: '예시로 시작:' },
};

export const SAMPLES: Record<SampleId, Record<Locale, Sample>> = {
 "clinic": {
  "en": {
   "title": "Clinic visits and prescriptions",
   "purpose": "An ontology for a local clinic that records patients' outpatient appointments, diagnoses and prescriptions, to find overlapping prescriptions of the same drug and patients who missed their appointments.",
   "read": 20,
   "total": 10,
   "sources": [
    {
     "slug": "sitbac",
     "name": "Situation-Based Access Control Ontology"
    },
    {
     "slug": "vodana-general",
     "name": "VODANATERMS"
    },
    {
     "slug": "pdro",
     "name": "The Prescription of Drugs Ontology"
    }
   ],
   "questions": [
    {
     "q": "Which patients have a prescription for a given drug that overlaps in time with another prescription for the same drug?",
     "type": "condition",
     "tier": "some",
     "concepts": [
      {
       "label": "Patient",
       "count": 6
      },
      {
       "label": "Medication",
       "count": 2
      },
      {
       "label": "AT_SAME_TIME_AS",
       "count": 1
      }
     ]
    },
    {
     "q": "Which appointments were marked as missed by each patient?",
     "type": "lookup",
     "tier": "common",
     "concepts": [
      {
       "label": "Patient",
       "count": 6
      },
      {
       "label": "Encounter",
       "count": 3
      }
     ]
    },
    {
     "q": "How many outpatient appointments did each patient miss in the last year?",
     "type": "count",
     "tier": "some",
     "concepts": [
      {
       "label": "Patient",
       "count": 6
      },
      {
       "label": "Encounter",
       "count": 3
      },
      {
       "label": "ambulatory visit",
       "count": 1
      }
     ]
    },
    {
     "q": "Is a given patient recorded as having missed any appointment?",
     "type": "existence",
     "tier": "common",
     "concepts": [
      {
       "label": "Patient",
       "count": 6
      },
      {
       "label": "Encounter",
       "count": 3
      }
     ]
    }
   ]
  },
  "zh-Hans": {
   "title": "诊所门诊与处方",
   "purpose": "用于社区诊所的本体：记录患者的门诊预约、诊断和处方历史，以找出同一药物的重复处方以及预约后未就诊的患者。",
   "read": 20,
   "total": 10,
   "sources": [
    {
     "slug": "sitbac",
     "name": "Situation-Based Access Control Ontology"
    },
    {
     "slug": "oco",
     "name": "Opencare"
    },
    {
     "slug": "umms",
     "name": "FirstOntologyForUMMS"
    }
   ],
   "questions": [
    {
     "q": "某位患者在指定时间段内有哪些门诊预约记录？",
     "type": "lookup",
     "tier": "common",
     "concepts": [
      {
       "label": "Patient",
       "count": 6
      },
      {
       "label": "Encounter",
       "count": 3
      }
     ]
    },
    {
     "q": "某次门诊预约关联了哪些诊断结果？",
     "type": "relation",
     "tier": "common",
     "concepts": [
      {
       "label": "Encounter",
       "count": 3
      },
      {
       "label": "diagnosis",
       "count": 5
      }
     ]
    },
    {
     "q": "某位患者的处方按开具时间先后顺序依次包含哪些药物？",
     "type": "temporal",
     "tier": "common",
     "concepts": [
      {
       "label": "Patient",
       "count": 6
      },
      {
       "label": "Medication",
       "count": 3
      },
      {
       "label": "diagnosis",
       "count": 5
      }
     ]
    },
    {
     "q": "两位患者在同一药物处方数量和未就诊预约次数上相差多少？",
     "type": "comparison",
     "tier": "common",
     "concepts": [
      {
       "label": "Patient",
       "count": 6
      },
      {
       "label": "Medication",
       "count": 3
      },
      {
       "label": "Encounter",
       "count": 3
      }
     ]
    }
   ]
  },
  "ja": {
   "title": "診療所の外来と処方",
   "purpose": "地域の診療所で患者の外来予約、診断、処方の履歴を記録し、同じ薬の重複処方や予約したのに来院しなかった患者を見つけるためのオントロジー。",
   "read": 20,
   "total": 10,
   "sources": [
    {
     "slug": "sitbac",
     "name": "Situation-Based Access Control Ontology"
    },
    {
     "slug": "oco",
     "name": "Opencare"
    },
    {
     "slug": "umms",
     "name": "FirstOntologyForUMMS"
    }
   ],
   "questions": [
    {
     "q": "患者は誰か、その患者が受けた外来予約の日時はいつか。",
     "type": "lookup",
     "tier": "common",
     "concepts": [
      {
       "label": "Patient",
       "count": 6
      },
      {
       "label": "Encounter",
       "count": 3
      }
     ]
    },
    {
     "q": "予約が確定しているにもかかわらず来院記録がない患者は誰か。",
     "type": "condition",
     "tier": "common",
     "concepts": [
      {
       "label": "Patient",
       "count": 6
      },
      {
       "label": "Encounter",
       "count": 3
      }
     ]
    },
    {
     "q": "ある患者が来院しなかった予約は、その後に別の予約を取っているか。",
     "type": "existence",
     "tier": "common",
     "concepts": [
      {
       "label": "Patient",
       "count": 6
      },
      {
       "label": "Encounter",
       "count": 3
      }
     ]
    },
    {
     "q": "今月、無断欠席として記録された予約は何件あるか。",
     "type": "count",
     "tier": "common",
     "concepts": [
      {
       "label": "Encounter",
       "count": 3
      }
     ]
    }
   ]
  },
  "ko": {
   "title": "의원 진료와 처방",
   "purpose": "동네 의원에서 환자의 외래 진료 예약, 진단, 처방 이력을 기록해, 같은 약이 겹쳐 처방되거나 예약하고 오지 않은 환자를 찾기 위한 온톨로지.",
   "read": 20,
   "total": 10,
   "sources": [
    {
     "slug": "oco",
     "name": "Opencare"
    },
    {
     "slug": "sitbac",
     "name": "Situation-Based Access Control Ontology"
    },
    {
     "slug": "umms",
     "name": "FirstOntologyForUMMS"
    }
   ],
   "questions": [
    {
     "q": "어떤 진단이 특정 진료 기록에 연결되어 있는가?",
     "type": "relation",
     "tier": "common",
     "concepts": [
      {
       "label": "Diagnosis",
       "count": 4
      },
      {
       "label": "Encounter",
       "count": 3
      }
     ]
    },
    {
     "q": "같은 기간 안에 동일한 성분의 약이 두 개 이상의 처방전에 중복으로 포함된 환자는 누구인가?",
     "type": "condition",
     "tier": "some",
     "concepts": [
      {
       "label": "Patient",
       "count": 4
      },
      {
       "label": "Medication",
       "count": 2
      },
      {
       "label": "active ingredient name",
       "count": 1
      }
     ]
    },
    {
     "q": "예약일이 지났는데 진료 기록이 없는 예약을 가진 환자는 몇 명인가?",
     "type": "count",
     "tier": "some",
     "concepts": [
      {
       "label": "Patient",
       "count": 4
      },
      {
       "label": "Encounter",
       "count": 3
      },
      {
       "label": "ambulatory visit",
       "count": 1
      }
     ]
    },
    {
     "q": "특정 진단을 받은 환자들에게 처방된 약물들은 어떤 약물 분류에 속하는가?",
     "type": "classification",
     "tier": "some",
     "concepts": [
      {
       "label": "Diagnosis",
       "count": 4
      },
      {
       "label": "Patient",
       "count": 4
      },
      {
       "label": "Medication",
       "count": 2
      },
      {
       "label": "Anatomical Therapeutic Chemical code",
       "count": 1
      }
     ]
    }
   ]
  }
 },
 "research": {
  "en": {
   "title": "Tracing research data",
   "purpose": "An ontology for a university lab that records how research projects, researchers, experimental datasets and papers relate, to trace which datasets and projects each paper came from.",
   "read": 20,
   "total": 10,
   "sources": [
    {
     "slug": "earth",
     "name": "The Linked Earth Ontology"
    },
    {
     "slug": "irao",
     "name": "Informatics Research Artifacts Ontology"
    },
    {
     "slug": "lsc",
     "name": "Linked Science Core Vocabulary"
    }
   ],
   "questions": [
    {
     "q": "Which datasets were used to produce a given paper?",
     "type": "lookup",
     "tier": "common",
     "concepts": [
      {
       "label": "Publication",
       "count": 6
      },
      {
       "label": "Dataset",
       "count": 5
      }
     ]
    },
    {
     "q": "How many datasets does each paper in the lab's records draw on?",
     "type": "count",
     "tier": "common",
     "concepts": [
      {
       "label": "Publication",
       "count": 6
      },
      {
       "label": "Dataset",
       "count": 5
      }
     ]
    },
    {
     "q": "Is a given dataset used by any paper in the lab's records?",
     "type": "existence",
     "tier": "common",
     "concepts": [
      {
       "label": "Dataset",
       "count": 5
      },
      {
       "label": "Publication",
       "count": 6
      }
     ]
    },
    {
     "q": "Which researchers worked on more than one research project that contributed datasets to the same paper?",
     "type": "comparison",
     "tier": "some",
     "concepts": [
      {
       "label": "Researcher",
       "count": 5
      },
      {
       "label": "Publication",
       "count": 6
      },
      {
       "label": "Dataset",
       "count": 5
      },
      {
       "label": "Research project",
       "count": 2
      }
     ]
    }
   ]
  },
  "zh-Hans": {
   "title": "科研数据溯源",
   "purpose": "用于大学实验室的本体：记录研究项目、参与研究人员、实验数据集和论文之间的关系，以追踪每篇论文来自哪些数据集和项目。",
   "read": 20,
   "total": 10,
   "sources": [
    {
     "slug": "earth",
     "name": "The Linked Earth Ontology"
    },
    {
     "slug": "irao",
     "name": "Informatics Research Artifacts Ontology"
    },
    {
     "slug": "prima",
     "name": "Provenance Information for Materials Science Ontology"
    }
   ],
   "questions": [
    {
     "q": "某篇论文使用了哪些实验数据集？",
     "type": "lookup",
     "tier": "common",
     "concepts": [
      {
       "label": "Publication",
       "count": 6
      },
      {
       "label": "Dataset",
       "count": 3
      }
     ]
    },
    {
     "q": "哪些论文同时使用了两个或以上研究项目产生的数据集？",
     "type": "condition",
     "tier": "common",
     "concepts": [
      {
       "label": "Publication",
       "count": 6
      },
      {
       "label": "Dataset",
       "count": 3
      },
      {
       "label": "Project",
       "count": 7
      }
     ]
    },
    {
     "q": "共有多少篇论文追溯到某个特定研究项目的实验数据？",
     "type": "count",
     "tier": "common",
     "concepts": [
      {
       "label": "Publication",
       "count": 6
      },
      {
       "label": "Project",
       "count": 7
      },
      {
       "label": "Dataset",
       "count": 3
      }
     ]
    },
    {
     "q": "参与同一研究项目的研究人员中，哪些人在该项目相关的论文中担任第一作者？",
     "type": "comparison",
     "tier": "common",
     "concepts": [
      {
       "label": "Researcher",
       "count": 4
      },
      {
       "label": "Project",
       "count": 7
      },
      {
       "label": "Publication",
       "count": 6
      }
     ]
    }
   ]
  },
  "ja": {
   "title": "研究データの追跡",
   "purpose": "大学の研究室で研究課題、参加研究者、実験データセット、論文の関係を記録し、どの論文がどのデータセットと課題から生まれたかを追跡するためのオントロジー。",
   "read": 20,
   "total": 10,
   "sources": [
    {
     "slug": "earth",
     "name": "The Linked Earth Ontology"
    },
    {
     "slug": "irao",
     "name": "Informatics Research Artifacts Ontology"
    },
    {
     "slug": "proj",
     "name": "A Project ontology"
    }
   ],
   "questions": [
    {
     "q": "ある論文の執筆に使われた実験データセットは何ですか？",
     "type": "relation",
     "tier": "common",
     "concepts": [
      {
       "label": "Dataset",
       "count": 3
      },
      {
       "label": "Publication",
       "count": 6
      }
     ]
    },
    {
     "q": "研究課題とデータセットを両方使って発表された論文はどれですか？",
     "type": "condition",
     "tier": "common",
     "concepts": [
      {
       "label": "Project",
       "count": 6
      },
      {
       "label": "Dataset",
       "count": 3
      },
      {
       "label": "Publication",
       "count": 6
      }
     ]
    },
    {
     "q": "ある論文は既存の研究課題とデータセットのどちらから生まれたものですか？",
     "type": "classification",
     "tier": "common",
     "concepts": [
      {
       "label": "Publication",
       "count": 6
      },
      {
       "label": "Project",
       "count": 6
      },
      {
       "label": "Dataset",
       "count": 3
      }
     ]
    },
    {
     "q": "研究課題ごとに論文数と使用データセット数を比べると、どの課題の成果が最も多いですか？",
     "type": "comparison",
     "tier": "common",
     "concepts": [
      {
       "label": "Project",
       "count": 6
      },
      {
       "label": "Publication",
       "count": 6
      },
      {
       "label": "Dataset",
       "count": 3
      }
     ]
    }
   ]
  },
  "ko": {
   "title": "연구 데이터 추적",
   "purpose": "대학 연구실에서 연구 과제, 참여 연구자, 실험 데이터셋, 논문의 관계를 기록해, 어떤 논문이 어느 데이터셋과 과제에서 나왔는지 추적하기 위한 온톨로지.",
   "read": 20,
   "total": 10,
   "sources": [
    {
     "slug": "earth",
     "name": "The Linked Earth Ontology"
    },
    {
     "slug": "irao",
     "name": "Informatics Research Artifacts Ontology"
    },
    {
     "slug": "vivo",
     "name": "VIVO Core Ontology"
    }
   ],
   "questions": [
    {
     "q": "특정 논문이 사용한 실험 데이터셋은 무엇인가?",
     "type": "lookup",
     "tier": "common",
     "concepts": [
      {
       "label": "Publication",
       "count": 7
      },
      {
       "label": "Dataset",
       "count": 3
      }
     ]
    },
    {
     "q": "특정 논문이 공개된 날짜 이후에 생성된 데이터셋을 사용했는가?",
     "type": "temporal",
     "tier": "common",
     "concepts": [
      {
       "label": "Publication",
       "count": 7
      },
      {
       "label": "Dataset",
       "count": 3
      }
     ]
    },
    {
     "q": "두 연구 과제 중 어느 쪽이 더 많은 데이터셋을 산출했는가?",
     "type": "comparison",
     "tier": "common",
     "concepts": [
      {
       "label": "Project",
       "count": 7
      },
      {
       "label": "Dataset",
       "count": 3
      }
     ]
    },
    {
     "q": "어떤 논문이 연구 과제나 데이터셋 정보 없이 기록되어 있는지 확인할 수 있는가?",
     "type": "existence",
     "tier": "common",
     "concepts": [
      {
       "label": "Publication",
       "count": 7
      },
      {
       "label": "Project",
       "count": 7
      },
      {
       "label": "Dataset",
       "count": 3
      }
     ]
    }
   ]
  }
 },
 "factory": {
  "en": {
   "title": "Factory maintenance",
   "purpose": "An ontology for a small factory that records failures and maintenance work for each machine, together with failure causes and spare-part stock, to find machines where the same failure keeps coming back.",
   "read": 20,
   "total": 10,
   "sources": [
    {
     "slug": "ishi",
     "name": "Ishikawa diagram ontology"
    },
    {
     "slug": "iirds-mch",
     "name": "International Standard for Intelligent Information Request and Delivery Machinery Ontology"
    },
    {
     "slug": "sdm",
     "name": "SPARQL endpoint metadata"
    }
   ],
   "questions": [
    {
     "q": "Which failure cause is linked to each failure event?",
     "type": "relation",
     "tier": "some",
     "concepts": [
      {
       "label": "Cause",
       "count": 1
      },
      {
       "label": "Effect",
       "count": 1
      },
      {
       "label": "cause",
       "count": 1
      },
      {
       "label": "caused",
       "count": 1
      }
     ]
    },
    {
     "q": "Which machines have had the same failure cause recorded more than three times?",
     "type": "condition",
     "tier": "some",
     "concepts": [
      {
       "label": "Asset",
       "count": 2
      },
      {
       "label": "Cause",
       "count": 1
      },
      {
       "label": "Effect",
       "count": 1
      },
      {
       "label": "caused",
       "count": 1
      }
     ]
    },
    {
     "q": "Which failure events on a machine occurred within 30 days of a previous failure event with the same cause?",
     "type": "temporal",
     "tier": "some",
     "concepts": [
      {
       "label": "Asset",
       "count": 2
      },
      {
       "label": "Cause",
       "count": 1
      },
      {
       "label": "Effect",
       "count": 1
      }
     ]
    },
    {
     "q": "Which machine type has the highest number of repeated failures with the same cause?",
     "type": "comparison",
     "tier": "some",
     "concepts": [
      {
       "label": "Asset",
       "count": 2
      },
      {
       "label": "Cause",
       "count": 1
      },
      {
       "label": "Effect",
       "count": 1
      }
     ]
    }
   ]
  },
  "zh-Hans": {
   "title": "工厂设备维护",
   "purpose": "用于中小型制造工厂的本体：按设备记录故障和维护作业的历史，同时管理故障原因和备件库存，以找出反复发生同一故障的设备。",
   "read": 20,
   "total": 10,
   "sources": [
    {
     "slug": "iirds-mch",
     "name": "International Standard for Intelligent Information Request and Delivery Machinery Ontology"
    },
    {
     "slug": "msm",
     "name": "Minimal Service Model"
    },
    {
     "slug": "worldavatar-assetmanagement",
     "name": "WorldAvatar asset management ontology"
    }
   ],
   "questions": [
    {
     "q": "哪些设备在过去一年内记录过故障？",
     "type": "lookup",
     "tier": "some",
     "concepts": [
      {
       "label": "Asset",
       "count": 2
      },
      {
       "label": "Failure",
       "count": 2
      }
     ]
    },
    {
     "q": "某台设备的每次故障分别由哪些维护作业处理？",
     "type": "relation",
     "tier": "some",
     "concepts": [
      {
       "label": "Asset",
       "count": 2
      },
      {
       "label": "Failure",
       "count": 2
      },
      {
       "label": "a repair task",
       "count": 1
      }
     ]
    },
    {
     "q": "某个故障原因关联了多少次维护作业？",
     "type": "count",
     "tier": "some",
     "concepts": [
      {
       "label": "Failure",
       "count": 2
      },
      {
       "label": "a repair task",
       "count": 1
      }
     ]
    },
    {
     "q": "哪些备件被用于处理重复故障的设备，且库存低于安全库存？",
     "type": "condition",
     "tier": "some",
     "concepts": [
      {
       "label": "Asset",
       "count": 2
      },
      {
       "label": "Failure",
       "count": 2
      },
      {
       "label": "Item",
       "count": 2
      },
      {
       "label": "a repair task",
       "count": 1
      }
     ]
    }
   ]
  },
  "ja": {
   "title": "工場の設備保全",
   "purpose": "中小製造工場で設備ごとの故障と保全作業の履歴を記録し、故障原因と交換部品の在庫もあわせて管理して、同じ故障を繰り返す設備を見つけるためのオントロジー。",
   "read": 20,
   "total": 10,
   "sources": [
    {
     "slug": "iirds-mch",
     "name": "International Standard for Intelligent Information Request and Delivery Machinery Ontology"
    },
    {
     "slug": "scsn-order",
     "name": "Smart Connected Supplier Network (SCSN) ORDER ontology"
    },
    {
     "slug": "worldavatar-agent",
     "name": "WorldAvatar agent ontology"
    }
   ],
   "questions": [
    {
     "q": "どの保全作業でどの交換部品が使用されたかを関連付けて示せるか？",
     "type": "relation",
     "tier": "some",
     "concepts": [
      {
       "label": "Item",
       "count": 2
      },
      {
       "label": "an installment task",
       "count": 1
      },
      {
       "label": "a repair task",
       "count": 1
      }
     ]
    },
    {
     "q": "ある交換部品の現在の在庫数は、その部品を必要とする設備の保全作業の予定と照らして不足しているか？",
     "type": "condition",
     "tier": "some",
     "concepts": [
      {
       "label": "Item",
       "count": 2
      },
      {
       "label": "a repair task",
       "count": 1
      }
     ]
    },
    {
     "q": "故障が発生してから対応する保全作業が完了するまでの時間が最も長い設備はどれか？",
     "type": "comparison",
     "tier": "some",
     "concepts": [
      {
       "label": "Failure",
       "count": 2
      },
      {
       "label": "a repair task",
       "count": 1
      }
     ]
    },
    {
     "q": "故障の発生後に行われた保全作業を時系列順に並べたとき、同一設備で同じ部品が繰り返し交換されている順序はどうなっているか？",
     "type": "temporal",
     "tier": "some",
     "concepts": [
      {
       "label": "Failure",
       "count": 2
      },
      {
       "label": "a repair task",
       "count": 1
      },
      {
       "label": "an installment task",
       "count": 1
      }
     ]
    }
   ]
  },
  "ko": {
   "title": "공장 설비 보전",
   "purpose": "중소 제조공장에서 설비마다 고장과 보전 작업 이력을 기록하고, 고장 원인과 교체 부품 재고를 함께 관리해 같은 고장이 반복되는 설비를 찾아내기 위한 온톨로지.",
   "read": 18,
   "total": 10,
   "sources": [
    {
     "slug": "opti",
     "name": "Offshore Wind Power Platform Ontology for OPTiMAR"
    },
    {
     "slug": "iirds-mch",
     "name": "International Standard for Intelligent Information Request and Delivery Machinery Ontology"
    },
    {
     "slug": "worldavatar-agent",
     "name": "WorldAvatar agent ontology"
    }
   ],
   "questions": [
    {
     "q": "동일한 고장 원인이 두 번 이상 기록된 설비는 어디인가?",
     "type": "condition",
     "tier": "some",
     "concepts": [
      {
       "label": "Failure",
       "count": 2
      },
      {
       "label": "Caused by",
       "count": 1
      }
     ]
    },
    {
     "q": "특정 설비에 대해 수행된 보전 작업은 어떤 작업 유형이며 누가 수행했는가?",
     "type": "relation",
     "tier": "some",
     "concepts": [
      {
       "label": "Operation",
       "count": 2
      },
      {
       "label": "Actor",
       "count": 1
      },
      {
       "label": "carried out by (0..1)",
       "count": 1
      }
     ]
    },
    {
     "q": "고장 발생 후 해당 설비에 대해 가장 최근에 수행된 보전 작업은 무엇인가?",
     "type": "temporal",
     "tier": "some",
     "concepts": [
      {
       "label": "Failure",
       "count": 2
      },
      {
       "label": "Operation",
       "count": 2
      }
     ]
    },
    {
     "q": "특정 설비에서 같은 부품이 반복해서 교체된 적이 있는가?",
     "type": "existence",
     "tier": "some",
     "concepts": [
      {
       "label": "Component",
       "count": 1
      },
      {
       "label": "Item",
       "count": 2
      },
      {
       "label": "Operation",
       "count": 2
      }
     ]
    }
   ]
  }
 }
};
