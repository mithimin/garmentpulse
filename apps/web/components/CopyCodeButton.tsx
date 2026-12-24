'use client';

// apps/web/components/CopyCodeButton.tsx
//
// The small "Copy" button under an invite code. It puts the code on the
// clipboard, so it can be pasted into a message, and says "Copied" for two
// seconds.

import { useEffect, useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { useLanguage } from '../language/LanguageContext';
import { screenText } from '../language/screenText';
import { Button } from './Button';

export function CopyCodeButton({ code }: { code: string }) {
  const { language } = useLanguage();
  const [result, setResult] = useState<'copyCode' | 'codeCopied' | 'copyFailed'>('copyCode');

  useEffect(() => {
    if (result === 'copyCode') return;
    const timer = setTimeout(() => setResult('copyCode'), 2000);
    return () => clearTimeout(timer);
  }, [result]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(code);
      setResult('codeCopied');
    } catch {
      // The browser did not allow it: say so instead of doing nothing.
      setResult('copyFailed');
    }
  }

  const Icon = result === 'codeCopied' ? Check : Copy;
  return (
    <Button small onClick={copy} aria-live="polite">
      <Icon size={16} strokeWidth={1.8} aria-hidden="true" />
      {screenText(result, language)}
    </Button>
  );
}
