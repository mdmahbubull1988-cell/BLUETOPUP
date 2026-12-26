import React, { useCallback, useEffect, useRef } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { playEntryBrandChime } from '../utils/entrySplashAudio';
import { useBackHandler } from '../utils/mobileBackHandler';

interface BrandEntrySplashProps {
  show: boolean;
  onFinish: () => void;
}

const EASE_OUT_EXPO = [0.22, 1, 0.36, 1] as const;
const ENTRY_DURATION_MS = 780;
const REDUCED_DURATION_MS = 280;

export const BrandEntrySplash: React.FC<BrandEntrySplashProps> = ({
  show,
  onFinish,
}) => {
  const prefersReducedMotion = useReducedMotion();
  const chimePlayedRef = useRef(false);

  const handleDismiss = useCallback(() => {
    onFinish();
  }, [onFinish]);

  useBackHandler(show, handleDismiss, 100);

  useEffect(() => {
    if (!show || chimePlayedRef.current) return;
    chimePlayedRef.current = true;
    void playEntryBrandChime();
  }, [show]);

  useEffect(() => {
    if (!show) return;

    const timer = window.setTimeout(
      handleDismiss,
      prefersReducedMotion ? REDUCED_DURATION_MS : ENTRY_DURATION_MS
    );

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' || event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        handleDismiss();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [show, prefersReducedMotion, handleDismiss]);

  return (
    <AnimatePresence>
      {show && (
        <motion.div
          key="bluetopup-entry-splash"
          role="dialog"
          aria-modal="false"
          aria-label="BlueTopUp"
          onClick={handleDismiss}
          initial={{ opacity: 1 }}
          exit={{
            opacity: 0,
            pointerEvents: 'none',
            transition: { duration: 0.22, ease: EASE_OUT_EXPO },
          }}
          className="fixed inset-0 z-[120] flex flex-col items-center justify-center bg-[#F2F7FC] select-none cursor-pointer touch-manipulation overflow-hidden"
          style={{ perspective: '900px' }}
        >
          {/* Minimal camera-tracked icon + diamond stage */}
          <motion.div
            initial={
              prefersReducedMotion
                ? { opacity: 1 }
                : { scale: 1, rotateX: 0, y: 0 }
            }
            animate={
              prefersReducedMotion
                ? { opacity: 1 }
                : {
                    scale: [1, 1.16, 1.03, 1],
                    rotateX: [0, 10, -2, 0],
                    y: [0, -3, 0, 0],
                  }
            }
            transition={{
              duration: 0.62,
              times: [0, 0.42, 0.78, 1],
              ease: EASE_OUT_EXPO,
            }}
            style={{ transformStyle: 'preserve-3d', willChange: 'transform' }}
            className="relative flex items-center justify-center"
          >
            {/* Subtle blue lighting bloom behind the tile at peak rotation */}
            {!prefersReducedMotion && (
              <motion.div
                aria-hidden="true"
                initial={{ scale: 0.72, opacity: 0 }}
                animate={{
                  scale: [0.72, 1.28, 1.1],
                  opacity: [0, 0.62, 0],
                }}
                transition={{
                  duration: 0.64,
                  delay: 0.14,
                  times: [0, 0.45, 1],
                  ease: EASE_OUT_EXPO,
                }}
                className="pointer-events-none absolute w-36 h-36 sm:w-40 sm:h-40 rounded-full"
                style={{
                  background:
                    'radial-gradient(circle, rgba(30, 136, 229, 0.34) 0%, rgba(140, 192, 242, 0.14) 50%, transparent 74%)',
                  willChange: 'transform, opacity',
                }}
              />
            )}

            {/* Rounded squircle icon container (#E8F3FD) */}
            <motion.div
              className="relative w-28 h-28 sm:w-32 sm:h-32 rounded-[34px] bg-[#E8F3FD] border border-[#DCEBFA]/80 flex items-center justify-center overflow-hidden"
              animate={
                prefersReducedMotion
                  ? undefined
                  : {
                      boxShadow: [
                        '0 0 0 rgba(20,114,214,0)',
                        '0 16px 32px rgba(20,114,214,0.18)',
                        '0 6px 18px rgba(20,114,214,0.08)',
                      ],
                    }
              }
              transition={{ duration: 0.66, ease: EASE_OUT_EXPO }}
              style={{ transformStyle: 'preserve-3d', perspective: '700px' }}
            >
              {/* Soft tile-level lighting wash */}
              {!prefersReducedMotion && (
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 overflow-hidden"
                >
                  <div
                    className="h-full w-full"
                    style={{ transform: 'skewX(-20deg)' }}
                  >
                    <motion.div
                      initial={{ x: '-140%', opacity: 0 }}
                      animate={{ x: '260%', opacity: [0, 0.68, 0] }}
                      transition={{
                        duration: 0.44,
                        delay: 0.22,
                        ease: EASE_OUT_EXPO,
                      }}
                      className="h-full w-16"
                      style={{
                        background:
                          'linear-gradient(90deg, transparent 0%, rgba(255,255,255,0.84) 50%, transparent 100%)',
                        willChange: 'transform, opacity',
                      }}
                    />
                  </div>
                </div>
              )}

              {/* BlueTopUp diamond performing 3D Y-axis rotation + internal lighting */}
              <motion.svg
                viewBox="0 0 40 40"
                className="relative w-24 h-24 sm:w-28 sm:h-28 overflow-visible"
                initial={
                  prefersReducedMotion ? { rotateY: 0 } : { rotateY: 0, scale: 1 }
                }
                animate={
                  prefersReducedMotion
                    ? { rotateY: 0 }
                    : {
                        rotateY: [0, 360],
                        scale: [1, 1.12, 1],
                      }
                }
                transition={{
                  duration: 0.56,
                  delay: 0.02,
                  ease: EASE_OUT_EXPO,
                }}
                style={{
                  transformStyle: 'preserve-3d',
                  willChange: 'transform',
                }}
              >
                <defs>
                  <linearGradient id="bt-exact-gem" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" stopColor="#4F9DE8" />
                    <stop offset="100%" stopColor="#1472D6" />
                  </linearGradient>
                  <linearGradient id="bt-exact-sheen" x1="0%" y1="0%" x2="100%" y2="0%">
                    <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0" />
                    <stop offset="50%" stopColor="#FFFFFF" stopOpacity="0.92" />
                    <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
                  </linearGradient>
                  <clipPath id="bt-exact-diamond-clip">
                    <polygon points="14,11 26,11 32,19 20,31 8,19" />
                  </clipPath>
                </defs>

                <polygon
                  points="14,11 26,11 32,19 20,31 8,19"
                  fill="url(#bt-exact-gem)"
                />
                <polygon
                  points="14,11 26,11 20,19"
                  fill="#8CC0F2"
                  opacity="0.65"
                />

                {!prefersReducedMotion && (
                  <g clipPath="url(#bt-exact-diamond-clip)">
                    <motion.polygon
                      points="-6,9 4,9 -2,33 -12,33"
                      fill="url(#bt-exact-sheen)"
                      initial={{ x: -2 }}
                      animate={{ x: 46 }}
                      transition={{
                        duration: 0.38,
                        delay: 0.26,
                        ease: EASE_OUT_EXPO,
                      }}
                      style={{ willChange: 'transform' }}
                    />
                  </g>
                )}
              </motion.svg>
            </motion.div>
          </motion.div>

          {/* Clean brand name placed directly below the diamond */}
          <div className="mt-4 overflow-hidden">
            <motion.p
              initial={
                prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 8 }
              }
              animate={{ opacity: 1, y: 0 }}
              transition={{
                duration: prefersReducedMotion ? 0.14 : 0.26,
                delay: prefersReducedMotion ? 0.02 : 0.24,
                ease: EASE_OUT_EXPO,
              }}
              className="text-[20px] sm:text-[22px] font-extrabold tracking-tight text-[#0B4A93] leading-none"
              style={{ willChange: 'transform, opacity' }}
            >
              BLUE<span className="text-[#1E88E5]">TOPUP</span>
            </motion.p>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
