import React, { useState } from 'react';
import { MessageCircle, PhoneCall, X } from 'lucide-react';
import { formatWhatsAppUrl } from '../data/catalog';
import { TelegramIcon, WhatsAppIcon } from './GameArtwork';

interface SupportFabProps {
  hasStickyBar: boolean;
  whatsappNumber: string;
  telegramLink?: string;
  onOpenSupportModal: () => void;
}

export const SupportFab: React.FC<SupportFabProps> = ({
  hasStickyBar,
  whatsappNumber,
  telegramLink,
  onOpenSupportModal,
}) => {
  const [open, setOpen] = useState(false);
  const waUrl = formatWhatsAppUrl(whatsappNumber);
  const validTelegram =
    telegramLink && /^https?:\/\//i.test(telegramLink.trim())
      ? telegramLink.trim()
      : null;

  return (
    <div
      className={`fixed right-4 z-40 transition-transform duration-200 ${
        hasStickyBar ? 'bottom-36 md:bottom-6' : 'bottom-20 md:bottom-6'
      }`}
    >
      <div className="flex items-center gap-2">
        {!open && (
          <a
            href={waUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#0F8A4D] text-white text-xs font-semibold shadow-md hover:bg-[#0B6F3D] transition-colors whitespace-nowrap"
          >
            <MessageCircle className="w-3.5 h-3.5" />
            WhatsApp সাহায্য
          </a>
        )}

        <div className="relative flex flex-col items-end">
          {open && (
            <div className="mb-2.5 flex flex-col gap-2 bg-white border border-[#D9E8F7] rounded-2xl p-2 shadow-lg min-w-[195px]">
              <a
                href={waUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => setOpen(false)}
                className="flex items-center gap-2.5 px-3 py-2 rounded-xl hover:bg-[#EEF6FE] text-left text-xs font-semibold text-[#0B2A4A] transition-colors min-h-[44px]"
              >
                <WhatsAppIcon className="w-5 h-5 shrink-0" />
                <span>WhatsApp Chat</span>
              </a>
              {validTelegram && (
                <a
                  href={validTelegram}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => setOpen(false)}
                  className="flex items-center gap-2.5 px-3 py-2 rounded-xl hover:bg-[#EEF6FE] text-left text-xs font-semibold text-[#0B2A4A] transition-colors min-h-[44px]"
                >
                  <TelegramIcon className="w-5 h-5 shrink-0" />
                  <span>Telegram Support</span>
                </a>
              )}
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  onOpenSupportModal();
                }}
                className="flex items-center gap-2.5 px-3 py-2 rounded-xl hover:bg-[#EEF6FE] text-left text-xs font-semibold text-[#0B2A4A] transition-colors cursor-pointer min-h-[44px]"
              >
                <PhoneCall className="w-5 h-5 text-[#1472D6] shrink-0" />
                <span>HelpLine &amp; Numbers</span>
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={() => setOpen((prev) => !prev)}
            aria-label={open ? 'Close support menu' : 'Open support menu'}
            className={`w-12 h-12 rounded-2xl flex items-center justify-center text-white shadow-lg transition-colors cursor-pointer ${
              open ? 'bg-[#0B2A4A]' : 'bg-[#0F8A4D] hover:bg-[#0B6F3D]'
            }`}
          >
            {open ? <X className="w-5 h-5" /> : <PhoneCall className="w-5 h-5" />}
          </button>
        </div>
      </div>
    </div>
  );
};
