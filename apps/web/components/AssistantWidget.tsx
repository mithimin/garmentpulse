'use client';

// apps/web/components/AssistantWidget.tsx
//
// The round chat button in the bottom-right corner of every manager and owner
// page (GP-56). A tap opens a chat panel above it, and the same button (now with
// a close sign) shuts it again. The panel holds the chat screen from
// components/AssistantChat.tsx. Answers are demo only for now. Owned by Mithi.

import { useState } from 'react';
import { MessageCircle, X } from 'lucide-react';
import { useLanguage } from '../language/LanguageContext';
import { screenText } from '../language/screenText';
import { AssistantChat } from './AssistantChat';

export function AssistantWidget() {
  const { language } = useLanguage();
  const [open, setOpen] = useState(false);
  const label = screenText('assistantTitle', language);

  return (
    <div className="assistant-widget">
      {open ? (
        <div className="assistant-panel" role="dialog" aria-label={label}>
          <div className="assistant-panel-head">
            <span>{label}</span>
          </div>
          <div className="assistant-panel-body">
            <AssistantChat />
          </div>
        </div>
      ) : null}
      <button
        type="button"
        className="assistant-fab"
        aria-expanded={open}
        aria-label={open ? screenText('assistantClose', language) : label}
        title={open ? screenText('assistantClose', language) : label}
        onClick={() => setOpen((value) => !value)}
      >
        {open ? (
          <X size={24} strokeWidth={1.8} aria-hidden="true" />
        ) : (
          <MessageCircle size={24} strokeWidth={1.8} aria-hidden="true" />
        )}
      </button>
    </div>
  );
}
