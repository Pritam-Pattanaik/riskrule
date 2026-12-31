import { useRef, useState } from 'react';
import { QRCodeCanvas } from 'qrcode.react';
import { Check, Copy, Download, QrCode, Share2, X } from 'lucide-react';
import { toast } from 'sonner';
import riskRuleLogo from '../../assets/images/RiskRule.png';
import { buildReferralInviteText, getReferralShareChannels } from './referralShareChannels';

interface ReferralQRCodeCardProps {
  referralLink: string;
  referralCode?: string;
  onClose?: () => void;
}

async function exportQrPngBlob(canvas: HTMLCanvasElement | null): Promise<Blob | null> {
  if (!canvas) return null;
  return new Promise((resolve) => {
    try {
      canvas.toBlob((blob) => resolve(blob), 'image/png');
    } catch {
      resolve(null);
    }
  });
}

export default function ReferralQRCodeCard({
  referralLink,
  referralCode,
  onClose,
}: ReferralQRCodeCardProps) {
  const [downloaded, setDownloaded] = useState(false);
  const [copiedImage, setCopiedImage] = useState(false);
  const [sharing, setSharing] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const fileName = `RiskRule-Referral-${referralCode || 'QR'}.png`;
  const inviteText = buildReferralInviteText(referralLink);
  const directSendChannels = getReferralShareChannels(referralLink).filter((ch) => ch.quickSend);

  const handleCopyQrImage = async (): Promise<boolean> => {
    const blob = await exportQrPngBlob(canvasRef.current);
    if (!blob || typeof ClipboardItem === 'undefined' || !navigator.clipboard?.write) {
      return false;
    }

    try {
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
      setCopiedImage(true);
      toast.success('QR image copied to clipboard', {
        description: 'Paste it directly into WhatsApp, Telegram, or Email.',
      });
      setTimeout(() => setCopiedImage(false), 2500);
      return true;
    } catch {
      return false;
    }
  };

  const handleCopyClick = async () => {
    const ok = await handleCopyQrImage();
    if (!ok) {
      toast.error('Copy QR image is not supported in this browser. Download or send via the options below.');
    }
  };

  const handleDownload = async () => {
    const blob = await exportQrPngBlob(canvasRef.current);
    if (!blob) {
      toast.error('Could not prepare QR image right now.');
      return;
    }

    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);

    setDownloaded(true);
    toast.success('QR code downloaded', {
      description: 'Ready to share in WhatsApp, Telegram, or social posts.',
    });
    setTimeout(() => setDownloaded(false), 2500);
  };

  const handleSendQr = async () => {
    if (sharing) return;
    setSharing(true);

    try {
      if (typeof navigator.share === 'function') {
        const blob = await exportQrPngBlob(canvasRef.current);
        const qrFile = blob ? new File([blob], fileName, { type: 'image/png' }) : null;

        if (qrFile && typeof navigator.canShare === 'function' && navigator.canShare({ files: [qrFile] })) {
          await navigator.share({
            files: [qrFile],
            title: 'Join RiskRule with my referral QR',
            text: inviteText,
          });
          return;
        }

        await navigator.share({
          title: 'Join RiskRule',
          text: inviteText,
          url: referralLink,
        });
        return;
      }

      const copied = await handleCopyQrImage();
      if (!copied) {
        try {
          await navigator.clipboard.writeText(referralLink);
          toast.success('Referral link copied — use WhatsApp, Telegram, or Email below to send.');
        } catch {
          toast.info('Use WhatsApp, Telegram, Email, or Download QR below to send.');
        }
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        return;
      }
      const copied = await handleCopyQrImage();
      if (!copied) {
        toast.info('Choose WhatsApp, Telegram, Email, or Download PNG below to send.');
      }
    } finally {
      setSharing(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-2.5">
          <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-accent/10 text-accent">
            <QrCode className="h-4 w-4" aria-hidden="true" />
          </span>
          <div>
            <h3 id="referral-qr-title" className="text-sm font-semibold text-primary">
              Referral QR code
            </h3>
            <p className="mt-0.5 text-xs text-secondary">
              Scan, send, copy image, or share your referral invite directly.
            </p>
          </div>
        </div>

        {onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Close QR dialog"
            className="rounded-lg p-1.5 text-tertiary transition-colors hover:bg-surface-2 hover:text-primary"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      {/* High-contrast QR Code preview */}
      <div className="flex flex-col items-center gap-3 rounded-xl border border-border bg-surface-1 p-5">
        <div className="flex items-center justify-center rounded-xl border border-border bg-white p-3 shadow-xs">
          <QRCodeCanvas
            ref={canvasRef}
            value={referralLink}
            size={320}
            marginSize={2}
            bgColor="#ffffff"
            fgColor="#0F172A"
            level="H"
            title="RiskRule Referral QR Code"
            imageSettings={{
              src: riskRuleLogo,
              height: 64,
              width: 64,
              excavate: true,
              crossOrigin: 'anonymous',
            }}
            style={{ width: 176, height: 176 }}
            className="rounded-lg"
          />
        </div>

        <div className="w-full space-y-1.5 text-center">
          {referralCode && (
            <div className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface px-3 py-1 text-xs">
              <span className="text-secondary">Code:</span>
              <span className="font-mono font-semibold text-primary">{referralCode}</span>
            </div>
          )}
          <p className="break-all font-mono text-[11px] text-secondary">{referralLink}</p>
        </div>
      </div>

      {/* Primary Send + Image Actions */}
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
        <button
          type="button"
          onClick={handleSendQr}
          disabled={sharing}
          className="desk-primary inline-flex min-h-10 items-center justify-center gap-1.5 rounded-lg px-3.5 text-xs font-semibold disabled:opacity-50"
        >
          <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{sharing ? 'Opening…' : 'Send QR'}</span>
        </button>

        <button
          type="button"
          onClick={handleCopyClick}
          className="desk-button inline-flex min-h-10 items-center justify-center gap-1.5 text-xs font-medium"
        >
          {copiedImage ? (
            <>
              <Check className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
              <span>QR copied</span>
            </>
          ) : (
            <>
              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Copy QR</span>
            </>
          )}
        </button>

        <button
          type="button"
          onClick={handleDownload}
          className="desk-button inline-flex min-h-10 items-center justify-center gap-1.5 text-xs font-medium"
        >
          {downloaded ? (
            <>
              <Check className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
              <span>Saved PNG</span>
            </>
          ) : (
            <>
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Download</span>
            </>
          )}
        </button>
      </div>

      {/* Quick Send Channels */}
      <div className="space-y-2 border-t border-border pt-3">
        <span className="block text-[11px] font-medium text-secondary">Send invite directly via</span>
        <div className="grid grid-cols-3 gap-2">
          {directSendChannels.map((channel) => (
            <a
              key={channel.id}
              href={channel.url}
              target={channel.id === 'email' ? undefined : '_blank'}
              rel={channel.id === 'email' ? undefined : 'noopener noreferrer'}
              className="desk-button inline-flex min-h-9 items-center justify-center gap-1.5 text-xs font-medium text-primary"
            >
              {channel.icon}
              <span>{channel.name}</span>
            </a>
          ))}
        </div>
      </div>
    </div>
  );
}
