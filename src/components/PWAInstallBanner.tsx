import React from 'react';
import { Download, WifiOff } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  onOpenInstallGuide?: () => void;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  onOpenInstallGuide,
}) => {
  const { isInstallable, isInstalled, isIOS, isInIframe, install } =
    usePWAInstall();

  if (isInstalled) return null;
  if (!isInstallable && !isIOS && !isInIframe) return null;

  const handleClick = async () => {
    if (isInstallable) {
      const ok = await install();
      if (ok) return;
    }
    onOpenInstallGuide?.();
  };

  return (
    <button
      type="button"
      onClick={() => void handleClick()}
      aria-label="Install GLOX TOPUP App"
      className="min-h-[38px] md:min-h-[40px] px-2.5 sm:px-3 py-1.5 rounded-xl bg-[#0F8A4D] hover:bg-[#0B6F3D] text-white font-bold text-xs inline-flex items-center gap-1.5 shadow-xs transition-colors cursor-pointer whitespace-nowrap shrink-0"
    >
      <Download className="w-3.5 h-3.5 shrink-0" />
      <span className="hidden sm:inline">Install App</span>
      <span className="sm:hidden">App</span>
    </button>
  );
};

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-4 left-4 right-4 sm:left-auto sm:right-6 z-50 bg-[#0B2A4A] text-white border border-[#4F9DE8]/40 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold shadow-lg flex items-center gap-2.5 max-w-md"
    >
      <WifiOff className="w-4 h-4 text-amber-300 shrink-0" />
      <span>
        আপনি এখন অফলাইনে আছেন — সংরক্ষিত পেজ দেখা যাবে, অর্ডার করতে ইন্টারনেট চালু করুন।
      </span>
    </div>
  );
};
