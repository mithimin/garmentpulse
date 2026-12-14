'use client';

// apps/web/app/reset-password/page.tsx
//
// The manager page the reset email link opens: sets a new password. Owned by Mithi.

import { ResetPasswordForm } from '../../components/ForgotPasswordForms';

export default function Page() {
  return <ResetPasswordForm role="manager" />;
}
