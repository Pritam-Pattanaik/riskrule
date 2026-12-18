import { useCookieConsent } from './cookieConsentContext';

export function WorkspaceCookieChoices() {
  const { bannerVisible, acceptAll, rejectOptional, openSettings } = useCookieConsent();
  if (!bannerVisible) return null;
  const choice = 'min-h-10 rounded-lg border border-border bg-surface px-3 text-xs font-semibold text-primary hover:bg-surface-1';
  return (
    <section aria-label="Cookie preferences" className="my-4 rounded-xl border border-border bg-surface-1 p-3 text-sm">
      <p className="font-semibold">Cookie preferences</p>
      <p className="mt-1 text-xs leading-5 text-secondary">Essential cookies keep you signed in. You can also allow analytics to help improve RiskRule.</p>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <button type="button" onClick={rejectOptional} className={choice}>Essential only</button>
        <button type="button" onClick={acceptAll} className={choice}>Accept all</button>
        <button type="button" onClick={openSettings} className="min-h-10 px-1 text-xs font-medium text-accent underline">Customize</button>
      </div>
    </section>
  );
}
