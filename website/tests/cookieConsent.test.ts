import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import {
  CONSENT_COOKIE_NAME,
  CONSENT_EXPIRY_DAYS,
  CONSENT_POLICY_VERSION,
  buildConsentCookieString,
  clearAnalyticsCookies,
  getCookieDeletionDomains,
  isAnalyticsCookieName,
  isValidConsentRecord,
  parseConsentCookie,
} from '../src/components/cookies/cookiePreferences';
import {
  getGaMeasurementId,
  grantAnalyticsConsent,
  isAnalyticsInitialized,
  resetAnalyticsStateForTesting,
  sanitizePagePath,
  trackPageView,
  withdrawAnalyticsConsent,
  type AnalyticsDocument,
  type AnalyticsWindow,
} from '../src/lib/ga4';

test('validates consent schema, version, and expiry strictly', () => {
  const now = Date.parse('2026-12-02T10:00:00.000Z');
  assert.equal(
    isValidConsentRecord(
      { essential: true, analytics: false, version: CONSENT_POLICY_VERSION, updatedAt: '2026-12-02T09:55:00.000Z' },
      CONSENT_POLICY_VERSION,
      CONSENT_EXPIRY_DAYS,
      now,
    ),
    true,
  );
  assert.equal(
    isValidConsentRecord(
      { essential: false, analytics: true, version: CONSENT_POLICY_VERSION, updatedAt: '2026-12-02T09:55:00.000Z' },
      CONSENT_POLICY_VERSION,
      CONSENT_EXPIRY_DAYS,
      now,
    ),
    false,
  );
  assert.equal(
    isValidConsentRecord(
      { essential: true, analytics: true, version: '0.9', updatedAt: '2026-12-02T09:55:00.000Z' },
      CONSENT_POLICY_VERSION,
      CONSENT_EXPIRY_DAYS,
      now,
    ),
    false,
  );
  const expired = new Date(now - (CONSENT_EXPIRY_DAYS + 1) * 24 * 60 * 60 * 1000).toISOString();
  assert.equal(
    isValidConsentRecord(
      { essential: true, analytics: true, version: CONSENT_POLICY_VERSION, updatedAt: expired },
      CONSENT_POLICY_VERSION,
      CONSENT_EXPIRY_DAYS,
      now,
    ),
    false,
  );
});

test('parses stored consent cookie and rejects malformed values', () => {
  const now = Date.parse('2026-12-02T10:00:00.000Z');
  const prefs = {
    essential: true as const,
    analytics: true,
    version: CONSENT_POLICY_VERSION,
    updatedAt: '2026-12-02T09:55:00.000Z',
  };
  const cookieStr = buildConsentCookieString(prefs, { isHttps: true });
  assert.ok(cookieStr.includes('Path=/'));
  assert.ok(cookieStr.includes('SameSite=Lax'));
  assert.ok(cookieStr.includes(`Max-Age=${180 * 86400}`));
  assert.ok(cookieStr.includes('Secure'));

  const encodedPair = cookieStr.split(';')[0];
  const parsed = parseConsentCookie(`foo=bar; ${encodedPair}; other=1`, CONSENT_POLICY_VERSION, CONSENT_EXPIRY_DAYS, now);
  assert.deepEqual(parsed, prefs);

  assert.equal(parseConsentCookie(`${CONSENT_COOKIE_NAME}=not-json`), null);
  assert.equal(parseConsentCookie(''), null);
});

test('clears first-party Google Analytics cookies across host and apex domains', () => {
  assert.equal(isAnalyticsCookieName('_ga'), true);
  assert.equal(isAnalyticsCookieName('_ga_ABC123'), true);
  assert.equal(isAnalyticsCookieName('_gid'), true);
  assert.equal(isAnalyticsCookieName('token'), false);
  assert.equal(isAnalyticsCookieName('csrf'), false);

  const domains = getCookieDeletionDomains('app.riskrule.app');
  assert.ok(domains.includes('.riskrule.app'));
  assert.ok(domains.includes('app.riskrule.app'));

  const written: string[] = [];
  const cleared = clearAnalyticsCookies(
    () => 'token=jwt; _ga=GA1.1.123; _ga_XYZ999=GS1.1.456; csrf=abc',
    (str) => written.push(str),
    'riskrule.app',
  );

  assert.ok(cleared.includes('_ga'));
  assert.ok(cleared.includes('_ga_XYZ999'));
  assert.equal(cleared.includes('token'), false);
  assert.equal(cleared.includes('csrf'), false);
  assert.ok(written.some((line) => line.startsWith('_ga=;') && line.includes('Max-Age=0')));
  assert.ok(written.some((line) => line.startsWith('_ga_XYZ999=;') && line.includes('Domain=.riskrule.app')));
});

test('GA4 Basic Consent Mode v2: no script/events before consent, strict sequence after, and clean withdrawal', () => {
  resetAnalyticsStateForTesting();

  assert.equal(getGaMeasurementId(''), null);
  assert.equal(getGaMeasurementId('G-XXXXXXXXXX'), null);
  assert.equal(getGaMeasurementId('G-TEST12345'), 'G-TEST12345');
  assert.equal(sanitizePagePath('/pricing?plan=pro#compare'), '/pricing');
  assert.equal(sanitizePagePath('/r/TRADER99'), '/r/:code');

  const appendedScripts: Array<{ async: boolean; src: string; attrs: Record<string, string> }> = [];
  const fakeWindow: AnalyticsWindow = {};
  const fakeDocument: AnalyticsDocument = {
    querySelector: () => null,
    createElement: () => {
      const node = {
        async: false,
        src: '',
        attrs: {} as Record<string, string>,
        setAttribute(k: string, v: string) {
          node.attrs[k] = v;
        },
      };
      return node;
    },
    head: {
      appendChild: (node) => {
        appendedScripts.push(node as (typeof appendedScripts)[number]);
      },
    },
  };

  // Before consent: no page_view allowed and no script injected
  assert.equal(trackPageView('G-TEST12345', '/', 'Home', fakeWindow), false);
  assert.equal(appendedScripts.length, 0);
  assert.equal(isAnalyticsInitialized(), false);

  // Grant consent -> initializes Consent Mode v2 + single gtag script
  assert.equal(grantAnalyticsConsent('G-TEST12345', fakeWindow, fakeDocument), true);
  assert.equal(isAnalyticsInitialized(), true);
  assert.equal(appendedScripts.length, 1);
  assert.equal(appendedScripts[0].src, 'https://www.googletagmanager.com/gtag/js?id=G-TEST12345');

  const calls = (fakeWindow.dataLayer || []).map((entry) => Array.from(entry as ArrayLike<unknown>));
  assert.deepEqual(calls[0], [
    'consent',
    'default',
    {
      analytics_storage: 'denied',
      ad_storage: 'denied',
      ad_user_data: 'denied',
      ad_personalization: 'denied',
      wait_for_update: 500,
    },
  ]);
  assert.deepEqual(calls[1], [
    'consent',
    'update',
    {
      analytics_storage: 'granted',
      ad_storage: 'denied',
      ad_user_data: 'denied',
      ad_personalization: 'denied',
    },
  ]);
  assert.equal(calls[3][0], 'config');
  assert.equal(calls[3][1], 'G-TEST12345');

  // StrictMode / duplicate route deduplication
  assert.equal(trackPageView('G-TEST12345', '/', 'Home | RiskRule', fakeWindow, 1000), true);
  assert.equal(trackPageView('G-TEST12345', '/', 'Home | RiskRule', fakeWindow, 1005), false);
  assert.equal(trackPageView('G-TEST12345', '/pricing', 'Pricing | RiskRule', fakeWindow, 2000), true);

  // Re-granting never injects duplicate script tag
  grantAnalyticsConsent('G-TEST12345', fakeWindow, fakeDocument);
  assert.equal(appendedScripts.length, 1);

  // Withdrawal disables tracking, sends consent denied update, and blocks subsequent events
  withdrawAnalyticsConsent('G-TEST12345', fakeWindow);
  assert.equal(fakeWindow['ga-disable-G-TEST12345'], true);
  assert.equal(trackPageView('G-TEST12345', '/features', 'Features', fakeWindow, 3000), false);
});

