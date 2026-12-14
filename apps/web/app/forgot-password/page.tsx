'use client';

// apps/web/app/forgot-password/page.tsx
//
// The manager "Forgot password" page: asks for a reset email. Owned by Mithi.

import { ForgotPasswordForm } from '../../components/ForgotPasswordForms';

export default function Page() {
  return <ForgotPasswordForm role="manager" />;
}
