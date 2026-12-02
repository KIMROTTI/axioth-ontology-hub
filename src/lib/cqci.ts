// 역량 질문 화면에서 내보내는 GitHub Actions 작업 파일. 커밋할 때마다 내보낸 SPARQL 테스트를 돌린다.
// 브라우저는 Oxigraph로, 이 작업은 rdflib로 질의한다. 둘 다 SPARQL 1.1이라 결과는 같아야 한다.

const RUNNER = `import glob, os, re, sys
from rdflib import Graph

patterns = os.environ["ONTOLOGY_FILES"].split()
files = sorted({f for p in patterns for f in glob.glob(p, recursive=True)})
if not files:
    sys.exit("No file matches ONTOLOGY_FILES: " + " ".join(patterns))
g = Graph()
for f in files:
    g.parse(f)
print(f"Loaded {len(g)} triples from {len(files)} file(s)")

text = open(os.environ["TESTS_FILE"], encoding="utf-8").read()
blocks = [b for b in re.split(r"^#-{10,}[ \\t]*$", text, flags=re.M) if b.strip()]
run = failed = 0
for block in blocks:
    lines = block.strip().splitlines()
    title = next((l[2:] for l in lines if re.match(r"# Q\\d+ ", l)), None)
    query = "\\n".join(l for l in lines if not l.startswith("#")).strip()
    if not query:
        continue
    run += 1
    try:
        result = g.query(query)
        ok = bool(result.askAnswer) if result.type == "ASK" else len(result) > 0
    except Exception as e:
        ok = False
        print(f"::error::{title or 'query'}: {e}")
    print(("PASS  " if ok else "FAIL  ") + (title or lines[0]))
    failed += not ok
print(f"{run - failed} of {run} passed")
sys.exit(1 if failed or not run else 0)
`;

export function ciWorkflow(date: string): string {
  return [
    `# Competency question tests, exported from Axioth Ontology Hub on ${date}.`,
    '#',
    '# 1. Save this file as .github/workflows/competency-questions.yml in your repository.',
    '# 2. Save the exported SPARQL tests (competency-questions-tests.rq) at TESTS_FILE below.',
    '# 3. Set ONTOLOGY_FILES to your ontology and example data (Turtle, RDF/XML, N-Triples...).',
    '#',
    '# A test passes when the data gives an answer: an ASK that is true, or a SELECT with at least',
    '# one row. Queries run on the triples as written, without reasoning, as on the website.',
    'name: Competency questions',
    'on: [push, pull_request]',
    'jobs:',
    '  test:',
    '    runs-on: ubuntu-latest',
    '    env:',
    '      ONTOLOGY_FILES: "ontology.ttl examples/*.ttl"',
    '      TESTS_FILE: "tests/competency-questions-tests.rq"',
    '    steps:',
    '      - uses: actions/checkout@v4',
    '      - uses: actions/setup-python@v5',
    '        with:',
    '          python-version: "3.12"',
    '      - run: pip install rdflib==7.1.1',
    '      - name: Run the SPARQL tests',
    '        run: |',
    "          python - <<'PY'",
    ...RUNNER.trimEnd().split('\n').map((l) => (l ? `          ${l}` : '')),
    '          PY',
    '',
  ].join('\n');
}
