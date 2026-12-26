import React, { useState } from 'react';
import { Play, Video, X } from 'lucide-react';
import { TUTORIAL_GUIDES } from '../data/catalog';
import type { TutorialGuide, TutorialVideo } from '../types';
import { parseTutorialVideoUrl } from '../utils/videoEmbed';
import { useBackHandler } from '../utils/mobileBackHandler';

interface TutorialViewProps {
  videos?: TutorialVideo[];
}

export const TutorialView: React.FC<TutorialViewProps> = ({ videos = [] }) => {
  const [activeGuide, setActiveGuide] = useState<TutorialGuide | null>(null);
  const [activeVideo, setActiveVideo] = useState<TutorialVideo | null>(null);

  useBackHandler(Boolean(activeVideo), () => setActiveVideo(null), 45);
  useBackHandler(Boolean(activeGuide), () => setActiveGuide(null), 45);

  const activeParsedVideo = activeVideo
    ? parseTutorialVideoUrl(activeVideo.videoUrl)
    : null;

  return (
    <div className="space-y-6 pb-8">
      <div>
        <h1 className="text-xl font-bold text-[#0B2A4A]">Tutorials</h1>
        <p className="text-xs text-[#526A84]">
          সহজ ধাপে টপ-আপ, ওয়ালেট রিচার্জ ও অর্ডার করার ভিডিও ও নির্দেশিকা
        </p>
      </div>

      {/* Dynamic Admin-Managed Tutorial Videos */}
      {videos.length > 0 && (
        <section className="space-y-3">
          <div className="flex items-center gap-2">
            <Video className="w-4 h-4 text-[#1472D6]" />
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
                      <div className="w-14 h-14 rounded-full bg-white/90 text-[#1472D6] flex items-center justify-center shadow-lg group-hover:scale-110 transition-transform">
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

      {/* Built-in Step-by-Step Guide Cards */}
      <section className="space-y-3">
        {videos.length > 0 && (
          <h2 className="text-base font-extrabold text-[#0B2A4A]">
            ধাপে ধাপে নির্দেশিকা
          </h2>
        )}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {TUTORIAL_GUIDES.map((guide) => (
            <button
              key={guide.id}
              type="button"
              onClick={() => setActiveGuide(guide)}
              className="text-left bg-white border border-[#D9E8F7] rounded-2xl overflow-hidden shadow-xs hover:border-[#8CC0F2] transition-colors cursor-pointer"
            >
              <div
                className="relative h-44 p-5 flex flex-col justify-between"
                style={{
                  background: `linear-gradient(135deg, ${guide.gradientFrom}, ${guide.gradientTo})`,
                }}
              >
                <span className="text-xs font-semibold text-white/90 font-mono-num">
                  Guide · {guide.duration}
                </span>

                <div className="w-12 h-12 rounded-2xl bg-white/20 backdrop-blur-xs border border-white/30 flex items-center justify-center text-white self-center">
                  <Play className="w-5 h-5 fill-white" />
                </div>

                <p className="text-base font-bold text-white">{guide.title}</p>
              </div>

              <div className="p-4">
                <h2 className="font-bold text-sm text-[#0B2A4A]">{guide.title}</h2>
                <p className="text-xs text-[#526A84] mt-1 leading-relaxed">
                  {guide.subtitle}
                </p>
              </div>
            </button>
          ))}
        </div>
      </section>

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

      {/* Step-by-Step Guide Modal */}
      {activeGuide && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#0B2A4A]/45 backdrop-blur-xs p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="tutorial-modal-title"
        >
          <div className="w-full sm:max-w-lg bg-white border border-[#D9E8F7] rounded-t-3xl sm:rounded-2xl p-6 shadow-xl">
            <div className="w-10 h-1.5 bg-[#D9E8F7] rounded-full mx-auto mb-4 sm:hidden" />

            <div className="flex items-start justify-between gap-3 mb-4">
              <div>
                <p className="text-xs font-semibold text-[#1472D6]">
                  Step-by-Step Guide · {activeGuide.duration}
                </p>
                <h3
                  id="tutorial-modal-title"
                  className="text-lg font-bold text-[#0B2A4A] mt-0.5"
                >
                  {activeGuide.title}
                </h3>
              </div>
              <button
                type="button"
                aria-label="Close guide"
                onClick={() => setActiveGuide(null)}
                className="min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center text-[#526A84] hover:bg-[#EEF6FE] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <ol className="space-y-3 mb-5">
              {activeGuide.steps.map((step, idx) => (
                <li
                  key={idx}
                  className="flex items-start gap-3 p-3 rounded-xl bg-[#F5FAFF] border border-[#E3EEF9]"
                >
                  <span className="w-6 h-6 rounded-full bg-[#1472D6] text-white text-xs font-bold flex items-center justify-center shrink-0">
                    {idx + 1}
                  </span>
                  <span className="text-xs sm:text-sm text-[#0B2A4A] leading-relaxed">
                    {step}
                  </span>
                </li>
              ))}
            </ol>

            <button
              type="button"
              onClick={() => setActiveGuide(null)}
              className="w-full min-h-[44px] rounded-xl bg-[#1472D6] text-white font-bold text-sm hover:bg-[#0E5CB5] transition-colors cursor-pointer"
            >
              Got It
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
