import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Wallet,
  Building2,
  Smartphone,
  X,
  ArrowUpRight,
  Clock,
} from 'lucide-react';
import { toast } from 'sonner';
import { cn } from '../../lib/cn';
import { useAffiliateStore } from '../../stores/affiliateStore';

export default function ProviderPayoutOverview() {
  const { bankDetails, saveBankDetails, requestPayout, metrics, status } = useAffiliateStore();
  const payoutMethod = bankDetails;
  const displayAvailableBalance = metrics.availableBalance;
  const configured =
    bankDetails.type === 'UPI'
      ? Boolean(bankDetails.upiId)
      : Boolean(bankDetails.accountNumber && bankDetails.ifsc);

  const [isMethodModalOpen, setIsMethodModalOpen] = useState(false);
  const [isWithdrawModalOpen, setIsWithdrawModalOpen] = useState(false);
  const [isRequesting, setIsRequesting] = useState(false);

  const [selectedType, setSelectedType] = useState(bankDetails.type);
  const [tempAccount, setTempAccount] = useState('');
  const [tempIfsc, setTempIfsc] = useState('');
  const [tempHolder, setTempHolder] = useState('');
  const [tempUpi, setTempUpi] = useState('');
  const [withdrawAmount, setWithdrawAmount] = useState('');
  const [saving, setSaving] = useState(false);

  function editMethod() {
    setSelectedType(bankDetails.type);
    setTempAccount(bankDetails.accountNumber);
    setTempIfsc(bankDetails.ifsc);
    setTempHolder(bankDetails.accountHolder);
    setTempUpi(bankDetails.upiId);
    setIsMethodModalOpen(true);
  }

  async function handleSavePayoutMethod(event: React.FormEvent) {
    event.preventDefault();
    if (saving) return;
    if (
      !tempHolder.trim() ||
      (selectedType === 'BANK'
        ? !tempAccount.trim() || !tempIfsc.trim()
        : !tempUpi.includes('@'))
    ) {
      toast.error('Complete the payout details before saving.');
      return;
    }
    setSaving(true);
    try {
      const result = await saveBankDetails({
        type: selectedType,
        accountHolder: tempHolder.trim(),
        accountNumber: selectedType === 'BANK' ? tempAccount.trim() : '',
        ifsc: selectedType === 'BANK' ? tempIfsc.trim().toUpperCase() : '',
        bankName: selectedType === 'BANK' ? 'Bank transfer' : 'UPI',
        upiId: selectedType === 'UPI' ? tempUpi.trim() : '',
      });
      if (!result.success) {
        toast.error(result.error || 'Could not save payout details.');
        return;
      }
      setIsMethodModalOpen(false);
      toast.success('Payout details saved.');
    } finally {
      setSaving(false);
    }
  }

  const handleConfirmEarlyPayout = async () => {
    const amount = Number(withdrawAmount);
    if (!amount || amount <= 0 || isNaN(amount)) {
      toast.error('Please enter a valid payout amount');
      return;
    }
    if (amount > displayAvailableBalance) {
      toast.error('Requested amount exceeds available balance');
      return;
    }

    setIsRequesting(true);
    const res = await requestPayout(amount, bankDetails.type, bankDetails);
    setIsRequesting(false);

    if (res.success) {
      setIsWithdrawModalOpen(false);
      setWithdrawAmount('');
      toast.success('Payout request submitted.');
    } else {
      toast.error(res.message || 'Failed to request payout');
    }
  };

  return (
    <section className="desk-panel flex h-full flex-col justify-between space-y-4">
      <div className="space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-accent/10 text-accent">
              <Wallet size={16} aria-hidden="true" />
            </span>
            <div>
              <h2 className="text-base font-semibold text-primary">Payouts &amp; balance</h2>
              <p className="mt-0.5 text-xs text-secondary">
                Next scheduled cycle: {status.nextPayoutDate}
              </p>
            </div>
          </div>

          <span className="rounded-full border border-border bg-surface-1 px-2.5 py-0.5 text-[11px] font-medium text-secondary">
            {configured ? (payoutMethod.type === 'UPI' ? 'UPI ready' : 'Bank ready') : 'Setup needed'}
          </span>
        </div>

        <dl className="grid grid-cols-2 gap-3">
          <div className="rounded-lg border border-border bg-surface-1 p-3.5">
            <dt className="text-xs font-medium text-secondary">Total earnings</dt>
            <dd className="mt-1 text-2xl font-semibold tracking-tight tabular-nums text-primary">
              ₹{metrics.totalEarnings.toLocaleString('en-IN')}
            </dd>
          </div>
          <div className="rounded-lg border border-border bg-surface-1 p-3.5">
            <dt className="text-xs font-medium text-secondary">Available balance</dt>
            <dd className="mt-1 text-2xl font-semibold tracking-tight tabular-nums text-accent">
              ₹{displayAvailableBalance.toLocaleString('en-IN')}
            </dd>
          </div>
        </dl>

        <div className="flex items-center justify-between rounded-lg border border-border bg-surface-1/60 px-3.5 py-2.5 text-xs">
          <span className="text-secondary">Destination</span>
          <span className="font-mono font-medium text-primary">
            {configured
              ? payoutMethod.type === 'BANK'
                ? `${payoutMethod.bankName || 'Bank'} · ••••${payoutMethod.accountNumber.slice(-4)}`
                : payoutMethod.upiId
              : 'Not configured'}
          </span>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 border-t border-border pt-3">
        <button type="button" className="desk-button" onClick={editMethod}>
          Payout settings
        </button>
        <button
          type="button"
          className="desk-primary inline-flex min-h-9 items-center gap-1.5 rounded-lg px-4 text-xs font-semibold disabled:opacity-50"
          disabled={!configured || displayAvailableBalance <= 0}
          onClick={() => setIsWithdrawModalOpen(true)}
        >
          Request payout
          <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>

      {/* Modal 1: Configure Payout Method */}
      {typeof document !== 'undefined' &&
        isMethodModalOpen &&
        createPortal(
          <div
            className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm"
            role="dialog"
            aria-modal="true"
            aria-labelledby="payout-method-title"
          >
            <div className="w-full max-w-md space-y-5 rounded-xl border border-border bg-surface p-6 shadow-floating">
              <div className="flex items-center justify-between border-b border-border pb-3">
                <div className="flex items-center gap-2.5">
                  <span className="grid size-8 place-items-center rounded-lg bg-accent/10 text-accent">
                    <Building2 className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <div>
                    <h3 id="payout-method-title" className="text-base font-semibold text-primary">
                      Configure payout method
                    </h3>
                    <p className="text-xs text-secondary">
                      Where should we transfer your 20% recurring earnings?
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setIsMethodModalOpen(false)}
                  aria-label="Close modal"
                  className="rounded-lg p-1.5 text-tertiary transition-colors hover:bg-surface-1 hover:text-primary"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="grid grid-cols-2 gap-1 rounded-lg border border-border bg-surface-1 p-1">
                <button
                  type="button"
                  onClick={() => setSelectedType('BANK')}
                  className={cn(
                    'flex items-center justify-center gap-2 rounded-md py-2 text-xs font-semibold transition-colors',
                    selectedType === 'BANK'
                      ? 'bg-surface text-primary shadow-xs'
                      : 'text-secondary hover:text-primary',
                  )}
                >
                  <Building2 className="h-3.5 w-3.5" />
                  <span>Bank Account</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedType('UPI')}
                  className={cn(
                    'flex items-center justify-center gap-2 rounded-md py-2 text-xs font-semibold transition-colors',
                    selectedType === 'UPI'
                      ? 'bg-surface text-primary shadow-xs'
                      : 'text-secondary hover:text-primary',
                  )}
                >
                  <Smartphone className="h-3.5 w-3.5" />
                  <span>UPI</span>
                </button>
              </div>

              <form onSubmit={handleSavePayoutMethod} className="space-y-4">
                {selectedType === 'BANK' ? (
                  <>
                    <div className="space-y-1.5">
                      <label className="block text-xs font-medium text-secondary">Account Holder Name</label>
                      <input
                        type="text"
                        value={tempHolder}
                        aria-label="Account holder name"
                        onChange={(e) => setTempHolder(e.target.value)}
                        placeholder="e.g. Rahul Sharma"
                        className="w-full rounded-lg border border-border bg-surface-1 px-3.5 py-2 text-xs font-medium text-primary"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label className="block text-xs font-medium text-secondary">Bank Account Number</label>
                      <input
                        type="password"
                        value={tempAccount}
                        aria-label="Bank account number"
                        onChange={(e) => setTempAccount(e.target.value)}
                        placeholder="Enter full account number"
                        className="w-full rounded-lg border border-border bg-surface-1 px-3.5 py-2 font-mono text-xs text-primary"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label className="block text-xs font-medium text-secondary">IFSC Code</label>
                      <input
                        type="text"
                        value={tempIfsc}
                        aria-label="IFSC code"
                        onChange={(e) => setTempIfsc(e.target.value.toUpperCase())}
                        placeholder="e.g. HDFC0001842"
                        className="w-full rounded-lg border border-border bg-surface-1 px-3.5 py-2 font-mono text-xs uppercase text-primary"
                      />
                    </div>
                  </>
                ) : (
                  <>
                    <div className="space-y-1.5">
                      <label className="block text-xs font-medium text-secondary">Account Holder Name</label>
                      <input
                        type="text"
                        value={tempHolder}
                        aria-label="Account holder name"
                        onChange={(e) => setTempHolder(e.target.value)}
                        placeholder="e.g. Rahul Sharma"
                        className="w-full rounded-lg border border-border bg-surface-1 px-3.5 py-2 text-xs font-medium text-primary"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label className="block text-xs font-medium text-secondary">UPI ID / VPA</label>
                      <input
                        type="text"
                        value={tempUpi}
                        aria-label="UPI ID"
                        onChange={(e) => setTempUpi(e.target.value)}
                        placeholder="e.g. username@okhdfcbank"
                        className="w-full rounded-lg border border-border bg-surface-1 px-3.5 py-2 font-mono text-xs text-primary"
                      />
                      <p className="text-[11px] text-tertiary">
                        Enter the UPI ID where you want to receive payouts.
                      </p>
                    </div>
                  </>
                )}

                <div className="flex items-center justify-end gap-2 border-t border-border pt-3">
                  <button
                    type="button"
                    onClick={() => setIsMethodModalOpen(false)}
                    className="desk-button text-xs"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="desk-primary rounded-lg px-4 py-2 text-xs font-semibold disabled:opacity-50"
                  >
                    {saving ? 'Saving…' : 'Save details'}
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body,
        )}

      {/* Modal 2: Request Payout */}
      {typeof document !== 'undefined' &&
        isWithdrawModalOpen &&
        createPortal(
          <div
            className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm"
            role="dialog"
            aria-modal="true"
            aria-labelledby="withdraw-funds-title"
          >
            <div className="w-full max-w-md space-y-5 rounded-xl border border-border bg-surface p-6 shadow-floating">
              <div className="flex items-center justify-between border-b border-border pb-3">
                <div className="flex items-center gap-2.5">
                  <span className="grid size-8 place-items-center rounded-lg bg-accent/10 text-accent">
                    <Wallet className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <div>
                    <h3 id="withdraw-funds-title" className="text-base font-semibold text-primary">
                      Request payout
                    </h3>
                    <p className="text-xs text-secondary">Review and submit your withdrawal</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setIsWithdrawModalOpen(false)}
                  aria-label="Close modal"
                  className="rounded-lg p-1.5 text-tertiary transition-colors hover:bg-surface-1 hover:text-primary"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="space-y-3 rounded-lg border border-border bg-surface-1 p-4 text-center">
                <label htmlFor="withdraw-amount-input" className="block text-xs font-medium text-secondary">
                  Amount to transfer (INR)
                </label>
                <div className="flex items-center justify-center gap-1">
                  <span className="text-2xl font-semibold text-tertiary">₹</span>
                  <input
                    id="withdraw-amount-input"
                    type="number"
                    value={withdrawAmount}
                    onChange={(e) => setWithdrawAmount(e.target.value)}
                    placeholder="0"
                    max={displayAvailableBalance}
                    className="w-40 rounded-lg border border-border bg-surface px-3 py-1.5 text-center text-2xl font-semibold tabular-nums text-primary"
                  />
                </div>
                <div className="flex items-center justify-center gap-2 text-xs text-secondary">
                  <span>
                    Available:{' '}
                    <strong className="tabular-nums text-primary">
                      ₹{displayAvailableBalance.toLocaleString('en-IN')}
                    </strong>
                  </span>
                  <button
                    type="button"
                    onClick={() => setWithdrawAmount(displayAvailableBalance.toString())}
                    className="desk-link text-xs"
                  >
                    Use max
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between rounded-lg border border-border bg-surface-1/60 p-3.5 text-xs">
                <div className="flex items-center gap-2.5">
                  {payoutMethod.type === 'BANK' ? (
                    <Building2 className="h-4 w-4 text-secondary" />
                  ) : (
                    <Smartphone className="h-4 w-4 text-secondary" />
                  )}
                  <div>
                    <p className="font-semibold text-primary">
                      {payoutMethod.type === 'BANK' ? 'Bank Transfer' : 'UPI Transfer'}
                    </p>
                    <p className="font-mono text-[11px] text-secondary">
                      {payoutMethod.type === 'BANK'
                        ? `••••${payoutMethod.accountNumber.slice(-4)}`
                        : payoutMethod.upiId}
                    </p>
                  </div>
                </div>
                <span className="font-semibold text-accent">No fee</span>
              </div>

              <div className="flex items-center justify-end gap-2 border-t border-border pt-3">
                <button
                  type="button"
                  onClick={() => setIsWithdrawModalOpen(false)}
                  className="desk-button text-xs"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleConfirmEarlyPayout}
                  disabled={
                    isRequesting ||
                    !withdrawAmount ||
                    Number(withdrawAmount) <= 0 ||
                    Number(withdrawAmount) > displayAvailableBalance
                  }
                  className="desk-primary inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold disabled:opacity-50"
                >
                  {isRequesting ? (
                    <>
                      <Clock className="h-3.5 w-3.5 animate-spin" />
                      <span>Submitting…</span>
                    </>
                  ) : (
                    <>
                      <span>Confirm payout</span>
                      <ArrowUpRight className="h-3.5 w-3.5" />
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>,
          document.body,
        )}
    </section>
  );
}
