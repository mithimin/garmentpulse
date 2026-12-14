'use client';

// apps/web/app/owner-reset-password/page.tsx
//
// The owner page the reset email link opens: sets a new password. Owned by Mithi.

import { ResetPasswordForm } from '../../components/ForgotPasswordForms';

export default function Page() {
  return <ResetPasswordForm role="owner" />;
}
