import Link from "next/link";

interface BrandMarkProps {
  className?: string;
}

/**
 * Minimalist geometric mark inspired by Apple's negative-space silhouette,
 * Samsung's tilted orbit (Aari embroidery hoop), and Amazon's upward smile (silk thread).
 */
export function BrandMark({ className = "h-8 w-8" }: BrandMarkProps) {
  return (
    <svg
      viewBox="0 0 40 40"
      fill="none"
      aria-hidden="true"
      className={`shrink-0 ${className}`}
    >
      <path
        d="M 34.57 15.90 A 15.5 12 0 1 1 22.69 8.18"
        transform="rotate(-18 20 20)"
        stroke="#0F5C4D"
        strokeWidth="3"
        strokeLinecap="round"
      />
      <path
        d="M 14 23.5 L 22.5 8 L 27.5 19"
        stroke="#11221E"
        strokeWidth="3.1"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M 11.5 22.5 Q 20.5 30.5 29.8 20.5"
        stroke="#0F5C4D"
        strokeWidth="2.9"
        strokeLinecap="round"
      />
      <circle cx="30.8" cy="19.8" r="2.2" fill="#11221E" />
    </svg>
  );
}

interface BrandLogoProps {
  href?: string;
  compactOnMobile?: boolean;
  short?: boolean;
  size?: "sm" | "md";
}

export function BrandLogo({
  href = "/",
  compactOnMobile = false,
  short = false,
  size = "md",
}: BrandLogoProps) {
  const markSize = size === "sm" ? "h-7 w-7" : "h-7 w-7 sm:h-8 sm:w-8";
  const textSize = size === "sm" ? "text-base" : "text-base sm:text-lg";

  const content = (
    <span className="inline-flex shrink-0 items-center gap-1.5 sm:gap-2">
      <BrandMark className={markSize} />
      <span
        className={`font-display ${textSize} font-bold tracking-[-0.02em] [word-spacing:0.02em] whitespace-nowrap text-[#11221E] uppercase`}
      >
        {short ? (
          "SARAH ANN"
        ) : compactOnMobile ? (
          <>
            SARAH ANN<span className="hidden sm:inline"> AARI</span>
          </>
        ) : (
          "SARAH ANN AARI"
        )}
      </span>
    </span>
  );

  if (!href) return content;

  return (
    <Link href={href} className="inline-flex shrink-0 items-center">
      {content}
    </Link>
  );
}
