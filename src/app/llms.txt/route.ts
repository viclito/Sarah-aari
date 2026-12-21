import { NextResponse } from "next/server";
import { getPublicCatalog } from "@/lib/catalog";
import { getSiteUrl, STUDIO_FAQS } from "@/lib/seo";
import { STUDIO_WHATSAPP } from "@/lib/whatsapp";

export const dynamic = "force-dynamic";

export async function GET() {
  const baseUrl = getSiteUrl();
  const catalog = await getPublicCatalog().catch(() => ({
    courses: [],
    materials: [],
    portfolio: [],
    portfolioCategories: [],
    materialCategories: [],
    slots: [],
  }));

  const activeCourses = catalog.courses.filter((c) => c.isActive);
  const lines: string[] = [
    "# Demo Aari Studio & Tailoring Institute",
    "",
    "> Bridal Aari embroidery studio, structured online and studio academy, and Pan-India courier material store led by Demo Instructor in Demo City.",
    "",
    "## Quick Facts",
    `- Website: ${baseUrl}`,
    "- Location: Demo City, India",
    "- Lead Instructor & Founder: Demo Instructor",
    `- Classes & Admissions WhatsApp: ${STUDIO_WHATSAPP.classesDisplay}`,
    `- Material Store WhatsApp: ${STUDIO_WHATSAPP.materialsDisplay}`,
    "- Instagram: https://www.instagram.com/demo_aari_studio/",
    "- YouTube: https://www.youtube.com/@demo_aari_studio",
    "- Learning Modes: Demo Studio, Online Live, Hybrid",
    "- Material Shipping: Pan-India courier (free shipping above Rs. 1,999)",
    "",
    "## Key Pages",
    `- [Public Storefront, Portfolio, Classes & Material Kits](${baseUrl}/): Bridal showcase, live course fees, booking modal, and courier kit catalog.`,
    `- [Full Structured Studio Knowledge](${baseUrl}/llms-full.txt): Complete syllabus modules, batch timings, inventory details, and studio FAQs.`,
    "",
    "## Course Tracks",
    ...activeCourses.map(
      (c) =>
        `- **${c.title}** (${c.level}, ${c.mode}, ${c.durationWeeks} weeks, Rs. ${c.feeInr.toLocaleString("en-IN")}): ${c.summary}`
    ),
    "",
    "## Batch Slots",
    ...catalog.slots
      .filter((s) => s.isActive)
      .map((s) => `- **${s.label}**: ${s.timeRange} (${s.dayGroup})`),
    "",
    "## Common Questions",
    ...STUDIO_FAQS.map((f) => `- **${f.question}** ${f.answer}`),
  ];

  return new NextResponse(lines.join("\n"), {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=300",
    },
  });
}
