# 아파트 시장 모니터링 대시보드

한국부동산원 실거래가격지수 · 행정구역별 거래현황을 보여주는 시장 모니터링 대시보드입니다.
(현재는 목업 데이터로 화면만 동작하는 프로토타입)

---

## 처음이신가요? 여기부터 읽으세요

이 폴더는 "웹사이트 한 채"를 짓는 재료들이 들어 있는 상자입니다.
직접 컴퓨터에 뭘 설치하지 않고도 **인터넷에 올리는 방법**부터 안내합니다.

준비물: GitHub 계정 (무료), 인터넷 브라우저. 그게 전부입니다.

---

## 방법 1 — 설치 없이 올리고 띄우기 (추천)

터미널/명령어 없이, 마우스 클릭만으로 진행합니다.

### 1단계. GitHub에 코드 올리기
1. https://github.com 접속 → 계정 만들기 (이미 있으면 로그인)
2. 오른쪽 위 `+` → **New repository** 클릭
3. Repository name 에 `apt-market-monitor` 입력 → **Create repository**
4. 새로 만든 저장소 화면에서 **uploading an existing file** 링크 클릭
5. 이 폴더 안의 파일들을 **통째로 드래그**해서 올립니다
   - 올릴 것: `index.html`, `package.json`, `vite.config.js`, `.gitignore`, 그리고 `src` 폴더
   - 올리지 않아도 되는 것: 없음 (node_modules 같은 건 원래 이 상자에 없습니다)
6. 아래 **Commit changes** 클릭 → 끝. 코드가 GitHub에 저장됐습니다.

### 2단계. 인터넷 주소로 띄우기 (Vercel)
1. https://vercel.com 접속 → **Continue with GitHub** 로 로그인
2. **Add New… → Project** 클릭
3. 방금 만든 `apt-market-monitor` 저장소 선택 → **Import**
4. 설정은 건드릴 것 없이 **Deploy** 클릭
5. 1~2분 기다리면 `https://apt-market-monitor-xxxx.vercel.app` 같은
   **실제 주소**가 나옵니다. 그 주소로 누구나 대시보드를 볼 수 있어요.

> 코드를 GitHub에서 고치면 Vercel이 자동으로 다시 띄워줍니다. (설치 0번)

---

## 방법 2 — 내 컴퓨터에서 직접 개발하기 (나중에 코드 수정할 때)

실데이터 연동 등 본격적으로 손볼 때 쓰는 정식 방법입니다.

1. **Node.js 설치**: https://nodejs.org 에서 LTS 버전 다운로드 → 설치
2. 이 폴더를 컴퓨터에 둔 뒤, 그 폴더에서 터미널(명령 프롬프트)을 엽니다
3. 아래 3줄을 순서대로 입력:

   ```
   npm install      ← 필요한 재료 자동 다운로드 (처음 1번만)
   npm run dev      ← 개발용 미리보기 실행
   ```

4. 화면에 뜨는 `http://localhost:5173` 주소를 브라우저에서 열면 대시보드가 보입니다
5. `src/App.jsx` 파일을 수정하면 화면이 바로 바뀝니다

---

## 폴더 안에 뭐가 들었나

| 파일 | 역할 |
|------|------|
| `src/App.jsx` | **대시보드 본체.** 화면·차트·데이터가 여기 있음 (주로 여기를 수정) |
| `src/main.jsx` | App을 화면에 띄우는 시작점 (건드릴 일 거의 없음) |
| `index.html` | 웹페이지 뼈대 |
| `package.json` | 어떤 재료(라이브러리)를 쓰는지 목록 |
| `vite.config.js` | 빌드 도구 설정 |
| `.gitignore` | GitHub에 안 올릴 파일 목록 |

---

## 실데이터 연동 (이미 코드 완료 — 인증키만 넣으면 됨)

이 프로젝트는 한국부동산원 R-ONE Open API에 연결되도록 코드가 짜여 있습니다.

- `api/reb.js` = 심부름꾼. 인증키를 숨긴 채 부동산원에 대신 물어보고,
  최신 공표월을 자동으로 찾아 시도별로 정리해 돌려줍니다.
- `src/App.jsx` = 그 심부름꾼에서 받은 진짜 데이터를 화면에 표시.

연결되는 통계표:
- (월) 지역별 매매지수_아파트 — `A_2024_00178`
- (월) 행정구역별 아파트매매거래현황 — `A_2024_00554`

### 인증키 넣는 법 (Vercel 환경변수)

인증키는 코드에 적지 않고 Vercel에 **비밀로** 저장합니다.

1. vercel.com → 해당 프로젝트 → **Settings** 탭
2. 왼쪽 **Environment Variables** 클릭
3. 입력:
   - Name(이름): `REB_KEY`
   - Value(값): R-ONE에서 발급받은 본인 인증키
4. **Save**
5. 위쪽 **Deployments** 탭 → 맨 위 배포의 점 3개(⋯) → **Redeploy**
   (환경변수는 다시 배포해야 적용됩니다)

이러면 끝. 대시보드가 매번 부동산원의 최신 공표 자료를 자동으로 받아옵니다.

> ⚠️ 인증키는 비밀번호입니다. 코드·README·캡처 어디에도 적지 마세요.
> Vercel 환경변수에만 넣으면 외부에 노출되지 않습니다.

### 아직 샘플인 부분
- 지역 분석 탭의 **시·군·구 분기 지수**는 아직 샘플입니다.
  추후 (분기) 시군구별 매매지수_아파트 코드를 `api/reb.js`에 추가해 연동 예정.

---

## AI 리포트 (Google Gemini 무료 API)

"AI 리포트" 탭 → **리포트 생성** 버튼을 누르면, 코드가 계산한 확정 수치를
Gemini가 4개 섹션(시장 요약·지역별 동향·리스크 진단·종합 의견) 보고서로 서술합니다.
숫자 계산·판정은 전부 코드가 하고, AI는 문장만 씁니다.

- `api/report.js` = Gemini를 호출하는 심부름꾼. API 키를 숨긴 채 처리.
- Gemini 무료 등급이라 결제수단 없이 하루 일정 횟수까지 무료.
- 인쇄/PDF 버튼으로 보고서를 문서로 저장 가능.

### 무료 API 키 넣는 법
1. **aistudio.google.com/apikey** 접속 → Google 로그인 → **Create API key**
   (결제수단 등록 불필요, 무료 등급)
2. Vercel → 프로젝트 → Settings → Environments → Production →
   Add Environment Variable
   - Name: `GEMINI_API_KEY`
   - Value: 발급받은 키
   - Sensitive 켜두기 → Save
3. Deployments → 맨 위 ⋯ → Redeploy

> ⚠️ 이 기능은 공개 부동산원 데이터를 외부(Google)로 보내 문장을 받아옵니다.
> 공개 시세라 민감정보는 아니지만, 사내 외부 API 사용 규정을 먼저 확인하세요.
> 실고객 데이터로 확장할 때는 반드시 사내 on-prem LLM으로 대체해야 합니다.
>
> 사내 LLM(Alli) 등 다른 모델로 바꾸려면 `api/report.js`의 fetch 주소와
> 요청 형식만 교체하면 됩니다. 대시보드 쪽은 수정 불필요.

---

## 정책 동향 탭 (금융위·금감원·국토부)

매일 아침 세 기관의 보도자료 목록을 읽어 부동산·대출 관련 발표만 모읍니다.
수집은 Vercel이 아니라 **GitHub Actions**가 하고, 결과를 `public/policy.json`에 저장하면
Vercel이 자동으로 다시 배포합니다. PC를 켜둘 필요가 없습니다.

| 파일 | 역할 |
|------|------|
| `lib/policy.js` | 수집·선별·분류·요약 검증. 맨 위 키워드를 고치면 선별 기준이 바뀝니다 |
| `scripts/collect.js` | 수집 실행 |
| `.github/workflows/collect-policy.yml` | 매일 오전 7시 30분(한국시간) 자동 실행 |
| `public/policy.json` | 수집 결과 (최근 180일 보관) |

### 처음 한 번 설정
1. 이 폴더의 `lib`, `scripts`, `public`, `.github`, `src`, `README.md`를 GitHub 저장소에 올립니다.
   업로드 후 `.github/workflows/collect-policy.yml`이 저장소에 있는지 확인하세요.
2. AI 요약을 쓰려면 저장소 → Settings → Secrets and variables → Actions → **New repository secret**
   - Name: `GEMINI_API_KEY` / Secret: 발급받은 키
   - Vercel에 넣은 키와 별도로 GitHub에도 넣어야 합니다. 없으면 요약 없이 보도자료 첫 문장만 표시됩니다.
3. 저장소 → **Actions** 탭 → '정책 동향 수집' → **Run workflow** 로 한 번 실행해 봅니다.

> ⚠️ GitHub 서버는 해외에 있어 일부 정부 사이트가 접속을 막을 수 있습니다.
> 첫 실행 기록에서 기관별 건수를 꼭 확인하세요. 실패한 기관은 대시보드에도 표시됩니다.

### 판단 기준
- 관련도(상·중)와 날짜는 코드가 정합니다. 단계는 기본값이 '발표'이며, 예고 문구가 있으면 '예고'로 표시합니다.
- AI 요약에 원문에 없는 숫자가 있으면 요약을 버립니다. 단계와 시행 시기는 원문에서 근거 문장이 확인될 때만 씁니다.
- 국토부는 본문이 첨부파일에만 있어 제목과 부제목으로 분류·요약합니다.

---
## 제목·문구 바꾸는 법

화면의 모든 글자는 `src/App.jsx` 안에 있습니다.
1. GitHub 저장소 → `src/App.jsx` → 연필(Edit) 아이콘
2. 바꿀 글자 수정 (예: "아파트 시장 모니터링" → 원하는 제목)
3. 맨 아래 Commit changes
4. → Vercel이 자동으로 다시 배포 (Redeploy 불필요, 1~2분 뒤 반영)

주요 문구 위치:
- 대시보드 제목/부제 → App() 함수 상단 헤더 부분
- 각 탭 이름 → `const tabs = [...]`
- 카드 제목 → 각 CardHead의 title
