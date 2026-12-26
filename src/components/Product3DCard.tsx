import React, { useRef, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';

interface Product3DCardProps {
  children: React.ReactNode;
  index?: number;
  className?: string;
}

export const Product3DCard: React.FC<Product3DCardProps> = ({
  children,
  index = 0,
  className = '',
}) => {
  const prefersReducedMotion = useReducedMotion();
  const shellRef = useRef<HTMLDivElement | null>(null);
  const [tilt, setTilt] = useState({
    rx: 0,
    ry: 0,
    gx: 50,
    gy: 50,
    active: false,
  });

  const [ripple, setRipple] = useState<{ x: number; y: number; key: number } | null>(null);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (prefersReducedMotion) return;
    const el = shellRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const x = Math.min(100, Math.max(0, ((e.clientX - rect.left) / rect.width) * 100));
    const y = Math.min(100, Math.max(0, ((e.clientY - rect.top) / rect.height) * 100));
    setRipple({ x, y, key: Date.now() });
    if (e.pointerType === 'touch') {
      const ry = (x / 100 - 0.5) * 6;
      const rx = (0.5 - y / 100) * 6;
      setTilt({ rx, ry, gx: x, gy: y, active: true });
    }
  };

  const handlePointerUp = () => {
    setTilt((prev) => ({
      ...prev,
      rx: 0,
      ry: 0,
      active: false,
    }));
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (prefersReducedMotion || e.pointerType === 'touch') return;
    const el = shellRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (!rect.width || !rect.height) return;

    const px = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
    const py = Math.min(1, Math.max(0, (e.clientY - rect.top) / rect.height));
    const ry = (px - 0.5) * 14;
    const rx = (0.5 - py) * 14;

    setTilt({
      rx,
      ry,
      gx: px * 100,
      gy: py * 100,
      active: true,
    });
  };

  const handlePointerLeave = () => {
    setTilt((prev) => ({
      ...prev,
      rx: 0,
      ry: 0,
      active: false,
    }));
  };

  return (
    <motion.div
      ref={shellRef}
      initial={
        prefersReducedMotion || index < 4
          ? { opacity: 1, y: 0, scale: 1 }
          : { opacity: 0.01, y: 10, scale: 0.98 }
      }
      whileInView={{ opacity: 1, y: 0, scale: 1 }}
      viewport={{ once: true, amount: 0.04 }}
      transition={
        prefersReducedMotion || index < 4
          ? { duration: 0.1 }
          : {
              type: 'spring',
              stiffness: 420,
              damping: 30,
              delay: Math.min((index % 4) * 0.02, 0.06),
            }
      }
      whileTap={prefersReducedMotion ? undefined : { scale: 0.96 }}
      onPointerDown={handlePointerDown}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      style={{ perspective: 950 }}
      className={`product-3d-shell h-full min-w-0 ${className}`}
    >
      <div
        className="relative h-full w-full rounded-2xl overflow-hidden transition-[transform,box-shadow] duration-200 ease-out will-change-transform"
        style={{
          transformStyle: 'preserve-3d',
          transform: prefersReducedMotion
            ? 'none'
            : tilt.active
            ? `rotateX(${tilt.rx.toFixed(2)}deg) rotateY(${tilt.ry.toFixed(
                2
              )}deg) translateY(-2px) scale3d(1.015, 1.015, 1.015)`
            : 'rotateX(0deg) rotateY(0deg) translateY(0px) scale3d(1, 1, 1)',
        }}
      >
        {children}

        {/* Specular 3D Light Glare Overlay */}
        {!prefersReducedMotion && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 rounded-2xl transition-opacity duration-200"
            style={{
              opacity: tilt.active ? 0.34 : 0,
              background: `radial-gradient(circle at ${tilt.gx}% ${tilt.gy}%, rgba(255,255,255,0.8) 0%, rgba(140,192,242,0.18) 45%, transparent 72%)`,
            }}
          />
        )}

        {/* Lightweight Mobile Touch Ripple Flash */}
        {!prefersReducedMotion && ripple && (
          <span
            key={ripple.key}
            aria-hidden="true"
            onAnimationEnd={() => setRipple(null)}
            className="touch-ripple-spot"
            style={{ left: `${ripple.x}%`, top: `${ripple.y}%` }}
          />
        )}
      </div>
    </motion.div>
  );
};
