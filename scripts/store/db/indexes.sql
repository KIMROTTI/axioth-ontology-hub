-- 데이터를 다 넣은 뒤에 만든다. 질의에 맞춘 색인만 둔다.
set maintenance_work_mem = '256MB';
alter table axioth_hub.term add constraint term_onto_fk foreign key (onto) references axioth_hub.ontology (id) on delete cascade not valid;
create unique index if not exists term_onto_iri on axioth_hub.term (onto, iri);                      -- 용어 찾기, 관계 API
create index if not exists term_top on axioth_hub.term (onto, kind, top) where top > 0;               -- 트리 맨 위
-- 이름의 부분 일치 검색 색인(pg_trgm GIN)은 두지 않는다. 1,250만 줄에 1.5GB 넘게 들어 디스크를 넘겼다. 화면은 트리를 한 층씩 나눠 보여 주고,
-- 찾기는 번호·주소(term_onto_iri)로 하고, 작은 온톨로지만 이름으로 찾는다(src/lib/termdb.ts).
alter table axioth_hub.edge add primary key (child, parent);                                          -- 상위 찾기
create index if not exists edge_parent on axioth_hub.edge (parent);                                   -- 자식 찾기(트리 한 층)
create index if not exists prop_ref_term on axioth_hub.prop_ref (term);
analyze axioth_hub.ontology; analyze axioth_hub.term; analyze axioth_hub.edge; analyze axioth_hub.prop_ref;
