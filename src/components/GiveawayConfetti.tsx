import React, { useEffect, useRef } from 'react';

interface GiveawayConfettiProps {
  burstKey: number;
  intensity?: 'normal' | 'jackpot';
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  rotation: number;
  vRot: number;
  shape: 'rect' | 'circle' | 'diamond';
  life: number;
  maxLife: number;
}

const PALETTE = [
  '#FBBF24', // Gold
  '#F59E0B', // Amber
  '#FEF08A', // Bright Gold
  '#1472D6', // GLOX TOPUP Primary
  '#38BDF8', // Sky Blue
  '#FFFFFF', // Crisp White
  '#10B981', // Winner Emerald
];

export const GiveawayConfetti: React.FC<GiveawayConfettiProps> = ({
  burstKey,
  intensity = 'normal',
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (burstKey <= 0) return;

    // Honor reduced motion preference cleanly
    if (
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return;
    }

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const width = window.innerWidth;
    const height = window.innerHeight;
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const count = intensity === 'jackpot' ? 140 : 80;
    const particles: Particle[] = [];

    const spawn = (originX: number, originY: number, angleCenter: number, spread: number, amount: number) => {
      for (let i = 0; i < amount; i++) {
        const angle = angleCenter + (Math.random() - 0.5) * spread;
        const speed = (intensity === 'jackpot' ? 7 : 5.5) + Math.random() * 8.5;
        const shapes: Particle['shape'][] = ['rect', 'rect', 'circle', 'diamond'];
        particles.push({
          x: originX,
          y: originY,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - (intensity === 'jackpot' ? 2.5 : 1.5),
          size: 5 + Math.random() * 6,
          color: PALETTE[Math.floor(Math.random() * PALETTE.length)],
          rotation: Math.random() * Math.PI * 2,
          vRot: (Math.random() - 0.5) * 0.24,
          shape: shapes[Math.floor(Math.random() * shapes.length)],
          life: 0,
          maxLife: 110 + Math.floor(Math.random() * 65),
        });
      }
    };

    if (intensity === 'jackpot') {
      // Twin side cannons + center burst
      spawn(width * 0.14, height * 0.62, -Math.PI * 0.36, 0.75, Math.floor(count * 0.36));
      spawn(width * 0.86, height * 0.62, -Math.PI * 0.64, 0.75, Math.floor(count * 0.36));
      spawn(width * 0.5, height * 0.34, -Math.PI / 2, Math.PI * 0.9, Math.floor(count * 0.28));
    } else {
      spawn(width * 0.5, height * 0.38, -Math.PI / 2, Math.PI * 0.85, count);
    }

    let rafId = 0;
    const render = () => {
      ctx.clearRect(0, 0, width, height);
      let alive = 0;

      for (const p of particles) {
        p.life += 1;
        if (p.life > p.maxLife || p.y > height + 30) continue;
        alive += 1;

        p.x += p.vx;
        p.y += p.vy;
        p.vx *= 0.985;
        p.vy += 0.22; // gentle gravity
        p.vx += Math.sin(p.life * 0.12 + p.rotation) * 0.08; // paper flutter
        p.rotation += p.vRot;

        const fadeStart = p.maxLife * 0.7;
        const alpha = p.life < fadeStart ? 1 : Math.max(0, 1 - (p.life - fadeStart) / (p.maxLife - fadeStart));

        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rotation);
        ctx.globalAlpha = alpha;
        ctx.fillStyle = p.color;

        if (p.shape === 'circle') {
          ctx.beginPath();
          ctx.arc(0, 0, p.size * 0.48, 0, Math.PI * 2);
          ctx.fill();
        } else if (p.shape === 'diamond') {
          const r = p.size * 0.6;
          ctx.beginPath();
          ctx.moveTo(0, -r);
          ctx.lineTo(r * 0.75, 0);
          ctx.lineTo(0, r);
          ctx.lineTo(-r * 0.75, 0);
          ctx.closePath();
          ctx.fill();
        } else {
          ctx.fillRect(-p.size * 0.65, -p.size * 0.35, p.size * 1.3, p.size * 0.7);
        }

        ctx.restore();
      }

      if (alive > 0) {
        rafId = window.requestAnimationFrame(render);
      } else {
        ctx.clearRect(0, 0, width, height);
      }
    };

    rafId = window.requestAnimationFrame(render);

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      ctx.clearRect(0, 0, width, height);
    };
  }, [burstKey, intensity]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="fixed inset-0 z-50 pointer-events-none"
    />
  );
};
