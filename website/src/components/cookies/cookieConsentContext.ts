import { createContext, useContext } from 'react';
import type { CookiePreferences } from './cookiePreferences';

export interface CookieConsentContextValue {
  /** True once client hydration has read any persisted cookie preferences. */
  hydrated: boolean;
  /** Current effective cookie preferences. */
  preferences: CookiePreferences;
  /** Whether the visitor has an active, valid consent choice stored. */
  hasResponded: boolean;
  /** Whether the initial bottom-left consent banner should be visible. */
  bannerVisible: boolean;
  /** Whether the Cookie Preferences customization modal is open. */
  settingsOpen: boolean;
  /** Accept all categories (Essential + Analytics). */
  acceptAll: () => void;
  /** Reject optional categories (Essential only, Analytics denied). */
  rejectOptional: () => void;
  /** Save explicit preferences from the customization modal. */
  savePreferences: (analytics: boolean) => void;
  /** Immediately withdraw analytics consent and clear analytics cookies. */
  withdrawAnalytics: () => void;
  /** Open the Cookie Preferences modal (e.g., from Customize or footer link). */
  openSettings: () => void;
  /** Close the Cookie Preferences modal without modifying saved consent. */
  closeSettings: () => void;
}

export const CookieConsentContext = createContext<CookieConsentContextValue | null>(null);

export function useCookieConsent(): CookieConsentContextValue {
  const ctx = useContext(CookieConsentContext);
  if (!ctx) {
    throw new Error('useCookieConsent must be used within a CookieConsentProvider.');
  }
  return ctx;
}

