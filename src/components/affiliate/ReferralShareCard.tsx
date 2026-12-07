import { useState } from 'react';
import { Copy, Check, Share2, Mail, Send, Edit3 } from 'lucide-react';
import { toast } from 'sonner';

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
  const [isEditing, setIsEditing] = useState(false);
  const [customCode, setCustomCode] = useState(referralCode);
  const [saving, setSaving] = useState(false);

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

  const shareMessage = encodeURIComponent(
    `I've been journaling my trades, analyzing win rate, and building disciplined trading habits with RiskRule. Track your performance and master your risk rules here: ${referralLink}`,
  );
  const shareTitle = encodeURIComponent('Level up your trading with RiskRule AI Trading Journal');
  const encodedUrl = encodeURIComponent(referralLink);

  const shareChannels = [
    {
      id: 'x',
      name: 'X (Twitter)',
      icon: (
        <svg className="h-3.5 w-3.5 fill-current" viewBox="0 0 24 24" aria-hidden="true">
          <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
        </svg>
      ),
      url: `https://twitter.com/intent/tweet?text=${shareMessage}`,
    },
    {
      id: 'linkedin',
      name: 'LinkedIn',
      icon: (
        <svg className="h-3.5 w-3.5 fill-current" viewBox="0 0 24 24" aria-hidden="true">
          <path d="M19 3a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14m-.5 15.5v-5.3a3.26 3.26 0 0 0-3.26-3.26c-.85 0-1.84.52-2.28 1.3v-1.11h-2.79v8.37h2.79v-4.93c0-.77.62-1.4 1.39-1.4a1.4 1.4 0 0 1 1.4 1.4v4.93h2.75M6.88 8.56a1.68 1.68 0 0 0 1.68-1.68c0-.93-.75-1.69-1.68-1.69a1.69 1.69 0 0 0-1.69 1.69c0 .93.76 1.68 1.69 1.68m1.39 9.94v-8.37H5.5v8.37h2.77z" />
        </svg>
      ),
      url: `https://www.linkedin.com/sharing/share-offsite/?url=${encodedUrl}`,
    },
    {
      id: 'whatsapp',
      name: 'WhatsApp',
      icon: (
        <svg className="h-3.5 w-3.5 fill-current" viewBox="0 0 24 24" aria-hidden="true">
          <path d="M12.04 2c-5.46 0-9.91 4.45-9.91 9.91 0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38c1.45.79 3.08 1.21 4.74 1.21 5.46 0 9.91-4.45 9.91-9.91 0-2.65-1.03-5.14-2.9-7.01A9.816 9.816 0 0 0 12.04 2m.01 1.67c2.2 0 4.26.86 5.82 2.42a8.225 8.225 0 0 1 2.41 5.83c0 4.54-3.7 8.24-8.24 8.24-1.48 0-2.93-.4-4.2-1.15l-.3-.18-3.12.82.83-3.04-.2-.31a8.196 8.196 0 0 1-1.26-4.38c0-4.54 3.7-8.24 8.24-8.24m4.52 11.66c-.25-.13-1.47-.72-1.7-.81-.23-.08-.39-.12-.56.13-.17.25-.64.81-.79.97-.14.17-.29.19-.54.06-.25-.13-1.06-.39-2.03-1.25-.75-.67-1.26-1.5-1.41-1.75-.14-.25-.02-.38.11-.51.11-.11.25-.29.37-.44.13-.14.17-.25.25-.42.08-.17.04-.31-.02-.44-.06-.13-.56-1.35-.77-1.85-.2-.49-.41-.42-.56-.43h-.48c-.17 0-.44.06-.67.31-.23.25-.88.86-.88 2.1 0 1.24.9 2.44 1.03 2.61.13.17 1.77 2.7 4.29 3.79.6.26 1.07.41 1.44.53.6.19 1.15.16 1.58.1.48-.07 1.47-.6 1.68-1.18.21-.58.21-1.07.15-1.18-.07-.1-.23-.17-.48-.29z" />
        </svg>
      ),
      url: `https://api.whatsapp.com/send?text=${shareMessage}`,
    },
    {
      id: 'telegram',
      name: 'Telegram',
      icon: <Send className="h-3.5 w-3.5" aria-hidden="true" />,
      url: `https://t.me/share/url?url=${encodedUrl}&text=${shareMessage}`,
    },
    {
      id: 'email',
      name: 'Email',
      icon: <Mail className="h-3.5 w-3.5" aria-hidden="true" />,
      url: `mailto:?subject=${shareTitle}&body=${shareMessage}`,
    },
  ];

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

      {/* Link & Copy Action */}
      <div className="flex flex-col items-stretch gap-2 sm:flex-row">
        <input
          type="text"
          readOnly
          aria-label="Your referral link"
          value={referralLink}
          className="flex-1 select-all rounded-lg border border-border bg-surface-1 px-3.5 py-2.5 font-mono text-xs text-primary sm:text-sm"
        />

        <button
          type="button"
          disabled={!referralLink}
          onClick={handleCopy}
          className="desk-primary inline-flex shrink-0 items-center justify-center gap-2 rounded-lg px-5 py-2.5 text-sm font-semibold disabled:opacity-50"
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
      </div>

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
