'use client';

// apps/web/app/owner/assistant/page.tsx
//
// The owner's "Ask a question" page (GP-56, interface only). It shows the chat
// screen with demo answers. The top bar and menu come from app/owner/layout.tsx.
// Owned by Mithi.

import { AssistantChat } from '../../../components/AssistantChat';
import { useLanguage } from '../../../language/LanguageContext';
import { screenText } from '../../../language/screenText';

export default function OwnerAssistantPage() {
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
