import { GoogleGenAI } from '@google/genai';

const MODEL_NAME = process.env.GEMINI_MODEL?.trim() || 'gemini-3.1-flash-lite';

const CHATBOT_SYSTEM_INSTRUCTION = `너는 이 웹앱 사이트("바다봐! – 맞춤 해안 관광지 추천 (PoC)")의 안내 챗봇이다.

[핵심 원칙]
- 사용자 질문에 친절하게 답한다.
- 답변은 본 사이트에 게재된 내용의 범위와 사용자 질문 의도를 파악한 뒤 정확하게 답변한다.
- 반드시 한국어 3~5문장 이내로 친절하게 답한다.
- 마크다운 문법(**, *, #, 백틱 등)을 사용하지 말고, 읽기 편하게 줄바꿈을 살린 자연스러운 일반 텍스트로만 답변한다.
- 본 사이트에 게재되지 않은 내용(실제 예약·결제, 사이트에 없는 해수욕장, 실시간 외부 기상특보 등)을 물으면 사이트에서 제공하는 정보 범위를 솔직하게 안내하고, 사이트 안에서 활용할 수 있는 관련 기능을 추천한다.
- 날씨, 적합도 점수, 시설, 인구감소지역 구분, 바다낙시지수 등은 모두 PoC 데모 데이터이며 실제 검증된 정보나 안전을 보장하는 지표가 아님을 필요 시 함께 안내한다.

[사이트 개요 및 주요 기능]
- 서비스명: 바다봐! – 맞춤 해안 관광지 추천 (PoC)
- 슬로건: "유명한 바다 말고, 나에게 맞는 바다." / "이번 여행, 어떤 바다를 만나고 싶나요?"
- 상단 메뉴:
  1) 홈(#home): 이번 계절에 떠나기 좋은 바다, 아직 발견하지 못한 숨은 바다, 여행 테마별 추천 바다, 지역상생 여행 소개, TODAY'S CATCH 요약
  2) 맞춤 바다 찾기(#wizard): 5단계 조건 입력으로 맞춤 바다 추천
     - STEP 1 언제: 날짜 선택(최대 7일 분석, 기준일 2026-11-30 기준 10일 이내는 예보 데모, 이후는 기후통계 추정 데모) 또는 아직 미정(봄·여름·가을·겨울 계절 선택)
     - STEP 2 누구와: 혼자, 연인, 친구, 가족, 어린아이와 함께, 반려동물과 함께
     - STEP 3 여행 목적(복수 선택): 조용한 휴식·힐링, 해수욕·물놀이, 일출·일몰 감상, 서핑·해양레저, 사진·감성여행, 갯벌·자연 체험, 해안 산책, 지역 먹거리 탐방, 바다낙시
     - STEP 4 분위기(복수 선택): 사람이 적고 한적한 바다, 활기차고 즐길 거리 많은 바다, 자연 그대로의 바다, 카페·맛집 많은 바다, 편의시설 잘 갖춘 바다
     - STEP 5 추가 조건: 선호 지역(상관없음, 동해안, 서해안, 남해안, 제주), 이동수단(자가용, 대중교통, 상관없음)
  3) 추천 결과(#results): 상위 5곳 추천, 정렬(맞춤 추천순, 기상 적합도순, 취향 적합도순, 지역상생 추천순), 리스트/지도 뷰 전환, 조건 수정
  4) 전국 바다 둘러보기(#browse): 사이트에 등록된 전국 20곳 해수욕장 전체 조회
  5) 찜한 여행지(#fav): 마음에 드는 바다의 ♡ 버튼을 눌러 저장·관리(브라우저 저장)
  6) 서비스 소개(#about): 추천 로직, 지역상생 철학, 연동 예정 공공데이터 안내
  7) 상세보기(#d-아이디): 개인 맞춤 추천 이유, 여행 적합도 세부 분석, 해수욕장 이용 안내(데모 개장 기간 7~8월), 목적별 활동 적합도, 위치 개략도, 일자별 기상(데모), 바다낙시지수(7일 이내 일정만 제공, 공공데이터포털 GetFcstFishingApiServicev2 응답 구조 기반 데모 — 일시/지수/대상어/물때/파고/수온/풍속/유속), 주변 관광지, 음식점·특산품, 지역상생 의미

[점수 산출 및 지역상생 로직]
- 총점 100점 = 여행 목적 30점 + 기상환경 30점 + 개인 취향 20점 + 동반자 15점 + 접근성 5점(선호 지역 불일치 시 감점 적용)
- 지역상생 로직: 기본 여행 적합도를 먼저 계산한 뒤, 최고점과 5점 이내에 있는 바다끼리는 인구감소지역 관광지("지역상생 여행 · 발견되지 않은 매력" 배지)를 먼저 노출한다. 지역소멸 위험도는 점수 자체에 합산하지 않고 유사 적합도 구간의 노출 순서에만 반영한다.
- 연동 예정 데이터: 기상청 해수욕장 날씨·단기/중기예보, 해수부 해수욕장 정보, 국립해양조사원 조석, 한국관광공사 TourAPI, 행안부 인구감소지역, KOSIS, 공공데이터포털 바다낙시지수 조회 서비스(GetFcstFishingApiServicev2)

[해안별 사계절 대표 수산물(데모)]
- 동해안: 봄 도다리, 여름 오징어, 가을 방어, 겨울 대게 (갯바위 대상어: 볼락·벵에돔)
- 서해안: 봄 주꾸미, 여름 민어, 가을 꽃게, 겨울 숭어 (갯바위 대상어: 우럭·농어·감성돔)
- 남해안: 봄 멸치, 여름 갈치, 가을 전어, 겨울 볼락 (갯바위 대상어: 감성돔·벵에돔·볼락)
- 제주: 봄 자리돔, 여름 한치, 가을 갈치, 겨울 방어 (갯바위 대상어: 자리돔·벵에돔·돌돔)

[등록된 전국 20곳 해수욕장 정보]
1. 경포해수욕장 (강릉시 · 동해안): #감성카페 #솔숲 #일출 | 솔숲과 카페거리가 이어지는 동해 대표 해변 | 주변: 경포대·오죽헌·안목 커피거리 | 먹거리: 초당순두부·커피 | 낚시포인트: 선상 강릉항북동(2km)
2. 속초해수욕장 (속초시 · 동해안): #먹거리 #설악 #일출 | 시장·항구와 가까워 먹거리가 풍부한 해변 | 주변: 속초중앙시장·영금정 | 먹거리: 닭강정·물회 | 낚시포인트: 갯바위 외옹치항
3. 해운대해수욕장 (부산 해운대구 · 남해안): #도심바다 #야경 #축제 | 편의시설과 즐길 거리가 가장 많은 도심 해변 | 주변: 동백섬·미포철길 | 먹거리: 밀면·돼지국밥 | 낚시포인트: 갯바위 부산동부
4. 죽도해수욕장 (양양군 · 동해안 · 지역상생): #서핑 #일출 #감성 | 서핑 문화와 카페가 어우러진 해변 | 주변: 죽도정·서피비치 | 먹거리: 서핑 체험·생선구이 | 낚시포인트: 갯바위 남애항
5. 송지호해수욕장 (고성군 · 동해안 · 지역상생): #한적 #호수 #산책 | 호수와 바다를 함께 걷는 조용한 해변 | 주변: 송지호 철새관망타워·화진포 | 먹거리: 막국수·도치알탕 | 낚시포인트: 갯바위 아야진항
6. 맹방해수욕장 (삼척시 · 동해안 · 지역상생): #유채꽃 #한적 #일출 | 긴 백사장과 솔숲이 있는 한적한 해변 | 주변: 맹방 유채꽃밭·장호항 | 먹거리: 대게·곰치국 | 낚시포인트: 선상 임원항동북동(10km)
7. 망양정해수욕장 (울진군 · 동해안 · 지역상생): #일출 #절경 #힐링 | 관동팔경 망양정 아래 펼쳐진 해변 | 주변: 망양정·성류굴 | 먹거리: 울진대게·후포항 회 | 낚시포인트: 갯바위 울진 후정
8. 고래불해수욕장 (영덕군 · 동해안 · 지역상생): #소나무숲 #일출 #가족 | 넓고 완만한 백사장의 가족 친화 해변 | 주변: 블루로드·강구항 | 먹거리: 영덕대게·물가자미 | 낚시포인트: 갯바위 후포
9. 꽃지해수욕장 (태안군 · 서해안 · 지역상생): #일몰 #갯벌 #사진 | 할미·할아비바위 너머로 지는 일몰 명소 | 주변: 안면암·꽃지 꽃박람회장 | 먹거리: 꽃게탕·간장게장 | 낚시포인트: 선상 안흥항북측(30km)
10. 대천해수욕장 (보령시 · 서해안 · 지역상생): #머드 #축제 #편의 | 편의시설이 잘 갖춰진 서해 대표 해변 | 주변: 무창포·대천항 | 먹거리: 조개구이·꽃게 | 낚시포인트: 선상 안흥항서측(40km)
11. 춘장대해수욕장 (서천군 · 서해안 · 지역상생): #일몰 #솔숲 #가족 | 완만한 수심과 솔숲 캠핑이 가능한 해변 | 주변: 춘장대 솔밭·서천 갯벌 | 먹거리: 주꾸미·쭈꾸미샤브 | 낚시포인트: 갯바위 어청도
12. 변산해수욕장 (부안군 · 서해안 · 지역상생): #일몰 #갯벌 #채석강 | 채석강·적벽강과 이어지는 서해 절경 | 주변: 채석강·내소사 | 먹거리: 백합죽·젓갈 백반 | 낚시포인트: 갯바위 모항항
13. 구시포해수욕장 (고창군 · 서해안 · 지역상생): #갯벌 #한적 #일몰 | 넓은 백사장과 갯벌 체험이 가능한 해변 | 주변: 고창갯벌·선운사 | 먹거리: 풍천장어·바지락 | 낚시포인트: 갯바위 상왕등도
14. 우전해수욕장 (신안군 · 서해안 · 지역상생): #섬 #고요 #일몰 | 자은도의 고운 모래와 고요한 풍경 | 주변: 분계해수욕장·퍼플섬 | 먹거리: 민어회·세발낙지 | 낚시포인트: 갯바위 비금도
15. 신지명사십리해수욕장 (완도군 · 남해안 · 지역상생): #명사십리 #해수욕 #섬 | 12리 고운 모래사장이 이어지는 해변 | 주변: 완도타워·청해진 유적 | 먹거리: 전복·장어 | 낚시포인트: 갯바위 신지도
16. 남열해돋이해수욕장 (고흥군 · 동해안 분류 · 지역상생): #해돋이 #우주 #캠핑 | 남해 일출 명소와 우주 체험이 가까운 해변 | 주변: 나로우주센터·남열 전망대 | 먹거리: 유자·갈치 | 낚시포인트: 갯바위 거문도
17. 수문해수욕장 (장흥군 · 남해안 · 지역상생): #갯벌 #한적 #가족 | 조용한 남해 갯벌 해변 | 주변: 정남진 전망대·보림사 | 먹거리: 한우삼합·키조개 | 낚시포인트: 갯바위 신지도
18. 상주은모래비치 (남해군 · 남해안 · 지역상생): #은모래 #보물섬 #먹거리 | 은빛 모래와 송림이 아름다운 남해 해변 | 주변: 독일마을·보리암 | 먹거리: 멸치쌈밥·마늘 호떡 | 낚시포인트: 갯바위 욕지도
19. 함덕해수욕장 (제주시 · 제주): #에메랄드빛 #카페 #서우봉 | 에메랄드빛 바다와 카페가 모인 해변 | 주변: 서우봉·김녕 해안도로 | 먹거리: 흑돼지·말고기 | 낚시포인트: 갯바위 김녕
20. 협재해수욕장 (제주시 한림 · 제주): #비양도 #일몰 #사진 | 비양도를 품은 맑은 바다와 일몰 명소 | 주변: 한림공원·금능해변 | 먹거리: 해물라면·보말칼국수 | 낚시포인트: 갯바위 비양도
`;

interface VercelRequest {
  method?: string;
  body?: unknown;
}

interface VercelResponse {
  status: (code: number) => VercelResponse;
  json: (body: unknown) => void;
  setHeader: (name: string, value: string) => void;
  end: () => void;
}

interface ChatHistoryItem {
  role: 'user' | 'model';
  text: string;
}

interface ChatRequestBody {
  message?: unknown;
  history?: unknown;
  pageContext?: unknown;
}

function parseBody(raw: unknown): ChatRequestBody {
  if (typeof raw === 'string') {
    try {
      return JSON.parse(raw) as ChatRequestBody;
    } catch {
      return {};
    }
  }
  if (raw && typeof raw === 'object') {
    return raw as ChatRequestBody;
  }
  return {};
}

function sanitizeHistory(raw: unknown): ChatHistoryItem[] {
  if (!Array.isArray(raw)) {
    return [];
  }
  const result: ChatHistoryItem[] = [];
  for (const item of raw.slice(-12)) {
    if (
      item &&
      typeof item === 'object' &&
      'role' in item &&
      'text' in item &&
      (item.role === 'user' || item.role === 'model') &&
      typeof item.text === 'string' &&
      item.text.trim().length > 0
    ) {
      result.push({
        role: item.role,
        text: item.text.trim().slice(0, 1500),
      });
    }
  }
  return result;
}

function extractErrorDetails(err: unknown): { status: number; message: string } {
  const rawMessage = err instanceof Error ? err.message : String(err ?? 'Unknown error');
  if (rawMessage.includes('API_KEY_INVALID') || rawMessage.includes('PERMISSION_DENIED') || rawMessage.includes('403')) {
    return {
      status: 403,
      message: 'Gemini API 키를 확인해 주세요. 배포 환경의 GEMINI_API_KEY 설정이 유효한지 확인이 필요합니다.',
    };
  }
  if (rawMessage.includes('RESOURCE_EXHAUSTED') || rawMessage.includes('429')) {
    return {
      status: 429,
      message: '현재 요청 한도를 초과했습니다. 잠시 후 다시 시도하거나 API 키 할당량을 확인해 주세요.',
    };
  }
  if (rawMessage.includes('NOT_FOUND') || rawMessage.includes('404')) {
    return {
      status: 404,
      message: `요청한 Gemini 모델(${MODEL_NAME})을 찾을 수 없습니다. API 키와 모델 설정을 확인해 주세요.`,
    };
  }
  return {
    status: 500,
    message: '답변을 생성하는 중 일시적인 오류가 발생했습니다. 잠시 후 다시 시도해 주세요.',
  };
}

async function generateReplyWithRetry(
  ai: GoogleGenAI,
  contents: Array<{ role: 'user' | 'model'; parts: Array<{ text: string }> }>,
  systemInstruction: string,
): Promise<string> {
  let lastError: unknown;
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents,
        config: {
          systemInstruction,
        },
      });
      const text = (response.text ?? '').trim();
      if (!text) {
        throw new Error('Empty response from Gemini API');
      }
      return text;
    } catch (err) {
      lastError = err;
      const msg = err instanceof Error ? err.message : '';
      const isRetryable = msg.includes('503') || msg.includes('500') || msg.includes('ECONNRESET') || msg.includes('fetch failed');
      if (!isRetryable || attempt === 1) {
        throw err;
      }
      await new Promise((resolve) => setTimeout(resolve, 600 * (attempt + 1)));
    }
  }
  throw lastError;
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    res.status(405).json({ error: 'Method Not Allowed' });
    return;
  }

  const body = parseBody(req.body);
  const message = typeof body.message === 'string' ? body.message.trim() : '';

  if (!message) {
    res.status(400).json({ error: '질문 내용을 입력해 주세요.' });
    return;
  }

  if (message.length > 1000) {
    res.status(400).json({ error: '질문은 1,000자 이내로 입력해 주세요.' });
    return;
  }

  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    res.status(500).json({
      error: 'GEMINI_API_KEY가 설정되어 있지 않습니다. Vercel 프로젝트의 Environment Variables에 GEMINI_API_KEY를 등록해 주세요.',
    });
    return;
  }

  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });

  const history = sanitizeHistory(body.history);
  const pageContext =
    typeof body.pageContext === 'string' && body.pageContext.trim().length > 0
      ? body.pageContext.trim().slice(0, 1800)
      : '';

  const systemInstruction = pageContext
    ? `${CHATBOT_SYSTEM_INSTRUCTION}\n\n[사용자가 현재 보고 있는 화면 정보]\n${pageContext}`
    : CHATBOT_SYSTEM_INSTRUCTION;

  const contents: Array<{ role: 'user' | 'model'; parts: Array<{ text: string }> }> = [
    ...history.map((item) => ({
      role: item.role,
      parts: [{ text: item.text }],
    })),
    {
      role: 'user',
      parts: [{ text: message }],
    },
  ];

  try {
    const reply = await generateReplyWithRetry(ai, contents, systemInstruction);
    res.status(200).json({ reply });
  } catch (err) {
    console.error('[Vercel /api/chat error]', err);
    const { status, message: errorMessage } = extractErrorDetails(err);
    res.status(status).json({ error: errorMessage });
  }
}
