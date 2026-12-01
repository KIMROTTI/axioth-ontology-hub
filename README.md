# Axioth Ontology Hub

English | [한국어](README.ko.md)

A website for finding public ontologies, seeing how they connect, reading what they mean, and learning the concepts behind them.

It collects ontologies and vocabularies from public registries, links them to their papers, standards and repositories, draws their classes and relations, and lets you hold your own ontology up against the catalogue.

![Home page with the live ontology map](docs/images/home.png)

## What you can do with it

- **Browse a catalogue** of about 2,630 ontologies and vocabularies, with search and filters by field, source, licence statement and parsing status.
- **See connections with evidence.** About 17,800 relations (imports, dependencies, term reuse) are taken from definition files and registries, and each one shows where it comes from. A third of the catalogue (about 950 entries) is linked to its source repository, and 275 entries to papers or standards.
- **Read an ontology at a glance.** For about 2,060 ontologies whose definition file could be parsed, a page shows central classes, example statements, a class hierarchy tree and an interactive class graph. Relations between classes are read from property domains and ranges and from OWL class restrictions.
- **Explore the map.** Every ontology is a dot, grouped into 53 fields. Select a field to list its ontologies and keywords.
- **Analyse your own ontology in the lab.** Paste a Turtle file and get the same reading, tree and graph, plus which catalogue ontologies it already reuses. Query it with triple patterns, or convert it between Turtle, N-Triples, TriG and N-Quads. Parsing happens in the browser with [N3.js](https://github.com/rdfjs/N3.js).
- **Search by description.** Type a sentence instead of a name and the list adds ontologies whose descriptions are close.
- **See what others built.** Fourteen public cases (Schema.org in web search, Wikidata, Gene Ontology, CELLxGENE, Europeana, the BBC and more) with what was built and why it mattered, plus uses reported to the OBO registry.
- **Learn the concepts** in a 24-lesson course in five parts (foundations, representing data, querying, design and quality, putting it to use) with a code-along panel, suggested starting routes for different readers, and an 85-term glossary.

The interface is available in English, Korean, Japanese and Simplified Chinese.

| Map grouped by field | An ontology page |
| --- | --- |
| ![Map of ontologies grouped by field](docs/images/map.png) | ![Ontology page for PROV-O](docs/images/detail.png) |

![The lab, querying PROV-O with a triple pattern](docs/images/lab.png)

Figures are as of the collection run on 2026-11-30 and change with every run.

## Getting started

Requirements: Node.js 20.9 or later (developed on Node 24).

```bash
git clone https://github.com/KIMROTTI/axioth-ontology-hub.git
cd axioth-ontology-hub
npm install
npm run ingest     # collect the catalogue into data/ (about 25 minutes, needs network access)
npm run dev        # http://localhost:3000
```

The collected data is not part of the repository, so `npm run ingest` must run once before the site has anything to show. For a production build use `npm run build && npm start`.

### Collecting data

`npm run ingest` downloads registry metadata and definition files, parses them, derives relations, computes similarity, and writes JSON into `data/`. Each step can be skipped:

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
npm run ingest -- --skip-obo-files --skip-lov-files --skip-bioregistry-files --skip-tib-files --skip-aberowl-files
```

The collector only fetches over HTTP(S), refuses internal addresses, limits redirects, and stops at 12 MB per file. It never executes anything it downloads.

### Competency questions

The page at `/questions` drafts competency questions with a language model through [OpenRouter](https://openrouter.ai). It needs `OPENROUTER_API_KEY`; without it no questions are drafted. `OPENROUTER_MODEL` and `OPENROUTER_FAST_MODEL` override the models used for drafting and for extracting search terms.

Requests are rate limited per address in memory, which does not add up across server instances. Set a spending limit on the OpenRouter key; that is the limit that holds.

### Deployed data

The deployed site does not collect anything while it builds. The collected `data/` folder is kept as one archive in a Vercel Blob store, and the build downloads it:

```bash
npm run ingest      # collect locally
npm run data:push   # pack data/ and upload it to the Blob store
npm run data:pull   # download and unpack it (this is what the Vercel build runs)
```

On Vercel the build authenticates through the Blob store connected to the project. Locally, put `BLOB_READ_WRITE_TOKEN` in `.env.local`. The site shows whatever was last pushed, so a new collection reaches the site only after `data:push` and a redeploy.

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

The catalogue holds 2,629 entries: 862 from LOV, 714 from Bioregistry, 644 from AberOWL, 269 from OBO, 90 from TIB and 50 hand-picked. Entries found in several sources are merged into one (633 entries are listed in more than one source): by namespace IRI, by matching title for TIB, and by acronym together with name for AberOWL. `docs/data-sources.md` describes every source, what it returned, and which ones need an API key. Names, definitions and descriptions belong to their publishers and remain under their own terms; this project links to them and shows extracted excerpts.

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
| `src/app/[locale]/` | Pages: home, ontologies, map, lab, publications, repositories, examples, compare, learn |
| `src/components/` | Map, class graph, lab tools, learning demos |
| `src/lib/` | Catalogue loader, i18n, term analysis shared by server and browser |
| `scripts/ingest/` | Collector (`run.mjs`), RDF extraction (`extract.mjs`), field rules (`domains.mjs`), similarity (`similarity.mjs`) |
| `scripts/build-messages.py` | Source table for UI messages; writes `messages/{locale}.json` |
| `scripts/validate/messages.mjs` | Checks that every locale has the same keys and parameters |
| `content/seeds/curated.json` | Hand-picked ontologies with their official file locations, plus papers that Crossref does not cover |
| `content/seeds/domain-overrides.json` | Fields assigned by hand to entries the rules could not classify, and entries removed as test registrations |
| `content/examples.ts` | Real-world cases shown on the examples page (Korean and English) |
| `content/learn.ts`, `content/learn-more.ts`, `content/learn-extra.ts`, `content/glossary.ts` | Course lessons and glossary (Korean and English). `learn.ts` sets the lesson order, prerequisites and starting routes |
| `content/walks.ts` | Code-along steps for the lessons: the lines written into the side panel and what each one changes. The graph, inferences and query results are computed from that code by `src/lib/walk.ts`, with queries run by the small SPARQL engine in `src/lib/sparql.ts` (OPTIONAL, FILTER, UNION, aggregates, property paths, ASK, CONSTRUCT) |
| `docs/data-sources.md` | Every data source: status, what it returned, API keys, and how fields are assigned (Korean) |
| `docs/` | The planning document this project started from (Korean) |

Built with Next.js (App Router), React, d3-force and N3.js. Data is stored as JSON files; there is no database.

### Adding a language

1. Add the locale code to `src/lib/locales.ts`.
2. Add a column for it in `scripts/build-messages.py` and run `python3 scripts/build-messages.py`.
3. Run `npm run validate:messages`.

Lessons and the glossary currently exist in Korean and English; other locales fall back to English and say so on the page.

## Known limitations

- Ontology descriptions are shown in their original language, mostly English.
- Similarity (search by description, similarity candidates) works on English words only and is a weak signal.
- Definition files larger than 12 MB (109 entries), and formats other than Turtle and RDF/XML, are not parsed. OWL files in OWL/XML, functional or Manchester syntax cannot be read. Of 2,629 entries, 2,060 are parsed; for 383 of the rest only a size reported by a registry is shown.
- Some ontologies are listed twice. AberOWL registers copies of well-known vocabularies (DCAT, DCMI Terms, Schema.org, QUDT, OM, SWEET) under names or acronyms that do not match the existing entries, so they were not merged.
- One ontology published as many modules inflates its field: SWEET appears as about 225 entries in Environment.
- The lab reads Turtle, TriG, N-Triples and N-Quads, not RDF/XML or JSON-LD.
- BioPortal and AgroPortal are not connected yet; both need an API key. See `docs/data-sources.md` for every source and what it needs.
- Repository details need a GitHub token in `GITHUB_TOKEN`; without it that step is skipped.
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
npm run validate:messages
npm run build
```

UI text lives in `scripts/build-messages.py`, not in the generated JSON files, so edit it there.

## Deploying

The repository includes a `vercel.json` for Vercel. Because the collected data is not in the repository, the build runs the collector first, so a build takes about 25 minutes and depends on the registries being reachable at that moment.

Environment variables, all optional:

| Variable | Purpose |
| --- | --- |
| `NEXT_PUBLIC_SITE_URL` | Public address used in canonical URLs, the sitemap and `llms.txt`. Set it when using a custom domain; otherwise the address Vercel provides is used |
| `GITHUB_TOKEN` | Lets the collector read repository descriptions, licences and last-change dates. Without it that step is skipped |

The site serves `robots.txt`, `sitemap.xml` and `llms.txt`, and each page carries structured data (JSON-LD).

## Licence

No licence has been chosen yet. Until one is added, the code is published for reading and discussion, and reuse is not granted by default. Third-party ontology content shown by the site stays under the terms of its publishers.

## Contact

Questions and corrections: open an issue, or write to kimrotti6239@gmail.com.

## Acknowledgements

This project depends on the work of the OBO Foundry, Linked Open Vocabularies, Bioregistry, TIB Terminology Service, AberOWL and Crossref communities, and on the W3C specifications the learning course is based on.
