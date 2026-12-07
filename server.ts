import 'dotenv/config';
import express from 'express';
import type { Request, Response } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel } from '@google/genai';
import { CHATBOT_SYSTEM_INSTRUCTION } from './server/siteKnowledge.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const MODEL_NAME = 'gemini-4-hydrogen';

interface ChatHistoryItem {
  role: 'user' | 'model';
  text: string;
}

interface ChatRequestBody {
  message?: unknown;
  history?: unknown;
  pageContext?: unknown;
}

function createAiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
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
      ('role' in item) &&
      ('text' in item) &&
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
      message: 'Gemini API 키를 확인해 주세요. AI Studio의 Settings > Secrets 패널에서 유효한 GEMINI_API_KEY가 설정되어 있는지 확인이 필요합니다.',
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
      message: '요청한 Gemini 모델을 찾을 수 없습니다. 잠시 후 다시 시도해 주세요.',
    };
  }
  return {
    status: 500,
    message: '답변을 생성하는 중 오류가 발생했습니다. 잠시 후 다시 시도해 주세요.',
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
          thinkingConfig: {
            thinkingLevel: ThinkingLevel.LOW,
          },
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

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.post('/api/chat', async (req: Request, res: Response) => {
    const body = (req.body ?? {}) as ChatRequestBody;
    const message = typeof body.message === 'string' ? body.message.trim() : '';

    if (!message) {
      res.status(400).json({ error: '질문 내용을 입력해 주세요.' });
      return;
    }

    if (message.length > 1000) {
      res.status(400).json({ error: '질문은 1,000자 이내로 입력해 주세요.' });
      return;
    }

    const ai = createAiClient();
    if (!ai) {
      res.status(500).json({
        error: 'GEMINI_API_KEY가 설정되어 있지 않습니다. Settings > Secrets 패널에서 API 키를 확인해 주세요.',
      });
      return;
    }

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
      res.json({ reply });
    } catch (err) {
      console.error('[Gemini /api/chat error]', err);
      const { status, message: errorMessage } = extractErrorDetails(err);
      res.status(status).json({ error: errorMessage });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
