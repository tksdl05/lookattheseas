import { useCallback, useRef } from 'react';
import { ChatbotWidget } from './components/ChatbotWidget.tsx';

const ORIGINAL_PAGE_SRC = '/assets/aistudio/_____________________PoC___1__6d5b0fc8.html';

export default function App() {
  const iframeRef = useRef<HTMLIFrameElement | null>(null);

  const getPageContext = useCallback(() => {
    try {
      const win = iframeRef.current?.contentWindow;
      const doc = iframeRef.current?.contentDocument;
      if (!win || !doc) {
        return '';
      }
      const hash = win.location.hash || '#home';
      const mainText = (doc.querySelector('#app')?.textContent ?? '')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, 1400);
      return `현재 경로: ${hash}\n화면 요약: ${mainText}`;
    } catch {
      return '';
    }
  }, []);

  return (
    <div className="relative w-full h-dvh overflow-hidden">
      <iframe
        ref={iframeRef}
        src={ORIGINAL_PAGE_SRC}
        title="바다봐! – 맞춤 해안 관광지 추천 (PoC)"
        className="block w-full h-full border-0"
      />
      <ChatbotWidget getPageContext={getPageContext} />
    </div>
  );
}
