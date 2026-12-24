# Axioth Ontology Hub

English | [한국어](README.ko.md)

A website for finding public ontologies, seeing how they connect, reading what they mean, and learning the concepts behind them.

It collects ontologies and vocabularies from public registries, links them to their papers, standards and repositories, draws their classes and relations, and lets you hold your own ontology up against the catalogue.

![Home page with the live ontology map](docs/images/home.png)

## What you can do with it

- **Browse a catalogue** of about 2,630 ontologies and vocabularies, with search and filters by field, source, licence statement, parsing status and whether it changed in the last year. Each page says when the ontology's repository or definition file last changed.
- **Find a term across all ontologies.** Type a concept name such as `Patient` or `hasPart` and see every ontology that defines it, with definitions and parent classes side by side, most reused first (about 1.1 million names, synonyms included, from 2,389 parsed ontologies).
- **Start from a field's kit.** For each field, the ontologies its ontologies import or reuse far more often than the rest of the catalogue (for health: OGMS, BFO, OBI, RO; for sensors and buildings: SAREF, SOSA, Time), with the metadata vocabularies every field uses listed separately.
- **See connections with evidence.** About 21,000 relations (imports, dependencies, term reuse) are taken from definition files and registries, and each one shows where it comes from. A third of the catalogue (about 950 entries) is linked to its source repository, and about 300 entries to 508 papers and standards, nearly all with authors, year and venue.
- **Read an ontology at a glance.** For about 2,320 ontologies whose definition file could be parsed, a page shows central classes, example statements, a class hierarchy tree and an interactive class graph that can be saved as SVG or PNG. Every ontology page also shows reuse readiness signals (licence, persistent namespace, version IRI, readable file, share of terms with labels and definitions, repository) and offers starter code to copy (an import in Turtle, a SPARQL query, Python rdflib loading code and a README badge served at `/badge/<slug>.svg`). Relations between classes are read from property domains and ranges and from OWL class restrictions.
- **Explore the map.** Every ontology is a dot, grouped into 53 fields. Select a field to list its ontologies and keywords.
- **Analyse your own ontology.** Paste a Turtle file (or the address of a public one) and get the same reading, tree and graph, plus which catalogue ontologies it already reuses and whether every term it borrows from them actually exists (a misspelt `foaf:Name`, an invented `prov:Actvity` or a deprecated term is flagged, with the closest real name). A quality check lists common pitfalls in the file: missing labels, definitions, domains or ranges, undeclared terms in your own namespace, isolated classes, cycles in the hierarchy, naming conventions and header fields. Find alignment candidates (terms in hub ontologies with the same name as yours, with their definitions), choose a SKOS mapping relation for the real matches and export them as SSSOM. Download a self-contained documentation page (every class and property with definition, hierarchy, domain and range, and an anchor per term). Share an analysis with a link: a file loaded from an address is shared by that address, and a pasted file travels inside the link after `#`, so nothing is stored on the server. Query it with triple patterns or full SPARQL 1.1, or convert it between Turtle, N-Triples, TriG and N-Quads. Parsing happens in the browser with [N3.js](https://github.com/rdfjs/N3.js), and SPARQL runs in the browser with [Oxigraph](https://github.com/oxigraph/oxigraph).
- **Draft competency questions without an expert.** Describe what the ontology is for; the hub drafts candidate questions with a language model, shows how many related ontologies define the concepts each one relies on, separates scoping from validating questions, and adds design decision questions whose answers become axioms. Paste your ontology with example data to run the validating questions as SPARQL tests and check the data against SHACL shapes made from your answers. Export a review sheet for an expert, a Turtle skeleton, SHACL shapes, SPARQL tests, a GitHub Actions workflow that runs those tests on every commit, or a record for a methods section.
- **Turn a database into an ontology.** Paste a SQL schema (CREATE TABLE with foreign keys, optionally COMMENT ON and a few INSERT rows) at `/make/from-data`. Tables become classes, columns properties, foreign keys relations, pure link tables relations between two classes and link tables with their own columns classes of their own. You get a Turtle draft, a W3C R2RML mapping with IRIs built from primary keys, the sample rows as RDF, and tests run in the browser that count instances, follow each relation and catch foreign keys that point to nothing. Modelling suggestions point out code lists (turned into SKOS concept schemes, from ENUM, CHECK IN or few distinct sample values), identifiers (`owl:hasKey`), units read from column names (QUDT), events, relations that change over time, roles and self-references, each linked to its design pattern; the applicable ones change the ontology, mapping and tests in one click. Reuse candidates come from the hub's term index, and an optional AI pass polishes names, labels and definitions from the schema alone; sample rows never leave the browser.
- **Search by description.** Type a sentence instead of a name and the list adds ontologies whose descriptions are close.
- **See what others built.** Fourteen public cases (Schema.org in web search, Wikidata, Gene Ontology, CELLxGENE, Europeana, the BBC and more) with what was built and why it mattered, plus uses reported to the OBO registry.
- **Start with why.** A page answers the usual objections (why not just join tables, why not a vector database or a bigger model) with figures, a benchmark and its caveats, and says when an ontology is not needed. An about page says what the site does, where its data comes from and what it does not do.
- **Model with patterns.** Six design patterns (n-ary relations, relations that change over time, roles, part-whole, quantities with units, code lists) with Turtle you can open in the analyser (`/make/check`), the questions each answers and the mistakes it avoids, plus a guide to persistent, versioned IRIs.
- **Learn the concepts** in a 24-lesson course in five parts (foundations, representing data, querying, design and quality, putting it to use) with a code-along panel, suggested starting routes for different readers, an 85-term glossary, and 40 papers, books and specifications for further reading.

The interface is available in English, Korean, Japanese and Simplified Chinese.

| Map grouped by field | An ontology page |
| --- | --- |
| ![Map of ontologies grouped by field](docs/images/map.png) | ![Ontology page for PROV-O](docs/images/detail.png) |

![The analyser, querying PROV-O with a triple pattern](docs/images/lab.png)

Figures are as of the collection run on 2026-12-09 and change with every run.

Start with [public tools](https://www.axioth.com/en/make) without signing in. In the end-to-end flow, choose **Continue in Workspace**, then **Import draft** in the new tab. [Tool inventory](docs/adr/0022-public-tools.md)

### Recover a local draft

Open [your project](https://www.axioth.com/en/make/flow) or [your questions](https://www.axioth.com/en/make/questions) on the same Hub origin and browser profile where you worked. Download the project JSON or `questions.json` there. Signing in to Workspace does not transfer browser data. The [route inventory](docs/adr/0021-workspace-login.md) lists the other tools and aliases.

## Getting started

Requirements: Node.js 20.9 or later (developed on Node 24).

```bash
git clone https://github.com/KIMROTTI/axioth-ontology-hub.git
cd axioth-ontology-hub
pnpm install --frozen-lockfile
pnpm run ingest     # collect the catalogue into data/ (25–35 minutes the first time, needs network access)
pnpm run dev        # http://localhost:3000
```

The collected data is not part of the repository, so `pnpm run ingest` must run once before the site has anything to show. With access to the project's Blob store, `pnpm run data:pull` downloads the last collection instead. For a production build use `pnpm run build && npm start`.

### Collecting data

`pnpm run ingest` downloads registry metadata and definition files, parses them, derives relations, computes similarity, and writes JSON into `data/`. Each step can be skipped:

| Flag | Effect |
| --- | --- |
| `--skip-obo-files` | Do not download and parse OBO definition files |
| `--skip-lov` | Skip Linked Open Vocabularies entirely |
| `--skip-lov-files` | Keep LOV metadata but do not parse the archived files |
| `--skip-bioregistry` | Skip Bioregistry entirely |
| `--skip-bioregistry-files` | Keep Bioregistry metadata but do not parse definition files |
| `--skip-tib`, `--skip-tib-files` | Skip TIB Terminology Service, or only its definition files |
| `--skip-aberowl`, `--skip-aberowl-files` | Skip AberOWL, or only its mirrored files |
| `--skip-github` | Do not ask the GitHub API about repositories |

Example for a quick first run with metadata only:

```bash
pnpm run ingest --skip-obo-files --skip-lov-files --skip-bioregistry-files --skip-tib-files --skip-aberowl-files
```

The collector only fetches over HTTP(S), refuses internal addresses, limits redirects, and stops at 12 MB per file. It never executes anything it downloads.

### Competency questions

The page at `/make/questions` helps when there is no domain expert to ask what an ontology must answer. It opens with three worked examples (a clinic, a research group, a factory) showing real output, kept as generated in `content/cq-samples.ts`; one click puts an example's purpose into the form. Write a few sentences about what the ontology is for and press one button:

1. A small model turns the purpose into English search terms, and the hub finds related ontologies across the whole catalogue (any language works for the purpose).
2. A language model writes candidate questions from the purpose alone.
3. A second call links each question to the concepts those ontologies define, and labels it as a scoping or a validating question and, for validating ones, whether it is checked against instance data, the schema or an axiom. The hub then counts how many of the chosen ontologies define each concept, ignoring names that are common across the whole catalogue, and shows standards and the most reused ontology behind it.

**Expert panel** (optional). Instead of step 2, a language model suggests two to five experts with different points of view for the purpose, for example the people who record the data, decide with it, maintain the systems and audit them. You can edit their roles and concerns. Each expert then writes questions separately, without seeing the others, and one more call simulates the panel's review: it merges drafts that ask the same thing, fills gaps, and notes who raised, supported or objected to each question. Points the panel does not agree on (scope, the meaning of a term, a modelling choice) are listed as open issues to settle with a real expert, and go into the review sheet. The experts are points of view a model plays, not people, and the page says so. A panel run takes about a minute and counts as two drafts; the code is in `src/lib/cqpanel.ts`.

From the concepts of the questions you keep, the page also generates design decision questions from templates, without a model: the upper category of each class (BFO continuant or occurrent), whether it is rigid, whether two classes can overlap, and for each property whether it points to a thing or a value, its domain and range, symmetry, transitivity, functionality and arity. Each answer becomes an axiom. The question types follow Keet and Khan, [Discerning and Characterising Types of Competency Questions for Ontologies](https://arxiv.org/abs/2412.13688).

You can change which ontologies are used, edit or drop questions, set priorities, and draft more without repeats. A table ranks the evidence ontologies by how many kept questions each covers fully or partly, and suggests the smallest combination that covers the most concepts.

To check a draft, paste your ontology with some example data in Turtle. The page shows which concepts of each question the draft already names, and then:

- **SPARQL tests.** The validating questions are turned into SELECT or ASK queries by the model, using the classes and properties of your draft (or the names of the Turtle skeleton when there is no draft). Only the questions and those names are sent. The queries run in your browser with Oxigraph; a test passes when the data gives an answer. Questions the vocabulary cannot express get no query and a note saying what is missing. Queries can be edited and run again.
- **SHACL.** Design answers that SHACL Core can express (domain and range, at most one value, thing or value, no overlap) become shapes, using your draft's IRIs where names match. The data is validated in the browser with [rdf-validate-shacl](https://github.com/zazuko/rdf-validate-shacl), and the page says how many shapes found anything to check, so a pass is not hollow.

Exports: a printable review sheet for an expert, Markdown, CSV, a Turtle skeleton with the axioms and same-named terms from existing ontologies as reuse candidates, SHACL shapes, SPARQL tests, a GitHub Actions workflow that runs the tests with rdflib on every commit and fails when a question stops getting an answer, and a JSON record of the models, prompt version, ontologies, tests and every edit, for a methods section. Work is kept in the browser only.

`scripts/eval/cq.mjs` measures how many questions of a published set (234 questions for five ontologies, [Wiśniewski et al.](https://github.com/CQ2SPARQLOWL/Dataset)) the drafts reproduce. Giving the model the concept list to build on reproduced 14%, against 35% for the same model with the purpose only, which is why questions are now drafted from the purpose and linked afterwards: 27%, against 32% for the unaided model in the same run. Each figure comes from one run with Claude Sonnet 5.5 (the default is now Claude Haiku 5.5, which has not been measured this way), judged by a model and not checked by people.

Configuration:

| Variable | Purpose |
| --- | --- |
| `OPENROUTER_API_KEY` | Required for drafting. Without it the page shows related ontologies and their concepts but drafts no questions |
| `OPENROUTER_MODEL` | Model that writes the questions and SPARQL tests (default `anthropic/claude-haiku-5.5`) |
| `OPENROUTER_FAST_MODEL` | Model for search terms and concept linking (default `anthropic/claude-haiku-5.5`) |
| `CQ_DRAFT_PER_10MIN`, `CQ_DRAFT_PER_DAY`, `CQ_PLAN_PER_10MIN` | Drafts per address in 10 minutes (default 5) and per day (20), and searches per address in 10 minutes (10) |
| `CQ_DAILY_LIMIT` | Drafts per day for the whole site (default 300) |
| `CQ_DISABLED` | Set to `1` to stop drafting without changing the code. On Vercel, environment variables take effect on the next deployment |
| `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` | Optional. Counts requests in Upstash Redis so that all server instances share the limits, and keeps the usage signals (see below). `KV_REST_API_URL` and `KV_REST_API_TOKEN`, which the Vercel Marketplace integration sets, also work |

One draft takes three model calls, so the API (`src/lib/cqguard.ts`) limits what can reach the model:

- requests must come from the page itself, with a body under 24 KB;
- the purpose must be 10 to 500 characters, at most 8 lines, and mostly letters;
- drafting needs a ticket from the search step, valid for an hour, bound to the address and the purpose, and good for 8 drafts;
- searching again for the same purpose reuses the earlier search terms without a model call;
- at most four model requests wait at a time on one server instance;
- the list of earlier questions sent when drafting more is capped at 40 items and 6,000 characters.

Without Upstash the counts are kept in each server instance's memory, so they multiply when several instances run. Set a spending limit on the OpenRouter key and, on Vercel, a rate-limit rule for `/api/cq` in the firewall; those are the limits that hold.

### API and MCP

Read-only, no key, CORS open, 60 requests per minute per address. The same rules as the pages.

| Endpoint | What it returns |
| --- | --- |
| `GET /api/v1/ontologies?q=provenance` | Ontologies matching a name, prefix or topic, with namespace, licence, size and reuse count |
| `GET /api/v1/ontologies/{slug}` | One ontology with imports and sample classes and properties |
| `GET /api/v1/terms?q=Patient` | Ontologies that define a class or property with that name (including terms beyond the sample kept for large ontologies such as FoodOn), also by exact synonym (`matchedSynonym`), plus `longerNames`, the longer names that start with it, for when the exact name is missing (FoodOn has no `coffee` but has `coffee beverage`). Each result gives its IRI and definition, the upper ontologies its ontology is built on (`ontology.foundations`; empty means unknown, and `noUpperOntology` marks vocabularies made without one) and what reusing it brings along (`brings`: the parent chain up to the top and, for properties, domain and range with `inferred` false for `schema:domainIncludes`-style suggestions) |
| `GET /api/v1/describe?iri=…` or `POST /api/v1/describe` `{"iris": [...]}` | Label, the first 100 characters of the definition and whether it is deprecated, for each IRI. Takes short forms such as `foodon:00001261` or `FOODON_00001261`. `found` is `null` when Axioth holds only part of that ontology (the largest ones, such as GO or ChEBI), with a link to look it up in OLS |
| `POST /api/v1/align` | Public terms with the same name as your classes and properties, up to 300 names at once. Send names only: `{"terms": [{"iri": "Recording", "label": "Recording", "kind": "class"}]}` |
| `GET /api/v1/check?iri=…` or `POST /api/v1/check` `{"iris": [...]}` | Whether each IRI exists in its ontology; unknown or deprecated ones come with the closest real name, except numeric IRIs, where a near number is usually another real term. Give an item as `{"iri": …, "label": …}` to compare the label you mean with the real one (`labelMismatches`, with `similar` when one name's words all appear in the other, such as `milk` and `cow milk (liquid)`), which catches a wrong number. An ontology's own IRI, as used in `owl:imports`, is listed under `ontologies` instead of being checked as a term |

An MCP server (Streamable HTTP, stateless) at `/api/mcp` offers the same as tools: `search_ontologies`, `get_ontology`, `search_terms`, `describe_iris` and `check_iris`. Add it to an MCP client as a remote HTTP server, for example `claude mcp add --transport http axioth https://www.axioth.com/api/mcp`, so that a coding agent can check terms before writing RDF. Its instructions ask agents to write the label of each numeric IRI as a comment and to check the IRIs with those labels at the end. The page `/mcp` explains this for people. Calls are counted per tool per day in the usage signals (`mcp_…`); the IRIs sent are not stored.

### Usage signals

To tell whether features are used, the site keeps anonymous counts in the same Upstash Redis (`src/lib/signal.ts`). It records no address, session or identifier: only how many times each event happened per day, and, for term searches with no result, the normalised name searched, per month. Events from the "from a database" page are finding reuse candidates, choosing a candidate (by close match, subclass or same thing), seeing the upper ontology or inference warning, and choosing a close match while a warning is shown. Counts are kept for 180 days. Without Redis nothing is recorded.

```bash
pnpm run signals        # last 30 days; needs the Redis variables in .env.local
pnpm run signals 7   # last 7 days
```

### Deployed data

The deployed site does not collect anything while it builds. The collected `data/` folder is kept as one archive in a Vercel Blob store, and the build downloads it:

```bash
pnpm run ingest      # collect locally
pnpm run data:push   # pack data/ and upload it to the Blob store
pnpm run data:pull   # download and unpack it (this is what the Vercel build runs)
```

On Vercel the build authenticates through the Blob store connected to the project. Locally, put `BLOB_READ_WRITE_TOKEN` in `.env.local`. The site shows whatever was last pushed, so a new collection reaches the site only after `data:push` and a redeploy. Each collection also compares every ontology's full term list with the previous run when its definition file changed, and keeps the added and removed terms in `data/history.json` (shown on the ontology page as changes between collections); keep `data/` from the previous run, or `data:pull` it first, for this to work.

### Running a collection (`pnpm run collect`)

`pnpm run collect` (= `bash scripts/collect.sh`) runs one collection end to end. It keeps ROBOT and a Java 21 runtime in `~/.local/share/axioth-tools` (downloaded once), then collects (with ROBOT, OLS4 and Wikidata, 64 MB file limit) → checks the archive → `data:push` → redeploys. It redeploys through `VERCEL_DEPLOY_HOOK` in `.env.local` when set, otherwise, with `--redeploy-commit`, by pushing an empty commit to `prod` (only from a matching prod or detached checkout, with any hook also targeting prod). The run's output goes to `data-collect.log`.

A local Orca bot, "axioth 수집 봇", runs this script and reports the result in its chat, through its automation "axioth 데이터 수집". Its schedule is off; start it from Orca's automations view or with `orca automations run --id 31862b93-8c96-460d-a7ed-68b106fb4b5a`. It does not run on Vercel: a collection takes 30–90 minutes, up to 12 GB of memory and Java (for ROBOT), while a Vercel function runs for at most about 13 minutes with 4 GB and no Java.

Putting `BIOPORTAL_API_KEY`, `AGROPORTAL_API_KEY`, `ECOPORTAL_API_KEY` or `MATPORTAL_API_KEY` (free accounts) in `.env.local` also collects those portals.

### How the collector works

- **Incremental**: ETag, Last-Modified and SHA-256 per address, and the extraction result per file, are kept in `data-cache/`. When a server answers "not modified" or the file is unchanged, it is not parsed again. `--no-cache` turns this off.
- **Other OWL syntaxes**: with `ROBOT_JAR` (path to robot.jar) and Java, OWL/XML, functional, Manchester and OBO files are converted to Turtle with ROBOT. Imports are not followed.
- **File size limit**: 12 MB by default, raised with `INGEST_MAX_MB` (64 MB in `pnpm run collect`).
- **EBI OLS4**: entries whose definition file could not be read but which OLS4 serves get their size and the top of their hierarchy (up to 500 classes) from the OLS4 API. `--skip-ols`.
- **Wikidata**: entries whose official website or LOV id matches a Wikidata item get its Korean, Japanese and Chinese names and a Wikidata link. `--skip-wikidata`.

## Data sources

| Source | What is taken from it |
| --- | --- |
| [OBO Foundry registry](https://obofoundry.org) | Metadata, publications, repositories and dependencies of life-science ontologies |
| [Linked Open Vocabularies](https://lov.linkeddata.es/dataset/lov/) | General-purpose vocabularies, keywords, reuse counts and archived version files |
| [Bioregistry](https://bioregistry.io) | Additional ontologies with a definition file, plus publications, repositories and licences |
| [TIB Terminology Service](https://terminology.tib.eu/ts/) | Engineering, materials, chemistry and construction ontologies with licences and repositories |
| [AberOWL](http://aber-owl.net/) | Biomedical ontologies mirrored from other portals, with reported class counts |
| [GitHub API](https://docs.github.com/en/rest) | Repository description, licence and last change (only when a token is set) |
| [Crossref](https://www.crossref.org), [DataCite](https://datacite.org), [PubMed](https://pubmed.ncbi.nlm.nih.gov) | Authors, year and venue of the papers, looked up by DOI or PubMed ID |
| Publishers' own definition files | Classes, properties, version and licence statements, and the papers the file header cites by DOI |

The catalogue holds 2,628 entries: 862 from LOV, 713 from Bioregistry, 644 from AberOWL, 269 from OBO, 90 from TIB and 50 hand-picked. Entries found in several sources are merged into one (635 entries are listed in more than one source): by namespace IRI, by matching title for TIB, and by acronym together with name for AberOWL. `docs/data-sources.md` describes every source, what it returned, and which ones need an API key. Names, definitions and descriptions belong to their publishers and remain under their own terms; this project links to them and shows extracted excerpts.

### How the data is presented

- A relation is recorded only when a definition file or a registry states it. The source is shown next to it.
- Similarity is computed from shared words in descriptions and term labels. It is shown separately, dashed, as a candidate and never as a relation.
- Class and property counts cover what a file states directly, without imports or inference.
- A file that was not parsed is shown as not checked. Failures are recorded with their reason.
- A paper is linked only when a registry or the definition file itself names it. Papers are not found by searching for an ontology's name.
- A DOI taken from a definition file is added only when Crossref or DataCite confirms it and classifies it as a paper, book or report.
- When a file could not be parsed but a registry reports its size, that number is shown as reported, not as counted by this project.
- Fields come from the registries where they provide one. Otherwise they are assigned by keyword rules (`scripts/ingest/domains.mjs`), and for entries the rules cannot place, by hand from the name, description and class labels (`content/seeds/domain-overrides.json`). Finer fields inside large ones on the map are also rule-based (`src/lib/areas.ts`). These assignments are a convenience, not an official classification. Four entries with no usable information remain unclassified.

## Project layout

| Path | Contents |
| --- | --- |
| `src/app/[locale]/` | Pages: home, ontologies, map, build (`/make`: competency questions, from a database, analyse your own), cases (`/cases`: real-world uses and two demos), publications, repositories, compare, learn, blog, about |
| `src/app/api/cq/route.ts`, `src/lib/cq.ts`, `src/lib/cqdesign.ts`, `src/lib/cqguard.ts`, `src/lib/llm.ts`, `src/components/CqBuilder.tsx`, `src/components/CqSamples.tsx` | Competency questions: finding related ontologies, drafting and linking, SPARQL test drafting, design decision templates with their axioms and SHACL shapes, abuse limits, the OpenRouter call, the page and its worked examples |
| `src/lib/rdfrun.ts` | SPARQL (Oxigraph, WebAssembly) and SHACL validation in the browser, loaded only when used |
| `scripts/build/copy-wasm.mjs` | Copies Oxigraph's WebAssembly file to `public/vendor/` before `dev` and `build` |
| `scripts/build/term-index.mjs` | Builds the term name index (`data/term-index.json`) and the list of ontologies that place classes under an upper ontology (`data/foundations.json`) from `data/terms/` before `dev` and `build` |
| `src/lib/foundation.ts`, `src/lib/foundation-names.ts`, `src/lib/foundation-ns.json` | Which upper ontology (BFO, DOLCE/DUL, gUFO, gist, EMMO) an ontology is built on, from imports, term reuse and class parents, including old namespaces; and the hand-picked vocabularies made without one |
| `src/lib/along.ts` | What reusing a term brings along: its parent chain through the collected terms, and whether its domain and range are inferred |
| `src/lib/signal.ts`, `src/app/api/signal/route.ts`, `scripts/signals.mjs` | Anonymous usage counts and the script that reads them |
| `src/components/` | Map, class graph, analyser tools, learning demos |
| `src/lib/` | Catalogue loader, i18n, term analysis shared by server and browser |
| `scripts/ingest/` | Collector (`run.mjs`), RDF extraction (`extract.mjs`), field rules (`domains.mjs`), similarity (`similarity.mjs`), map layout (`map.mjs`), how common each term name is across the catalogue (`labels.mjs`), the IRI → label table (`iri-labels.mjs`) |
| `data/labels/` | Every term an ontology defines, as IRI, label, the first 100 characters of its definition, whether it is deprecated, whether it is a class or a property, up to two parents and its exact synonyms (`oboInOwl:hasExactSynonym`, `skos:altLabel`), one gzipped file per ontology. The term name index includes these names: those missing from the term files go to small files by their first two letters (`data/term-index-labels/`), so a server reads only the piece a search needs and opens a label table only for such a name, term search and the API find them, and parent chains run through them. `data/terms/` keeps only a sample of a large ontology's terms; this table keeps them all, so numeric IRIs such as `FOODON_00001261` can be read. The largest ontologies that are read through the OLS API (GO, ChEBI, NCBITaxon and others) have no table. `pnpm run iri-labels` rebuilds it from the collection cache without collecting again |
| `scripts/store/blob.mjs` | Packs `data/` into one archive and uploads it to, or downloads it from, the Vercel Blob store |
| `scripts/eval/cq.mjs` | Evaluation of drafted competency questions against a published question set |
| `scripts/build-messages.py` | Source table for UI messages; writes `messages/{locale}.json` |
| `scripts/validate/messages.mjs` | Checks that every locale has the same keys and parameters |
| `content/seeds/curated.json` | Hand-picked ontologies with their official file locations, plus papers that Crossref does not cover |
| `content/seeds/domain-overrides.json` | Fields assigned by hand to entries the rules could not classify, and entries removed as test registrations |
| `content/examples.ts` | Real-world cases shown at `/cases` (Korean and English) |
| `content/pages.ts` | The why ontology and about pages, with their references and short answers (all four languages) |
| `content/cq-samples.ts` | The worked examples on the competency questions page: real drafts with the date and model that produced them (all four languages) |
| `content/learn.ts`, `content/learn-more.ts`, `content/learn-extra.ts`, `content/glossary.ts` | Course lessons and glossary (Korean and English). `learn.ts` sets the lesson order, prerequisites and starting routes |
| `content/reading.ts` | Further reading below the lesson list, with details taken from the Crossref and DataCite records of each DOI |
| `content/walks.ts` | Code-along steps for the lessons: the lines written into the side panel and what each one changes. The graph, inferences and query results are computed from that code by `src/lib/walk.ts`, with queries run by the small SPARQL engine in `src/lib/sparql.ts` (OPTIONAL, FILTER, UNION, aggregates, property paths, ASK, CONSTRUCT) |
| `src/app/[locale]/make/board/`, `src/components/QuestionBoard.tsx` | The question board page: an example board built from the tool's library fixture, and the same board from your own files, computed in the browser |
| `packages/core/` | `@axioth/core`: pure logic shared by the command line and the site, running in the browser and in Node. SQL DDL parser and ontology/R2RML draft (`ddl.ts`, `draft.ts`), the question board analysis (`cq/`), DDL written from a database schema (`db-schema.mjs`), reading R2RML and planning its execution (`r2rml.mjs`, `r2rml-plan.mjs`, `r2rml-values.mjs`), the read-only SPARQL check (`sparql-read.mjs`), the inference rule compiler (`inference.mjs`), and project file kinds (`file-kinds.mjs`) ([README](packages/core/README.md), Korean) |
| `packages/axioth/` | The `axioth` command line. `axioth cq` is the question board: it reads a project's competency questions, queries, ontology and constraints, and reports which questions are answerable, which concepts are still missing and which terms no question reaches; it runs locally and sends nothing. `axioth db` reads your own PostgreSQL read-only (tables, keys, comments, sample rows) and keeps the connection on your computer. `axioth r2rml` runs an R2RML mapping on that database and writes N-Quads; it passes all 63 R2RML cases of the W3C RDB2RDF test suite on PostgreSQL 16, 17 and 18. The SQL in a mapping runs as written, so run only mappings you trust, with a role that has SELECT only. `axioth load` runs the mappings into an immutable local load (N-Quads on this computer, an embedded Oxigraph), `axioth loads` switches and rolls back, and `axioth query` runs read-only SPARQL on the current load. Loading also runs inference (RDFS plus inverse, symmetric, transitive, equivalence and property chains) into a separate derived graph; `axioth explain` shows which rule and premises a derived fact came from. `axioth mcp` is an MCP server that lets an agent (Claude Code, Claude Desktop, Cursor) read the model and the local graph; row values stay off until the user switches them on, and the program itself calls no LLM. `axioth cq run` runs the project's competency questions on the current load and writes the verdict report, with the inference settings it was judged under. `axioth serve` opens a read-only API on 127.0.0.1 so the Workspace pages in your browser can query the local graph once you type the one-time code shown at the terminal into the page. `axioth connect`, `login`, `link`, `push` and the rest connect a repository to an Axioth Workspace project ([README](packages/axioth/README.md), Korean) |
| `scripts/validate/licenses.mjs` | Dependency licence check, run in CI (`pnpm run licenses`): a narrow allow-list for the public packages, a wider one for the site, exceptions listed with their reasons |
| `docs/adr/` | Decision records: what was decided and why (Korean) |
| `docs/data-sources.md` | Every data source: status, what it returned, API keys, and how fields are assigned (Korean) |
| `docs/data-source-candidates.md` | Candidate sources not collected yet, surveyed on 2026-12-15: registered counts, overlap with the catalogue, and a suggested order (Korean) |
| `docs/` | The planning document this project started from (Korean) |

Built with Next.js (App Router), React, d3-force and N3.js. Data is stored as JSON files; the optional Redis holds only counters.

### Adding a language

1. Add the locale code to `src/lib/locales.ts`.
2. Add a column for it in `scripts/build-messages.py` and run `python3 scripts/build-messages.py`.
3. Run `pnpm run validate:messages`.

Lessons and the glossary currently exist in Korean and English; other locales fall back to English and say so on the page.

## Known limitations

- Ontology descriptions are shown in their original language, mostly English.
- Similarity (search by description, similarity candidates) works on English words only and is a weak signal.
- Of 2,628 entries, 2,389 are parsed: 2,170 directly from the definition file (Turtle, N-Triples, RDF/XML, or SKOS concept schemes), 146 after ROBOT converted OWL/XML, functional, Manchester or OBO syntax, and 73 from the EBI OLS4 API, which gives only counts and the top of the hierarchy (up to 500 classes). Files over the size limit (64 MB in `pnpm run collect`, 10 entries) are not parsed; for 105 of the unparsed entries only a size reported by a registry is shown.
- Some ontologies are listed twice. AberOWL registers copies of well-known vocabularies (DCAT, DCMI Terms, Schema.org, QUDT, OM, SWEET) under names or acronyms that do not match the existing entries, so they were not merged.
- One ontology published as many modules inflates its field: SWEET appears as about 225 entries in Environment.
- The analyser reads Turtle, TriG, N-Triples and N-Quads, not RDF/XML or JSON-LD.
- The borrowed-term check is exact only where the hub keeps an ontology's full term list. Since the 2026-12-03 collection the hub keeps it for every parsed ontology; where it does not, a missing term is reported as "not in the part the hub keeps".
- BioPortal and AgroPortal are not connected yet; both need an API key. See `docs/data-sources.md` for every source and what it needs.
- Repository details need a GitHub token in `GITHUB_TOKEN`; without it that step is skipped.
- SPARQL tests (on `/make/questions` and in the analyser) can optionally apply a light reasoner first: RDFS (subclasses, subproperties, domains, ranges) and part of OWL RL (inverse, symmetric and transitive properties, equivalent classes and properties). Other OWL axioms (restrictions, cardinality, disjointness, `owl:sameAs`) are not reasoned over and consistency is not checked. SHACL validation and the GitHub Actions workflow always use the triples as written. Symmetry, asymmetry and transitivity answers become OWL axioms but not shapes, and SHACL-SPARQL constraints are not supported.
- Competency question evidence matches concepts by name, so different ontologies may mean different things by the same name, and large ontologies contribute only their 500 most connected classes. Which concepts a question relies on, and whether it is a scoping or validating question, is decided by a model and not verified.
- Only about 300 entries have a paper. Papers are linked only when a registry or the definition file names them; most vocabularies from LOV, TIB and AberOWL come without one.
- The planning document also describes an editorial workflow, a submission form and versioned history. None of these exist yet.

## Contributing

Issues and pull requests are welcome, especially for:

- a wrong field (`content/seeds/domain-overrides.json` for a single entry, `scripts/ingest/domains.mjs` for a rule), a wrong relation, or a missing ontology or paper (`content/seeds/curated.json`);
- duplicates that should be merged;
- new data sources for the collector;
- translations of the lessons and glossary.

Before opening a pull request, please run:

```bash
npx tsc --noEmit
pnpm run validate:messages
pnpm run build
```

UI text lives in `scripts/build-messages.py`, not in the generated JSON files, so edit it there.

## Deploying

The repository includes a `vercel.json` for Vercel. The build does not collect anything: it downloads the last collection from the Vercel Blob store connected to the project (`pnpm run data:pull`) and then builds, which takes about a minute. To publish a new collection, run `pnpm run ingest` and `pnpm run data:push` locally, then redeploy (see Deployed data above).

Environment variables, all optional:

| Variable | Purpose |
| --- | --- |
| `NEXT_PUBLIC_WORKSPACE_URL` | Workspace sign-in URL for the header Login link. Defaults to https://workspace.axioth.com/ |
| `NEXT_PUBLIC_SITE_URL` | Public address used in canonical URLs, the sitemap and `llms.txt`. Set it when using a custom domain; otherwise the address Vercel provides is used |
| `GITHUB_TOKEN` | Lets the collector read repository descriptions, licences and last-change dates. Without it that step is skipped. Used when collecting, not when building |
| `BLOB_READ_WRITE_TOKEN` | Only for `data:push` and `data:pull` outside Vercel. On Vercel the connected Blob store provides access |
| `OPENROUTER_API_KEY`, `OPENROUTER_MODEL`, `OPENROUTER_FAST_MODEL` | Competency question drafting (see above) |

The site serves `robots.txt`, `sitemap.xml` and `llms.txt`, and each page carries structured data (JSON-LD).

## Licence

The code is released under the [MIT License](LICENSE).

The licence covers this repository only. Ontologies, vocabularies, definitions, descriptions and bibliographic records that the site collects and shows belong to their publishers and stay under their own terms; each ontology page shows the licence statement found for it. The collected data in `data/` is not part of the repository and is not covered by the MIT License.

## Contact

Questions and corrections: open an issue, or write to kimrotti6239@gmail.com.

## Acknowledgements

This project depends on the work of the OBO Foundry, Linked Open Vocabularies, Bioregistry, TIB Terminology Service, AberOWL, Crossref, DataCite and PubMed communities, on the competency question research of Keet and Khan and of Wiśniewski and colleagues, and on the W3C specifications the learning course is based on.
