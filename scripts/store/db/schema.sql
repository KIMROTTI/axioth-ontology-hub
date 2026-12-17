DO $$ BEGIN IF to_regclass('hub.ontology') IS NOT NULL AND to_regclass('axioth_hub.ontology') IS NULL THEN RAISE EXCEPTION 'Run rename-hub.sql before loading existing installations'; END IF; END $$;
-- 수집한 용어 전체(온톨로지마다 클래스와 속성, 상위 관계). 읽기 전용 공개 데이터다.
-- 표는 axioth_hub 스키마에 둔다. Supabase의 Data API는 public만 내보내므로 여기 둔 표는 자동 API로 열리지 않는다.
-- 사이트는 읽기만 하는 hub_reader 역할로 접속한다(scripts/store/db.mjs 가 만든다). 넣기는 이 기계에서 postgres 역할로만 한다.
-- 색인은 데이터를 다 넣은 뒤 indexes.sql 로 만든다(넣는 중에 색인을 유지하면 훨씬 느리다).

create schema if not exists axioth_hub;
create extension if not exists pg_trgm with schema extensions;

create table if not exists axioth_hub.ontology (
  id integer primary key,
  slug text not null unique,
  classes integer not null,            -- 폐기하지 않은 자체 클래스
  properties integer not null,         -- 폐기하지 않은 자체 속성
  total integer not null,              -- 레지스트리가 알려 준 전체 클래스 수(원본을 통째로 읽었으면 classes와 같다)
  partial boolean not null,            -- total보다 적게 담겼다
  source text,                         -- 통째로 읽은 원본 파일 주소
  loaded_at timestamptz not null default now()
);
-- 넣은 내용의 지문(scripts/store/db.mjs 의 fingerprint). 정기 수집의 sync가 바뀐 온톨로지만 다시 넣는 데 쓴다.
alter table axioth_hub.ontology add column if not exists fingerprint text;
-- 뼈대: 큰 갈래와 크기, 깊이, 갈래 사이의 속성(scripts/store/outline.mjs). 상세 화면과 클래스 그래프가 읽는다.
alter table axioth_hub.ontology add column if not exists outline jsonb;

-- 용어 하나. 다른 온톨로지에서 가져와 상위로 쓴 용어(BFO 등)도 그 온톨로지 안에 한 줄로 둔다(flags의 1비트가 꺼져 있다).
create table if not exists axioth_hub.term (
  id bigint primary key,
  onto integer not null,
  iri text not null,
  label text,
  kind smallint not null,              -- 0 클래스, 1 속성
  flags smallint not null,             -- 1 자체 용어, 2 폐기
  kids integer not null default 0,     -- 같은 종류의 자체 자식 수
  top smallint not null default 0      -- 트리 맨 위: 1 살아 있는 맨 위, 2 상위가 없는 폐기 용어
);

-- 상위 관계(같은 온톨로지 안). parent는 바깥 용어일 수도 있다.
create table if not exists axioth_hub.edge (
  child bigint not null,
  parent bigint not null
);

-- 속성의 정의역(d)과 치역(r).
create table if not exists axioth_hub.prop_ref (
  term bigint not null,
  role char(1) not null,
  target text not null
);

alter table axioth_hub.ontology enable row level security;
alter table axioth_hub.term enable row level security;
alter table axioth_hub.edge enable row level security;
alter table axioth_hub.prop_ref enable row level security;
