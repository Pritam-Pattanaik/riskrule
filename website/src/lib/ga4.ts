import { clearAnalyticsCookies } from '../components/cookies/cookiePreferences';

export interface AnalyticsWindow {
  dataLayer?: unknown[];
  gtag?: (...args: unknown[]) => void;
  location?: { pathname?: string; hostname?: string };
  [key: string]: unknown;
}

export interface AnalyticsDocument {
  title?: string;
  head?: { appendChild: (node: unknown) => void };
  querySelector?: (selector: string) => unknown;
  createElement?: (tagName: string) => {
    async: boolean;
    src: string;
    setAttribute: (name: string, value: string) => void;
  };
}

const PLACEHOLDER_ID = 'G-XXXXXXXXXX';

let initializedMeasurementId: string | null = null;
let lastTrackedPage: { path: string; timestamp: number } = { path: '', timestamp: 0 };

/** Validates and normalizes `VITE_GA_MEASUREMENT_ID` without hardcoding any ID. */
export function getGaMeasurementId(
  rawId: string | undefined = typeof import.meta !== 'undefined'
    ? (import.meta as { env?: { VITE_GA_MEASUREMENT_ID?: string } }).env?.VITE_GA_MEASUREMENT_ID
    : undefined,
): string | null {
  const trimmed = (rawId ?? '').trim();
  if (!trimmed || trimmed === PLACEHOLDER_ID) return null;
  if (!/^G-[A-Z0-9]{4,}$/i.test(trimmed)) return null;
  return trimmed;
}

/** Strips query strings, hashes, and referral codes from tracked paths. */
export function sanitizePagePath(rawPath: string): string {
  const withoutQuery = (rawPath || '/').split('?')[0].split('#')[0];
  const normalized = withoutQuery.replace(/\/+$/, '') || '/';
  if (normalized.startsWith('/r/')) {
    return '/r/:code';
  }
  return normalized;
}

function ensureGtagStub(win: AnalyticsWindow): void {
  if (!Array.isArray(win.dataLayer)) {
    win.dataLayer = [];
  }
  if (typeof win.gtag !== 'function') {
    win.gtag = function gtag() {
      // Google's gtag.js queue processor expects the native Arguments object.
      // eslint-disable-next-line prefer-rest-params
      win.dataLayer!.push(arguments);
    };
  }
}

/**
 * Initializes GA4 using Basic Consent Mode v2 only after explicit analytics consent.
 * Keeps all advertising storage/signals permanently denied.
 */
export function grantAnalyticsConsent(
  measurementId: string,
  win: AnalyticsWindow | undefined = typeof window !== 'undefined' ? (window as unknown as AnalyticsWindow) : undefined,
  doc: AnalyticsDocument | undefined = typeof document !== 'undefined' ? (document as unknown as AnalyticsDocument) : undefined,
): boolean {
  if (!win || !measurementId) return false;

  win[`ga-disable-${measurementId}`] = false;

  if (initializedMeasurementId !== measurementId) {
    ensureGtagStub(win);

    // 1. Default denied state before initialization (Consent Mode v2)
    win.gtag!('consent', 'default', {
      analytics_storage: 'denied',
      ad_storage: 'denied',
      ad_user_data: 'denied',
      ad_personalization: 'denied',
      wait_for_update: 500,
    });

    // 2. Grant analytics_storage only; keep all ad signals denied
    win.gtag!('consent', 'update', {
      analytics_storage: 'granted',
      ad_storage: 'denied',
      ad_user_data: 'denied',
      ad_personalization: 'denied',
    });

    // 3. Configure GA4 without auto page_view so React Router tracks SPA views once
    win.gtag!('js', new Date());
    win.gtag!('config', measurementId, {
      send_page_view: false,
      allow_google_signals: false,
      allow_ad_personalization_signals: false,
      anonymize_ip: true,
    });

    // 4. Inject gtag.js tag only once
    if (doc?.createElement && doc?.head?.appendChild) {
      const existing =
        doc.querySelector?.('script[data-riskrule-ga="true"]') ||
        doc.querySelector?.(`script[src*="googletagmanager.com/gtag/js?id=${measurementId}"]`);
      if (!existing) {
        const script = doc.createElement('script');
        script.async = true;
        script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(measurementId)}`;
        script.setAttribute('data-riskrule-ga', 'true');
        doc.head.appendChild(script);
      }
    }

    initializedMeasurementId = measurementId;
  } else {
    win.gtag?.('consent', 'update', {
      analytics_storage: 'granted',
      ad_storage: 'denied',
      ad_user_data: 'denied',
      ad_personalization: 'denied',
    });
  }

  return true;
}

/**
 * Stops subsequent GA4 tracking, sets consent back to denied,
 * and clears first-party GA4 cookies on withdrawal.
 */
export function withdrawAnalyticsConsent(
  measurementId: string | null,
  win: AnalyticsWindow | undefined = typeof window !== 'undefined' ? (window as unknown as AnalyticsWindow) : undefined,
): void {
  if (win && measurementId) {
    win[`ga-disable-${measurementId}`] = true;
  }

  if (win && typeof win.gtag === 'function') {
    win.gtag('consent', 'update', {
      analytics_storage: 'denied',
      ad_storage: 'denied',
      ad_user_data: 'denied',
      ad_personalization: 'denied',
    });
  }

  lastTrackedPage = { path: '', timestamp: 0 };
  clearAnalyticsCookies();
}

/**
 * Sends a deduplicated GA4 page_view event when analytics consent is active.
 * Safe against React StrictMode double-invocations.
 */
export function trackPageView(
  measurementId: string,
  pathname: string,
  pageTitle?: string,
  win: AnalyticsWindow | undefined = typeof window !== 'undefined' ? (window as unknown as AnalyticsWindow) : undefined,
  nowMs = Date.now(),
): boolean {
  if (!win || !measurementId) return false;
  if (initializedMeasurementId !== measurementId) return false;
  if (win[`ga-disable-${measurementId}`] === true) return false;
  if (typeof win.gtag !== 'function') return false;

  const cleanPath = sanitizePagePath(pathname);
  if (lastTrackedPage.path === cleanPath) {
    return false;
  }

  lastTrackedPage = { path: cleanPath, timestamp: nowMs };

  win.gtag('event', 'page_view', {
    page_path: cleanPath,
    ...(pageTitle ? { page_title: pageTitle } : {}),
    send_to: measurementId,
  });

  return true;
}

export function isAnalyticsInitialized(): boolean {
  return initializedMeasurementId !== null;
}

/** Test-only helper to reset singleton GA4 state between unit tests. */
export function resetAnalyticsStateForTesting(): void {
  initializedMeasurementId = null;
  lastTrackedPage = { path: '', timestamp: 0 };
}

