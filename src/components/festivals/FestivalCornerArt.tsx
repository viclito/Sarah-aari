"use client";

import type { ActiveFestivalKey } from "@/lib/theme-shared";

export function FestivalCornerArt({
  festival,
}: {
  festival: Exclude<ActiveFestivalKey, "none">;
}) {
  return (
    <>
      {festival === "christmas" && <ChristmasDecor />}
      {festival === "pongal" && <PongalDecor />}
      {festival === "diwali" && <DiwaliDecor />}
      {festival === "tamil_new_year" && <TamilNewYearDecor />}
      {festival === "new_year" && <NewYearDecor />}
      {festival === "bridal_season" && <BridalSeasonDecor />}
      {festival === "womens_day" && <WomensDayDecor />}
    </>
  );
}

function ChristmasDecor() {
  return (
    <>
      <div
        className="fixed inset-x-0 top-14 z-20 h-2 opacity-80 sm:top-16"
        style={{
          background:
            "linear-gradient(180deg, rgba(255,255,255,0.85) 0%, rgba(224,242,254,0.35) 60%, rgba(255,255,255,0) 100%)",
        }}
      />
      <div className="fixed bottom-0 left-1 z-20 hidden items-end gap-0.5 opacity-90 xl:left-3 xl:flex">
        <ChristmasTreeSvg className="h-28 w-20 sm:h-36 sm:w-28 lg:h-40 lg:w-30" lightsOffset={0} />
        <ChristmasTreeSvg
          compact
          className="hidden h-22 w-16 sm:block lg:h-26 lg:w-20"
          lightsOffset={1}
        />
      </div>
      <div className="fixed bottom-12 right-1 z-20 hidden items-end gap-1 opacity-90 xl:bottom-0 xl:right-3 xl:flex">
        <ChristmasTreeSvg className="h-30 w-24 lg:h-36 lg:w-28" lightsOffset={2} />
      </div>
    </>
  );
}

function ChristmasTreeSvg({
  className = "",
  compact = false,
  lightsOffset = 0,
}: {
  className?: string;
  compact?: boolean;
  lightsOffset?: number;
}) {
  return (
    <svg viewBox="0 0 140 190" fill="none" className={className}>
      <ellipse cx="70" cy="184" rx="52" ry="6" fill="#E2E8F0" opacity="0.9" />
      <ellipse cx="70" cy="182" rx="46" ry="4.5" fill="#FFFFFF" />
      <rect x="61" y="156" width="18" height="26" rx="3" fill="#5C3A21" />
      <path d="M16 158 L70 92 L124 158 Q70 168 16 158 Z" fill="#14532D" />
      <path d="M16 158 Q70 144 124 158 Q70 166 16 158 Z" fill="#DCFCE7" opacity="0.18" />
      <path d="M22 155 Q34 148 45 157 M95 157 Q106 148 118 155" stroke="#FFFFFF" strokeWidth="3.5" strokeLinecap="round" />
      <path d="M26 118 L70 54 L114 118 Q70 127 26 118 Z" fill="#166534" />
      <path d="M32 115 Q44 108 54 117 M88 117 Q98 108 109 115" stroke="#FFFFFF" strokeWidth="3.2" strokeLinecap="round" />
      <path d="M38 80 L70 22 L102 80 Q70 87 38 80 Z" fill="#15803D" />
      <path d="M56 38 Q70 29 84 38" stroke="#FFFFFF" strokeWidth="3.2" strokeLinecap="round" />
      <path d="M39 76 Q70 89 101 76" stroke="#FACC15" strokeWidth="2.2" strokeDasharray="3 3" opacity="0.95" />
      <path d="M28 114 Q70 130 112 114" stroke="#FACC15" strokeWidth="2.4" strokeDasharray="3 3" opacity="0.95" />
      <path d="M19 152 Q70 168 121 152" stroke="#FACC15" strokeWidth="2.5" strokeDasharray="3 3" opacity="0.95" />
      <circle cx="70" cy="18" r="11" fill="#FDE047" opacity="0.28" className="animate-pulse" />
      <path d="M70 7 L74.5 16 L84 18 L74.5 21 L70 29 L65.5 21 L56 18 L65.5 16 Z" fill="#FACC15" stroke="#FEF08A" strokeWidth="1" />
      <circle cx="58" cy="64" r="3.6" fill="#DC2626" />
      <circle cx="82" cy="68" r="3.6" fill="#FACC15" className="animate-pulse" />
      <circle cx="46" cy="103" r="4" fill="#38BDF8" className="animate-pulse" />
      <circle cx="72" cy="96" r="4.2" fill="#DC2626" />
      <circle cx="94" cy="104" r="4" fill="#FACC15" />
      <circle cx="37" cy="142" r="4.4" fill="#FACC15" className="animate-pulse" />
      <circle cx="62" cy="136" r="4.4" fill="#EF4444" />
      <circle cx="88" cy="144" r="4.4" fill="#38BDF8" />
      <circle cx="106" cy="140" r="4" fill="#FACC15" className="animate-pulse" style={{ animationDelay: `${lightsOffset * 300}ms` }} />
      {!compact && (
        <g>
          <rect x="24" y="164" width="22" height="17" rx="2.5" fill="#B91C1C" />
          <rect x="33" y="164" width="4" height="17" fill="#FACC15" />
          <rect x="24" y="170" width="22" height="3.5" fill="#FACC15" />
          <rect x="92" y="166" width="20" height="15" rx="2.5" fill="#0F766E" />
          <rect x="100" y="166" width="4" height="15" fill="#FDE047" />
          <rect x="92" y="172" width="20" height="3" fill="#FDE047" />
        </g>
      )}
    </svg>
  );
}

function PongalDecor() {
  return (
    <>
      {/* Warm golden morning sun rays top-right below navbar */}
      <svg
        viewBox="0 0 180 180"
        fill="none"
        className="fixed top-14 right-0 z-20 hidden h-28 w-28 opacity-75 xl:block sm:top-16 sm:h-40 sm:w-40"
      >
        <defs>
          <radialGradient id="pongalSun" cx="100%" cy="0%" r="100%">
            <stop offset="0%" stopColor="#FDE047" stopOpacity="0.95" />
            <stop offset="45%" stopColor="#FACC15" stopOpacity="0.32" />
            <stop offset="100%" stopColor="#FACC15" stopOpacity="0" />
          </radialGradient>
        </defs>
        <circle cx="180" cy="0" r="165" fill="url(#pongalSun)" className="animate-pulse" />
        {[15, 32, 49, 66, 80].map((deg) => (
          <line
            key={deg}
            x1="176"
            y1="4"
            x2={176 - Math.cos((deg * Math.PI) / 180) * 145}
            y2={4 + Math.sin((deg * Math.PI) / 180) * 145}
            stroke="#FACC15"
            strokeWidth="2.5"
            strokeDasharray="6 6"
            opacity="0.5"
          />
        ))}
      </svg>

      {/* Bottom-Left End: Tall Slim Kawaii Sugarcane Bundle */}
      <div className="fixed -left-5 bottom-0 z-20 hidden origin-bottom animate-garland-sway xl:block sm:-left-7 lg:-left-8">
        <img
          src="/images/christmas/pongal/sugarcane.webp"
          alt=""
          draggable={false}
          decoding="async"
          className="h-[160px] w-[84px] select-none object-fill sm:h-[220px] sm:w-[114px] lg:h-[260px] lg:w-[132px]"
        />
      </div>

      {/* Bottom-Center: Compact Overflowing Kawaii Pongal Pot with Animated Boil, Drops, Steam & Fire Glow */}
      <div className="fixed bottom-0 left-1/2 z-20 hidden -translate-x-1/2 xl:block">
        <div className="relative aspect-[639/926] w-[60px] sm:w-[80px] lg:w-[94px]">
          <img
            src="/images/christmas/pongal/pot.webp"
            alt=""
            draggable={false}
            decoding="async"
            className="block h-full w-full select-none"
          />
          <svg
            viewBox="0 0 100 145"
            fill="none"
            className="pointer-events-none absolute inset-0 h-full w-full"
          >
            {/* Warm woodfire flicker aura */}
            <circle
              cx="50"
              cy="122"
              r="18"
              fill="#FACC15"
              opacity="0.22"
              className="animate-flame-flicker"
            />
            <circle
              cx="50"
              cy="124"
              r="11"
              fill="#FB923C"
              opacity="0.26"
              className="animate-flame-flicker"
            />

            {/* Animated Steam Wisps rising from boiling pot */}
            <g className="animate-steam-rise">
              <path
                d="M42 22 Q37 13 43 5"
                stroke="#FFFFFF"
                strokeWidth="2.4"
                strokeLinecap="round"
                opacity="0.72"
              />
              <path
                d="M51 20 Q56 10 49 2"
                stroke="#FFFBEB"
                strokeWidth="2.8"
                strokeLinecap="round"
                opacity="0.8"
              />
              <path
                d="M59 23 Q64 14 58 7"
                stroke="#FFFFFF"
                strokeWidth="2.2"
                strokeLinecap="round"
                opacity="0.65"
              />
            </g>

            {/* Bubbling rice & milk froth boiling up over the rim */}
            <circle cx="38" cy="28" r="3.4" fill="#FFFBEB" className="animate-pongal-boil" />
            <circle
              cx="49"
              cy="25"
              r="4"
              fill="#FFFFFF"
              className="animate-pongal-boil"
              style={{ animationDelay: "350ms" }}
            />
            <circle
              cx="60"
              cy="28"
              r="3.6"
              fill="#FFFBEB"
              className="animate-pongal-boil"
              style={{ animationDelay: "700ms" }}
            />
            <circle
              cx="27"
              cy="24"
              r="2.1"
              fill="#FFFFFF"
              className="animate-pongal-boil"
              style={{ animationDelay: "520ms" }}
            />
            <circle
              cx="74"
              cy="24"
              r="2"
              fill="#FFFBEB"
              className="animate-pongal-boil"
              style={{ animationDelay: "920ms" }}
            />

            {/* Continuous cascading Pongal milk drips overflowing down pot sides */}
            <g className="animate-pongal-drip">
              <path d="M27 54 C29 59 29 63 27 64 C25 63 25 59 27 54 Z" fill="#FFFBEB" />
            </g>
            <g className="animate-pongal-drip" style={{ animationDelay: "650ms" }}>
              <path d="M76 58 C78.5 64 78.5 68 76 69.5 C73.5 68 73.5 64 76 58 Z" fill="#FFFFFF" />
            </g>
            <g className="animate-pongal-drip" style={{ animationDelay: "1300ms" }}>
              <path d="M67 48 C69.2 53 69.2 57 67 58.2 C64.8 57 64.8 53 67 48 Z" fill="#FFFBEB" />
            </g>
            <g className="animate-pongal-drip" style={{ animationDelay: "1800ms" }}>
              <path d="M86 52 C88 57 88 60.5 86 61.5 C84 60.5 84 57 86 52 Z" fill="#FFFBEB" />
            </g>
          </svg>
        </div>
      </div>

      {/* Bottom-Right End: Tall Slim Mirrored Kawaii Sugarcane Bundle */}
      <div className="fixed -right-5 bottom-0 z-20 hidden origin-bottom animate-garland-sway xl:block sm:-right-7 lg:-right-8" style={{ animationDelay: "1200ms" }}>
        <img
          src="/images/christmas/pongal/sugarcane.webp"
          alt=""
          draggable={false}
          decoding="async"
          className="h-[160px] w-[84px] -scale-x-100 select-none object-fill sm:h-[220px] sm:w-[114px] lg:h-[260px] lg:w-[132px]"
        />
      </div>
    </>
  );
}

function DiwaliDecor() {
  return (
    <>
      <div className="fixed bottom-0 left-1 z-20 hidden items-end gap-2 opacity-95 xl:left-4 xl:flex">
        <DiyaSvg className="h-18 w-24 sm:h-24 sm:w-32" />
      </div>
      <div className="fixed bottom-12 right-1 z-20 hidden items-end gap-2 opacity-95 xl:bottom-0 xl:right-4 xl:flex">
        <DiyaSvg className="h-18 w-24 sm:h-24 sm:w-32" />
      </div>
    </>
  );
}

function DiyaSvg({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 140 100" fill="none" className={className}>
      {/* Warm flickering amber aura */}
      <circle cx="70" cy="38" r="34" fill="#FACC15" opacity="0.22" className="animate-pulse" />
      <circle cx="70" cy="42" r="20" fill="#FB923C" opacity="0.32" className="animate-pulse" />
      {/* Flame */}
      <path
        d="M70 16 C81 30 82 46 70 54 C58 46 59 30 70 16 Z"
        fill="#F97316"
        className="animate-flame-flicker"
      />
      <path d="M70 26 C76 35 76 46 70 51 C64 46 64 35 70 26 Z" fill="#FEF08A" className="animate-flame-flicker" />
      {/* Clay Diya Bowl */}
      <path d="M26 56 Q70 72 114 56 Q104 86 70 88 Q36 86 26 56 Z" fill="#9A3412" stroke="#FACC15" strokeWidth="2" />
      <ellipse cx="70" cy="56" rx="44" ry="8" fill="#B45309" stroke="#FDE047" strokeWidth="1.5" />
      <ellipse cx="70" cy="56" rx="34" ry="4.5" fill="#7C2D12" />
    </svg>
  );
}

function TamilNewYearDecor() {
  return (
    <>
      {/* Swaying Jasmine (Malli) & Marigold (Samanthi) Garland along top navbar edge */}
      <div className="fixed inset-x-0 top-14 z-20 hidden overflow-hidden animate-garland-sway xl:block sm:top-16">
        <svg viewBox="0 0 1200 48" preserveAspectRatio="none" className="h-9 w-full opacity-95 sm:h-11">
          {[0, 150, 300, 450, 600, 750, 900, 1050].map((sx) => (
            <g key={sx}>
              <path
                d={`M${sx} 2 Q${sx + 75} 34 ${sx + 150} 2`}
                stroke="#15803D"
                strokeWidth="2.5"
                fill="none"
              />
              {[0.18, 0.34, 0.5, 0.66, 0.82].map((f, idx) => {
                const px = sx + f * 150;
                const py = 2 + Math.sin(f * Math.PI) * 18;
                const isMarigold = idx === 2;
                return (
                  <g key={idx}>
                    <circle
                      cx={px}
                      cy={py}
                      r={isMarigold ? 7.5 : 4.5}
                      fill={isMarigold ? (sx % 300 === 0 ? "#FACC15" : "#F97316") : "#FFFFFF"}
                      stroke={isMarigold ? "#EA580C" : "#DCFCE7"}
                      strokeWidth="1.2"
                    />
                  </g>
                );
              })}
            </g>
          ))}
        </svg>
      </div>
    </>
  );
}

function NewYearDecor() {
  return (
    <div className="fixed inset-x-0 bottom-0 z-20 hidden justify-between px-4 opacity-90 xl:flex">
      <svg viewBox="0 0 80 70" fill="none" className="h-16 w-20">
        <path d="M40 65 L26 24 M40 65 L40 16 M40 65 L54 24" stroke="#FACC15" strokeWidth="1.8" strokeDasharray="3 4" />
        <circle cx="26" cy="22" r="3" fill="#FDE047" className="animate-pulse" />
        <circle cx="40" cy="14" r="3.5" fill="#FACC15" className="animate-pulse" />
        <circle cx="54" cy="22" r="3" fill="#FB7185" className="animate-pulse" />
      </svg>
    </div>
  );
}

function BridalSeasonDecor() {
  return (
    <>
      {/* Silk & Zardosi Filigree Shimmer Border across top hero edge */}
      <div
        className="fixed inset-x-0 top-14 z-20 h-1.5 opacity-95 sm:top-16"
        style={{
          background:
            "linear-gradient(90deg, #9E1C24 0%, #FACC15 25%, #FDE047 50%, #FACC15 75%, #9E1C24 100%)",
        }}
      />
      {/* Corner Antique Gold Paisley Zardosi Motif */}
      <div className="fixed bottom-1 left-2 z-20 hidden opacity-75 xl:block">
        <svg viewBox="0 0 90 90" fill="none" className="h-20 w-20">
          <path
            d="M12 78 C12 42 40 24 60 28 C72 30 74 44 64 52 C54 60 44 52 48 42"
            stroke="#D97706"
            strokeWidth="2.4"
            strokeLinecap="round"
          />
          <circle cx="56" cy="39" r="3" fill="#9E1C24" />
          <circle cx="28" cy="54" r="2.2" fill="#FACC15" />
          <circle cx="40" cy="40" r="2.2" fill="#FACC15" />
        </svg>
      </div>
    </>
  );
}

function WomensDayDecor() {
  return (
    <div className="fixed bottom-1 left-2 z-20 hidden opacity-90 xl:left-4 xl:block">
      <svg viewBox="0 0 110 110" fill="none" className="h-24 w-24 sm:h-28 sm:w-28">
        {/* Wooden Aari Hoop */}
        <circle cx="55" cy="55" r="38" stroke="#92400E" strokeWidth="5.5" />
        <circle cx="55" cy="55" r="35" fill="#FFFBEB" opacity="0.65" />
        <rect x="49" y="10" width="12" height="7" rx="2" fill="#D97706" />
        {/* Blooming Hibiscus Embroidery inside Hoop */}
        {[0, 72, 144, 216, 288].map((deg) => (
          <ellipse
            key={deg}
            cx="55"
            cy="40"
            rx="9"
            ry="15"
            fill="#F43F5E"
            opacity="0.88"
            transform={`rotate(${deg} 55 55)`}
          />
        ))}
        <circle cx="55" cy="55" r="6" fill="#FACC15" />
      </svg>
    </div>
  );
}
