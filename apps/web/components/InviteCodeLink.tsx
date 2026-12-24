// apps/web/components/InviteCodeLink.tsx
//
// A button on the lists of people (People, and Factory setup > Workers) that takes the
// manager or the owner straight to their invite codes page, where a code for a
// new person is made.

import Link from 'next/link';
import { KeyRound } from 'lucide-react';
import { useLanguage } from '../language/LanguageContext';
import { screenText } from '../language/screenText';

export function InviteCodeLink({ role }: { role: 'manager' | 'owner' }) {
  const { language } = useLanguage();
  return (
    <p>
      <Link className="btn btn-main" style={{ textDecoration: 'none' }} href={`/${role}/codes`}>
        <KeyRound size={18} strokeWidth={1.8} aria-hidden="true" />
        {screenText('inviteWithCode', language)}
      </Link>
    </p>
  );
}
