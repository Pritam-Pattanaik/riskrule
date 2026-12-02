import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { useCookieConsent } from './cookieConsentContext';
import {
  getGaMeasurementId,
  grantAnalyticsConsent,
  trackPageView,
  withdrawAnalyticsConsent,
} from '../../lib/ga4';

/**
 * Coordinates GA4 Basic Consent Mode v2 initialization, React Router SPA
 * page_view tracking, and immediate cleanup when analytics consent is withdrawn.
 */
export function AnalyticsManager() {
  const { hydrated, preferences } = useCookieConsent();
  const { pathname } = useLocation();
  const measurementId = getGaMeasurementId();

  useEffect(() => {
    if (!hydrated) return;

    if (preferences.analytics && measurementId) {
      grantAnalyticsConsent(measurementId);
      trackPageView(measurementId, pathname, typeof document !== 'undefined' ? document.title : undefined);
      return;
    }

    if (!preferences.analytics) {
      withdrawAnalyticsConsent(measurementId);
    }
  }, [hydrated, preferences.analytics, measurementId, pathname]);

  return null;
}
