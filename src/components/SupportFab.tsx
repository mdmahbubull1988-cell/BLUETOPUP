import React, { useState } from 'react';
import { MessageCircle, PhoneCall, X } from 'lucide-react';
import { formatWhatsAppUrl } from '../data/catalog';
import { TelegramIcon, WhatsAppIcon } from './GameArtwork';

interface SupportFabProps {
  hasStickyBar: boolean;
  whatsappNumber: string;
  telegramLink?: string;
  unreadCount?: number;
  onOpenChat: () => void;
  onOpenSupportModal: () => void;
}

export const SupportFab: React.FC<SupportFabProps> = ({
  hasStickyBar,
  whatsappNumber,
  telegramLink,
  unreadCount = 0,
  onOpenChat,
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
          <button
            type="button"
            onClick={onOpenChat}
            className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#1472D6] text-white text-xs font-semibold shadow-md hover:bg-[#0F5FB5] transition-colors whitespace-nowrap cursor-pointer"
          >
            <MessageCircle className="w-3.5 h-3.5" />
            <span>অ্যাডমিনকে মেসেজ</span>
            {unreadCount > 0 && (
              <span className="ml-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-red-500 text-white text-[10px] font-extrabold flex items-center justify-center">
                {unreadCount}
              </span>
            )}
          </button>
        )}

        <div className="relative flex flex-col items-end">
          {open && (
            <div className="mb-2.5 flex flex-col gap-1.5 bg-white border border-[#D9E8F7] rounded-2xl p-2 shadow-lg min-w-[215px]">
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  onOpenChat();
                }}
                className="flex items-center justify-between gap-2.5 px-3 py-2 rounded-xl bg-[#EEF6FE] hover:bg-[#DFEEFC] text-left text-xs font-bold text-[#0B4A93] transition-colors cursor-pointer min-h-[44px]"
              >
                <span className="flex items-center gap-2.5">
                  <MessageCircle className="w-5 h-5 text-[#1472D6] shrink-0" />
                  <span>অ্যাডমিনকে মেসেজ (লাইভ)</span>
                </span>
                {unreadCount > 0 && (
                  <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-red-500 text-white text-[10px] font-extrabold flex items-center justify-center shrink-0">
                    {unreadCount}
                  </span>
                )}
              </button>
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
            className={`relative w-12 h-12 rounded-2xl flex items-center justify-center text-white shadow-lg transition-colors cursor-pointer ${
              open ? 'bg-[#0B2A4A]' : 'bg-[#1472D6] hover:bg-[#0F5FB5]'
            }`}
          >
            {open ? <X className="w-5 h-5" /> : <MessageCircle className="w-5 h-5" />}
            {!open && unreadCount > 0 && (
              <span className="absolute -top-1.5 -right-1.5 min-w-[20px] h-[20px] px-1 rounded-full bg-red-500 text-white text-[10px] font-extrabold flex items-center justify-center border-2 border-white shadow-sm">
                {unreadCount > 9 ? '9+' : unreadCount}
              </span>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
