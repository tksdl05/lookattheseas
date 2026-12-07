import { useEffect, useRef, useState } from 'react';
import type { FormEvent, KeyboardEvent } from 'react';
import { MessageCircle, Send, X } from 'lucide-react';

interface ChatMessage {
  id: string;
  role: 'user' | 'model';
  text: string;
  isError?: boolean;
}

interface ChatbotWidgetProps {
  getPageContext?: () => string;
}

const INITIAL_GREETING = '안녕하세요! 무엇이든 물어보세요.';

export function ChatbotWidget({ getPageContext }: ChatbotWidgetProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'greeting',
      role: 'model',
      text: INITIAL_GREETING,
    },
  ]);

  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (isOpen) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, isLoading, isOpen]);

  useEffect(() => {
    if (isOpen) {
      const timer = window.setTimeout(() => {
        inputRef.current?.focus();
      }, 80);
      return () => window.clearTimeout(timer);
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen]);

  const sendMessage = async () => {
    const trimmed = input.trim();
    if (!trimmed || isLoading) {
      return;
    }

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: trimmed,
    };

    const historyForApi = messages
      .filter((m) => m.id !== 'greeting' && !m.isError)
      .slice(-10)
      .map((m) => ({ role: m.role, text: m.text }));

    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setIsLoading(true);

    try {
      const pageContext = getPageContext ? getPageContext() : '';
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          message: trimmed,
          history: historyForApi,
          pageContext,
        }),
      });

      const data = (await response.json().catch(() => ({}))) as {
        reply?: string;
        error?: string;
      };

      if (!response.ok || !data.reply) {
        const fallbackMessage =
          response.status === 404
            ? '챗봇 API(/api/chat)를 찾을 수 없습니다. Vercel 배포 설정과 api/chat.ts 파일 위치를 확인해 주세요.'
            : response.status === 504
              ? '서버 응답 시간이 초과되었습니다. 잠시 후 다시 시도해 주세요.'
              : `답변을 불러오지 못했습니다. (HTTP ${response.status})`;
        throw new Error(data.error || fallbackMessage);
      }

      setMessages((prev) => [
        ...prev,
        {
          id: `m-${Date.now()}`,
          role: 'model',
          text: data.reply as string,
        },
      ]);
    } catch (err) {
      const errorText =
        err instanceof Error && err.message
          ? err.message
          : '네트워크 오류가 발생했습니다. 잠시 후 다시 시도해 주세요.';

      setMessages((prev) => [
        ...prev,
        {
          id: `e-${Date.now()}`,
          role: 'model',
          text: errorText,
          isError: true,
        },
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void sendMessage();
  };

  const handleInputKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      void sendMessage();
    }
  };

  return (
    <>
      {isOpen && (
        <section
          role="dialog"
          aria-label="바다봐! 안내 챗봇"
          className="fixed left-3 right-3 bottom-20 sm:left-auto sm:right-6 sm:bottom-22 z-50 flex flex-col sm:w-[376px] h-[min(520px,calc(100dvh-108px))] rounded-2xl bg-white text-[#17313b] border border-[#d6e4ec] shadow-[0_18px_48px_rgba(6,36,95,0.36)] overflow-hidden"
        >
          <header className="flex items-center justify-between px-4 py-3.5 bg-gradient-to-r from-[#0a3fcf] via-[#0a62d8] to-[#0891B2] text-white shrink-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-white/18 border border-white/35 shrink-0">
                <MessageCircle className="w-4 h-4 text-[#7DF9FF]" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <h2 className="text-[15px] font-extrabold leading-tight truncate">
                  바다봐! 안내 챗봇
                </h2>
                <p className="text-[11.5px] text-white/85 leading-tight truncate">
                  맞춤 바다 추천 및 사이트 이용 안내
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              aria-label="챗봇 닫기"
              className="inline-flex items-center justify-center w-8 h-8 rounded-full hover:bg-white/15 transition-colors cursor-pointer shrink-0"
            >
              <X className="w-4.5 h-4.5" aria-hidden="true" />
            </button>
          </header>

          <div
            className="flex-1 overflow-y-auto px-3.5 py-4 space-y-3 bg-[#f6fafc]"
            aria-live="polite"
          >
            {messages.map((msg) => {
              const isUser = msg.role === 'user';
              return (
                <div
                  key={msg.id}
                  className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-[84%] rounded-2xl px-3.5 py-2.5 text-[14px] leading-relaxed whitespace-pre-wrap break-words ${
                      isUser
                        ? 'bg-[#164E63] text-white rounded-br-sm shadow-sm'
                        : msg.isError
                          ? 'bg-[#fff2ee] text-[#8a2c16] border border-[#ffc9b8] rounded-bl-sm'
                          : 'bg-white text-[#17313b] border border-[#e3edf2] rounded-bl-sm shadow-xs'
                    }`}
                  >
                    {msg.text}
                  </div>
                </div>
              );
            })}

            {isLoading && (
              <div className="flex justify-start">
                <div className="max-w-[84%] rounded-2xl rounded-bl-sm px-3.5 py-2.5 text-[14px] leading-relaxed bg-white text-[#5d7480] border border-[#e3edf2] shadow-xs">
                  답변을 준비하고 있어요…
                </div>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>

          <form
            onSubmit={handleSubmit}
            className="flex items-center gap-2 p-3 bg-white border-t border-[#e3edf2] shrink-0"
          >
            <input
              ref={inputRef}
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleInputKeyDown}
              placeholder="궁금한 내용을 입력해 주세요"
              aria-label="질문 입력"
              disabled={isLoading}
              maxLength={1000}
              className="flex-1 min-w-0 h-10 px-3.5 rounded-full border border-[#cfe0e8] bg-[#f8fbfd] text-[14px] text-[#17313b] placeholder:text-[#7c95a1] focus:outline-none focus:border-[#0891B2] focus:bg-white disabled:opacity-60"
            />
            <button
              type="submit"
              disabled={isLoading || input.trim().length === 0}
              className="inline-flex items-center justify-center gap-1 h-10 px-4 rounded-full bg-[#0891B2] hover:bg-[#0e7490] text-white text-[14px] font-bold transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed shrink-0"
            >
              <span>전송</span>
              <Send className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </form>
        </section>
      )}

      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-expanded={isOpen}
        aria-label={isOpen ? '챗봇 닫기' : '챗봇 열기'}
        className="fixed right-4 bottom-4 sm:right-6 sm:bottom-6 z-50 inline-flex items-center justify-center gap-2 h-13 px-5 rounded-full bg-gradient-to-br from-[#0a62d8] via-[#0891B2] to-[#164E63] text-white font-extrabold text-[15px] border border-white/45 shadow-[0_10px_28px_rgba(6,36,95,0.45)] hover:brightness-110 active:scale-95 transition-all cursor-pointer"
      >
        {isOpen ? (
          <X className="w-5 h-5 text-[#7DF9FF]" aria-hidden="true" />
        ) : (
          <MessageCircle className="w-5 h-5 text-[#7DF9FF]" aria-hidden="true" />
        )}
        <span>챗봇</span>
      </button>
    </>
  );
}
