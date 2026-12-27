import React, { useRef, useState } from 'react';
import { toJpeg } from 'html-to-image';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Download,
  Loader2,
  Maximize2,
  Play,
  Sparkles,
  Video,
  X,
} from 'lucide-react';
import type { AppTab, TutorialVideo } from '../types';
import { parseTutorialVideoUrl } from '../utils/videoEmbed';
import { useBackHandler } from '../utils/mobileBackHandler';
import {
  APP_GUIDE_SCREENS,
  type GuideCategory,
  type GuideScreenSpec,
} from './AppGuideScreens';

type FilterTab = 'all' | GuideCategory;

interface TutorialViewProps {
  videos?: TutorialVideo[];
  phoneLast3Fee?: number;
  onOpenAuth?: () => void;
  onGoToAddMoney?: () => void;
  onGoToOrder?: () => void;
  onGoToSpin?: () => void;
  onNavigate?: (tab: AppTab) => void;
  onOpenAiSupport?: () => void;
}

export const TutorialView: React.FC<TutorialViewProps> = ({
  videos = [],
  phoneLast3Fee = 2,
  onOpenAuth,
  onGoToAddMoney,
  onGoToOrder,
  onGoToSpin,
  onNavigate,
  onOpenAiSupport,
}) => {
  const [filter, setFilter] = useState<FilterTab>('all');
  const [activeVideo, setActiveVideo] = useState<TutorialVideo | null>(null);
  const [previewIdx, setPreviewIdx] = useState<number | null>(null);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [downloadedId, setDownloadedId] = useState<string | null>(null);

  const cardScreenRefs = useRef<Record<string, HTMLDivElement | null>>({});

  useBackHandler(Boolean(activeVideo), () => setActiveVideo(null), 45);
  useBackHandler(previewIdx !== null, () => setPreviewIdx(null), 46);

  const activeParsedVideo = activeVideo
    ? parseTutorialVideoUrl(activeVideo.videoUrl)
    : null;

  const visibleScreens =
    filter === 'all'
      ? APP_GUIDE_SCREENS
      : APP_GUIDE_SCREENS.filter((s) => s.category === filter);

  const activePreviewScreen: GuideScreenSpec | null =
    previewIdx !== null ? visibleScreens[previewIdx] ?? null : null;

  const handleDownloadJpg = async (screen: GuideScreenSpec) => {
    const node = cardScreenRefs.current[screen.id];
    if (!node || downloadingId) return;
    setDownloadingId(screen.id);
    try {
      const dataUrl = await toJpeg(node, {
        quality: 0.94,
        pixelRatio: 3,
        backgroundColor: '#FFFFFF',
        cacheBust: true,
      });
      const link = document.createElement('a');
      link.download = `bluetopup-${screen.fileSlug}.jpg`;
      link.href = dataUrl;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setDownloadedId(screen.id);
      window.setTimeout(() => {
        setDownloadedId((curr) => (curr === screen.id ? null : curr));
      }, 2000);
    } catch {
      // Fallback: open lightbox if browser restricts export
      const idx = visibleScreens.findIndex((s) => s.id === screen.id);
      if (idx >= 0) setPreviewIdx(idx);
    } finally {
      setDownloadingId(null);
    }
  };

  const handleScreenAction = (screen: GuideScreenSpec) => {
    setPreviewIdx(null);
    if (screen.targetAction === 'auth') {
      onOpenAuth?.();
    } else if (screen.targetAction === 'addmoney') {
      onGoToAddMoney?.();
    } else if (screen.targetAction === 'spin') {
      onGoToSpin?.();
    } else if (screen.targetAction === 'home') {
      onGoToOrder?.();
    } else if (screen.targetAction && onNavigate) {
      onNavigate(screen.targetAction);
    }
  };

  const filterTabs: Array<{ id: FilterTab; label: string }> = [
    { id: 'all', label: `সব ছবি (${APP_GUIDE_SCREENS.length})` },
    { id: 'login', label: 'লগইন' },
    { id: 'addmoney', label: 'টাকা অ্যাড' },
    { id: 'order', label: 'অর্ডার' },
    { id: 'giveaway', label: 'গিভওয়ে' },
  ];

  return (
    <div className="space-y-5 pb-10">
      {/* Page Header */}
      <div className="space-y-1">
        <h1 className="text-xl sm:text-2xl font-bold text-[#0B2A4A]">
          অ্যাপ গাইড স্ক্রিনশট ও ভিডিও
        </h1>
        <p className="text-xs sm:text-sm text-[#526A84]">
          ঠিক এই অ্যাপের মতোই প্রতিটি পেজের ছবি দেখে সহজে লগইন, টাকা অ্যাড, অর্ডার ও গিভওয়ে শিখুন—চাইলে JPG ডাউনলোডও করতে পারবেন
        </p>
      </div>

      {/* Mobile-Friendly Filter Tabs */}
      <div className="flex gap-1.5 overflow-x-auto pb-1 -mx-1 px-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        <div className="inline-flex bg-[#E6F0FB] p-1 rounded-xl gap-1 shrink-0">
          {filterTabs.map((tab) => {
            const active = filter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setFilter(tab.id);
                  setPreviewIdx(null);
                }}
                className={`min-h-[40px] px-3.5 rounded-lg text-xs font-bold whitespace-nowrap transition-colors cursor-pointer ${
                  active
                    ? 'bg-white text-[#1472D6] shadow-xs'
                    : 'text-[#526A84] hover:text-[#0B2A4A]'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Dynamic Admin-Uploaded Tutorial Videos */}
      {videos.length > 0 && filter === 'all' && (
        <section className="space-y-3">
          <div className="flex items-center gap-2">
            <Video className="w-4.5 h-4.5 text-[#1472D6]" />
            <h2 className="text-base font-extrabold text-[#0B2A4A]">
              ভিডিও টিউটোরিয়াল ({videos.length})
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {videos.map((video) => {
              const parsed = parseTutorialVideoUrl(video.videoUrl);
              return (
                <button
                  key={video.id}
                  type="button"
                  onClick={() => setActiveVideo(video)}
                  className="text-left bg-white border border-[#D9E8F7] rounded-2xl overflow-hidden shadow-xs hover:border-[#8CC0F2] transition-colors cursor-pointer group"
                >
                  <div className="relative aspect-video bg-[#0B2A4A] flex items-center justify-center overflow-hidden">
                    {parsed?.kind === 'youtube' ? (
                      <img
                        src={parsed.thumbUrl}
                        alt={video.title}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      />
                    ) : (
                      <div className="w-full h-full bg-gradient-to-br from-[#1472D6] to-[#0B2A4A] flex flex-col items-center justify-center text-white/90 gap-2">
                        <Video className="w-10 h-10 opacity-80" />
                        <span className="text-xs font-bold">ভিডিও দেখতে ক্লিক করুন</span>
                      </div>
                    )}

                    <div className="absolute inset-0 bg-black/25 group-hover:bg-black/35 transition-colors flex items-center justify-center">
                      <div className="w-14 h-14 rounded-full bg-white/95 text-[#1472D6] flex items-center justify-center shadow-lg group-hover:scale-110 transition-transform">
                        <Play className="w-6 h-6 fill-[#1472D6] ml-0.5" />
                      </div>
                    </div>

                    {video.duration && (
                      <span className="absolute bottom-2.5 right-2.5 px-2 py-0.5 rounded-md bg-black/75 text-white text-[11px] font-bold font-mono-num">
                        {video.duration}
                      </span>
                    )}
                  </div>

                  <div className="p-4">
                    <h3 className="font-bold text-sm text-[#0B2A4A]">{video.title}</h3>
                    {video.description && (
                      <p className="text-xs text-[#526A84] mt-1 leading-relaxed">
                        {video.description}
                      </p>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* 12-Screen App Gallery Grid (Matches Attached Reference Design) */}
      <section className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
        {visibleScreens.map((screen, idx) => {
          const isBusy = downloadingId === screen.id;
          const isDone = downloadedId === screen.id;

          return (
            <article
              key={screen.id}
              className="bg-white border border-[#D9E8F7] rounded-2xl p-2 sm:p-2.5 shadow-xs flex flex-col gap-2.5 hover:border-[#8CC0F2] transition-colors"
            >
              {/* Full Portrait App Screen (tap to zoom) */}
              <button
                type="button"
                onClick={() => setPreviewIdx(idx)}
                aria-label={`${screen.numberBn}. ${screen.title} বড় করে দেখুন`}
                className="relative w-full aspect-[9/17] rounded-xl overflow-hidden border border-[#DCEAF8] text-left cursor-pointer group focus:outline-none focus:ring-2 focus:ring-[#1472D6]/30"
              >
                <div
                  ref={(el) => {
                    cardScreenRefs.current[screen.id] = el;
                  }}
                  className="w-full h-full"
                >
                  {screen.render(phoneLast3Fee)}
                </div>

                <span
                  aria-hidden="true"
                  className="absolute top-2 right-2 w-6 h-6 rounded-lg bg-[#0B2A4A]/65 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
                >
                  <Maximize2 className="w-3.5 h-3.5" />
                </span>
              </button>

              {/* Caption */}
              <div className="px-0.5 space-y-0.5 flex-1">
                <h2 className="text-[11px] sm:text-xs font-extrabold text-[#0B2A4A] leading-snug line-clamp-2">
                  {screen.numberBn}. {screen.title}
                </h2>
                <p className="text-[10px] sm:text-[11px] text-[#526A84] leading-snug line-clamp-2">
                  {screen.subtitle}
                </p>
              </div>

              {/* Download JPG Button */}
              <button
                type="button"
                disabled={isBusy}
                onClick={() => void handleDownloadJpg(screen)}
                className="w-full min-h-[38px] sm:min-h-[40px] rounded-xl bg-[#1472D6] hover:bg-[#0E5CB5] disabled:opacity-65 text-white text-[11px] sm:text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors shadow-2xs"
              >
                {isBusy ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    তৈরি হচ্ছে...
                  </>
                ) : isDone ? (
                  <>
                    <Check className="w-3.5 h-3.5" />
                    ডাউনলোড হয়েছে
                  </>
                ) : (
                  <>
                    <Download className="w-3.5 h-3.5" />
                    ডাউনলোড JPG
                  </>
                )}
              </button>
            </article>
          );
        })}
      </section>

      {/* AI Support Helper Card */}
      {onOpenAiSupport && (
        <div className="bg-[#EEF6FE] border border-[#CFE3F9] rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-white text-[#1472D6] flex items-center justify-center shrink-0 shadow-xs">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-[#0B2A4A]">
                তারপরও কোনো ধাপ বুঝতে সমস্যা হচ্ছে?
              </h3>
              <p className="text-xs text-[#526A84] mt-0.5">
                AI সাপোর্টে জিজ্ঞাসা করুন—সহজ বাংলায় সাথে সাথে উত্তর পাবেন।
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onOpenAiSupport}
            className="min-h-[44px] px-4 rounded-xl bg-white border border-[#CFE3F9] hover:bg-[#F5FAFF] text-[#1472D6] text-xs font-bold inline-flex items-center justify-center gap-1.5 shrink-0 cursor-pointer transition-colors"
          >
            <Sparkles className="w-4 h-4" />
            AI সাপোর্ট খুলুন
          </button>
        </div>
      )}

      {/* Fullscreen Screenshot Lightbox */}
      {activePreviewScreen && previewIdx !== null && (
        <div
          className="fixed inset-0 z-[70] bg-[#061A33]/85 backdrop-blur-xs flex flex-col items-center justify-center p-3 sm:p-6"
          role="dialog"
          aria-modal="true"
          aria-label={`${activePreviewScreen.numberBn}. ${activePreviewScreen.title}`}
        >
          <div className="w-full max-w-sm flex items-center justify-between text-white mb-2.5 px-1">
            <div className="min-w-0">
              <p className="text-xs sm:text-sm font-extrabold truncate">
                {activePreviewScreen.numberBn}. {activePreviewScreen.title}
              </p>
              <p className="text-[11px] text-[#CBE4FF] font-mono-num">
                {previewIdx + 1} / {visibleScreens.length}
              </p>
            </div>
            <button
              type="button"
              aria-label="Close preview"
              onClick={() => setPreviewIdx(null)}
              className="min-w-[40px] min-h-[40px] rounded-xl bg-white/15 hover:bg-white/25 text-white flex items-center justify-center cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="relative w-full max-w-[300px] aspect-[9/17] max-h-[68vh] rounded-2xl overflow-hidden border-2 border-white/25 shadow-2xl bg-white">
            {activePreviewScreen.render(phoneLast3Fee)}
          </div>

          <div className="w-full max-w-sm mt-3 space-y-2">
            <p className="text-xs text-center text-[#DCEEFF]">
              {activePreviewScreen.subtitle}
            </p>
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() =>
                  setPreviewIdx((curr) =>
                    curr === null
                      ? 0
                      : (curr - 1 + visibleScreens.length) % visibleScreens.length
                  )
                }
                className="min-h-[42px] rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-bold inline-flex items-center justify-center gap-1 cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" /> আগেরটি
              </button>
              <button
                type="button"
                onClick={() => void handleDownloadJpg(activePreviewScreen)}
                className="min-h-[42px] rounded-xl bg-[#1472D6] hover:bg-[#0E5CB5] text-white text-xs font-bold inline-flex items-center justify-center gap-1 cursor-pointer"
              >
                <Download className="w-4 h-4" /> JPG
              </button>
              <button
                type="button"
                onClick={() =>
                  setPreviewIdx((curr) =>
                    curr === null ? 0 : (curr + 1) % visibleScreens.length
                  )
                }
                className="min-h-[42px] rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-bold inline-flex items-center justify-center gap-1 cursor-pointer"
              >
                পরেরটি <ArrowRight className="w-4 h-4" />
              </button>
            </div>
            {activePreviewScreen.actionLabel && (
              <button
                type="button"
                onClick={() => handleScreenAction(activePreviewScreen)}
                className="w-full min-h-[42px] rounded-xl bg-white text-[#0B2A4A] text-xs font-extrabold cursor-pointer hover:bg-[#EEF6FE] transition-colors"
              >
                {activePreviewScreen.actionLabel}
              </button>
            )}
          </div>
        </div>
      )}

      {/* Video Player Modal */}
      {activeVideo && activeParsedVideo && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B2A4A]/70 backdrop-blur-xs p-3 sm:p-6"
          role="dialog"
          aria-modal="true"
          aria-labelledby="tutorial-video-modal-title"
        >
          <div className="w-full max-w-3xl bg-white border border-[#D9E8F7] rounded-2xl overflow-hidden shadow-2xl">
            <div className="px-4 py-3 border-b border-[#EEF6FE] flex items-center justify-between gap-3">
              <div className="min-w-0">
                <h3
                  id="tutorial-video-modal-title"
                  className="text-sm sm:text-base font-bold text-[#0B2A4A] truncate"
                >
                  {activeVideo.title}
                </h3>
                {activeVideo.description && (
                  <p className="text-[11px] text-[#526A84] truncate">
                    {activeVideo.description}
                  </p>
                )}
              </div>
              <button
                type="button"
                aria-label="Close video"
                onClick={() => setActiveVideo(null)}
                className="min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center text-[#526A84] hover:bg-[#EEF6FE] cursor-pointer shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="aspect-video bg-black">
              {activeParsedVideo.kind === 'direct' ? (
                <video
                  src={activeParsedVideo.srcUrl}
                  controls
                  autoPlay
                  playsInline
                  className="w-full h-full object-contain"
                />
              ) : (
                <iframe
                  src={activeParsedVideo.embedUrl}
                  title={activeVideo.title}
                  className="w-full h-full"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                  allowFullScreen
                />
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
