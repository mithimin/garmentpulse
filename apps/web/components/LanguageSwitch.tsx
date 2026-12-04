'use client';

// apps/web/components/LanguageSwitch.tsx
//
// The small pill button in the top-right corner of every page. It shows ONLY the
// language the site is using now ("EN" for English, "বাং" for Bangla), and a click
// flips the whole site to the other language (design system section 6).
// Owned by Mithi.

import type { Language } from '@garmentpulse/shared';
import { useLanguage } from '../language/LanguageContext';
import { screenText } from '../language/screenText';

/** The two language names, each written in its own language. */
const NAMES: Record<Language, string> = { en: 'English', bn: 'বাংলা' };

/**
 * The sidebar version: both languages side by side, the chosen one filled in dark.
 * A tap on the other one switches the whole site.
 */
function LanguageChoice() {
  const { language, setLanguage } = useLanguage();
  return (
    <div
      className="lang-choice"
      role="group"
      aria-label={screenText('languageSwitchName', language)}
    >
      {(['en', 'bn'] as Language[]).map((code) => (
        <button
          key={code}
          type="button"
          aria-pressed={language === code}
          onClick={() => setLanguage(code)}
        >
          {NAMES[code]}
        </button>
      ))}
    </div>
  );
}

export function LanguageSwitch({ variant = 'pill' }: { variant?: 'pill' | 'choice' }) {
  const { language, setLanguage } = useLanguage();
  if (variant === 'choice') return <LanguageChoice />;
  return (
    <button
      type="button"
      className="lang-switch"
      aria-label={screenText('languageSwitchName', language)}
      onClick={() => setLanguage(language === 'en' ? 'bn' : 'en')}
    >
      {language === 'en' ? 'EN' : 'বাং'}
    </button>
  );
}
