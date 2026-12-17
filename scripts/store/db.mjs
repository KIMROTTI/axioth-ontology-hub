// 수집한 용어 전체를 Supabase(Postgres)에 넣는다. 이 기계에서만 돌린다(DATABASE_URL_DIRECT: postgres 역할, 세션 풀러).
//   node --max-old-space-size=16000 scripts/store/db.mjs load [slug ...]   표를 비우고 전부(또는 고른 것만 바꿔) 넣은 뒤 색인을 만든다
//   node --max-old-space-size=12000 scripts/store/db.mjs sync [--dry|--adopt|--force]
//                                                                         지난번에 넣은 것과 비교해 바뀐 온톨로지만 바꾸고, 없어진 것은 지운다(정기 수집이 돌린다)
//   node scripts/store/db.mjs reader                                       읽기 전용 역할(hub_reader)을 만들고 .env.local 의 DATABASE_URL 을 그것으로 바꾼다
//   node scripts/store/db.mjs stats                                        표 크기와 행 수
// 용어는 scripts/ingest/term-source.mjs 가 꺼내 준다(큰 파일 수집 결과가 있으면 그것, 없으면 기본 수집의 추출 결과). 라이선스가 막는 것은 넣지 않는다.
import { createHash, randomBytes } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { hubSchema } from '../../src/lib/hub-schema.mjs';
import postgres from 'postgres';
import { ontologies } from '../ingest/term-source.mjs';
import { outline, OUTLINE_VERSION } from './outline.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const cmd = process.argv[2];
const local = cmd === 'local-sample';
if (!local) process.loadEnvFile(path.join(ROOT, '.env.local'));
const database = local ? process.env.AXIOTH_SAMPLE_DB : process.env.DATABASE_URL_DIRECT;
if (!database || (local && !/^postgres:\/\/postgres:[a-f0-9]{64}@127\.0\.0\.1:15440\/axioth_(local|test_[a-f0-9]+)$/.test(database)))
  throw new Error('Missing or invalid database configuration');
const sql = postgres(database, { ssl: local ? false : 'require', max: 1, onnotice: () => {}, connection: { statement_timeout: 0, idle_in_transaction_session_timeout: 0 } });
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);


// COPY 텍스트 형식의 값. NULL은 \N, 역슬래시·탭·줄바꿈은 이스케이프한다.
const cell = (v) => (v == null ? '\\N' : String(v).replace(/\\/g, '\\\\').replace(/\t/g, '\\t').replace(/\n/g, '\\n').replace(/\r/g, '\\r'));
const row = (...vs) => vs.map(cell).join('\t') + '\n';
async function copy(table, columns, lines, db = sql) {
  const stream = await db.unsafe(`copy ${table} (${columns}) from stdin`).writable();
  const done = new Promise((resolve, reject) => { stream.on('finish', resolve); stream.on('error', reject); });
  let buf = '';
  for (const l of lines) {
    buf += l;
    if (buf.length > 1 << 20) { if (!stream.write(buf)) await new Promise((r) => stream.once('drain', r)); buf = ''; }
  }
  if (buf) stream.write(buf);
  stream.end();
  await done;
}

/** 온톨로지 하나에 넣을 내용의 지문. 같으면 다시 넣지 않는다(sync). */
function fingerprint(o) {
  const h = createHash('sha256');
  h.update(JSON.stringify([o.counts, o.source || null]));
  for (const list of [o.ex.classes || [], o.ex.properties || []]) { h.update('\u0000'); for (const t of list) h.update(JSON.stringify(t)); }
  return h.digest('hex').slice(0, 32);
}
const ONTO_COLS = 'id, slug, classes, properties, total, partial, source, fingerprint, outline';
const ontoRow = (o, id) => row(id, o.r.slug, o.counts.classes, o.counts.properties, o.counts.of, o.counts.partial, o.source || null, fingerprint(o), JSON.stringify(outline(o.ex)));
/** 온톨로지 하나의 행을 모두 지운다. */
async function deleteOntology(db, id) {
  await db`delete from ${schema}.prop_ref where term in (select id from ${schema}.term where onto = ${id})`;
  await db`delete from ${schema}.edge where child in (select id from ${schema}.term where onto = ${id})`;
  await db`delete from ${schema}.term where onto = ${id}`;
  await db`delete from ${schema}.ontology where id = ${id}`;
}
// sync가 확인 없이 바꾸는 크기의 상한. 넘으면 수집이 잘못됐을 수 있으니 멈추고 사람이 본다(--force로 넘긴다).
// 한 번에 수백만 줄을 지우고 넣으면 쓰기 기록(WAL)과 죽은 줄이 디스크(8GB)를 압박한다.
const SYNC_MAX_TERMS = 1_500_000, SYNC_MAX_GONE = 50;

const flags = (t) => (t.own === false ? 0 : 1) | (t.deprecated ? 2 : 0);
/** 온톨로지 하나를 행으로 바꾼다. 같은 IRI가 두 번 나오면 자체 용어 쪽을 남긴다. */
function rows(o, ontoId, nextId) {
  const byIri = new Map();
  for (const [k, list] of [[0, o.ex.classes || []], [1, o.ex.properties || []]]) for (const t of list) {
    const prev = byIri.get(t.iri);
    if (prev && (prev.own !== false || t.own === false)) continue;
    byIri.set(t.iri, { ...t, k });
  }
  let id = nextId;
  for (const t of byIri.values()) t.id = id++;
  const own = (t) => t && t.own !== false;
  const kids = new Map(), hasOwnParent = new Set();
  const edges = [];
  for (const t of byIri.values()) {
    const seen = new Set();
    for (const p of t.parents || []) {
      const pt = byIri.get(p);
      if (!pt || seen.has(pt.id) || pt.id === t.id) continue;
      seen.add(pt.id);
      edges.push(row(t.id, pt.id));
      if (own(t) && own(pt) && pt.k === t.k) { kids.set(pt.id, (kids.get(pt.id) || 0) + 1); hasOwnParent.add(t.id); }
    }
  }
  const terms = [], refs = [];
  for (const t of byIri.values()) {
    const top = own(t) && !hasOwnParent.has(t.id) ? (t.deprecated ? 2 : 1) : 0;
    terms.push(row(t.id, ontoId, t.iri, t.label || null, t.k, flags(t), kids.get(t.id) || 0, top));
    if (t.k === 1) { for (const d of t.domain || []) refs.push(row(t.id, 'd', d)); for (const r of t.range || []) refs.push(row(t.id, 'r', r)); }
  }
  return { terms, edges, refs, nextId: id };
}

const name = local ? 'axioth_hub' : await hubSchema(sql);
const schema = sql(name);
function ddl(file) {
  const source = readFileSync(path.join(ROOT, 'scripts/store/db', file), 'utf8');
  return name === 'hub' ? source.replaceAll(/\baxioth_hub\b/g, 'hub') : source;
}
const INDEXES = [`${name}.term_onto_iri`, `${name}.term_top`, `${name}.edge_parent`, `${name}.prop_ref_term`];
try {
  if (local) {
    const only = ['foaf', 'skos', 'org', 'prov-o', 'schema-org'];
    await sql.begin(async tx => {
      await tx.unsafe('CREATE SCHEMA IF NOT EXISTS extensions');
      await tx.unsafe(readFileSync(path.join(ROOT, 'scripts/store/db/schema.sql'), 'utf8'));
      await tx`CREATE TABLE IF NOT EXISTS axioth_hub.reuse (
        slug text PRIMARY KEY REFERENCES axioth_hub.ontology(slug) ON DELETE CASCADE,
        name text NOT NULL, source text NOT NULL, license text NOT NULL, sha text NOT NULL,
        terms jsonb NOT NULL)`;
      await tx`LOCK TABLE axioth_hub.ontology IN SHARE ROW EXCLUSIVE MODE`;
      let [{ oid, tid }] = await tx`SELECT coalesce(max(id),0)+1 AS oid,
        (SELECT coalesce(max(id),0)+1 FROM axioth_hub.term) AS tid FROM axioth_hub.ontology`;
      tid = Number(tid);
      let n = 0;
      for await (const o of ontologies({ only })) {
        const r = o.r;
        const [old] = await tx`SELECT id FROM axioth_hub.ontology WHERE slug=${r.slug}`;
        if (old) await deleteOntology(tx, old.id);
        if (o.skipped || !r.license?.label || !r.check?.sha256 || !r.homepage) continue;
        const id = old?.id ?? oid++;
        const batch = rows(o,id,tid);
        tid = batch.nextId;
        await copy('axioth_hub.ontology', ONTO_COLS, [ontoRow(o,id)], tx);
        await copy('axioth_hub.term', 'id, onto, iri, label, kind, flags, kids, top',batch.terms,tx);
        await copy('axioth_hub.edge','child, parent',batch.edges,tx);
        await copy('axioth_hub.prop_ref','term, role, target',batch.refs,tx);
        const terms = [...o.ex.classes.map(c=>({...c,kind:'class'})), ...o.ex.properties]
          .filter(t=>t.own!==false && !t.deprecated)
          .map(({iri,label,kind,parents,domain,range})=>({iri,label,kind,parents,domain,range}));
        await tx`INSERT INTO axioth_hub.reuse VALUES(${r.slug},${r.name},${r.homepage},${r.license.label},${r.check.sha256},${tx.json(terms)})`;
        log(r.slug, terms.length); n++;
      }
      if(n!==only.length) throw Error('Incomplete sample, rolling back');
      await tx`GRANT USAGE ON SCHEMA axioth_hub TO axioth_workspace_app`;
      await tx`GRANT SELECT ON axioth_hub.reuse TO axioth_workspace_app`;
    });
  } else if (cmd === 'load') {
    const only = process.argv.slice(3);
    await sql.unsafe(ddl('schema.sql'));
    // 전부 넣을 때는 색인을 내려 두고 넣는다(훨씬 빠르다). 일부만 바꿀 때는 색인을 그대로 두고 그 온톨로지의 행만 바꾼다
    // (색인을 모두 다시 만들면 쓰기 기록이 수 GB 늘어 디스크를 압박한다).
    if (!only.length) {
      for (const ix of INDEXES) await sql.unsafe(`drop index if exists ${ix}`);
      await sql.unsafe(`alter table ${name}.edge drop constraint if exists edge_pkey`);
      await sql.unsafe(`alter table ${name}.term drop constraint if exists term_onto_fk`);
    }
    let ontoId, nextId;
    const keepId = new Map();
    if (only.length) {
      const old = await sql`select id, slug from ${schema}.ontology where slug in ${sql(only)}`;
      // 다시 넣는 온톨로지는 번호를 그대로 둔다. 사이트가 번호를 잠시 기억하므로 바뀌면 옛 번호로 묻게 된다.
      for (const { id, slug } of old) keepId.set(slug, Number(id));
      for (const { id } of old) await deleteOntology(sql, id);
      [{ ontoId, nextId }] = await sql`select coalesce(max(o.id), 0) + 1 as "ontoId", (select coalesce(max(id), 0) + 1 from ${schema}.term) as "nextId" from ${schema}.ontology o`;
      ontoId = Number(ontoId); nextId = Number(nextId);
    } else {
      await sql`truncate ${schema}.prop_ref, ${schema}.edge, ${schema}.term, ${schema}.ontology`;
      ontoId = 1; nextId = 1;
    }
    let n = 0, terms = 0, edges = 0, skipped = 0;
    // 작은 온톨로지는 모아서 한 번에 보낸다(COPY 한 번에 수만 줄).
    let batch = { terms: [], edges: [], refs: [], onto: [] };
    const flush = async () => {
      if (!batch.onto.length) return;
      await copy(`${name}.ontology`, ONTO_COLS, batch.onto);
      await copy(`${name}.term`, 'id, onto, iri, label, kind, flags, kids, top', batch.terms);
      await copy(`${name}.edge`, 'child, parent', batch.edges);
      if (batch.refs.length) await copy(`${name}.prop_ref`, 'term, role, target', batch.refs);
      batch = { terms: [], edges: [], refs: [], onto: [] };
    };
    for await (const o of ontologies({ only: only.length ? only : undefined })) {
      if (o.skipped) { skipped++; continue; }
      const thisId = keepId.get(o.r.slug) ?? ontoId;
      const r = rows(o, thisId, nextId);
      batch.onto.push(ontoRow(o, thisId));
      // 큰 배열을 펼쳐 넣으면(push(...)) 호출 스택이 넘친다(NCBITaxon 300만 줄). 하나씩 넣는다.
      for (const x of r.terms) batch.terms.push(x);
      for (const x of r.edges) batch.edges.push(x);
      for (const x of r.refs) batch.refs.push(x);
      terms += r.terms.length; edges += r.edges.length; n++; if (!keepId.has(o.r.slug)) ontoId++; nextId = r.nextId;
      if (batch.terms.length > 200000) { await flush(); log(`${n} ontologies, ${terms.toLocaleString('en')} terms, ${edges.toLocaleString('en')} edges (last: ${o.r.slug})`); }
    }
    await flush();
    log(`loaded ${n} ontologies, ${terms.toLocaleString('en')} terms, ${edges.toLocaleString('en')} edges; ${skipped} skipped`);
    if (only.length) {
      for (const tb of ['ontology', 'term', 'edge', 'prop_ref']) await sql.unsafe(`analyze ${name}.${tb}`);
      log('statistics refreshed');
    } else {
      const t0 = Date.now();
      // 줄 끝 주석을 먼저 지우고 세미콜론으로 나눈다.
      for (const stmt of ddl('indexes.sql').replace(/--.*$/gm, '').split(';').map((s) => s.trim()).filter(Boolean)) {
        await sql.unsafe(stmt);
        log(`  ${stmt.slice(0, 70)}`);
      }
      log(`indexes built in ${Math.round((Date.now() - t0) / 1000)}s`);
    }
  } else if (cmd === 'sync') {
    // 지난번에 넣은 것과 지문을 비교해 바뀐 온톨로지만 바꾼다. 색인은 그대로 두고, 온톨로지마다 트랜잭션 하나로 바꾸므로
    // 사이트는 반쯤 바뀐 온톨로지를 보지 않는다. 번호는 그대로 둔다(사이트가 번호를 잠시 기억한다).
    //   --dry    무엇이 바뀌는지만 센다
    //   --adopt  데이터베이스에 이미 있는 온톨로지는 지금 수집 결과와 같다고 보고 지문만 적는다(지문 열을 처음 만든 뒤 한 번)
    //   --force  상한(SYNC_MAX_TERMS, SYNC_MAX_GONE)을 넘어도 한다
    const dry = process.argv.includes('--dry'), adopt = process.argv.includes('--adopt'), force = process.argv.includes('--force');
    await sql.unsafe(ddl('schema.sql'));
    const have = new Map((await sql`select id, slug, fingerprint, (outline->>'v')::int as ov from ${schema}.ontology`).map((r) => [r.slug, { id: Number(r.id), fp: r.fingerprint, ov: r.ov }]));
    // 1차: 지문만 계산한다(용어를 쥐고 있지 않는다). 내용은 그대로인데 뼈대가 없거나 계산 방식(OUTLINE_VERSION)이 바뀌었으면 뼈대만 다시 적는다.
    const seen = new Set(), changed = [];
    let changedTerms = 0, adopted = 0, skipped = 0, outlined = 0;
    for await (const o of ontologies()) {
      if (o.skipped) { skipped++; continue; }
      seen.add(o.r.slug);
      const h = have.get(o.r.slug);
      const fp = fingerprint(o);
      if (h && h.fp === fp) {
        if (h.ov !== OUTLINE_VERSION) { if (!dry) await sql`update ${schema}.ontology set outline = (${JSON.stringify(outline(o.ex))}::text)::jsonb where id = ${h.id}`; outlined++; }
        continue;
      }
      if (adopt && h) { if (!dry) await sql`update ${schema}.ontology set fingerprint = ${fp} where id = ${h.id}`; adopted++; continue; }
      changed.push(o.r.slug);
      changedTerms += (o.ex.classes?.length || 0) + (o.ex.properties?.length || 0);
    }
    const gone = [...have.keys()].filter((s) => !seen.has(s));
    log(`${seen.size} ontologies read (${skipped} skipped); changed or new: ${changed.length} (${changedTerms.toLocaleString('en')} terms); gone: ${gone.length}${outlined ? `; outlines refreshed: ${outlined}` : ''}${adopt ? `; fingerprints adopted: ${adopted}` : ''}`);
    if (changed.length) log(`  changed: ${changed.slice(0, 30).join(' ')}${changed.length > 30 ? ' …' : ''}`);
    if (gone.length) log(`  gone: ${gone.slice(0, 30).join(' ')}${gone.length > 30 ? ' …' : ''}`);
    if (!force && (changedTerms > SYNC_MAX_TERMS || gone.length > SYNC_MAX_GONE)) {
      throw new Error(`change too large for an unattended sync (limits: ${SYNC_MAX_TERMS.toLocaleString('en')} terms, ${SYNC_MAX_GONE} removals). Check the collection, then run sync --force or a full load.`);
    }
    if (dry || (!changed.length && !gone.length)) { log(dry ? 'dry run: nothing written' : 'up to date'); }
    else {
      for (const slug of gone) { await sql.begin((tx) => deleteOntology(tx, have.get(slug).id)); log(`  removed ${slug}`); }
      // 2차: 바뀐 것만 다시 읽어 바꾼다.
      for await (const o of ontologies({ only: changed })) {
        if (o.skipped) continue;
        const h = have.get(o.r.slug);
        const n = await sql.begin(async (tx) => {
          if (h) await deleteOntology(tx, h.id);
          const [{ onto, term }] = await tx`select (select coalesce(max(id), 0) + 1 from ${schema}.ontology) as onto, (select coalesce(max(id), 0) + 1 from ${schema}.term) as term`;
          const id = h?.id ?? Number(onto);
          const r = rows(o, id, Number(term));
          await copy(`${name}.ontology`, ONTO_COLS, [ontoRow(o, id)], tx);
          await copy(`${name}.term`, 'id, onto, iri, label, kind, flags, kids, top', r.terms, tx);
          await copy(`${name}.edge`, 'child, parent', r.edges, tx);
          if (r.refs.length) await copy(`${name}.prop_ref`, 'term, role, target', r.refs, tx);
          return r.terms.length;
        });
        log(`  ${h ? 'replaced' : 'added'} ${o.r.slug}: ${n.toLocaleString('en')} terms`);
      }
      for (const tb of ['ontology', 'term', 'edge', 'prop_ref']) await sql.unsafe(`analyze ${name}.${tb}`);
      log('sync done; statistics refreshed');
    }
  } else if (cmd === 'reader') {
    // 사이트용 읽기 전용 역할. 비밀번호는 새로 만들어 .env.local 에만 적고 출력하지 않는다.
    const pw = randomBytes(24).toString('base64url');
    const exists = (await sql`select 1 from pg_roles where rolname = 'hub_reader'`).length > 0;
    await sql.unsafe(`${exists ? 'alter' : 'create'} role hub_reader with login password '${pw}'`);
    await sql.unsafe(`grant usage on schema ${name} to hub_reader`);
    await sql.unsafe(`grant select on all tables in schema ${name} to hub_reader`);
    await sql.unsafe(`alter default privileges in schema ${name} grant select on tables to hub_reader`);
    for (const t of ['ontology', 'term', 'edge', 'prop_ref']) {
      await sql.unsafe(`drop policy if exists read_all on ${name}.${t}`);
      await sql.unsafe(`create policy read_all on ${name}.${t} for select to hub_reader using (true)`);
    }
    await sql.unsafe("alter role hub_reader set statement_timeout = '8s'");
    const env = path.join(ROOT, '.env.local');
    const direct = new URL(process.env.DATABASE_URL_DIRECT);
    const ref = direct.username.split('.')[1];
    const url = `postgresql://hub_reader.${ref}:${pw}@${direct.hostname}:6543/postgres`;
    const lines = readFileSync(env, 'utf8').split('\n').filter((l) => !/^DATABASE_URL=/.test(l));
    const at = lines.findIndex((l) => l.startsWith('DATABASE_URL_DIRECT='));
    lines.splice(at, 0, `DATABASE_URL=${url}`);
    writeFileSync(env, lines.join('\n'));
    log('hub_reader ready; DATABASE_URL in .env.local now uses it (transaction pooler, read only)');
  } else if (cmd === 'stats') {
    const rows2 = await sql`select relname, n_live_tup::bigint as rows, pg_size_pretty(pg_total_relation_size(relid)) as size from pg_stat_user_tables where schemaname = ${name} order by pg_total_relation_size(relid) desc`;
    for (const r of rows2) log(`${r.relname}: ${Number(r.rows).toLocaleString('en')} rows, ${r.size}`);
    const [d] = await sql`select pg_size_pretty(pg_database_size(current_database())) as db`;
    log(`database: ${d.db}`);
  } else {
    console.log('usage: node scripts/store/db.mjs load [slug ...] | sync [--dry|--adopt|--force] | reader | stats');
  }
} finally {
  await sql.end({ timeout: 5 });
}
