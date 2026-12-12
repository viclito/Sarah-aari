"use client";

import { useEffect, useRef } from "react";
import type { ActiveFestivalKey } from "@/lib/theme-shared";

interface Particle {
  x: number;
  y: number;
  radius: number;
  speedY: number;
  drift: number;
  phase: number;
  swayAmp: number;
  alpha: number;
  rot: number;
  rotSpeed: number;
  variant: "snow" | "crystal" | "confetti" | "petal" | "kolam" | "ember" | "zardosi" | "lantern";
  color: string;
  aspect: number;
}

interface FireworkSpark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
  gravity: number;
}

const CONFETTI_COLORS = ["#FACC15", "#FDE047", "#FFFBEB", "#E2E8F0", "#F59E0B"] as const;
const LOTUS_GOLD_COLORS = ["#FACC15", "#FDE047", "#F59E0B", "#FEF08A"] as const;
const HIBISCUS_COLORS = ["#FB7185", "#F43F5E", "#FDE047", "#FCA5A5"] as const;
const ROSE_ZARDOSI_COLORS = ["#BE123C", "#E11D48", "#FB7185", "#FACC15", "#FDE047"] as const;
const FIREWORK_COLORS = ["#FACC15", "#FDE047", "#FB7185", "#38BDF8", "#FFFBEB"] as const;
const DIWALI_COLORS = ["#FACC15", "#F59E0B", "#FB923C", "#FDE047", "#F87171"] as const;

function createSnowSprite(): HTMLCanvasElement | null {
  if (typeof document === "undefined") return null;
  const sprite = document.createElement("canvas");
  sprite.width = 24;
  sprite.height = 24;
  const sctx = sprite.getContext("2d");
  if (!sctx) return null;
  const grad = sctx.createRadialGradient(12, 12, 1.5, 12, 12, 11);
  grad.addColorStop(0, "rgba(255, 255, 255, 1)");
  grad.addColorStop(0.45, "rgba(224, 242, 254, 0.9)");
  grad.addColorStop(0.75, "rgba(125, 185, 252, 0.35)");
  grad.addColorStop(1, "rgba(125, 185, 252, 0)");
  sctx.fillStyle = grad;
  sctx.fillRect(0, 0, 24, 24);
  return sprite;
}

function drawCrystalFlake(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  rot: number,
  alpha: number
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.strokeStyle = `rgba(186, 230, 253, ${alpha * 0.92})`;
  ctx.lineWidth = Math.max(1, r * 0.24);
  ctx.lineCap = "round";

  for (let i = 0; i < 6; i++) {
    ctx.rotate(Math.PI / 3);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -r);
    ctx.moveTo(0, -r * 0.55);
    ctx.lineTo(-r * 0.25, -r * 0.78);
    ctx.moveTo(0, -r * 0.55);
    ctx.lineTo(r * 0.25, -r * 0.78);
    ctx.stroke();
  }
  ctx.restore();
}

function drawKolamMotif(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  rot: number,
  alpha: number
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.strokeStyle = `rgba(255, 255, 255, ${alpha * 0.85})`;
  ctx.fillStyle = `rgba(254, 240, 138, ${alpha * 0.75})`;
  ctx.lineWidth = 1.1;

  for (let i = 0; i < 4; i++) {
    ctx.rotate(Math.PI / 2);
    ctx.beginPath();
    ctx.ellipse(r * 0.65, 0, r * 0.55, r * 0.28, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.arc(0, 0, Math.max(1.4, r * 0.22), 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawSkyLantern(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  alpha: number
) {
  const w = r * 1.9;
  const h = r * 2.6;
  ctx.save();
  ctx.translate(x, y);
  ctx.globalAlpha = alpha * 0.82;

  const glow = ctx.createRadialGradient(0, h * 0.1, 1, 0, 0, h * 1.1);
  glow.addColorStop(0, "rgba(253, 224, 71, 0.65)");
  glow.addColorStop(0.5, "rgba(249, 115, 22, 0.28)");
  glow.addColorStop(1, "rgba(249, 115, 22, 0)");
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(0, 0, h * 1.1, 0, Math.PI * 2);
  ctx.fill();

  const body = ctx.createLinearGradient(0, -h * 0.5, 0, h * 0.5);
  body.addColorStop(0, "#EA580C");
  body.addColorStop(0.55, "#F97316");
  body.addColorStop(1, "#FDE047");
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(-w * 0.48, -h * 0.36);
  ctx.quadraticCurveTo(0, -h * 0.56, w * 0.48, -h * 0.36);
  ctx.lineTo(w * 0.32, h * 0.42);
  ctx.lineTo(-w * 0.32, h * 0.42);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = "#FEF9C3";
  ctx.beginPath();
  ctx.arc(0, h * 0.28, Math.max(1.8, w * 0.14), 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawPetalOrRibbon(
  ctx: CanvasRenderingContext2D,
  p: Particle,
  t: number
) {
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(p.rot);
  const flutter = 0.45 + 0.55 * Math.abs(Math.cos(t * 2.4 + p.phase));
  ctx.scale(1, flutter);
  ctx.globalAlpha = p.alpha;
  ctx.fillStyle = p.color;

  if (p.variant === "confetti") {
    ctx.fillRect(-p.radius, -p.radius * 0.42, p.radius * 2, p.radius * 0.84);
  } else {
    ctx.beginPath();
    ctx.moveTo(0, -p.radius);
    ctx.bezierCurveTo(
      p.radius * 0.9,
      -p.radius * 0.35,
      p.radius * 0.85,
      p.radius * 0.75,
      0,
      p.radius
    );
    ctx.bezierCurveTo(
      -p.radius * 0.85,
      p.radius * 0.75,
      -p.radius * 0.9,
      -p.radius * 0.35,
      0,
      -p.radius
    );
    ctx.fill();
  }
  ctx.restore();
}

function buildParticlesForFestival(
  festival: Exclude<ActiveFestivalKey, "none">,
  width: number,
  height: number
): Particle[] {
  const isMobile = width < 768;

  if (festival === "christmas") {
    const count = isMobile ? 38 : 76;
    return Array.from({ length: count }, (_, i) => {
      const fg = i % 5 === 0;
      const crystal = i % 10 === 0;
      return {
        x: Math.random() * width,
        y: Math.random() * height,
        radius: crystal
          ? 3.8 + Math.random() * 2.4
          : fg
          ? 2.6 + Math.random() * 2.2
          : 1.3 + Math.random() * 1.9,
        speedY: fg ? 34 + Math.random() * 28 : 18 + Math.random() * 22,
        drift: -6 + Math.random() * 12,
        phase: Math.random() * Math.PI * 2,
        swayAmp: 8 + Math.random() * 16,
        alpha: fg ? 0.85 : 0.48 + Math.random() * 0.34,
        rot: Math.random() * Math.PI * 2,
        rotSpeed: (Math.random() - 0.5) * 0.9,
        variant: crystal ? "crystal" : "snow",
        color: "#F5FAFF",
        aspect: 1,
      };
    });
  }

  if (festival === "new_year") {
    const count = isMobile ? 26 : 50;
    return Array.from({ length: count }, (_, i) => ({
      x: Math.random() * width,
      y: Math.random() * height,
      radius: 3.6 + Math.random() * 3.4,
      speedY: 26 + Math.random() * 26,
      drift: -8 + Math.random() * 16,
      phase: Math.random() * Math.PI * 2,
      swayAmp: 12 + Math.random() * 18,
      alpha: 0.55 + Math.random() * 0.32,
      rot: Math.random() * Math.PI * 2,
      rotSpeed: (Math.random() - 0.5) * 2.4,
      variant: "confetti",
      color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
      aspect: 0.42,
    }));
  }

  if (festival === "pongal") {
    const count = isMobile ? 22 : 42;
    return Array.from({ length: count }, (_, i) => {
      const isKolam = i % 4 === 0;
      return {
        x: Math.random() * width,
        y: Math.random() * height,
        radius: isKolam ? 7 + Math.random() * 4 : 1.6 + Math.random() * 2,
        speedY: isKolam ? 12 + Math.random() * 10 : 16 + Math.random() * 14,
        drift: -5 + Math.random() * 10,
        phase: Math.random() * Math.PI * 2,
        swayAmp: 6 + Math.random() * 12,
        alpha: isKolam ? 0.38 : 0.45 + Math.random() * 0.3,
        rot: Math.random() * Math.PI * 2,
        rotSpeed: (Math.random() - 0.5) * 0.45,
        variant: isKolam ? "kolam" : "zardosi",
        color: isKolam ? "#FFFFFF" : "#FACC15",
        aspect: 1,
      };
    });
  }

  if (festival === "diwali") {
    const embers = isMobile ? 34 : 68;
    const lanterns = isMobile ? 5 : 9;
    const list: Particle[] = Array.from({ length: embers }, (_, i) => ({
      x: Math.random() * width,
      y: Math.random() * height,
      radius: 1.4 + Math.random() * 2.2,
      speedY: -(18 + Math.random() * 24),
      drift: -6 + Math.random() * 12,
      phase: Math.random() * Math.PI * 2,
      swayAmp: 8 + Math.random() * 14,
      alpha: 0.55 + Math.random() * 0.35,
      rot: 0,
      rotSpeed: 0,
      variant: "ember",
      color: DIWALI_COLORS[i % DIWALI_COLORS.length],
      aspect: 1,
    }));

    for (let j = 0; j < lanterns; j++) {
      // Keep sky lanterns cruising gracefully near left & right margins so central cards stay crisp
      const leftSide = j % 2 === 0;
      const edgeX = leftSide
        ? 16 + Math.random() * Math.min(180, width * 0.2)
        : width - 16 - Math.random() * Math.min(180, width * 0.2);
      list.push({
        x: edgeX,
        y: Math.random() * height,
        radius: isMobile ? 5.5 : 7.5 + Math.random() * 2.5,
        speedY: -(16 + Math.random() * 12),
        drift: leftSide ? 2 : -2,
        phase: Math.random() * Math.PI * 2,
        swayAmp: 6 + Math.random() * 8,
        alpha: 0.72,
        rot: 0,
        rotSpeed: 0,
        variant: "lantern",
        color: "#F97316",
        aspect: 1,
      });
    }
    return list;
  }

  if (festival === "tamil_new_year") {
    const count = isMobile ? 28 : 54;
    return Array.from({ length: count }, (_, i) => ({
      x: Math.random() * width,
      y: Math.random() * height,
      radius: 4.5 + Math.random() * 3.5,
      speedY: 22 + Math.random() * 20,
      drift: -8 + Math.random() * 14,
      phase: Math.random() * Math.PI * 2,
      swayAmp: 12 + Math.random() * 18,
      alpha: 0.58 + Math.random() * 0.28,
      rot: Math.random() * Math.PI * 2,
      rotSpeed: (Math.random() - 0.5) * 1.4,
      variant: "petal",
      color: LOTUS_GOLD_COLORS[i % LOTUS_GOLD_COLORS.length],
      aspect: 1,
    }));
  }

  if (festival === "bridal_season") {
    const count = isMobile ? 32 : 64;
    return Array.from({ length: count }, (_, i) => {
      const isZardosi = i % 3 === 0;
      return {
        x: Math.random() * width,
        y: Math.random() * height,
        radius: isZardosi ? 1.8 + Math.random() * 1.8 : 4.2 + Math.random() * 3.4,
        speedY: isZardosi ? 16 + Math.random() * 16 : 22 + Math.random() * 18,
        drift: -6 + Math.random() * 12,
        phase: Math.random() * Math.PI * 2,
        swayAmp: 10 + Math.random() * 16,
        alpha: isZardosi ? 0.68 : 0.52 + Math.random() * 0.28,
        rot: Math.random() * Math.PI * 2,
        rotSpeed: (Math.random() - 0.5) * 1.5,
        variant: isZardosi ? "zardosi" : "petal",
        color: isZardosi ? "#FACC15" : ROSE_ZARDOSI_COLORS[i % 3],
        aspect: 1,
      };
    });
  }

  // womens_day
  const count = isMobile ? 28 : 52;
  return Array.from({ length: count }, (_, i) => ({
    x: Math.random() * width,
    y: Math.random() * height,
    radius: 4.4 + Math.random() * 3.6,
    speedY: 20 + Math.random() * 18,
    drift: -7 + Math.random() * 14,
    phase: Math.random() * Math.PI * 2,
    swayAmp: 12 + Math.random() * 16,
    alpha: 0.56 + Math.random() * 0.28,
    rot: Math.random() * Math.PI * 2,
    rotSpeed: (Math.random() - 0.5) * 1.3,
    variant: "petal",
    color: HIBISCUS_COLORS[i % HIBISCUS_COLORS.length],
    aspect: 1,
  }));
}

export function FestivalCanvas({
  festival,
  onAfterFrame,
}: {
  festival: Exclude<ActiveFestivalKey, "none">;
  onAfterFrame?: (
    ctx: CanvasRenderingContext2D,
    dt: number,
    elapsed: number,
    width: number,
    height: number
  ) => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const afterFrameRef = useRef(onAfterFrame);
  afterFrameRef.current = onAfterFrame;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let width = window.innerWidth;
    let height = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 1.5);

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener("resize", resize);

    const snowSprite = festival === "christmas" ? createSnowSprite() : null;
    const particles = buildParticlesForFestival(festival, width, height);
    const fireworks: FireworkSpark[] = [];
    let fireworkCooldown = festival === "diwali" || festival === "new_year" ? 0.6 : 9999;

    let lastTs = performance.now();
    let elapsed = 0;
    let rafId = 0;
    let paused = document.hidden;

    const spawnBurst = (cx: number, cy: number, palette: readonly string[], n: number) => {
      for (let i = 0; i < n; i++) {
        const angle = (Math.PI * 2 * i) / n + (Math.random() - 0.5) * 0.25;
        const speed = 38 + Math.random() * 68;
        fireworks.push({
          x: cx,
          y: cy,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          life: 0,
          maxLife: 0.9 + Math.random() * 0.5,
          size: 1.8 + Math.random() * 2,
          color: palette[i % palette.length],
          gravity: 34,
        });
      }
      if (fireworks.length > 120) fireworks.splice(0, fireworks.length - 120);
    };

    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
      lastTs = now;
      elapsed += dt;

      ctx.clearRect(0, 0, width, height);

      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        p.y += p.speedY * dt;
        p.x += (p.drift + Math.sin(elapsed * 0.9 + p.phase) * p.swayAmp) * dt;
        p.rot += p.rotSpeed * dt;

        // Wrap vertically (handles both downward drift & upward Diwali embers/lanterns)
        if (p.speedY >= 0 && p.y > height + 24) {
          p.y = -20;
          p.x = Math.random() * width;
        } else if (p.speedY < 0 && p.y < -28) {
          p.y = height + 24;
          if (p.variant === "lantern") {
            const leftSide = i % 2 === 0;
            p.x = leftSide
              ? 16 + Math.random() * Math.min(180, width * 0.2)
              : width - 16 - Math.random() * Math.min(180, width * 0.2);
          } else {
            p.x = Math.random() * width;
          }
        }
        if (p.x > width + 24) p.x = -20;
        if (p.x < -24) p.x = width + 20;

        if (p.variant === "crystal") {
          drawCrystalFlake(ctx, p.x, p.y, p.radius, p.rot, p.alpha);
        } else if (p.variant === "kolam") {
          drawKolamMotif(ctx, p.x, p.y, p.radius, p.rot, p.alpha);
        } else if (p.variant === "lantern") {
          drawSkyLantern(ctx, p.x, p.y, p.radius, p.alpha);
        } else if (p.variant === "confetti" || p.variant === "petal") {
          drawPetalOrRibbon(ctx, p, elapsed);
        } else if (p.variant === "snow" && snowSprite) {
          const sz = p.radius * 4.4;
          ctx.globalAlpha = p.alpha;
          ctx.drawImage(snowSprite, p.x - sz * 0.5, p.y - sz * 0.5, sz, sz);
          ctx.globalAlpha = 1;
        } else {
          ctx.globalAlpha = p.alpha;
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
          ctx.fill();
          ctx.globalAlpha = 1;
        }
      }

      // Soft ambient firework sparkles for Diwali & New Year
      if (festival === "diwali" || festival === "new_year") {
        fireworkCooldown -= dt;
        if (fireworkCooldown <= 0) {
          fireworkCooldown = festival === "diwali" ? 1.5 + Math.random() * 1.4 : 1.9 + Math.random() * 1.6;
          const leftCorner = Math.random() < 0.5;
          const bx =
            festival === "new_year"
              ? leftCorner
                ? 40 + Math.random() * Math.min(180, width * 0.22)
                : width - 40 - Math.random() * Math.min(180, width * 0.22)
              : 60 + Math.random() * Math.max(80, width - 120);
          const by =
            festival === "new_year"
              ? height - 70 - Math.random() * 110
              : 75 + Math.random() * Math.min(260, height * 0.42);
          spawnBurst(
            bx,
            by,
            festival === "diwali" ? DIWALI_COLORS : FIREWORK_COLORS,
            festival === "diwali" ? 18 : 16
          );
        }

        for (let i = fireworks.length - 1; i >= 0; i--) {
          const fw = fireworks[i];
          fw.life += dt;
          if (fw.life >= fw.maxLife) {
            fireworks.splice(i, 1);
            continue;
          }
          fw.vy += fw.gravity * dt;
          fw.x += fw.vx * dt;
          fw.y += fw.vy * dt;
          const fade = 1 - fw.life / fw.maxLife;
          ctx.globalAlpha = fade * (festival === "diwali" ? 0.65 : 0.85);
          ctx.fillStyle = fw.color;
          ctx.beginPath();
          ctx.arc(fw.x, fw.y, fw.size * fade, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalAlpha = 1;
      }

      afterFrameRef.current?.(ctx, dt, elapsed, width, height);

      if (!paused) {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    const onVisibilityChange = () => {
      if (document.hidden) {
        paused = true;
        window.cancelAnimationFrame(rafId);
      } else if (paused) {
        paused = false;
        lastTs = performance.now();
        rafId = window.requestAnimationFrame(tick);
      }
    };
    document.addEventListener("visibilitychange", onVisibilityChange);

    if (!paused) {
      rafId = window.requestAnimationFrame(tick);
    }
    return () => {
      window.cancelAnimationFrame(rafId);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      window.removeEventListener("resize", resize);
    };
  }, [festival]);

  return (
    <canvas
      ref={canvasRef}
      className={`fixed inset-0 h-full w-full ${
        festival === "diwali" ? "z-10" : "z-30"
      }`}
    />
  );
}
