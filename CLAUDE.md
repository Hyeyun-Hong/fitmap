# FIT MAP — Claude Code 작업 규칙

이 파일은 팀원 4명의 Claude Code가 같은 규칙으로 코드를 만들게 하기 위한 문서다. 작업 전에 반드시 읽고, 규칙을 바꿔야 하면 PR로 이 파일부터 고친다.

## 프로젝트 한 줄 요약

온라인으로 옷을 자주 사는 2030 사용자가 이미 입어보고 만족한 옷(기준 옷)의 실측을 입력하면, 다른 브랜드 상품의 사이즈별 실측과 비교해 핏 유사도·추천 사이즈·AI 리뷰 요약을 보여주는 모바일 웹서비스. 'AI 실무활용과 스마트비즈니스' 기말 프로젝트, 발표 2026-12-11.

## 범위

**발표까지 만든다 (MVP)**: 상단 헤더(좌 카테고리 메뉴 · 가운데 FIT MAP 로고 → 홈 · 우 프로필 → 마이페이지), 홈(검색 · 추천 상품 슬라이드 · 프로모션), 카테고리별·브랜드별 상품 목록, 상품 상세(핏 비교 · 트레이싱지 겹쳐 보기 · AI 비교 분석), 비교 결과, 마이페이지(요금제 · 기준 옷 목록 · 찜 · 최근 본 상품 · 설정), 기준 의류 등록, 공식 상품 페이지 이동. 하단 탭바는 쓰지 않는다.

**시간이 남으면**: 비교함, 측정 가이드 그림, 실제 브랜드 프로모션(제휴 확인 후), 등급 기준 확정.

**회원**: 회원가입·로그인·로그아웃만 Supabase Auth(무료 플랜)로 실제 동작한다. 비회원은 FIT MAP 상품에서 불러온 옷만 기준 옷으로 등록할 수 있고, 내 옷을 직접 재서 입력하기와 직접 찍은 사진 올리기, 리뷰 쓰기, 찜(상품·브랜드)은 회원 기능이다. 비회원이 하트를 누르면 로그인 안내(`MemberOnlySheet`)를 띄우고, 이 기기에 남은 찜 기록도 비회원에게는 보여주지 않는다. 비회원은 요금제와 상관없이 기준 옷 1개, 핏 비교는 이 기기에서 평생 1회(`grade.ts`의 `GUEST`)이고, 회원은 요금제 한도를 따른다. 계정에는 이메일·닉네임만 둔다. 기준 옷·찜·최근 본 상품은 계정에 저장하지 않고 지금처럼 이 기기 localStorage에 둔다. Supabase 설정이 없으면(로컬·설정 전 미리보기) 시연용 로그인으로 동작한다.

**여성 상품**: 성별 필드나 남녀 탭은 두지 않는다. 여성 라인은 별도 브랜드로 넣는다(예: `musinsa-standard-woman` 무신사 스탠다드 우먼). 핏 비교 계산은 성별을 보지 않는다. 여성 상품은 상의와 바지만 넣는다(스커트·원피스는 비교 항목이 달라 넣지 않는다).

**리뷰 바로 적용**: 편집자가 고친 리뷰 요약은 Supabase `review_overrides` 표(상품 ID → 요약 JSON) 하나에 저장해 모두에게 바로 보여준다. 표 만드는 SQL은 `supabase/review_overrides.sql`.

**요금제(목업)**: 결제 연동 없이 구매·구독 상태만 localStorage(`fitmap.plan.v2`)에 저장한다. 가격·횟수·등록 한도·유효기간은 `grade.ts`의 `PLANS` 한 곳에서만 정하고 화면 문구도 그 숫자로 만든다.
| 구분 | 비기너 | 핏 패스 | 프리미엄 |
|---|---|---|---|
| 가격 | 무료 | 990원 / 10회권 | 2,900원 / 월 |
| 결제 방식 | 기본 무료 | 일회성 결제, 유효기간 6개월 | 월 정기 구독 |
| 기준 의류 등록(상의+하의 합계) | 최대 1개 | 최대 5개 | 무제한 |
| 핏 비교 | 최초 3회 | 10회 추가 | 무제한 |
- 핏 비교는 "핏 비교하기"를 누를 때 1회 차감하고, 같은 상품·같은 기준 옷으로 이미 연 비교는 차감하지 않는다. 무료 횟수 → 만료일이 빠른 핏 패스 순으로 쓴다.
- 남은 핏 비교가 0회(비기너 무료 소진, 핏 패스 소진·만료)이거나 한도보다 많이 등록돼 있으면 기준 옷은 지우지 않고 조회만 가능(추가·수정·삭제 불가)하다. 비교 버튼은 비활성화하고 "핏 패스/프리미엄으로 계속 비교하기"를 안내한다.

**회원 리뷰**: 회원은 상품 상세 아래 '리뷰 쓰기'로 산 사이즈 · 사이즈 느낌(작아요·정사이즈예요·커요) · 착용 후기를 상품당 한 번 남긴다. Supabase `user_reviews` 표에 저장한다(`supabase/user_reviews.sql`). 사이즈 느낌 개수는 리뷰 요약 막대에 바로 더하고(AI 없이 개수만), 글은 편집자가 `/editor`에서 불러와 AI 요약에 넣고 확인한 뒤 '모두에게 바로 적용'할 때 반영된다(반영된 리뷰는 `included`로 표시해 두 번 세지 않는다). DB는 `review_overrides`와 `user_reviews` 두 표만 쓴다.

**만들지 않는다**: 사용자 데이터 DB(기준 옷·찜을 계정에 저장), 소셜 로그인, 회원 탈퇴·비밀번호 찾기, 크롤링·실시간 수집, 결제, 무신사 할인 탐지·코디 추천 등 이전 기획 기능.

## 기술 스택

- Next.js (App Router) + TypeScript + Tailwind CSS
- 데이터: `data/*.json` 파일 (DB 없음)
- 기준 옷 · 찜 · 최근 본 상품 저장: 브라우저 localStorage (`src/lib/storage.ts`에서만 접근)
- AI: Next.js API Route에서 `src/lib/ai.ts`의 `askAI()`로 호출. `ANTHROPIC_API_KEY`가 있으면 Claude(지금 배포에 설정됨). 없거나 Claude 호출이 실패하면 `GEMINI_API_KEY`가 있을 때 구글 Gemini 무료 등급으로 예비 호출(기본 `gemini-3.1-flash-lite`, `GEMINI_MODEL`로 변경)
- 회원: Supabase Auth(`@supabase/supabase-js`), `src/lib/auth.ts`에서만 접근. 환경변수 `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`(브라우저에 노출돼도 되는 공개 키). 세션 토큰은 라이브러리가 localStorage `fitmap.supabase.auth`에 직접 저장한다(storage.ts 규칙의 예외)
- 배포: GitHub → Vercel 자동 배포

## 폴더 구조 (IA 기준)

```
src/
  app/
    layout.tsx                  # 공통 상단 헤더(AppHeader) 포함
    page.tsx                    # 홈: 검색창 · 추천 상품 슬라이드 · 프로모션
    onboarding/page.tsx         # 온보딩(앱을 처음 쓰는 기기에서만, 설정에서 다시 보기): 차별점 5장(문제 · 목록에서 바로 · 하나의 기준 · 후보 2벌만 · 시작, 넘기기 · 건너뛰기) → 회원가입하고 시작 / 로그인 / 비회원으로 둘러보기. 가입·로그인하거나 비회원으로 들어오면 바로 FIT MAP 상품 사진에서 기준 옷 고르기(/onboarding?step=pick) → 이 옷과 핏이 비슷한 상품. 이미 회원이 다시 보면 4장 다음에 바로 고르기
    login/page.tsx              # 로그인 · 비회원으로 둘러보기
    signup/page.tsx             # 회원가입(닉네임 · 이메일 · 비밀번호)
    search/page.tsx             # 검색
    category/[slug]/page.tsx    # 카테고리별 상품 (top, tshirt, bottom, denim, outer …)
    brands/page.tsx             # 브랜드 전체
    brands/[brandId]/page.tsx   # 브랜드별 상품 목록
    products/[productId]/page.tsx  # 상품 상세: 핏 비교 · 트레이싱지 겹쳐 보기 · 리뷰 요약(AI 생성 표시) · 리뷰 쓰기
    compare/[productId]/page.tsx   # 비교 결과(사이즈 바꿔 보기) · AI 비교 분석. 리뷰 요약은 여기 두지 않는다
    mypage/page.tsx             # 마이페이지: 요금제 · 기준 옷 목록 · 메뉴(새 기준 옷 등록, 찜, 최근 본 상품, 설정)
    mypage/likes/page.tsx       # 찜
    mypage/recent/page.tsx      # 최근 본 상품
    register/page.tsx           # 기준 의류 등록
    settings/page.tsx           # 설정 메뉴: 측정 가이드 · 서비스 안내 · 문의 · 로그인/로그아웃
    settings/guide/page.tsx     # 측정 가이드
    settings/about/page.tsx     # 서비스 안내
    settings/contact/page.tsx   # 문의(준비 중)
    basket/page.tsx             # 비교함(준비 중, 메뉴에서는 빠짐)
    closet/page.tsx             # 예전 주소 → /mypage 로 이동만 함
    editor/page.tsx             # 편집자: 모은 리뷰 붙여넣기 → AI 요약 → 확인 후 적용·공개(PR)
    api/opinion/route.ts        # AI 종합 의견
    api/reviews/summarize/route.ts  # 편집자용 리뷰 AI 요약(EDITOR_PASSWORD 필요)
    api/reviews/publish/route.ts    # 편집자 요약을 review-summaries.json PR로 올림(GITHUB_TOKEN 필요)
    api/reviews/apply/route.ts      # 편집자 요약을 모두에게 바로 적용·되돌리기(Supabase, SUPABASE_SECRET_KEY 필요). 넣은 회원 리뷰는 반영됨 표시
    api/reviews/user/route.ts       # 편집자용: 아직 반영 안 된 회원 리뷰 글 불러오기(EDITOR_PASSWORD · SUPABASE_SECRET_KEY 필요)
  components/
    AppHeader.tsx, CategoryDrawer.tsx  # 상단 헤더, 왼쪽 카테고리 메뉴
    Logo.tsx, Splash.tsx        # 로고, 세션당 한 번 뜨는 로고 화면(처음 쓰는 기기는 로고 → /onboarding, 써 본 적 있고 로그인·비회원 선택 전이면 → /login)
    ProductCard.tsx             # 상품 카드(슬라이드·목록 공용)
    FitOverlay.tsx              # 트레이싱지 겹쳐 보기(그림만, 계산은 fit.ts)
    GarmentDrawing.tsx          # 실사 느낌 옷 도식(옷 종류별 모양·디테일, 실측 비례)
    FitVerdict.tsx              # 핏 비교 결론: 사이즈 · 유사도 · 한 줄 요약 · 유사도 기준
    ReviewCard.tsx              # 리뷰 요약('AI 생성' 표시, 더해진 회원 리뷰 수)
    ReviewWriteSheet.tsx        # 리뷰 쓰기 창(회원만)
    MemberOnlySheet.tsx         # 비회원이 회원 기능(찜)을 누르면 뜨는 로그인 안내
    …                           # 그 밖의 공통 UI
  lib/
    fit.ts                      # 실측 비교 계산 (수정 시 테스트 필수)
    useSimilarity.ts            # 상품 목록에 유사도 붙이기(fit.ts 호출)
    grade.ts                    # 요금제(비기너 · 핏 패스 · 프리미엄) 가격·횟수·등록 한도(PLANS)와 남은 횟수·만료·읽기 전용 계산. 숫자는 여기서만 바꾼다
    usePlan.ts                  # 화면용 요금제 훅(로그인 상태 + 저장된 요금제 + 비회원 사용량)
    ai.ts                       # 서버 전용 AI 호출: Claude 먼저, 실패하거나 키가 없으면 무료 Gemini(예비)
    prompts.ts                  # AI 프롬프트, 고정 문장, AI 리뷰 결과 정리(toReviewSummary)
    editorAuth.ts               # 편집자 비밀번호 확인, 서버 키 Supabase 연결(서버 전용)
    storage.ts                  # localStorage 접근(비회원 선택 · 시연용 로그인 기록 포함)
    supabase.ts                 # 브라우저용 Supabase 연결(공개 키)
    auth.ts                     # 회원가입·로그인·로그아웃(Supabase), 로그인 상태 useAccount()
    reviewOverrides.ts          # 바로 적용된 리뷰 요약 읽기, 화면에 보일 요약 useShownReview()(회원 리뷰 개수 포함)
    userReviews.ts              # 회원 리뷰 등록, 상품별 사이즈 느낌 개수 읽기(공개 키로는 글을 못 읽는다)
    data.ts                     # JSON 데이터 읽기, 카테고리 주소 정의(CATEGORY_SLUGS)
  types/
    fitmap.ts                   # 공통 타입 (팀 공유)
data/
  brands.json
  products.json
  review-summaries.json         # 리뷰 요약(상품당 1개, oneLine이 화면 맨 위 한두 줄. 없으면 화면에서 숨김)
  overlay-photos.json           # 트레이싱지에 깔 상품 평면 사진(배율 맞춤점·윤곽). 없으면 도식 그림
public/images/products/         # 상품 사진(배경 제거, <상품ID>.webp). 상품 카드와 트레이싱지에 같이 쓴다
scripts/check-data.ts           # 데이터 형식 검사(npm run check:data)
```

새 페이지나 폴더를 만들 때 위 구조를 따른다. 같은 기능을 다른 위치에 또 만들지 않는다.

## 데이터 규칙

- 타입은 `src/types/fitmap.ts`만 쓴다. 컴포넌트 안에서 비슷한 타입을 새로 정의하지 않는다.
- 상품·브랜드·URL·실측값을 지어내지 않는다. 화면 확인용 더미 데이터가 필요하면 `id`를 `DUMMY-`로 시작하게 하고, 배포 전에 지운다.
- 실측이 없는 항목은 키를 빼거나 `null`. 다른 사이즈나 다른 상품 값으로 추정해서 채우지 않는다.
- 측정 기준이 단면이 아니면 `measurementBasis`에 적는다. 예: 유니클로 허리 둘레 → `{ "waist": "circumference" }`, 인심 → `{ "length": "inseam" }`, 화장 → `{ "sleeve": "center_back" }`.
- `source.url`, `source.checkedAt`(YYYY-MM-DD)을 채운다. 모르면 `null`로 두고 `note`에 이유를 적는다.
- 상품 데이터 원본은 팀 구글 시트(상품 실측 CSV)다. 시트 값을 그대로 옮기고, 시트에 없는 값은 채우지 않는다.
- 상품 사진은 팀이 공식 상품 페이지에서 모은 사진을 수업 과제 시연용(비상업)으로만 쓴다. 배경을 지운 파일을 `public/images/products/<상품ID>.webp`에 두고 `imageUrl`에 적는다. 출처는 `source.note`와 `overlay-photos.json`의 `note`에 적고(화면에 그대로 표시됨), 사이트는 검색 엔진 비노출(noindex)로 두며, 발표가 끝나면 사진을 지운다.
- 트레이싱지 사진(`overlay-photos.json`)은 평면(바닥에 펼친 정면) 사진만 쓰고, 배율 맞춤점과 윤곽은 사진에서 계산해 넣는다. 잘라내기가 어색한 사진은 항목을 빼서 도식 그림으로 보여준다.
- 리뷰 요약은 `data/review-summaries.json` 배열에 상품당 하나씩 넣는다. 리뷰 개수를 모르면 `reviewCount: null`, 리뷰에 언급이 없는 항목은 빈 배열이나 "언급 없음"으로 둔다. 넣은 뒤 `npm run check:data`가 통과해야 PR을 올린다.
- 편집자는 `/editor`에서 요약을 직접 쓰거나 리뷰를 붙여 넣어 AI 요약을 만들 수 있다. AI 결과는 사람이 읽고 고친 뒤에만 적용한다. '모두에게 바로 적용'은 Supabase 표에 저장돼 바로 모두에게 보이고, '이 기기에서만 미리 보기'는 그 브라우저에서만 보인다. 화면 우선순위는 이 기기 미리 보기 > 바로 적용 > `review-summaries.json`이고, 그 위에 아직 반영 안 된 회원 리뷰의 사이즈 느낌 개수를 더한다(`withMemberReviews()`). 발표 뒤 바로 적용된 요약을 남기려면 JSON으로 옮겨 PR로 올린다.

## 계산 규칙 (src/lib/fit.ts)

- 차이, 유사도, 추천 사이즈는 전부 `fit.ts`의 함수로 계산한다. 컴포넌트 안에서 따로 계산하지 않는다.
- 둘레는 ÷2 해서 단면으로 바꿔 비교한다.
- 총장 vs 인심, 소매길이 vs 화장은 서로 비교하지 않고 `basis_mismatch`로 표시한다.
- 비교 가능한 항목이 2개 미만이면 유사도는 `null`("비교 정보 부족").
- 상의와 하의는 서로 비교하지 않는다. 아우터와 일반 상의를 비교하면 경고를 붙인다.
- 차이 해석: |차이| ≤ 1cm "거의 같음", 1~3cm "약간", 3cm 초과 "큼".
- 허용 범위·가중치(`PARAMS`)는 팀이 정한 초기값이다. 바꾸면 `fit.test.ts`도 고치고 `npx tsx --test src/lib/fit.test.ts`가 통과해야 PR을 올린다.

## AI 규칙

- AI는 계산 결과를 설명만 한다. 숫자를 AI에게 계산시키지 않는다.
- 상품별 리뷰 요약은 `data/review-summaries.json`에 저장된 것을 보여준다. 앱이 리뷰를 수집하지 않는다. 편집자가 붙여 넣은 리뷰만 `/api/reviews/summarize`(`REVIEW_ANALYSIS_PROMPT`)로 요약한다. 무료 Gemini면 0원, Claude Haiku면 상품당 1~2원 수준이다.
- 사용자 화면의 실시간 호출은 `/api/opinion` 하나뿐이고, 시스템 프롬프트는 `OPINION_SYSTEM_PROMPT`를 쓴다.
- 편집자 API는 `EDITOR_PASSWORD`가 맞을 때만 동작한다. `SUPABASE_SECRET_KEY`는 서버에서만 쓰고 `NEXT_PUBLIC_`을 붙이지 않는다. `GITHUB_TOKEN`은 이 저장소 Contents·Pull requests 쓰기 권한만 준다.
- 리뷰 요약의 사이즈 딱지(작게 느껴짐·정사이즈·크게 느껴짐·의견 갈림·언급 없음)는 AI가 정하지 않고 `prompts.ts`의 `overallFromRatio()`로 개수에서 계산한다. 한쪽이 60% 이상이면 그쪽, 아니면 의견 갈림, 사이즈 언급이 3개 미만이면 언급 없음.
- AI 호출은 `src/lib/ai.ts`만 거친다. 무료 Gemini는 보낸 내용이 구글 서비스 개선에 쓰일 수 있으니 이름·이메일 같은 개인 정보를 프롬프트에 넣지 않는다.
- API 키는 서버에서만 쓴다(`process.env.ANTHROPIC_API_KEY`, `process.env.GEMINI_API_KEY`). 클라이언트 코드, 커밋, 스크린샷에 키가 나오면 안 된다. `.env.local`은 커밋하지 않는다.
- API 호출이 실패하거나 키가 없으면 `fallbackOpinion()`으로 고정 문장을 보여준다. 화면이 깨지면 안 된다.
- 리뷰 요약이 없는 상품은 AI 리뷰 영역을 숨기고, 종합 의견은 실측만으로 만든다.
- 리뷰 요약에는 'AI 생성' 표시를 붙인다. 회원 리뷰 개수만으로 만든 요약에는 붙이지 않는다.
- 회원 리뷰 글은 편집자가 읽기 전에는 AI에 자동으로 보내지 않는다.

## 화면·문구 규칙

- 모바일 우선 (기준 폭 375px). 데스크톱은 가운데 정렬된 모바일 폭으로 보여줘도 된다.
- 모든 문구는 한국어 존댓말(~요체).
- "핏 정확도"가 아니라 **"핏 유사도"**. "딱 맞아요", "보장" 같은 단정 표현 금지.
- 비교 결과 화면에는 항상 한 줄 안내를 둔다: "실측이 비슷해도 소재와 신축성에 따라 착용감은 다를 수 있어요."
- 상품 상세에 실측 출처(공식 페이지 링크)를 보여준다. 확인일은 데이터에 있을 때만 보여준다(팀 시트 데이터는 확인일을 비워 둔다).
- 프로모션 영역에 실제 브랜드 할인·기획전을 지어내 넣지 않는다. 제휴가 확인되기 전에는 서비스 안내나 빈 자리로 둔다.
- 비교할 수 없는 항목은 숨기지 말고 "비교 불가"로 표시한다.

## Git·브랜치 규칙

- `main`은 배포 브랜치다. 직접 push하지 않고 PR로만 병합한다.
- 브랜치 이름: `feat/home`, `feat/product`처럼 기능 단위로.
- PR을 올리면 Vercel 미리보기 URL에서 화면을 확인한 뒤 다른 팀원 1명이 승인하고 병합한다.
- 병합 전에 `main`을 받아 충돌을 먼저 해결한다. `src/types/fitmap.ts`, `src/lib/fit.ts`, `CLAUDE.md`를 고친 PR은 팀에 알린다.
- 커밋 메시지는 한국어로 무엇을 했는지 한 줄. 예: `상품 상세에 사이즈별 실측표 추가`

## 명령어

```
npm run dev                            # 로컬 실행
npx tsx --test src/lib/fit.test.ts     # 계산 로직 테스트
npm run check:data                     # 상품 이미지 경로 · 리뷰 분석 JSON 형식 검사(데이터 PR 전 필수)
npm run build                          # 배포 전 빌드 확인
```

## 하지 말 것

- 새 라이브러리 추가 (필요하면 PR 설명에 이유를 쓴다)
- DB, 크롤러 코드 추가. 인증은 `src/lib/auth.ts`의 Supabase Auth만, DB는 `review_overrides`·`user_reviews` 표만 쓴다
- 브랜드 사이트 이미지를 직접 링크하기. 다운로드한 사진은 데이터 규칙의 '수업 시연용 상품 사진' 예외로만 쓰고 발표 후 지운다
- 다른 팀원 담당 폴더를 대규모로 고치기 (필요하면 먼저 이야기한다)


@AGENTS.md
