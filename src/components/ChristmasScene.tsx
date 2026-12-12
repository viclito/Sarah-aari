"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import {
  FESTIVAL_META,
  resolveActiveFestival,
  type ActiveFestivalKey,
  type FestivalModeSetting,
} from "@/lib/theme-shared";
import { FestivalCanvas } from "./festivals/FestivalCanvas";
import { FestivalCornerArt } from "./festivals/FestivalCornerArt";

const STORAGE_KEY = "saa_christmas_fx_enabled";

interface MagicSpark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
}

interface ReindeerLegRig {
  name: string;
  src: string;
  leftPct: number;
  topPct: number;
  widthPct: number;
  heightPct: number;
  originXPct: number;
  originYPct: number;
  ampDeg: number;
  phase: number;
  baseOffsetDeg: number;
}

const SPARK_COLORS = ["#FACC15", "#FDE047", "#FFFBEB", "#BAE6FD"] as const;

const REINDEER_LEG_RIGS: ReadonlyArray<ReindeerLegRig> = [
  {
    name: "d1-hind-far",
    src: "/images/christmas/chariot/d1-hind-far.webp",
    leftPct: 41.602,
    topPct: 69.444,
    widthPct: 8.301,
    heightPct: 18.056,
    originXPct: 75.29,
    originYPct: 11.54,
    ampDeg: 13,
    phase: 0.75,
    baseOffsetDeg: 0,
  },
  {
    name: "d1-hind-near",
    src: "/images/christmas/chariot/d1-hind-near.webp",
    leftPct: 48.047,
    topPct: 69.444,
    widthPct: 5.566,
    heightPct: 17.188,
    originXPct: 49.12,
    originYPct: 12.12,
    ampDeg: 14,
    phase: Math.PI + 0.15,
    baseOffsetDeg: 0,
  },
  {
    name: "d1-front-far",
    src: "/images/christmas/chariot/d1-front-far.webp",
    leftPct: 59.766,
    topPct: 69.792,
    widthPct: 8.691,
    heightPct: 22.049,
    originXPct: 24.72,
    originYPct: 9.45,
    ampDeg: 13,
    phase: Math.PI + 0.45,
    baseOffsetDeg: 0,
  },
  {
    name: "d1-front-near",
    src: "/images/christmas/chariot/d1-front-near.webp",
    leftPct: 63.281,
    topPct: 69.444,
    widthPct: 8.789,
    heightPct: 17.882,
    originXPct: 22.22,
    originYPct: 11.65,
    ampDeg: 15,
    phase: 0,
    baseOffsetDeg: 0,
  },
  {
    name: "d2-hind",
    src: "/images/christmas/chariot/d2-hind.webp",
    leftPct: 67.188,
    topPct: 61.458,
    widthPct: 5.957,
    heightPct: 11.285,
    originXPct: 44.26,
    originYPct: 18.46,
    ampDeg: 11,
    phase: 1.5,
    baseOffsetDeg: 0,
  },
  {
    name: "d2-front-far",
    src: "/images/christmas/chariot/d2-front-far.webp",
    leftPct: 73.047,
    topPct: 61.458,
    widthPct: 5.762,
    heightPct: 18.056,
    originXPct: 47.46,
    originYPct: 11.54,
    ampDeg: 14,
    phase: Math.PI + 1.15,
    baseOffsetDeg: 0,
  },
  {
    name: "d2-front-near",
    src: "/images/christmas/chariot/d2-front-near.webp",
    leftPct: 77.148,
    topPct: 60.069,
    widthPct: 8.008,
    heightPct: 16.493,
    originXPct: 26.83,
    originYPct: 12.63,
    ampDeg: 15,
    phase: 1.1,
    baseOffsetDeg: 0,
  },
  {
    name: "d3-front-far",
    src: "/images/christmas/chariot/d3-front-far.webp",
    leftPct: 82.812,
    topPct: 53.819,
    widthPct: 4.395,
    heightPct: 17.361,
    originXPct: 40.0,
    originYPct: 12.0,
    ampDeg: 13,
    phase: Math.PI + 2.2,
    baseOffsetDeg: 0,
  },
  {
    name: "d3-front-near",
    src: "/images/christmas/chariot/d3-front-near.webp",
    leftPct: 86.133,
    topPct: 53.125,
    widthPct: 6.055,
    heightPct: 15.625,
    originXPct: 29.03,
    originYPct: 13.33,
    ampDeg: 15,
    phase: 2.2,
    baseOffsetDeg: 0,
  },
];

const EDGE_PASSES: ReadonlyArray<{
  dir: 1 | -1;
  startYFrac: number;
  endYFrac: number;
  waveAmp: number;
}> = [
  { dir: 1, startYFrac: 0.14, endYFrac: 0.34, waveAmp: 22 },
  { dir: -1, startYFrac: 0.24, endYFrac: 0.56, waveAmp: 26 },
  { dir: 1, startYFrac: 0.62, endYFrac: 0.16, waveAmp: 24 },
  { dir: -1, startYFrac: 0.12, endYFrac: 0.44, waveAmp: 20 },
  { dir: 1, startYFrac: 0.38, endYFrac: 0.64, waveAmp: 24 },
  { dir: -1, startYFrac: 0.6, endYFrac: 0.18, waveAmp: 26 },
];

export function ChristmasScene({
  initialFestival = "christmas",
  initialMode = "auto",
  initialAnniversaryDate = null,
}: {
  initialFestival?: ActiveFestivalKey;
  initialMode?: FestivalModeSetting;
  initialAnniversaryDate?: string | null;
}) {
  const pathname = usePathname();
  const isDashboard = Boolean(
    pathname && (pathname.startsWith("/admin") || pathname.startsWith("/portal"))
  );

  const [activeFestival, setActiveFestival] = useState<ActiveFestivalKey>(initialFestival);
  const [visitorEnabled, setVisitorEnabled] = useState(true);
  const [ready, setReady] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);

  const chariotRef = useRef<HTMLDivElement | null>(null);
  const legRefs = useRef<Array<HTMLImageElement | null>>([]);
  const flightStateRef = useRef({
    passIdx: 0,
    passElapsed: 0,
    cooldownRemaining: 0,
    sparkClock: 0,
    sparks: [] as MagicSpark[],
  });

  useEffect(() => {
    setActiveFestival(initialFestival);
  }, [initialFestival]);

  useEffect(() => {
    function onModeChange(evt: Event) {
      const custom = evt as CustomEvent<{
        festivalMode?: FestivalModeSetting;
        activeFestival?: ActiveFestivalKey;
        anniversaryDate?: string | null;
      }>;
      if (custom.detail?.activeFestival) {
        setActiveFestival(custom.detail.activeFestival);
      } else if (custom.detail?.festivalMode) {
        setActiveFestival(
          resolveActiveFestival(
            custom.detail.festivalMode,
            new Date(),
            custom.detail.anniversaryDate ?? initialAnniversaryDate
          )
        );
      }
    }
    window.addEventListener("sa-festival-mode-change", onModeChange);
    return () => window.removeEventListener("sa-festival-mode-change", onModeChange);
  }, [initialAnniversaryDate]);

  useEffect(() => {
    if (initialMode === "auto") {
      setActiveFestival(resolveActiveFestival("auto", new Date(), initialAnniversaryDate));
    }
  }, [initialMode, initialAnniversaryDate]);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReducedMotion(mq.matches);
    const onMqChange = () => setReducedMotion(mq.matches);
    mq.addEventListener("change", onMqChange);

    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved === "false") setVisitorEnabled(false);
    } catch {
      // Ignore storage errors
    }

    let idleId: number | null = null;
    let timerId: number | null = null;
    const activate = () => setReady(true);

    if (typeof window.requestIdleCallback === "function") {
      idleId = window.requestIdleCallback(activate, { timeout: 600 });
    } else {
      timerId = window.setTimeout(activate, 350);
    }

    return () => {
      if (idleId !== null && typeof window.cancelIdleCallback === "function") {
        window.cancelIdleCallback(idleId);
      }
      if (timerId !== null) window.clearTimeout(timerId);
      mq.removeEventListener("change", onMqChange);
    };
  }, []);

  const stepSantaChariot = useCallback(
    (
      ctx: CanvasRenderingContext2D,
      dt: number,
      elapsed: number,
      width: number,
      height: number
    ) => {
      if (activeFestival !== "christmas" || width < 1280) {
        if (chariotRef.current) {
          chariotRef.current.style.opacity = "0";
        }
        return;
      }

      const state = flightStateRef.current;
      const chariotW = width >= 1024 ? 116 : width >= 640 ? 96 : 70;
      const chariotH = (chariotW * 576) / 1024;
      const margin = 24;

      if (state.cooldownRemaining > 0) {
        state.cooldownRemaining -= dt;
        if (chariotRef.current) {
          chariotRef.current.style.opacity = "0";
          chariotRef.current.style.transform = `translate3d(-${chariotW + 80}px, -${chariotH + 80}px, 0)`;
        }
        if (state.cooldownRemaining <= 0) {
          state.passIdx = (state.passIdx + 1) % EDGE_PASSES.length;
          state.passElapsed = 0;
        }
      } else {
        const pass = EDGE_PASSES[state.passIdx];
        const totalTravelX = width + chariotW + margin * 2;
        const speedPx = width < 640 ? 150 : 210;
        const passDuration = Math.max(5.5, totalTravelX / speedPx);

        state.passElapsed += dt;
        const t = Math.min(1, state.passElapsed / passDuration);

        const startX = pass.dir === 1 ? -chariotW - margin : width + margin;
        const endX = pass.dir === 1 ? width + margin : -chariotW - margin;
        const x = startX + (endX - startX) * t;

        const minY = 56;
        const maxY = Math.max(minY + 40, height - chariotH - 50);
        const startY = minY + (maxY - minY) * pass.startYFrac;
        const endY = minY + (maxY - minY) * pass.endYFrac;

        const arcWave = Math.sin(t * Math.PI * 2.2) * pass.waveAmp;
        const gallopBob = Math.sin(elapsed * 10.5) * 4.5;
        const y = startY + (endY - startY) * t + arcWave + gallopBob;

        const baseSlope =
          Math.atan2(endY - startY, Math.abs(endX - startX)) * (180 / Math.PI);
        const waveTilt = Math.cos(t * Math.PI * 2.2) * 3.8;
        const bodyRock = Math.sin(elapsed * 10.5) * 1.8;
        const tiltDeg = Math.max(-14, Math.min(14, baseSlope * 0.65 + waveTilt + bodyRock));

        if (chariotRef.current) {
          chariotRef.current.style.opacity = "1";
          chariotRef.current.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(
            1
          )}px, 0) scaleX(${pass.dir}) rotate(${tiltDeg.toFixed(2)}deg)`;
        }

        const gallopAngleBase = elapsed * 12.2;
        for (let i = 0; i < REINDEER_LEG_RIGS.length; i++) {
          const rig = REINDEER_LEG_RIGS[i];
          const el = legRefs.current[i];
          if (!el) continue;
          const deg =
            rig.baseOffsetDeg + Math.sin(gallopAngleBase + rig.phase) * rig.ampDeg;
          el.style.transform = `rotate(${deg.toFixed(2)}deg)`;
        }

        const isVisible = x > -chariotW && x < width;
        if (isVisible) {
          state.sparkClock += dt;
          if (state.sparkClock >= 0.04) {
            state.sparkClock = 0;
            const tailX = pass.dir === 1 ? x + chariotW * 0.14 : x + chariotW * 0.86;
            const tailY = y + chariotH * 0.74;
            state.sparks.push({
              x: tailX + (Math.random() - 0.5) * 14,
              y: tailY + (Math.random() - 0.5) * 14,
              vx: -pass.dir * (24 + Math.random() * 28),
              vy: 10 + Math.random() * 22,
              life: 0,
              maxLife: 0.7 + Math.random() * 0.45,
              size: 1.5 + Math.random() * 2.3,
              color: SPARK_COLORS[Math.floor(Math.random() * SPARK_COLORS.length)],
            });
            if (state.sparks.length > 42) state.sparks.shift();
          }
        }

        if (t >= 1) {
          state.cooldownRemaining = 0.85;
        }
      }

      for (let i = state.sparks.length - 1; i >= 0; i--) {
        const sp = state.sparks[i];
        sp.life += dt;
        if (sp.life >= sp.maxLife) {
          state.sparks.splice(i, 1);
          continue;
        }
        sp.x += sp.vx * dt;
        sp.y += sp.vy * dt;
        const fade = 1 - sp.life / sp.maxLife;
        ctx.save();
        ctx.globalAlpha = fade * 0.92;
        ctx.fillStyle = sp.color;
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, sp.size * fade, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    },
    [activeFestival]
  );

  function toggleVisitorFx() {
    setVisitorEnabled((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(STORAGE_KEY, String(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  }

  if (activeFestival === "none") return null;

  const showAnimations = ready && visitorEnabled && !reducedMotion;
  const toggleLabel = FESTIVAL_META[activeFestival].toggleLabel;

  return (
    <>
      {showAnimations && (
        <div
          aria-hidden="true"
          className={`pointer-events-none ${isDashboard ? "hidden lg:block" : ""}`}
        >
          <FestivalCanvas festival={activeFestival} onAfterFrame={stepSantaChariot} />
          <FestivalCornerArt festival={activeFestival} />

          {activeFestival === "christmas" && (
            <div
              ref={chariotRef}
              className="fixed left-0 top-0 z-30 hidden aspect-video w-[116px] will-change-transform xl:block"
              style={{
                opacity: 0,
                transform: "translate3d(-220px, -160px, 0)",
              }}
            >
              <img
                src="/images/christmas/chariot/body.webp"
                alt=""
                draggable={false}
                decoding="async"
                className="pointer-events-none block h-full w-full select-none"
              />
              {REINDEER_LEG_RIGS.map((leg, idx) => (
                <img
                  key={leg.name}
                  ref={(el) => {
                    legRefs.current[idx] = el;
                  }}
                  src={leg.src}
                  alt=""
                  draggable={false}
                  decoding="async"
                  className="pointer-events-none absolute select-none will-change-transform"
                  style={{
                    left: `${leg.leftPct}%`,
                    top: `${leg.topPct}%`,
                    width: `${leg.widthPct}%`,
                    height: `${leg.heightPct}%`,
                    transformOrigin: `${leg.originXPct}% ${leg.originYPct}%`,
                  }}
                />
              ))}
            </div>
          )}
        </div>
      )}

      {!reducedMotion && (
        <button
          type="button"
          onClick={toggleVisitorFx}
          aria-pressed={visitorEnabled}
          className={`fixed right-2.5 bottom-2.5 z-40 items-center gap-1.5 rounded-full border border-ink-primary/15 bg-white/90 px-2.5 h-7 text-[10px] font-semibold text-ink-primary shadow-sm backdrop-blur-md transition hover:bg-brand-wash lg:right-4 lg:bottom-4 lg:h-8 lg:px-3 lg:text-[11px] ${
            isDashboard ? "hidden lg:inline-flex" : "inline-flex"
          }`}
        >
          <span
            className={`h-2 w-2 rounded-full ${
              visitorEnabled ? "bg-emerald-600" : "bg-stone-400"
            }`}
          />
          {toggleLabel}: {visitorEnabled ? "On" : "Off"}
        </button>
      )}
    </>
  );
}
