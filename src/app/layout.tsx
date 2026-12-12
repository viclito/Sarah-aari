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
    default: "Sarah Ann Aari Designer — Bridal Aari Classes, Chennai Studio & Kit Store",
    template: "%s | Sarah Ann Aari Designer",
  },
  description:
    "Official digital studio of Sarah Ann Aari Designer & Tailoring Institute (Kodungaiyur, Chennai). Learn bridal maggam & zardosi embroidery online or in-studio with Dyana Benjamin, shop courier-ready Aari kits across India, and track batch progress.",
  keywords: [
    "Sarah Ann Aari Designer",
    "Aari embroidery classes Chennai",
    "Aari classes Kodungaiyur",
    "online Aari embroidery course India",
    "bridal maggam work training",
    "zardosi and cutwork blouse design",
    "Aari embroidery starter kit India",
    "Dyana Benjamin Aari institute",
  ],
  authors: [{ name: "Dyana Benjamin" }],
  creator: "Sarah Ann Aari Designer",
  publisher: "Sarah Ann Aari Designer & Tailoring Institute",
  alternates: {
    canonical: "/",
  },
  openGraph: {
    type: "website",
    locale: "en_IN",
    url: siteUrl,
    siteName: "Sarah Ann Aari Designer",
    title: "Sarah Ann Aari Designer — Bridal Aari Studio, Academy & Material Store",
    description:
      "Master 40+ traditional and bridal Aari stitches in Chennai or live online. Shop courier-ready Aari frames, needles, silk threads & zardosi kits Pan-India.",
    images: [
      {
        url: "/images/hero-bridal-aari.jpg",
        width: 1200,
        height: 900,
        alt: "Sarah Ann Aari Designer bridal maggam embroidery frame",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Sarah Ann Aari Designer — Bridal Aari Classes & Material Store",
    description:
      "Structured Aari embroidery classes in Kodungaiyur, Chennai & online live, plus Pan-India courier kits.",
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
