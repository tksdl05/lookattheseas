# 바다봐! – 맞춤 해안 관광지 추천 (PoC)

기존 `바다봐!` 해안 관광지 추천 PoC 페이지의 디자인, 내용, 기능을 그대로 유지하면서 Google Gemini API 기반 안내 챗봇 기능을 추가한 웹 애플리케이션입니다.

## Vercel 배포 방법

1. 이 저장소를 GitHub에 업로드합니다.
2. [Vercel](https://vercel.com)에서 해당 GitHub 저장소를 Import합니다. (Framework: Vite 자동 인식)
3. **Settings > Environment Variables**에 아래 환경 변수를 추가합니다.
   - `GEMINI_API_KEY`: 본인 Google Gemini API 키
4. **Deploy**를 실행하면 정적 프론트엔드(`dist`)와 `/api/chat` 서버리스 함수(`api/chat.ts`)가 함께 배포됩니다.

## 로컬 실행 방법

1. 의존성 설치
   ```bash
   npm install
   ```

2. 환경 변수 설정 (`.env.example` 참고)
   ```bash
   cp .env.example .env
   ```
   `.env` 파일에 `GEMINI_API_KEY`를 입력합니다.

3. 개발 서버 실행 (기본 포트: `3000`)
   ```bash
   npm run dev
   ```
