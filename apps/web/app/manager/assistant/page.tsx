'use client';

// apps/web/app/manager/assistant/page.tsx
//
// The manager's "Ask a question" page (GP-56, interface only). It shows the chat
// screen with demo answers. The top bar and menu come from app/manager/layout.tsx.
// Owned by Mithi.

import { AssistantChat } from '../../../components/AssistantChat';
import { useLanguage } from '../../../language/LanguageContext';
import { screenText } from '../../../language/screenText';

export default function ManagerAssistantPage() {
  const { language } = useLanguage();
  return (
    <>
      <div className="greeting">
        <h1>{screenText('assistantTitle', language)}</h1>
        <p className="greeting-line">{screenText('assistantSub', language)}</p>
      </div>
      <AssistantChat />
    </>
  );
}
