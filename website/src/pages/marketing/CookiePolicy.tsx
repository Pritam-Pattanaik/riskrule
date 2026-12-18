import React from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { SlidersHorizontal } from 'lucide-react';
import { PageHero, btnSecondary } from '../../components/marketing/MarketingBits';
import { useCookieConsent } from '../../components/cookies/cookieConsentContext';

export default function CookiePolicy() {
  const { preferences, hasResponded, openSettings } = useCookieConsent();

  return (
    <div className="w-full bg-canvas text-primary">
      <PageHero
        title="Cookie Policy"
        lead="How RiskRule uses essential cookies, optional analytics, and how you control your choices."
      >
        <button type="button" onClick={openSettings} className={btnSecondary}>
          <SlidersHorizontal size={16} strokeWidth={2} aria-hidden="true" />
          Manage cookie settings
        </button>
      </PageHero>

      <div className="mx-auto w-full max-w-[820px] px-5 py-14 sm:px-8 sm:py-20">
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25 }}
          className="prose prose-slate dark:prose-invert prose-lg max-w-none prose-headings:font-display prose-headings:font-bold prose-headings:text-primary prose-p:text-secondary prose-li:text-secondary prose-strong:text-primary prose-a:text-accent prose-a:no-underline hover:prose-a:underline"
        >
          <p className="text-sm text-tertiary">Policy Version: 1.0 · Effective Date: To be confirmed before publication</p>

          <div className="not-prose mb-8 rounded-2xl border border-primary/10 bg-surface p-5 shadow-card">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
              <div>
                <p className="text-[15px] font-semibold text-primary">Your current cookie selection</p>
                <p className="mt-1 text-[13.5px] text-secondary">
                  Essential cookies: <strong className="text-primary">Active</strong> · Analytics cookies:{' '}
                  <strong className="text-primary">
                    {hasResponded ? (preferences.analytics ? 'Granted' : 'Denied') : 'Not yet selected (disabled)'}
                  </strong>
                </p>
              </div>
              <button type="button" onClick={openSettings} className={btnSecondary}>
                Cookie Settings
              </button>
            </div>
          </div>

          <h2>1. What are cookies?</h2>
          <p>
            Cookies are small text files stored on your device by your browser when you visit a website. They allow a
            website to keep your login session active, protect forms against cross-site request forgery, remember your
            privacy choices, and—when you permit it—measure aggregate traffic patterns.
          </p>

          <h2>2. Essential cookies we use</h2>
          <p>
            Essential cookies are strictly necessary for RiskRule to operate securely and cannot be disabled through
            cookie settings:
          </p>
          <table>
            <thead>
              <tr>
                <th>Cookie</th>
                <th>Purpose</th>
                <th>Duration</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td><code>token</code></td>
                <td>HttpOnly authentication session token for signed-in RiskRule accounts.</td>
                <td>7 days</td>
              </tr>
              <tr>
                <td><code>csrf</code></td>
                <td>HttpOnly double-submit CSRF token protecting mutating API requests.</td>
                <td>Session</td>
              </tr>
              <tr>
                <td><code>riskrule_cookie_consent</code></td>
                <td>Stores your cookie consent preferences, policy version, and choice timestamp.</td>
                <td>180 days</td>
              </tr>
            </tbody>
          </table>

          <h2>3. Optional analytics cookies (Google Analytics 4)</h2>
          <p>
            With your explicit permission, RiskRule uses <strong>Google Analytics 4 (GA4)</strong> to understand
            aggregate page views and visitor navigation so we can improve the website experience.
          </p>
          <ul>
            <li>
              <strong>Disabled by default:</strong> No Google Analytics scripts load and no analytics requests are sent
              until you click <strong>Accept all</strong> or enable Analytics in <strong>Cookie preferences</strong>.
            </li>
            <li>
              <strong>No advertising or personalization:</strong> Advertising signals (<code>ad_storage</code>,{' '}
              <code>ad_user_data</code>, and <code>ad_personalization</code>) remain denied at all times.
            </li>
            <li>
              <strong>No private trading records sent:</strong> RiskRule never sends your trading journal entries,
              emotional notes, broker credentials, or financial account details to Google Analytics.
            </li>
          </ul>
          <table>
            <thead>
              <tr>
                <th>Cookie</th>
                <th>Provider</th>
                <th>Purpose &amp; Duration</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td><code>_ga</code> / <code>_ga_*</code></td>
                <td>Google Analytics 4</td>
                <td>
                  Distinguishes aggregate site visits and session counts when analytics consent is granted. Standard GA4
                  default retention is up to 2 years unless shortened in your GA4 property settings (confirm retention
                  setting before publication).
                </td>
              </tr>
            </tbody>
          </table>

          <h2>4. Browser storage &amp; third-party services</h2>
          <p>
            In addition to cookies, RiskRule uses browser <code>localStorage</code> for strictly functional preferences
            such as workspace theme/appearance, voice playback settings, sidebar state, and your optional chatbot
            conversation history on your device. Payment checkout via Razorpay loads only when you initiate a plan
            upgrade.
          </p>

          <h2>5. How to manage or withdraw consent</h2>
          <p>You are always in control of optional analytics cookies:</p>
          <ul>
            <li>Use <strong>Accept all</strong> or <strong>Customize</strong> (where you can select <strong>Reject optional cookies</strong>) on the cookie prompt.</li>
            <li>Reopen <strong>Cookie Settings</strong> at any time from the website footer or the button above.</li>
            <li>
              Withdrawing analytics consent takes effect immediately: subsequent GA4 tracking stops, consent updates to
              denied, and RiskRule clears applicable first-party Google Analytics cookies from your browser where
              technically possible.
            </li>
            <li>You can also delete or block cookies directly through your browser settings.</li>
          </ul>

          <h2>6. Contact &amp; pre-publication details</h2>
          <p>
            For privacy or cookie questions, please contact <strong>security@RiskRule.in</strong> or{' '}
            <strong>legal@riskrule.in</strong> (see also our <Link to="/privacy">Privacy Policy</Link>).
          </p>
          <p className="text-sm text-tertiary">
            Note for site owner before publication: confirm the effective date, preferred privacy contact inbox, legal
            entity registered address (if required for your target jurisdiction), and your GA4 property data-retention
            period.
          </p>
        </motion.div>
      </div>
    </div>
  );
}

