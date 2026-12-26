# GreedyReader

AI 독서노트 웹앱. 책을 기록하고 메모를 남기는 무료 기능과, 독서 DNA 분석·맞춤 도서 추천 등 Claude API 기반 AI 기능(구독 예정)을 제공합니다.

## 기술 스택

| 영역 | 기술 |
|---|---|
| Frontend | React 18, TypeScript, Vite, Tailwind CSS, TanStack Query, React Router |
| Backend | Node.js, Express, TypeScript, Drizzle ORM, SQLite (better-sqlite3) |
| 인증 | Authentik OIDC |
| AI | Anthropic Claude API |
| 도서 검색 | 네이버 책 검색 Open API |
| 패키지 관리 | pnpm workspaces (모노레포) |

## 프로젝트 구조

```
GreedyReader/
├── frontend/          # React 앱 (포트 3002)
├── backend/           # Express API 서버 (포트 8002)
├── package.json       # 루트 워크스페이스 스크립트
└── pnpm-workspace.yaml
```

## 로컬 실행

### 사전 준비

- Node.js 22
- pnpm (`npm install -g pnpm`)
- 로컬 콜백을 등록한 [Authentik OIDC 애플리케이션](https://docs.goauthentik.io/add-secure-apps/providers/oauth2/create-oauth2-provider/)
- [네이버 개발자 센터](https://developers.naver.com) 앱 등록 (검색 > 책 API 활성화)

### 1. 저장소 클론 및 의존성 설치

```bash
git clone <repository-url>
cd GreedyReader
pnpm install
```

### 2. 환경변수 설정

**`backend/.env`** 파일 생성:

```env
AUTHENTIK_ISSUER=https://auth.example.com/application/o/greedyreader-local/
AUTHENTIK_CLIENT_ID=greedyreader-local
AUTHENTIK_CLIENT_SECRET=...
AUTHENTIK_REDIRECT_URI=http://localhost:3002/api/auth/authentik/callback
NAVER_CLIENT_ID=...
NAVER_CLIENT_SECRET=...
CLAUDE_API_KEY=           # AI 기능 사용 시 필요
CLAUDE_MODEL=claude-sonnet-4-6
PORT=8002
```

프런트엔드는 기본적으로 같은 출처의 API를 사용합니다. 별도 API 주소가 필요한 경우 `frontend/.env.local`에 `VITE_API_BASE_URL`을 설정합니다. 네이버 키는 개발자 센터의 내 애플리케이션에서 확인합니다.

### 3. 실행

```bash
# 프론트엔드 + 백엔드 동시 실행
pnpm dev

# 개별 실행
pnpm frontend:dev    # http://localhost:3002
pnpm backend:dev     # http://localhost:8002
```

SQLite DB 파일(`greedy-reader.db`)은 백엔드 서버 최초 실행 시 자동으로 생성됩니다.

### Authentik 로그인

Authentik의 기밀 클라이언트는 `openid profile email` 범위와 고정 사용자 UUID를 사용합니다. 운영 콜백은 `https://read.greedylabs.kr/api/auth/authentik/callback`입니다. 로컬 개발에는 별도 클라이언트를 사용하고 `http://localhost:3002/api/auth/authentik/callback`을 등록합니다. Vite가 `/api` 요청을 백엔드의 8002번 포트로 전달합니다.

기존에 연결한 사용자는 SQLite에 저장된 같은 사용자 ID로 책과 메모를 엽니다. 신규 사용자는 Authentik에서 인증을 완료하고 처음 로그인하면 빈 서재를 받습니다.

### 4. 빌드

```bash
pnpm build
```

## 주요 기능

- **서재 관리** — 책 검색(네이버 API)으로 등록, 읽는 중 / 완독 / 위시리스트 상태 관리
- **독서 기록** — 읽기 시작일, 완독일, 별점 기록
- **메모** — 책별 메모 및 인용구 저장
- **통계** — 독서 현황 통계 (개발 중)
- **AI 기능** — 독서 DNA 분석, 맞춤 도서 추천 (구독, 개발 중)

## API 엔드포인트

| Method | Path | 설명 |
|---|---|---|
| GET | `/health` | 헬스체크 |
| GET | `/api/v1/books` | 서재 목록 조회 |
| POST | `/api/v1/books` | 책 등록 |
| GET | `/api/v1/books/:id` | 책 상세 조회 |
| PATCH | `/api/v1/books/:id` | 책 정보 수정 |
| DELETE | `/api/v1/books/:id` | 책 삭제 |
| GET | `/api/v1/books/:id/memos` | 메모 목록 |
| POST | `/api/v1/books/:id/memos` | 메모 추가 |
| DELETE | `/api/v1/books/:id/memos/:memoId` | 메모 삭제 |
| GET | `/api/v1/search/books?query=` | 도서 검색 |

## 기타

```bash
# DB 스튜디오 (테이블 시각적으로 확인)
pnpm --filter @greedy-reader/backend run db:studio
```
