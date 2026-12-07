import { useEffect, useState } from 'react';
import { Copy, Check, Share2, Edit3, QrCode } from 'lucide-react';
import { toast } from 'sonner';
import ReferralQRCodeCard from './ReferralQRCodeCard';
import { getReferralShareChannels } from './referralShareChannels';

interface ReferralShareCardProps {
  referralLink: string;
  referralCode: string;
  onUpdateCode?: (newCode: string) => Promise<{ success: boolean; error?: string }>;
}

export default function ReferralShareCard({
  referralLink,
  referralCode,
  onUpdateCode,
}: ReferralShareCardProps) {
  const [copied, setCopied] = useState(false);
  const [showQR, setShowQR] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [customCode, setCustomCode] = useState(referralCode);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!showQR) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowQR(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showQR]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(referralLink);
    } catch {
      toast.error('Select the referral link and copy it manually.');
      return;
    }
    setCopied(true);
    toast.success('Referral link copied to clipboard!', {
      description: referralLink,
    });
    setTimeout(() => setCopied(false), 2500);
  };

  const handleSaveCode = async () => {
    const clean = customCode.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
    if (clean.length < 3) {
      toast.error('Code must be at least 3 characters');
      return;
    }
    if (onUpdateCode) {
      if (saving) return;
      setSaving(true);
      try {
        const result = await onUpdateCode(clean);
        if (!result.success) {
          toast.error(result.error || 'Could not update the referral code.');
          return;
        }
      } finally {
        setSaving(false);
      }
    }
    setIsEditing(false);
    toast.success(`Referral code updated to ${clean}`);
  };

  const shareChannels = getReferralShareChannels(referralLink);

  return (
    <section className="desk-panel space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-2.5">
          <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-accent/10 text-accent">
            <Share2 size={16} aria-hidden="true" />
          </span>
          <div>
            <h2 className="text-base font-semibold text-primary">Your referral link</h2>
            <p className="mt-0.5 text-xs text-secondary">
              Share your link so trader signups and plan upgrades are credited to you.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            setCustomCode(referralCode);
            setIsEditing((prev) => !prev);
          }}
          className="desk-link inline-flex items-center gap-1 text-xs"
        >
          <Edit3 className="h-3 w-3" aria-hidden="true" />
          <span>{isEditing ? 'Cancel' : 'Customize code'}</span>
        </button>
      </div>

      {isEditing && (
        <div className="space-y-2 rounded-lg border border-border bg-surface-1 p-3">
          <label htmlFor="custom-referral-code" className="block text-xs font-medium text-secondary">
            Custom referral code
          </label>
          <div className="flex items-center gap-2">
            <span className="font-mono text-xs text-tertiary">/r/</span>
            <input
              id="custom-referral-code"
              type="text"
              value={customCode}
              onChange={(e) => setCustomCode(e.target.value.toUpperCase())}
              placeholder="YOURCODE"
              className="flex-1 rounded-lg border border-border bg-surface px-3 py-1.5 font-mono text-xs uppercase text-primary"
            />
            <button
              type="button"
              disabled={saving}
              onClick={handleSaveCode}
              className="desk-primary rounded-lg px-3.5 py-1.5 text-xs font-semibold disabled:opacity-50"
            >
              {saving ? 'Saving…' : 'Save'}
            </button>
          </div>
        </div>
      )}

      {/* Link, Copy & QR Actions */}
      <div className="flex flex-col items-stretch gap-2 sm:flex-row">
        <input
          type="text"
          readOnly
          aria-label="Your referral link"
          value={referralLink}
          className="min-w-0 flex-1 select-all rounded-lg border border-border bg-surface-1 px-3.5 py-2.5 font-mono text-xs text-primary sm:text-sm"
        />

        <div className="flex shrink-0 items-stretch gap-2">
          <button
            type="button"
            disabled={!referralLink}
            onClick={handleCopy}
            className="desk-primary inline-flex flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-lg px-4 py-2.5 text-sm font-semibold disabled:opacity-50 sm:flex-none"
          >
            {copied ? (
              <>
                <Check className="h-4 w-4" aria-hidden="true" />
                <span>Copied</span>
              </>
            ) : (
              <>
                <Copy className="h-4 w-4" aria-hidden="true" />
                <span>Copy link</span>
              </>
            )}
          </button>

          <button
            type="button"
            disabled={!referralLink}
            aria-haspopup="dialog"
            aria-expanded={showQR}
            onClick={() => setShowQR(true)}
            className="desk-button inline-flex flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-lg px-4 py-2.5 text-sm font-medium text-primary disabled:opacity-50 sm:flex-none"
          >
            <QrCode className="h-4 w-4 text-accent" aria-hidden="true" />
            <span>Show QR</span>
          </button>
        </div>
      </div>

      {/* QR Code & Send Dialog */}
      {showQR && referralLink && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm sm:p-6"
          role="dialog"
          aria-modal="true"
          aria-labelledby="referral-qr-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowQR(false);
          }}
        >
          <div className="relative z-10 w-full max-w-md rounded-xl border border-border bg-surface p-5 shadow-floating">
            <ReferralQRCodeCard
              referralLink={referralLink}
              referralCode={referralCode}
              onClose={() => setShowQR(false)}
            />
          </div>
        </div>
      )}

      {/* Social Share */}
      <div className="space-y-2 border-t border-border pt-3">
        <span className="block text-xs font-medium text-secondary">Share via</span>
        <div className="flex flex-wrap items-center gap-2">
          {shareChannels.map((channel) => (
            <a
              key={channel.id}
              href={channel.url}
              target="_blank"
              rel="noopener noreferrer"
              className="desk-button inline-flex items-center gap-1.5 text-xs font-medium text-primary"
            >
              {channel.icon}
              <span>{channel.name}</span>
            </a>
          ))}
        </div>
      </div>
    </section>
  );
}
