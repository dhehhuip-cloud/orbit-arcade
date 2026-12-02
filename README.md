# Orbit Arcade

솔라 만 관광, 친구 파티, 코인 노다지, 달빛 알 구조대와 펄스 아레나가 있는 3D 브라우저 게임입니다. 이 GitHub 저장소가 게임의 개발 원본입니다.

웹 브라우저에서 바로 플레이할 수 있습니다. 게임 상세의 **링크 공유**로 같은 게임의 입장 화면을 열 수 있습니다.

플레이하려면 Orbit Arcade 계정으로 로그인합니다. 가입 시 고유 프로필을 만들고 친구와 코인을 계정에 저장합니다.

**[Orbit Arcade 플레이](https://dhehhuip-cloud.github.io/orbit-arcade/)**

## GitHub에서 개발하기

1. 저장소의 **Code → Codespaces → Create codespace on main**을 눌러 브라우저에서 VS Code를 엽니다.
2. 터미널에서 아래 명령을 실행합니다.
3. **Ports**에 나타난 **8787 · Orbit Arcade**를 엽니다. 코드 변경 시 서버가 다시 빌드됩니다.

~~~sh
npm run dev
~~~

PC의 VS Code에서도 같은 방식으로 실행할 수 있습니다. Node.js 24를 설치한 뒤 저장소를 받아 처음에 npm ci를 실행하세요.

~~~powershell
git clone https://github.com/dhehhuip-cloud/orbit-arcade.git
cd orbit-arcade
npm ci
npm run dev
~~~

PC에서는 [http://127.0.0.1:8787](http://127.0.0.1:8787)을 엽니다. 개발용 D1에 스키마가 자동 적용되며 테스트 계정과 코인은 로컬 .wrangler 폴더에 저장됩니다.

## 수정할 파일

| 작업 | 경로 |
| --- | --- |
| 메뉴와 모바일 UI | public/index.html, public/style.css |
| 맵, 충돌, 밸런스, NPC 대사 | public/world.js |
| 3D 모델·장식 | public/coast.js, public/coast-detail.js, public/adventures-view.js |
| 로그인과 실시간 멀티플레이 | worker/account.js, worker/index.js, worker/friends.js |
| DB 변경 | drizzle/의 새 SQL 마이그레이션 |
| 환경음·음악 | public/coast-audio.js, public/expansion.js |
| NPC 음성 | public/audio/npc/dialogue.json 및 같은 폴더의 MP3 |

NPC 음성 파일을 붙이려면 dialogue.json에 있는 파일명을 사용해 MP3를 같은 폴더에 추가합니다. 빌드가 파일을 찾아 Pages와 Worker에 포함합니다. 연결된 파일이 없는 대사는 브라우저의 한국어 음성 합성을 사용하며, 화면 자막도 함께 나옵니다.

## GitHub Pages 배포

PR에서 게임 및 Worker 빌드와 D1 스키마 적용을 검사합니다. main에 병합하면 **Publish Orbit Arcade Pages**가 게임 화면을 공개 주소에 배포합니다. 플레이 중인 계정·코인·친구 데이터는 현재 운영 API를 사용합니다.

## 독립 서버 배포

서버도 이 저장소의 코드로 Cloudflare Workers에 배포할 수 있습니다. Worker가 게임 화면, API, 실시간 멀티플레이를 한 주소에서 제공합니다.

1. Cloudflare에서 D1 데이터베이스를 만듭니다.
2. GitHub 저장소의 **Settings → Secrets and variables → Actions**에 아래 값을 등록합니다.
3. **Actions → Deploy Orbit Arcade → Run workflow**를 실행합니다.
4. 새 서버에 기존 데이터를 복원하고 검증한 뒤 GitHub Actions의 ORBIT_API_ORIGIN 변수에 Worker의 HTTPS 주소를 넣습니다. **Publish Orbit Arcade Pages**를 다시 실행하면 플레이 주소는 그대로 두고 API 서버를 바꿀 수 있습니다.

| 구분 | 이름 | 값 |
| --- | --- | --- |
| Variable | CLOUDFLARE_ACCOUNT_ID | Cloudflare 계정 ID |
| Variable | ORBIT_D1_DATABASE_ID | 대상 D1 데이터베이스 ID |
| Variable (선택) | ORBIT_D1_DATABASE_NAME | 기본값 orbit-arcade |
| Variable (선택) | ORBIT_WORKER_NAME | 기본값 orbit-arcade |
| Variable (선택) | ORBIT_API_ORIGIN | Pages에서 연결할 HTTPS API 주소 |
| Secret | CLOUDFLARE_API_TOKEN | 대상 계정의 Workers 배포 및 D1 관리 토큰 |

## 운영 데이터 이어서 사용하기

drizzle 폴더에는 테이블 구조와 변경 이력이 들어 있습니다. 계정, 닉네임, 코인, 친구와 수집 기록은 기존 운영 D1에 있습니다. 새 D1에 스키마를 적용하고, 권한 있는 원본 DB의 데이터 전용 백업을 확보한 뒤 별도로 복원해야 이어서 쓸 수 있습니다. 로그인 세션과 접속 중인 방 기록은 새 주소에서 새로 시작하는 편이 좋습니다. 기존 저장 기록을 이어 쓸 경우 새 주소를 공유하기 전에 계정 로그인, 코인 잔액과 친구 목록을 대조합니다.

[GitHub 소스 업로드 안내](https://docs.github.com/en/migrations/importing-source-code/using-the-command-line-to-import-source-code/adding-locally-hosted-code-to-github) · [Cloudflare GitHub Actions 안내](https://developers.cloudflare.com/workers/ci-cd/external-cicd/github-actions/) · [D1 백업 안내](https://developers.cloudflare.com/d1/best-practices/import-export-data/)
