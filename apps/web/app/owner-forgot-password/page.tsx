'use client';

// apps/web/app/owner-forgot-password/page.tsx
//
// The owner "Forgot password" page: asks for a reset email. Owned by Mithi.

import { ForgotPasswordForm } from '../../components/ForgotPasswordForms';

export default function Page() {
  return <ForgotPasswordForm role="owner" />;
}
