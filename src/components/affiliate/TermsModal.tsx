import { X, Shield } from 'lucide-react';

interface TermsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export default function TermsModal({ isOpen, onClose }: TermsModalProps) {
  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="affiliate-terms-title"
    >
      <div className="relative z-10 flex max-h-[85vh] w-full max-w-2xl flex-col overflow-hidden rounded-xl border border-border bg-surface shadow-floating">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-border bg-surface-1/70 p-5">
          <div className="flex items-center gap-2.5">
            <span className="grid size-8 place-items-center rounded-lg bg-accent/10 text-accent">
              <Shield className="h-4 w-4" aria-hidden="true" />
            </span>
            <div>
              <h3 id="affiliate-terms-title" className="text-base font-semibold text-primary">
                Affiliate Program Terms &amp; Conditions
              </h3>
              <p className="text-xs text-secondary">RiskRule Partner Program Agreement</p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close terms modal"
            className="rounded-lg p-1.5 text-tertiary transition-colors hover:bg-surface-2 hover:text-primary"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="space-y-5 overflow-y-auto p-6 text-xs leading-relaxed text-secondary">
          <div className="rounded-lg border border-border bg-surface-1 p-3.5">
            <p className="mb-1 text-xs font-semibold text-primary">Platform Identity Notice</p>
            <p className="text-xs text-secondary">
              RiskRule is strictly a <strong>Trading Journal and Performance Analytics Platform</strong>.
              Partners must never advertise RiskRule as a broker, exchange, or trade execution service, nor
              promise guaranteed financial returns or trading profitability.
            </p>
          </div>

          <div className="space-y-1.5">
            <h4 className="text-sm font-semibold text-primary">1. Commission Structure &amp; Attribution</h4>
            <p>
              Partners earn a 20% commission on actual verified payments made by qualifying traders who register
              through their referral link and upgrade to PRO or ELITE. Attribution cookies stay active for 60 days
              from the initial click.
            </p>
          </div>

          <div className="space-y-1.5">
            <h4 className="text-sm font-semibold text-primary">2. Recurring Model</h4>
            <p>
              Commissions apply on qualifying subscription payments while the referred trader maintains an active
              paid subscription with no chargebacks or refund disputes.
            </p>
          </div>

          <div className="space-y-1.5">
            <h4 className="text-sm font-semibold text-primary">3. Disbursement &amp; Payout Terms</h4>
            <ul className="list-disc space-y-1 pl-5 text-secondary">
              <li>Payouts are computed on the 1st of each calendar month and disbursed on the 15th.</li>
              <li>The minimum disbursement threshold is ₹2,000.</li>
              <li>Payouts are issued via verified Bank Transfer (NEFT/IMPS) or UPI.</li>
            </ul>
          </div>

          <div className="space-y-1.5">
            <h4 className="text-sm font-semibold text-primary">4. Prohibited Activities</h4>
            <p>
              Partners agree not to engage in spam messaging, self-referrals, search-engine bidding on RiskRule
              trademarks, or misleading performance claims.
            </p>
          </div>

          <div className="space-y-1.5">
            <h4 className="text-sm font-semibold text-primary">5. Modifications</h4>
            <p>
              RiskRule reserves the right to update commission rates, tier rules, or terminate accounts found
              violating program guidelines.
            </p>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end border-t border-border bg-surface-1/70 p-4">
          <button type="button" onClick={onClose} className="desk-primary rounded-lg px-5 py-2 text-xs font-semibold">
            I Understand
          </button>
        </div>
      </div>
    </div>
  );
}
