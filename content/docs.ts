// 문서(/docs): 도구를 처음 쓰는 사람을 위한 단계별 안내. 형식은 content/pages.ts의 Page와 같다.
// 한국어와 영어로 쓰고, 다른 언어는 영어를 보여 준다(WRITTEN_LOCALES).
// workspace-cli는 Supabase CLI의 "Getting started" 구성을 따랐다: 설치 → 업데이트 → 처음 실행 → 확인 → CI → 명령 → 문제 해결.
// 명령과 출력은 axioth-workspace의 sdk/axioth-workspace.mjs(2026-12-15)와 맞춘다. 출력 예시는 실제 실행 결과를 줄인 것이다.
import type { Page } from './pages';

const WS = 'https://workspace.axioth.com';
const INSTALL_SH = `curl -fsSL ${WS}/install.sh | sh`;
const INSTALL_PS = `irm ${WS}/install.ps1 | iex`;
const NO_INSTALL = `curl -fsSO ${WS}/sdk/axioth-workspace.mjs
node axioth-workspace.mjs connect ${WS}`;
const QUICK = `${INSTALL_SH}
cd my-ontology-repo
axioth connect ${WS}`;
const FIRST_OUT = `$ axioth connect ${WS}
Workspace  ${WS}
Opened your browser to sign in to ${WS}:

  ${WS}/cli/login?d=4b17627f…&n=my-laptop

Check that the page shows the code 4B17-627F, then press Allow. Waiting…
Signed in to ${WS}.
Which project should this folder go to?
   1) KMeta
   2) Library
Number (1-2): 1
Preview for "KMeta". Folder: backend (62 model files found; change with --dir).
Project    ${WS}/projects/5cff64a8-…
+ backend/ontology/kmeta.ttl
+ backend/ontology/shapes.ttl
+ backend/queries/cq-01.rq
  …
Would push: 62 new, 0 changed, 0 unchanged
No files uploaded. Review the list before running axioth push.`;
const AGAIN_OUT = `$ axioth push
+ backend/queries/cq-47.rq
~ backend/ontology/kmeta.ttl
Pushed: 1 new, 1 changed, 61 unchanged`;
const STATUS_OUT = `$ axioth status
Workspace  ${WS}
Sign-in    saved login (axw_…870f), ok
Project    KMeta  ${WS}/projects/5cff64a8-…
Folder     backend
To push    0 new, 1 changed (62 unchanged)`;
const LINK = `axioth link                    # 프로젝트를 다시 고른다
axioth link KMeta --dir backend  # 이름(또는 id)과 폴더를 바로 준다`;
const LINK_EN = `axioth link                    # pick the project again
axioth link KMeta --dir backend  # give the name (or id) and the folder`;
const GH = `# .github/workflows/axioth.yml
on: { push: { branches: [main] } }
jobs:
  axioth:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with: { node-version: 22 }
      - run: curl -fsSO ${WS}/sdk/axioth-workspace.mjs
      - run: node axioth-workspace.mjs push --env prod
        env:
          AXIOTH_PROD_TOKEN: \${{ secrets.AXIOTH_PROD_TOKEN }}`;
const GL = `# .gitlab-ci.yml
axioth:
  image: node:22
  rules: [{ if: $CI_COMMIT_BRANCH == $CI_DEFAULT_BRANCH }]
  script:
    - curl -fsSO ${WS}/sdk/axioth-workspace.mjs
    - node axioth-workspace.mjs push --env prod`;

export type Doc = { slug: string; page: { en: Page; ko: Page } };

const CLI_KO: Page = {
  title: 'Axioth CLI 시작하기',
  seoTitle: 'Axioth CLI 시작하기: 저장소의 온톨로지를 Workspace에 올리기',
  lede: '저장소의 온톨로지, SHACL, SPARQL 질의, CQ 목록을 Axioth Workspace 프로젝트에 올리는 명령줄 도구입니다. axioth connect로 대상과 전송 목록을 먼저 확인하세요.',
  description: 'axioth CLI를 설치하고, 브라우저에서 한 번 허용해 로그인하고, axioth push로 저장소의 온톨로지 파일을 Workspace 프로젝트에 올리는 방법.',
  published: '2026-12-15',
  updated: '2026-12-17',
  keywords: ['axioth CLI', 'Axioth Workspace', '온톨로지 저장소', 'SHACL', 'SPARQL', 'CI'],
  blocks: [
    { h: '요약', id: 'quick-start' },
    { code: QUICK, copy: true },
    { p: '브라우저에서 로그인을 허용하고 프로젝트를 고르세요. `axioth connect`는 연결을 저장하고 파일 목록만 보여 줍니다. 확인 후 `axioth push`를 실행하세요.' },

    { h: '준비물', id: 'prerequisites' },
    { ul: [
      `Axioth Workspace 계정. 초대를 받아 [workspace.axioth.com](${WS})에서 가입합니다.`,
      'Workspace 프로젝트 하나 이상. Workspace 첫 화면의 새 프로젝트로 만듭니다.',
      'Node.js 20 이상. 터미널에서 `node -v`로 확인하고, 없으면 [nodejs.org](https://nodejs.org)에서 설치합니다.',
    ] },

    { h: 'CLI 설치하기', id: 'install' },
    { tabs: { group: 'os', items: [
      { id: 'install-unix', label: 'macOS · Linux · WSL', blocks: [
        { code: INSTALL_SH, copy: true },
        { p: '`~/.local/bin/axioth` 파일 하나를 받습니다. 그 폴더가 PATH에 없으면 셸 설정 파일(`~/.zshrc`, `~/.bashrc`)에 더합니다. 새 터미널을 열고 `axioth help`로 확인합니다.' },
      ] },
      { id: 'install-windows', label: 'Windows', blocks: [
        { code: INSTALL_PS, copy: true },
        { p: 'PowerShell에서 실행합니다. `%LOCALAPPDATA%\\axioth`에 설치하고 사용자 PATH에 더합니다. 새 PowerShell 창을 열고 `axioth help`로 확인합니다.' },
      ] },
      { id: 'install-none', label: '설치 없이', blocks: [
        { code: NO_INSTALL, copy: true },
        { p: 'CLI는 의존성 없는 파일 하나라서 받아서 바로 실행해도 됩니다. 모든 명령을 `node axioth-workspace.mjs`로 시작합니다. CI에서 이 방법을 씁니다.' },
      ] },
    ] } },

    { p: '설치는 어느 폴더에서 해도 됩니다. 저장소 안에는 아무것도 만들지 않고, 컴퓨터 전체에서 쓰는 `axioth` 명령만 생깁니다.' },

    { h: 'CLI 업데이트하기', id: 'update' },
    { p: '설치 명령을 다시 실행하면 최신 버전으로 바뀝니다. 로그인과 프로젝트 연결은 그대로 남습니다.' },

    { h: '처음 올리기', id: 'first-push' },
    { p: '저장소 최상위 폴더에서 실행하세요. Workspace 프로젝트의 파일 탭에서 복사한 명령을 쓰면 해당 프로젝트가 바로 선택됩니다.' },
    { code: `cd ~/work/kmeta-demo\naxioth connect ${WS}`, copy: true },
    { h3: '1. 브라우저에서 허용하기', id: 'sign-in' },
    { p: '브라우저가 열리고 이 컴퓨터의 CLI를 허용할까요? 화면이 나옵니다. Workspace에 로그인하지 않았다면 로그인부터 합니다. 화면의 확인 코드가 터미널에 찍힌 코드와 같은지 보고 허용을 누릅니다. 브라우저를 닫고 터미널로 돌아가면 됩니다.' },
    { note: '토큰은 이 컴퓨터에서 만들어지고, 브라우저에는 그 지문만 갑니다. 코드가 다르거나 다른 사람이 보낸 링크라면 허용하지 마세요.' },
    { h3: '2. 프로젝트 고르기', id: 'link' },
    { p: '주소에 프로젝트가 없으면 목록에서 고릅니다. 프로젝트가 하나면 자동으로 선택됩니다. CLI가 모델 폴더를 찾고 연결 정보를 `.axioth/`에 저장합니다.' },
    { h3: '3. 전송 목록 확인', id: 'upload' },
    { code: FIRST_OUT },
    { p: '주소와 파일 목록을 확인한 뒤 아래 명령으로 올리세요. 연결이 여러 개면 전송할 프로젝트를 다시 선택하세요.' },
    { code: 'axioth push', copy: true },

    { h: '고친 뒤 다시 올리기', id: 'push' },
    { code: 'axioth push', copy: true },
    { code: AGAIN_OUT },
    { ul: [
      '파일 내용(SHA-256)을 비교해 새 파일(`+`)과 바뀐 파일(`~`)만 올립니다.',
      '저장소 안 어느 하위 폴더에서 실행해도 됩니다.',
      '`--dry-run`은 올리지 않고 목록만 보여 줍니다.',
      '`--prune`은 저장소에서 지운 파일을 프로젝트에서도 지웁니다.',
    ] },

    { h: '상태 확인하기', id: 'status' },
    { code: STATUS_OUT },
    { p: '`axioth open`은 연결된 프로젝트를 브라우저에서 엽니다.' },

    { h: '올라가는 파일', id: 'files' },
    { table: { head: ['올라감', '건너뜀'], rows: [
      ['RDF: `.ttl` `.owl` `.rdf` `.nt` `.jsonld` `.trig` `.n3`', '소스 코드, 문서, 이미지'],
      ['SPARQL: `.rq` `.sparql`', '왼쪽에 없는 다른 JSON'],
      ['`manifest.json`(CQ 목록), `rules.json`, 판정 결과 JSON', '5 MB가 넘는 파일'],
      ['`vendor/` 아래 파일', '`.git` `.venv` `node_modules` `dist` 같은 도구 폴더'],
    ] } },
    { p: '경로는 연결한 폴더 이름으로 시작합니다(`backend/ontology/kmeta.ttl`). Workspace 파일 탭에 그 폴더를 끌어다 놓은 것과 같은 경로라서 두 방법을 섞어 써도 됩니다. 프로젝트 하나에 파일 500개, 합계 50 MB까지 둘 수 있습니다.' },

    { h: '어디에 무엇이 생기나', id: 'where' },
    { table: { head: ['무엇', '위치', '언제 생기나'], rows: [
      ['CLI', '`~/.local/bin/axioth` (Windows: `%LOCALAPPDATA%\\axioth`)', '설치할 때. 컴퓨터에 하나이고, 어느 폴더에서 설치해도 같습니다.'],
      ['로그인', '`~/.config/axioth/credentials.json` (본인만 읽기)', '처음 로그인할 때. 컴퓨터에 하나라서 저장소마다 다시 로그인하지 않습니다.'],
      ['프로젝트 연결', '`.axioth/project.prod.json` / `.axioth/project.dev.json`', '`axioth connect`'],
    ] } },
    { p: '연결 파일에는 Workspace 주소, 프로젝트 id와 이름, 올릴 폴더(예: `backend`)만 있고 비밀은 없습니다. 올릴 폴더는 이 파일이 있는 폴더를 기준으로 적힙니다.' },
    { ul: [
      '처음 `connect`는 저장소 맨 위에서 합니다. 하위 폴더(예: `backend/queries`)에서 처음 실행하면 연결 파일이 거기에 생기고, 올릴 폴더도 그 기준으로 정해집니다.',
      '그다음부터는 저장소 안 어느 하위 폴더에서 실행해도 됩니다. CLI가 현재 폴더에서 위로 올라가며 가장 가까운 `.axioth/`을 찾습니다.',
      '다른 저장소에서 처음 `connect`하면 로그인은 묻지 않고 프로젝트만 고릅니다.',
    ] },
    { note: '연결 파일을 저장소에 남기지 않으려면 그 저장소에서 `echo .axioth/ >> .git/info/exclude`를 한 번 실행합니다. 다른 사람과 나누는 `.gitignore`는 바뀌지 않습니다. CI에서 올리려면 반대로 커밋합니다(아래 CI 절).' },

    { h: '다른 프로젝트나 폴더로 바꾸기', id: 'relink' },
    { code: LINK, copy: true },
    { p: '`--as <앞부분>`으로 경로의 앞부분을 바꿉니다. `--as .`이면 앞부분 없이 올립니다. 연결을 지우려면 `axioth unlink`.' },

    { h: 'CI에서 자동으로 올리기', id: 'ci' },
    { p: 'CI에는 브라우저가 없으니 토큰을 직접 넣습니다.' },
    { ul: [
      'Workspace → 계정 관리 → API 토큰에서 CI용 토큰을 만듭니다.',
      '저장소 비밀 변수 `AXIOTH_PROD_TOKEN`에 넣습니다.',
      '`.axioth/project.prod.json`을 커밋합니다. 비밀은 들어 있지 않습니다.',
    ] },
    { tabs: { group: 'ci', items: [
      { id: 'ci-github', label: 'GitHub Actions', blocks: [{ code: GH, copy: true }] },
      { id: 'ci-gitlab', label: 'GitLab CI', blocks: [{ code: GL, copy: true }, { p: '변수는 Settings → CI/CD → Variables에 Masked로 넣습니다.' }] },
    ] } },
    { note: '프로젝트는 만든 계정의 것입니다. CI도 그 계정의 토큰을 쓰고, 다른 계정으로 로그인한 사람은 그 프로젝트에 올릴 수 없습니다.' },

    { h: '로그아웃', id: 'logout' },
    { p: '`axioth logout`은 이 컴퓨터의 로그인을 지우고 토큰을 서버에서도 폐기합니다. 계정 관리 → API 토큰에서 `CLI · 컴퓨터 이름` 토큰을 폐기해도 같습니다.' },

    { h: '명령', id: 'commands' },
    { table: { head: ['명령', '하는 일'], rows: [
      ['`axioth connect <URL>`', 'Workspace 또는 프로젝트 주소로 연결하고 전송 목록을 확인합니다.'],
      ['`axioth push`', '바뀐 모델 파일을 올립니다. 처음에는 로그인과 연결도 합니다. `--dry-run`, `--prune`'],
      ['`axioth status`', '로그인, 연결된 프로젝트, 올릴 변경'],
      ['`axioth open`', '연결된 프로젝트를 브라우저에서 엽니다'],
      ['`axioth login`', '브라우저로 로그인합니다. `--no-browser`는 주소만 출력합니다'],
      ['`axioth link [프로젝트]`', '프로젝트와 폴더를 바꿉니다. `--dir`, `--as`'],
      ['`axioth logout`', '로그아웃하고 토큰을 폐기합니다'],
      ['`axioth unlink --env prod`', '`.axioth/project.prod.json`을 지웁니다'],
      ['`axioth help`', '모든 명령'],
    ] } },

    { h: '문제 해결', id: 'troubleshooting' },
    { table: { head: ['증상', '해결'], rows: [
      ['`axioth: command not found`', '설치 뒤 새 터미널을 엽니다. 그래도 안 되면 `~/.local/bin`(Windows는 `%LOCALAPPDATA%\\axioth`)이 PATH에 있는지 봅니다.'],
      ['브라우저가 열리지 않는다', 'SSH, 원격 서버, 컨테이너에서는 열 브라우저가 없습니다. 터미널에 찍힌 주소를 아무 컴퓨터의 브라우저에서 열고 허용합니다.'],
      ['"API 토큰이 이미 10개입니다"', '계정 관리 → API 토큰에서 안 쓰는 토큰을 폐기하고 다시 허용합니다.'],
      ['`Not signed in`', 'CI나 파이프에서는 로그인을 묻지 않습니다. `AXIOTH_PROD_TOKEN`을 넣습니다.'],
      ['`This account cannot open project`', '다른 계정으로 로그인했거나 프로젝트가 보관되었습니다. `axioth link`로 내 프로젝트를 고릅니다.'],
      ['`Pushed: 0 new` 인데 파일이 없다', '연결한 폴더에 모델 파일이 없습니다. `axioth status`로 폴더를 보고 `axioth link --dir <폴더>`로 바꿉니다.'],
      ['`SyntaxError`가 나며 멈춘다', 'Node.js가 너무 오래되었습니다. 20 이상으로 올립니다.'],
    ] } },

    { h: '다음 단계', id: 'next' },
    { go: [
      { href: '/docs', title: '다른 문서', note: 'AI 에이전트 연결, 공개 온톨로지 찾기' },
      { href: '/mcp', title: 'AI 에이전트 연결 (MCP)', note: 'Claude Code, Codex, Cursor에서 Hub의 용어를 찾고 확인합니다.' },
      { href: '/make/board', title: '질문 보드', note: 'CQ로 온톨로지의 범위와 진척을 봅니다.' },
    ] },
  ],
};

const CLI_EN: Page = {
  title: 'Getting started with the Axioth CLI',
  seoTitle: 'Getting started with the Axioth CLI: push an ontology repository to Workspace',
  lede: 'A command-line tool that uploads the ontology, SHACL shapes, SPARQL queries and CQ list in your repository to an Axioth Workspace project. Use axioth connect to preview the destination and files.',
  description: 'Install the axioth CLI, sign in by allowing it once in the browser, and upload your repository’s ontology files to a Workspace project with axioth push.',
  published: '2026-12-15',
  updated: '2026-12-17',
  keywords: ['axioth CLI', 'Axioth Workspace', 'ontology repository', 'SHACL', 'SPARQL', 'CI'],
  blocks: [
    { h: 'Quick start', id: 'quick-start' },
    { code: QUICK, copy: true },
    { p: 'Approve sign-in in your browser and choose a project. `axioth connect` saves the link and previews files. Review them before running `axioth push`.' },

    { h: 'Prerequisites', id: 'prerequisites' },
    { ul: [
      `An Axioth Workspace account. Sign up with an invitation at [workspace.axioth.com](${WS}).`,
      'At least one Workspace project. Create one with New project on the Workspace home page.',
      'Node.js 20 or later. Check with `node -v`; if it is missing, install it from [nodejs.org](https://nodejs.org).',
    ] },

    { h: 'Installing the CLI', id: 'install' },
    { tabs: { group: 'os', items: [
      { id: 'install-unix', label: 'macOS · Linux · WSL', blocks: [
        { code: INSTALL_SH, copy: true },
        { p: 'This puts one file at `~/.local/bin/axioth` and, if that folder is not on your PATH, adds it to your shell profile (`~/.zshrc`, `~/.bashrc`). Open a new terminal and check with `axioth help`.' },
      ] },
      { id: 'install-windows', label: 'Windows', blocks: [
        { code: INSTALL_PS, copy: true },
        { p: 'Run it in PowerShell. It installs to `%LOCALAPPDATA%\\axioth` and adds that folder to your user PATH. Open a new PowerShell window and check with `axioth help`.' },
      ] },
      { id: 'install-none', label: 'Without installing', blocks: [
        { code: NO_INSTALL, copy: true },
        { p: 'The CLI is one file with no dependencies, so you can download and run it. Start every command with `node axioth-workspace.mjs`. CI uses this.' },
      ] },
    ] } },

    { p: 'Install from any folder. Nothing is written into your repository; you get one `axioth` command for the whole computer.' },

    { h: 'Updating the CLI', id: 'update' },
    { p: 'Run the install command again to get the latest version. Your sign-in and project link stay.' },

    { h: 'Your first push', id: 'first-push' },
    { p: 'Run from the repository root. Copy the command from the project’s Files tab in Workspace to select that project directly.' },
    { code: `cd ~/work/kmeta-demo\naxioth connect ${WS}`, copy: true },
    { h3: '1. Allow it in the browser', id: 'sign-in' },
    { p: 'Your browser opens on Allow the CLI on this computer? (sign in to Workspace first if needed). Check that the code matches the one in the terminal and press Allow. Then close the page and go back to the terminal.' },
    { note: 'The token is made on your computer; only its fingerprint goes to the browser. If the code differs, or someone else sent you the link, do not allow it.' },
    { h3: '2. Pick the project', id: 'link' },
    { p: 'With a Workspace address, choose from the list or use the only available project automatically. The CLI detects the model folder and saves the link under `.axioth/`.' },
    { h3: '3. Preview files', id: 'upload' },
    { code: FIRST_OUT },
    { p: 'Check the address and files before uploading. If several links exist, select the same project when prompted.' },
    { code: 'axioth push', copy: true },

    { h: 'Pushing changes', id: 'push' },
    { code: 'axioth push', copy: true },
    { code: AGAIN_OUT },
    { ul: [
      'Files are compared by content (SHA-256); only new (`+`) and changed (`~`) files go up.',
      'It works from any subfolder of the repository.',
      '`--dry-run` lists what would go without uploading.',
      '`--prune` also deletes from the project the files you deleted in the repository.',
    ] },

    { h: 'Checking the status', id: 'status' },
    { code: STATUS_OUT },
    { p: '`axioth open` opens the linked project in your browser.' },

    { h: 'Which files go up', id: 'files' },
    { table: { head: ['Uploaded', 'Skipped'], rows: [
      ['RDF: `.ttl` `.owl` `.rdf` `.nt` `.jsonld` `.trig` `.n3`', 'Source code, documents, images'],
      ['SPARQL: `.rq` `.sparql`', 'JSON other than the files on the left'],
      ['`manifest.json` (CQ list), `rules.json`, judgement result JSON', 'Files over 5 MB'],
      ['Files under `vendor/`', 'Tool folders such as `.git` `.venv` `node_modules` `dist`'],
    ] } },
    { p: 'Paths start with the linked folder’s name (`backend/ontology/kmeta.ttl`), the same as dropping that folder on the Workspace Files tab, so you can mix both. A project holds up to 500 files, 50 MB in all.' },

    { h: 'Where things go', id: 'where' },
    { table: { head: ['What', 'Where', 'Created'], rows: [
      ['The CLI', '`~/.local/bin/axioth` (Windows: `%LOCALAPPDATA%\\axioth`)', 'When you install. One per computer, whichever folder you install from.'],
      ['Sign-in', '`~/.config/axioth/credentials.json` (readable only by you)', 'At the first sign-in. One per computer, so you do not sign in again for each repository.'],
      ['Project link', '`.axioth/project.prod.json` / `.axioth/project.dev.json`', '`axioth connect`'],
    ] } },
    { p: 'The link file holds the Workspace address, the project id and name, and the folder to upload (for example `backend`), relative to the folder the file is in. No secret.' },
    { ul: [
      'Make the first `connect` at the top of the repository. Run it first in a subfolder (say `backend/queries`) and the link file lands there, with the upload folder decided from there.',
      'After that, run it from any subfolder: the CLI walks up from the current folder to the nearest `.axioth/`.',
      'The first `connect` in another repository asks only for the project, not for a sign-in.',
    ] },
    { note: 'To keep the link file out of the repository, run `echo .axioth/ >> .git/info/exclude` there once; the shared `.gitignore` is not touched. To push from CI, commit it instead (see the CI section).' },

    { h: 'Using another project or folder', id: 'relink' },
    { code: LINK_EN, copy: true },
    { p: '`--as <prefix>` changes the path prefix; `--as .` uploads without one. `axioth unlink` removes the link.' },

    { h: 'Pushing from CI', id: 'ci' },
    { p: 'CI has no browser, so give it a token.' },
    { ul: [
      'In Workspace, create a token for CI under Account → API tokens.',
      'Store it as the `AXIOTH_PROD_TOKEN` secret of the repository.',
      'Commit `.axioth/project.prod.json`. It holds no secret.',
    ] },
    { tabs: { group: 'ci', items: [
      { id: 'ci-github', label: 'GitHub Actions', blocks: [{ code: GH, copy: true }] },
      { id: 'ci-gitlab', label: 'GitLab CI', blocks: [{ code: GL, copy: true }, { p: 'Add the variable under Settings → CI/CD → Variables, masked.' }] },
    ] } },
    { note: 'A project belongs to the account that made it. CI uses that account’s token, and someone signed in with another account cannot push to it.' },

    { h: 'Signing out', id: 'logout' },
    { p: '`axioth logout` forgets the sign-in on this computer and revokes the token on the server. Revoking the `CLI · computer name` token under Account → API tokens does the same.' },

    { h: 'Commands', id: 'commands' },
    { table: { head: ['Command', 'What it does'], rows: [
      ['`axioth connect <URL>`', 'Link by Workspace or project URL and preview files.'],
      ['`axioth push`', 'Uploads changed model files; the first time it also signs in and links. `--dry-run`, `--prune`'],
      ['`axioth status`', 'Sign-in, linked project and pending changes'],
      ['`axioth open`', 'Opens the linked project in the browser'],
      ['`axioth login`', 'Signs in through the browser. `--no-browser` only prints the address'],
      ['`axioth link [project]`', 'Changes the project and folder. `--dir`, `--as`'],
      ['`axioth logout`', 'Signs out and revokes the token'],
      ['`axioth unlink --env prod`', 'Removes `.axioth/project.prod.json`'],
      ['`axioth help`', 'All commands'],
    ] } },

    { h: 'Troubleshooting', id: 'troubleshooting' },
    { table: { head: ['Symptom', 'Fix'], rows: [
      ['`axioth: command not found`', 'Open a new terminal after installing. If it persists, check that `~/.local/bin` (Windows: `%LOCALAPPDATA%\\axioth`) is on your PATH.'],
      ['The browser does not open', 'Over SSH, on a remote server or in a container there is no browser. Open the printed address in a browser on any computer and allow it.'],
      ['"You already have 10 API tokens"', 'Revoke an unused token under Account → API tokens, then allow again.'],
      ['`Not signed in`', 'In CI or a pipe the CLI does not ask to sign in. Set `AXIOTH_PROD_TOKEN`.'],
      ['`This account cannot open project`', 'You signed in with another account, or the project was archived. Run `axioth link` to pick one of yours.'],
      ['`Pushed: 0 new` and no files', 'The linked folder has no model files. Check the folder with `axioth status` and change it with `axioth link --dir <folder>`.'],
      ['It stops with `SyntaxError`', 'Node.js is too old. Use 20 or later.'],
    ] } },

    { h: 'Next steps', id: 'next' },
    { go: [
      { href: '/docs', title: 'More docs', note: 'Connect AI agents, find public ontologies' },
      { href: '/mcp', title: 'Connect AI agents (MCP)', note: 'Look up and check Hub terms from Claude Code, Codex or Cursor.' },
      { href: '/make/board', title: 'Question board', note: 'See an ontology’s scope and progress through its CQs.' },
    ] },
  ],
};

export const DOCS: Doc[] = [{ slug: 'workspace-cli', page: { en: CLI_EN, ko: CLI_KO } }];

// 가이드 목록에 함께 보이는, 다른 곳에 있는 안내.
export const OTHER_DOCS: { href: string; title: { en: string; ko: string }; note: { en: string; ko: string } }[] = [
  {
    href: '/mcp',
    title: { en: 'Connect AI agents (MCP)', ko: 'AI 에이전트 연결 (MCP)' },
    note: { en: 'Use the Hub from Claude Code, Codex, Cursor and other MCP clients.', ko: 'Claude Code, Codex, Cursor 같은 MCP 클라이언트에서 Hub를 씁니다.' },
  },
  {
    href: '/learn',
    title: { en: 'Learn ontologies', ko: '온톨로지 배우기' },
    note: { en: 'Lessons from first concepts to SHACL and mapping.', ko: '기본 개념부터 SHACL과 매핑까지 단계별 강의.' },
  },
];
