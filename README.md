# FIT MAP

내가 입어보고 만족한 옷(기준 옷)의 실측을 기준으로, 다른 브랜드 상품이 나에게 어떻게 맞을지 비교해 주는 의류 핏 비교 모바일 웹서비스예요. 남성복 위주로 시작해 여성복을 덧붙이고 있어요.
'AI 실무활용과 스마트비즈니스' 기말 팀 프로젝트(발표 2026-12-11)로 만들었어요.

- 배포 주소: https://fitmap-woad.vercel.app
- 작업 규칙: [CLAUDE.md](./CLAUDE.md) (팀원과 Claude Code가 같은 규칙으로 작업하기 위한 문서)

## 핵심 기능

| 기능 | 설명 |
| --- | --- |
| 기준 옷 등록 | 만족했던 옷의 실측을 직접 입력하거나 FIT MAP 상품에서 불러와요. 여러 벌 등록하고 상의·하의 대표를 정할 수 있어요. |
| 상품 탐색 | 홈(검색·추천 상품 슬라이드), 카테고리별·브랜드별 상품 목록. 기준 옷이 있으면 목록에 핏 유사도가 같이 보여요. |
| 핏 비교 | 상품의 사이즈별 실측을 기준 옷과 비교해 부위별 차이, 핏 유사도, 추천 사이즈를 보여줘요. |
| 트레이싱지 겹쳐 보기 | 상품 사진 위에 내 기준 옷 모양을 반투명 종이처럼 겹쳐요. 상품이 더 큰 곳은 빨강, 작은 곳은 파랑으로 표시하고, 차이 나는 부위는 막대로 크게 보여줘요. |
| AI 비교 분석 | 리뷰 요약과 기준 옷 대비 종합 의견을 보여줘요. API 키가 없으면 계산 결과로 만든 문장이 나와요. |
| 리뷰 편집자 화면 | 편집자가 리뷰 요약을 직접 쓰거나 AI로 초안을 만들고, '모두에게 바로 적용'으로 반영해요. |
| 회원 | 이메일 회원가입·로그인(Supabase Auth), 비회원으로 둘러보기. |
| 마이페이지 | 등급, 기준 옷 목록, 찜, 최근 본 상품, 설정. |

## 기술 스택

- Next.js 16 (App Router) · React 19 · TypeScript · Tailwind CSS 4
- 데이터: `data/*.json` 파일 (상품·브랜드·리뷰 요약·트레이싱지 사진 정보)
- 기준 옷·찜·최근 본 상품: 브라우저 localStorage (`src/lib/storage.ts`)
- 회원·리뷰: Supabase (Auth, 편집자 요약 `review_overrides` 표, 회원 리뷰 `user_reviews` 표)
- AI: 서버 API Route에서 호출 (`/api/opinion`, `/api/reviews/summarize`)
- 배포: GitHub → Vercel 자동 배포 (PR마다 미리보기 주소 생성)

## 폴더 구조

```
src/app/            화면(라우트)과 API
  products/[productId]  상품 상세 · 핏 비교 · 트레이싱지 · 리뷰 요약 · 리뷰 쓰기
  compare/[productId]   비교 결과 자세히(사이즈 바꿔 보기 · AI 비교 분석)
  register, mypage, settings, login, signup, editor …
  api/opinion           AI 종합 의견
  api/reviews/*         리뷰 AI 요약 · 바로 적용 · PR 기록 · 회원 리뷰 불러오기
src/components/     공통 UI (FitOverlay 트레이싱지, GarmentDrawing 옷 도식, FitVerdict 등)
src/lib/            fit.ts(실측 비교 계산), prompts.ts(AI 프롬프트), storage.ts, auth.ts, data.ts
src/types/fitmap.ts 공통 타입
data/               products.json, brands.json, review-summaries.json, overlay-photos.json
public/images/      상품 사진(배경 제거, 수업 시연용)
scripts/            check-data.ts(데이터 형식 검사)
supabase/           review_overrides · user_reviews 표 만드는 SQL(SQL Editor에서 한 번씩 Run)
```

## 내 컴퓨터에서 실행

Node.js 20 이상이 필요해요.

```bash
npm install
npm run dev
```

http://localhost:3000 을 열고, 개발자도구(F12)에서 모바일 보기(375px)로 보면 돼요.
환경변수 없이도 모든 화면이 동작해요(로그인은 시연용, AI는 고정 문장).

## 환경변수

`.env.example`을 복사해 `.env.local`로 만들고 값을 넣어요. `.env.local`은 커밋하지 않아요. 배포에서는 Vercel → Settings → Environment Variables에 넣고 다시 배포해요.

| 이름 | 용도 | 없으면 |
| --- | --- | --- |
| `ANTHROPIC_API_KEY` | AI 종합 의견, 리뷰 AI 요약(Claude Haiku, 지금 배포에 설정됨) | 고정 문장, 리뷰는 직접 쓰기 |
| `GEMINI_API_KEY` (선택) | Claude 키가 없거나 Claude 호출이 실패할 때 쓰는 무료 예비(Google AI Studio에서 발급) | 예비 없이 고정 문장 |
| `EDITOR_PASSWORD` | 편집자 화면의 AI 요약·바로 적용·PR 기록 | 그 기능만 막힘 |
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | 회원가입·로그인, 바로 적용된 리뷰 읽기 | 시연용 로그인 |
| `SUPABASE_SECRET_KEY` | 리뷰 '모두에게 바로 적용'(서버 전용) | 이 기기 미리 보기만 |
| `GITHUB_TOKEN` (선택) | 리뷰 요약을 데이터 파일 PR로 기록 | JSON 복사로 대체 |

## 확인 명령

```bash
npm test             # 실측 비교 계산 · 등급 테스트
npm run check:data   # 상품·사진·리뷰 데이터 형식 검사 (데이터 PR 전 필수)
npm run lint
npm run build        # 배포 전 빌드 확인
```

## 데이터

- 상품 117개, 브랜드 12개. 원본은 팀이 브랜드 공식 페이지에서 조사한 구글 시트예요. 시트에 없는 값은 채우지 않아요.
- 실측은 단면(cm) 기준으로 비교하고, 둘레·인심·화장처럼 기준이 다르면 `measurementBasis`에 적어 둬요.
- 상품 사진은 공식 상품 페이지 사진을 수업 과제 시연용(비상업)으로만 쓰고, 화면에 출처를 표시해요. 사이트는 검색 엔진 비노출이고 발표 후 사진을 지워요.
- 리뷰 요약은 팀이 무신사·공식몰 리뷰를 읽고 정리한 문장이에요. 앱이 리뷰를 수집하지 않아요.

## AI 사용 원칙

- 숫자(실측 차이, 핏 유사도, 추천 사이즈)는 `fit.ts`가 계산하고, AI는 그 결과를 설명만 해요.
- AI가 만든 리뷰 요약은 편집자가 읽고 고친 뒤에만 화면에 반영돼요.
- "핏 유사도"라는 말을 쓰고, "딱 맞아요"·"보장" 같은 단정 표현은 쓰지 않아요.
- 자세한 AI 사용 내역은 팀 공유 문서 'FIT MAP AI 사용 명세표'를 참고해요.

## 협업 방식

- `main`은 배포 브랜치예요. 기능별 브랜치(`feat/…`)에서 작업하고 PR로만 병합해요.
- PR을 올리면 Vercel 미리보기 주소에서 화면을 확인한 뒤 병합해요.
- `CLAUDE.md`, `src/types/fitmap.ts`, `src/lib/fit.ts`를 고친 PR은 팀에 알려요.
