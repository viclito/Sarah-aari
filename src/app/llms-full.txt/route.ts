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

  const lines: string[] = [
    "# Sarah Ann Aari Designer — Complete Studio Reference",
    "",
    `Canonical URL: ${baseUrl}`,
    "Location: Kodungaiyur, Chennai, Tamil Nadu, India",
    "Founder & Lead Instructor: Dyana Benjamin",
    `Admissions & Free Trial Desk (WhatsApp): ${STUDIO_WHATSAPP.classesDisplay}`,
    `Material Kits & Courier Desk (WhatsApp): ${STUDIO_WHATSAPP.materialsDisplay}`,
    "Instagram: https://www.instagram.com/sarah_ann_aari_designer/",
    "YouTube: https://www.youtube.com/@sarah_ann_aari_designer",
    "",
    "---",
    "",
    "## 1. Course Tracks & Curriculum Modules",
    "",
  ];

  for (const course of catalog.courses.filter((c) => c.isActive)) {
    lines.push(`### ${course.title}`);
    lines.push(
      `- Level: ${course.level} | Mode: ${course.mode} | Duration: ${course.durationWeeks} weeks | Fee: Rs. ${course.feeInr.toLocaleString("en-IN")}`
    );
    lines.push(`- Summary: ${course.summary}`);
    if (course.highlights.length > 0) {
      lines.push(`- Highlights: ${course.highlights.join("; ")}`);
    }
    if (course.modules.length > 0) {
      lines.push("- Syllabus Modules:");
      for (const mod of course.modules) {
        lines.push(
          `  ${mod.moduleOrder}. ${mod.title} (${mod.stitchCount} stitches): ${mod.description}`
        );
      }
    }
    lines.push("");
  }

  lines.push("## 2. Weekly Batch Timings", "");
  for (const slot of catalog.slots.filter((s) => s.isActive)) {
    lines.push(`- ${slot.label} (${slot.dayGroup}): ${slot.timeRange}`);
  }
  lines.push("");

  lines.push("## 3. Aari Embroidery Material Store (Pan-India Courier)", "");
  lines.push("- Free shipping on orders above Rs. 1,999.");
  for (const item of catalog.materials) {
    lines.push(
      `- **${item.name}** (${item.category}) — Rs. ${item.priceInr.toLocaleString("en-IN")} | ${item.stockQty > 0 ? "In stock" : "Out of stock"} | ${item.courierWeightGrams}g: ${item.description}`
    );
  }
  lines.push("");

  lines.push("## 4. Bridal Portfolio Showcase", "");
  for (const piece of catalog.portfolio) {
    lines.push(
      `- **${piece.title}** (${piece.category}, ${piece.stitchHours} craft hours): ${piece.craftNotes}`
    );
  }
  lines.push("");

  lines.push("## 5. Frequently Asked Questions", "");
  for (const faq of STUDIO_FAQS) {
    lines.push(`### ${faq.question}`);
    lines.push(faq.answer);
    lines.push("");
  }

  return new NextResponse(lines.join("\n"), {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=300",
    },
  });
}
