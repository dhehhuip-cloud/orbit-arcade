# Orbit Arcade

솔라 만 관광, 친구 파티, 코인 노다지, 달빛 알 구조대와 펄스 아레나가 있는 3D 브라우저 게임입니다. 이 저장소에는 v20의 게임 클라이언트, 서버와 D1 스키마가 들어 있습니다.

**[Orbit Arcade 플레이](https://dhehhuip-cloud.github.io/orbit-arcade/)** — 현재 운영 중인 공개 게임입니다. 친구에게는 이 링크를 공유하세요. ChatGPT 계정 없이 입장할 수 있으며, 친구 등록에는 Orbit Arcade 계정을 사용합니다.

## 소스 받기

~~~powershell
git clone https://github.com/dhehhuip-cloud/orbit-arcade.git
cd orbit-arcade
~~~

이전 패키지에 포함된 orbit-arcade.bundle 파일로 GitHub 이전 전 커밋 이력을 로컬에서 열 수 있습니다.

## PC에서 실행하기

Node.js 24를 설치한 뒤 저장소 폴더에서 실행합니다.

~~~powershell
npm ci
npm run build
npx wrangler d1 migrations apply DB --local
npx wrangler dev
~~~

브라우저에서 [http://localhost:8787](http://localhost:8787)을 엽니다. 로컬 계정과 저장 기록은 프로젝트의 .wrangler 폴더에 저장됩니다.

## GitHub Pages 배포

main에 변경이 올라오면 Publish Orbit Arcade Pages 워크플로가 게임 화면을 GitHub Pages에 배포합니다. Pages에서 게임을 열면 로그인, 저장, 실시간 멀티플레이는 운영 API와 기존 D1을 사용합니다. 기존 플레이어는 같은 게임 아이디로 로그인할 수 있습니다.

## 별도 Cloudflare Worker 배포

GitHub Actions로 독립 Worker도 배포할 수 있습니다. Worker는 화면과 로그인, 저장, 멀티플레이 API를 같은 주소에서 제공합니다.

1. 새 GitHub 저장소를 만들거나 기존 저장소를 지정합니다. 소스를 비공개로 관리하면서 게임 URL은 공개할 수 있습니다.
2. Cloudflare에서 D1 데이터베이스 orbit-arcade를 만들고 ID를 확인합니다.
3. GitHub 저장소의 **Settings → Secrets and variables → Actions**에서 아래 값을 등록합니다.
4. **Actions → Deploy Orbit Arcade → Run workflow**를 실행합니다. 완료되면 실행 로그에 표시된 Worker URL을 열고, 테스트 계정 두 개로 로그인과 친구 합류를 확인합니다.

| 구분 | 이름 | 값 |
| --- | --- | --- |
| Variable | CLOUDFLARE_ACCOUNT_ID | Cloudflare 계정 ID |
| Variable | ORBIT_D1_DATABASE_ID | 새 D1 데이터베이스 ID |
| Variable (선택) | ORBIT_D1_DATABASE_NAME | 기본값 orbit-arcade |
| Variable (선택) | ORBIT_WORKER_NAME | 기본값 orbit-arcade |
| Secret | CLOUDFLARE_API_TOKEN | 대상 계정의 Workers 배포 및 D1 관리 권한을 가진 토큰 |

## 운영 데이터 이어서 사용하기

drizzle 폴더에는 테이블 구조와 변경 이력이 들어 있습니다. 계정, 닉네임, 코인, 친구와 수집 기록은 기존 운영 D1에 있습니다. 새 D1에 스키마를 적용하고, 권한 있는 원본 DB의 데이터 전용 백업을 확보한 뒤 별도로 복원해야 이어서 쓸 수 있습니다. 로그인 세션과 접속 중인 방 기록은 새 주소에서 새로 시작하는 편이 좋습니다. 기존 저장 기록을 이어 쓸 경우 새 주소를 공유하기 전에 계정 로그인, 코인 잔액과 친구 목록을 대조합니다.

[GitHub 소스 업로드 안내](https://docs.github.com/en/migrations/importing-source-code/using-the-command-line-to-import-source-code/adding-locally-hosted-code-to-github) · [Cloudflare GitHub Actions 안내](https://developers.cloudflare.com/workers/ci-cd/external-cicd/github-actions/) · [D1 백업 안내](https://developers.cloudflare.com/d1/best-practices/import-export-data/)
