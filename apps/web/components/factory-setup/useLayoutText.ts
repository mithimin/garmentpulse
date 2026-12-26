'use client';

// apps/web/components/factory-setup/useLayoutText.ts
//
// The words of the Factory setup page, in the language picked right now.

import { useLanguage } from '../../language/LanguageContext';
import { layoutText } from '../../language/layoutText';

export function useLayoutText() {
  const { language } = useLanguage();
  const t = (key: Parameters<typeof layoutText>[0]) => layoutText(key, language);
  return { language, t };
}
