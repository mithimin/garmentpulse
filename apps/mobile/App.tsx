// apps/mobile/App.tsx
//
// The main component of GarmentPulse Mobile (workers and technicians).
// It decides which screen to show:
//   - nobody logged in       -> the login screen (or the sign-up or "Forgot password"
//                               screen, one tap away)
//   - a worker logged in     -> the worker screens (Home, Report, My reports)
//   - a technician logged in -> the technician screens (Jobs, History)
// It also wraps everything in two "holders": one remembers the chosen language
// (English or Bangla), the other (only once someone is logged in) holds that
// person's reports from the real backend.
// Owned by Rubaiya.

import { useEffect, useState } from 'react';
import { StatusBar } from 'expo-status-bar';
import { ApiError } from '@garmentpulse/shared';
import type { Profile } from '@garmentpulse/shared';
import { logout as backendLogout } from './src/auth/realAuth';
import { api } from './src/backend/supabase';
import { ReportsProvider } from './src/data/ReportsContext';
import { LanguageProvider } from './src/language/LanguageContext';
import { ForgotPasswordScreen } from './src/screens/ForgotPasswordScreen';
import { LoginScreen } from './src/screens/LoginScreen';
import { SignUpScreen } from './src/screens/SignUpScreen';
import { TechnicianApp } from './src/screens/technician/TechnicianApp';
import { WorkerApp } from './src/screens/worker/WorkerApp';

export default function App() {
  const [profile, setProfile] = useState<Profile | null>(null);
  // Which signed-out screen to show: the login or the sign-up.
  const [showSignUp, setShowSignUp] = useState(false);
  // The manager can change a worker's machine at any time, so ask for the profile
  // again every 10 seconds; the machine and its name then update by themselves.
  const personId = profile?.id;
  useEffect(() => {
    if (!personId) return;
    const timer = setInterval(() => {
      api
        .getMyProfile()
        .then((next) =>
          setProfile((old) =>
            !old || old.id !== next.id || JSON.stringify(old) === JSON.stringify(next) ? old : next,
          ),
        )
        .catch((error) => {
          // A banned person is signed out; with no internet, keep what is shown.
          if (error instanceof ApiError && error.code === 'ACCOUNT_BANNED') {
            setProfile(null);
            setShowSignUp(false);
            void backendLogout();
          }
        });
    }, 10_000);
    return () => clearInterval(timer);
  }, [personId]);

  // True while the "Forgot password" screen is open.
  const [showForgot, setShowForgot] = useState(false);

  const logout = () => {
    setProfile(null);
    // After logging out, always land on the login page (not the sign-up page).
    setShowSignUp(false);
    setShowForgot(false);
    void backendLogout();
  };

  return (
    <LanguageProvider>
      {!profile ? (
        showSignUp ? (
          <SignUpScreen onSignedUp={setProfile} onGoToLogin={() => setShowSignUp(false)} />
        ) : showForgot ? (
          <ForgotPasswordScreen onGoToLogin={() => setShowForgot(false)} />
        ) : (
          <LoginScreen
            onLoggedIn={setProfile}
            onGoToSignUp={() => setShowSignUp(true)}
            onGoToForgotPassword={() => setShowForgot(true)}
          />
        )
      ) : (
        // `key` makes a fresh holder for each person, so nobody sees the last person's data.
        <ReportsProvider key={profile.id} profile={profile}>
          {profile.role === 'worker' ? (
            <WorkerApp profile={profile} onLogout={logout} />
          ) : (
            <TechnicianApp profile={profile} onLogout={logout} />
          )}
        </ReportsProvider>
      )}
      <StatusBar style="light" />
    </LanguageProvider>
  );
}
