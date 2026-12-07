import { useRef, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { Download, QrCode, Check } from 'lucide-react';
import { toast } from 'sonner';
import riskRuleLogo from '../../assets/images/RiskRule.png';

interface ReferralQRCodeCardProps {
  referralLink: string;
}

export default function ReferralQRCodeCard({ referralLink }: ReferralQRCodeCardProps) {
  const [downloaded, setDownloaded] = useState(false);
  const svgRef = useRef<SVGSVGElement>(null);

  const handleDownload = () => {
    if (!svgRef.current) return;
    const svgElement = svgRef.current;
    const svgString = new XMLSerializer().serializeToString(svgElement);
    const svgBlob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(svgBlob);

    const a = document.createElement('a');
    a.href = url;
    a.download = 'RiskRule-Referral-QR.svg';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);

    setDownloaded(true);
    toast.success('QR code downloaded', {
      description: 'Use it in posts, presentations, or WhatsApp invites.',
    });
    setTimeout(() => setDownloaded(false), 2500);
  };

  return (
    <div className="space-y-4 rounded-xl border border-border bg-surface-1 p-5">
      <div className="flex items-start gap-2.5">
        <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-accent/10 text-accent">
          <QrCode className="h-4 w-4" aria-hidden="true" />
        </span>
        <div>
          <h3 className="text-sm font-semibold text-primary">Referral QR code</h3>
          <p className="mt-0.5 text-xs text-secondary">Scan to open your referral signup link</p>
        </div>
      </div>

      <div className="flex justify-center py-1">
        <div className="flex items-center justify-center rounded-xl border border-border bg-white p-3.5 shadow-xs">
          <QRCodeSVG
            value={referralLink}
            size={128}
            bgColor="#ffffff"
            fgColor="#0F172A"
            level="Q"
            includeMargin={false}
            imageSettings={{
              src: riskRuleLogo,
              x: undefined,
              y: undefined,
              height: 28,
              width: 28,
              excavate: true,
            }}
            ref={svgRef}
            className="h-32 w-32"
          />
        </div>
      </div>

      <button
        type="button"
        onClick={handleDownload}
        className="desk-button inline-flex w-full items-center justify-center gap-2 text-xs font-medium"
      >
        {downloaded ? (
          <>
            <Check className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
            <span>Downloaded</span>
          </>
        ) : (
          <>
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Download QR code</span>
          </>
        )}
      </button>
    </div>
  );
}
