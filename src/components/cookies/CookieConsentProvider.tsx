import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CONSENT_EXPIRY_DAYS,
  DEFAULT_COOKIE_PREFERENCES,
  clearAnalyticsCookies,
  readStoredConsent,
  writeStoredConsent,
  type CookiePreferences,
} from './cookiePreferences';
import { CookieConsentContext, type CookieConsentContextValue } from './cookieConsentContext';

export function CookieConsentProvider({ children }: { children: React.ReactNode }) {
  const [hydrated, setHydrated] = useState(false);
  const [hasResponded, setHasResponded] = useState(false);
  const [preferences, setPreferences] = useState<CookiePreferences>(DEFAULT_COOKIE_PREFERENCES);
  const [settingsOpen, setSettingsOpen] = useState(false);

  // Read cookie on client mount after hydration so SSR prerendered markup always matches.
  useEffect(() => {
    const stored = readStoredConsent();
    if (stored) {
      setPreferences(stored);
      setHasResponded(true);
    } else {
      setPreferences(DEFAULT_COOKIE_PREFERENCES);
      setHasResponded(false);
    }
    setHydrated(true);
  }, []);

  const applyChoice = useCallback((analytics: boolean) => {
    const saved = writeStoredConsent(analytics, CONSENT_EXPIRY_DAYS);
    setPreferences(saved);
    setHasResponded(true);
    setSettingsOpen(false);
    if (!analytics) {
      clearAnalyticsCookies();
    }
  }, []);

  const acceptAll = useCallback(() => {
    applyChoice(true);
  }, [applyChoice]);

  const rejectOptional = useCallback(() => {
    applyChoice(false);
  }, [applyChoice]);

  const savePreferences = useCallback(
    (analytics: boolean) => {
      applyChoice(analytics);
    },
    [applyChoice],
  );

  const withdrawAnalytics = useCallback(() => {
    applyChoice(false);
  }, [applyChoice]);

  const openSettings = useCallback(() => {
    setSettingsOpen(true);
  }, []);

  const closeSettings = useCallback(() => {
    setSettingsOpen(false);
  }, []);

  const bannerVisible = hydrated && !hasResponded && !settingsOpen;

  const value = useMemo<CookieConsentContextValue>(
    () => ({
      hydrated,
      preferences,
      hasResponded,
      bannerVisible,
      settingsOpen,
      acceptAll,
      rejectOptional,
      savePreferences,
      withdrawAnalytics,
      openSettings,
      closeSettings,
    }),
    [
      hydrated,
      preferences,
      hasResponded,
      bannerVisible,
      settingsOpen,
      acceptAll,
      rejectOptional,
      savePreferences,
      withdrawAnalytics,
      openSettings,
      closeSettings,
    ],
  );

  return <CookieConsentContext.Provider value={value}>{children}</CookieConsentContext.Provider>;
}
