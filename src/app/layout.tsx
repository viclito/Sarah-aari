import type { Metadata } from "next";
import { getSiteUrl } from "@/lib/seo";
import { getStudioVisualSettings } from "@/lib/theme";
import { ChristmasScene } from "@/components/ChristmasScene";
import "./globals.css";

export const dynamic = "force-dynamic";

const siteUrl = getSiteUrl();

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "Demo Aari Studio — Bridal Aari Classes, Studio & Kit Store",
    template: "%s | Demo Aari Studio",
  },
  description:
    "Demo digital studio for Bridal maggam & zardosi portfolio, online & in-studio Aari embroidery classes, courier-ready Aari kits, and student batch progress.",
  keywords: [
    "Demo Aari Studio",
    "Aari embroidery classes",
    "online Aari embroidery course",
    "bridal maggam work training",
    "zardosi and cutwork blouse design",
    "Aari embroidery starter kit",
  ],
  authors: [{ name: "Demo Instructor" }],
  creator: "Demo Aari Studio",
  publisher: "Demo Aari Studio",
  alternates: {
    canonical: "/",
  },
  openGraph: {
    type: "website",
    locale: "en_IN",
    url: siteUrl,
    siteName: "Demo Aari Studio",
    title: "Demo Aari Studio — Bridal Aari Academy & Material Store",
    description:
      "Master 40+ traditional and bridal Aari stitches in-studio or live online. Shop courier-ready Aari frames, needles, silk threads & zardosi kits.",
    images: [
      {
        url: "/images/hero-bridal-aari.jpg",
        width: 1200,
        height: 900,
        alt: "Demo Aari Studio bridal maggam embroidery frame",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Demo Aari Studio — Bridal Aari Classes & Material Store",
    description:
      "Structured Aari embroidery classes in-studio & online live, plus Pan-India courier kits.",
    images: ["/images/hero-bridal-aari.jpg"],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-image-preview": "large",
      "max-snippet": -1,
      "max-video-preview": -1,
    },
  },
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const settings = await getStudioVisualSettings();

  return (
    <html lang="en" data-theme={settings.effectiveTheme} suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&display=swap"
          rel="stylesheet"
        />
      </head>
      <body suppressHydrationWarning className="min-h-screen bg-white text-ink-primary">
        {children}
        <ChristmasScene
          initialFestival={settings.activeFestival}
          initialMode={settings.festivalMode}
          initialAnniversaryDate={settings.anniversaryDate}
        />
      </body>
    </html>
  );
}
