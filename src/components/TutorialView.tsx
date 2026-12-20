import React, { useState } from 'react';
import { Play, X } from 'lucide-react';
import { TUTORIAL_GUIDES } from '../data/catalog';
import type { TutorialGuide } from '../types';

export const TutorialView: React.FC = () => {
  const [activeGuide, setActiveGuide] = useState<TutorialGuide | null>(null);

  return (
    <div className="space-y-5 pb-8">
      <div>
        <h1 className="text-xl font-bold text-[#0B2A4A]">Tutorials</h1>
        <p className="text-xs text-[#526A84]">
          সহজ ধাপে টপ-আপ ও ওয়ালেট রিচার্জ করার নির্দেশিকা
        </p>
      </div>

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
