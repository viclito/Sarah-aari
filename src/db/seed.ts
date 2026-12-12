import { eq } from "drizzle-orm";
import { getDb } from "./index";
import {
  courses,
  curriculumModules,
  materials,
  portfolioItems,
  studioBatches,
  studioCategories,
  studioSlots,
} from "./schema";

export async function seedDatabase() {
  const db = getDb();

  const courseSeed = [
    {
      slug: "basic-aari-embroidery",
      title: "Basic to Intermediate Aari Embroidery",
      level: "Basic",
      mode: "Hybrid",
      durationWeeks: 6,
      feeInr: 4500,
      summary:
        "Master foundational chain stitches, frame tensioning, mirror work, and clean motif transfers from scratch.",
      highlights: [
        "24 foundational Aari & silk-thread stitches",
        "18-inch frame tensioning & needle posture mastery",
        "Weekly live feedback from Dyana Benjamin",
        "Certificate on completion of sample frame",
      ],
      modules: [
        {
          moduleOrder: 1,
          title: "Frame Tensioning & Chain Stitch Mastery",
          stitchCount: 6,
          description:
            "Cloth mounting, needle grip ergonomics, straight chain, zig-zag, and double chain control.",
          youtubeTutorialUrl: "https://www.youtube.com/@sarah_ann_aari_designer",
        },
        {
          moduleOrder: 2,
          title: "Buttonhole, Load & Satin Fillings",
          stitchCount: 8,
          description:
            "Elevated padded load stitches, peacock feather shading, and crisp leaf edges.",
          youtubeTutorialUrl: "https://www.youtube.com/@sarah_ann_aari_designer",
        },
        {
          moduleOrder: 3,
          title: "Sugar Beads, Sequins & Chamki Locking",
          stitchCount: 6,
          description:
            "Single-bead locking, scalloped pearl borders, and zero-snag back knots.",
          youtubeTutorialUrl: "https://www.youtube.com/@sarah_ann_aari_designer",
        },
        {
          moduleOrder: 4,
          title: "Shisha Mirror Work & Motif Transfer",
          stitchCount: 4,
          description:
            "Tracing paper transfer, ring-knot mirror encasing, and final sample frame review.",
          youtubeTutorialUrl: "https://www.youtube.com/@sarah_ann_aari_designer",
        },
      ],
    },
    {
      slug: "bridal-advanced-maggam",
      title: "Bridal Advanced Maggam & Zardosi",
      level: "Bridal Advanced",
      mode: "Hybrid",
      durationWeeks: 8,
      feeInr: 8500,
      summary:
        "Design heirloom-grade bridal blouses featuring 3D zardosi, cutwork, kasu coins, and high-value client costing.",
      highlights: [
        "18 advanced bridal zardosi, dabka & cutwork techniques",
        "Full bridal sleeve & back-neck layout planning",
        "Pricing, material sourcing & boutique client workflow",
        "Portfolio photography review & studio certification",
      ],
      modules: [
        {
          moduleOrder: 1,
          title: "3D Zardosi, Dabka & Nakshi Embossing",
          stitchCount: 6,
          description:
            "Spring wire cutting, padded floral relief, and bullion rose clusters.",
          youtubeTutorialUrl: "https://www.youtube.com/@sarah_ann_aari_designer",
        },
        {
          moduleOrder: 2,
          title: "Cutwork, Net Patch & French Knots",
          stitchCount: 5,
          description:
            "Precision organza & net cutwork sealing with French knot and stone borders.",
          youtubeTutorialUrl: "https://www.youtube.com/@sarah_ann_aari_designer",
        },
        {
          moduleOrder: 3,
          title: "Bridal Back-Neck & Elbow Sleeve Mapping",
          stitchCount: 4,
          description:
            "Symmetrical temple, doli, and paisley composition scaled to client measurements.",
          youtubeTutorialUrl: "https://www.youtube.com/@sarah_ann_aari_designer",
        },
        {
          moduleOrder: 4,
          title: "Boutique Costing & Final Bridal Project",
          stitchCount: 3,
          description:
            "Stitch-hour estimation, zari procurement, and full bridal blouse grading.",
          youtubeTutorialUrl: "https://www.youtube.com/@sarah_ann_aari_designer",
        },
      ],
    },
    {
      slug: "blouse-kurti-drafting",
      title: "Bridal Blouse & Kurti Drafting",
      level: "Blouse & Kurti Drafting",
      mode: "Online",
      durationWeeks: 4,
      feeInr: 3500,
      summary:
        "Bridge embroidery and tailoring with exact armhole marking, princess-cut drafting, and zero-pucker finishing.",
      highlights: [
        "Tailor-accurate Aari frame neck & sleeve marking",
        "Princess cut, Katori & boat-neck pattern drafting",
        "Kurti yoke & scalloped hem alignment",
        "Lifetime downloadable measurement charts",
      ],
      modules: [
        {
          moduleOrder: 1,
          title: "Aari Frame Neck & Armhole Marking",
          stitchCount: 4,
          description:
            "Marking seam allowances before embroidery so tailors never cut into beads.",
          youtubeTutorialUrl: "https://www.youtube.com/@sarah_ann_aari_designer",
        },
        {
          moduleOrder: 2,
          title: "Princess Cut & Boat-Neck Pattern Drafting",
          stitchCount: 4,
          description:
            "Body measurements, dart manipulation, and shoulder-drop balance.",
          youtubeTutorialUrl: "https://www.youtube.com/@sarah_ann_aari_designer",
        },
        {
          moduleOrder: 3,
          title: "Kurti Yoke & Finishing Standards",
          stitchCount: 4,
          description:
            "Lining attachment over heavy work, invisible piping, and pressing care.",
          youtubeTutorialUrl: "https://www.youtube.com/@sarah_ann_aari_designer",
        },
      ],
    },
  ];

  for (const item of courseSeed) {
    const existing = await db
      .select({ id: courses.id })
      .from(courses)
      .where(eq(courses.slug, item.slug))
      .limit(1);

    let courseId: number;
    if (existing.length > 0) {
      courseId = existing[0].id;
    } else {
      const [inserted] = await db
        .insert(courses)
        .values({
          slug: item.slug,
          title: item.title,
          level: item.level,
          mode: item.mode,
          durationWeeks: item.durationWeeks,
          feeInr: item.feeInr,
          summary: item.summary,
          highlights: item.highlights,
          isActive: true,
        })
        .returning({ id: courses.id });
      courseId = inserted.id;
    }

    const existingModules = await db
      .select({ id: curriculumModules.id })
      .from(curriculumModules)
      .where(eq(curriculumModules.courseId, courseId));

    if (existingModules.length === 0) {
      await db.insert(curriculumModules).values(
        item.modules.map((m) => ({
          courseId,
          moduleOrder: m.moduleOrder,
          title: m.title,
          stitchCount: m.stitchCount,
          description: m.description,
          youtubeTutorialUrl: m.youtubeTutorialUrl,
        }))
      );
    }
  }

  const materialSeed = [
    {
      slug: "bridal-aari-starter-kit",
      name: "Bridal Aari Complete Starter Kit",
      category: "Starter Kits",
      priceInr: 2450,
      compareAtInr: 2999,
      stockQty: 30,
      imageUrl: "/images/kit-starter.jpg",
      description:
        "Complete 28-piece student kit: 18-inch frame with adjustable iron stand, Tulip needles, 12 zari & silk threads, sugar beads, sequins, glue, and tracing kit.",
      courierWeightGrams: 1800,
      isFeatured: true,
    },
    {
      slug: "teakwood-18-inch-aari-stand",
      name: "Teakwood 18-Inch Aari Frame & Stand",
      category: "Stands & Frames",
      priceInr: 1650,
      compareAtInr: 1950,
      stockQty: 18,
      imageUrl: "/images/kit-frame.jpg",
      description:
        "Seasoned teakwood 18-inch embroidery hoop paired with foldable heavy-gauge powder-coated stand for wobble-free bridal work.",
      courierWeightGrams: 2200,
      isFeatured: true,
    },
    {
      slug: "zari-silk-thread-box-24",
      name: "Pure Kora Silk & Zari Thread Box (24 Shades)",
      category: "Zari & Threads",
      priceInr: 1180,
      compareAtInr: 1400,
      stockQty: 45,
      imageUrl: "/images/kit-threads.jpg",
      description:
        "Curated South Indian bridal palette in high-sheen silk thread and non-tarnish antique gold & copper zari spools.",
      courierWeightGrams: 650,
      isFeatured: true,
    },
    {
      slug: "japanese-tulip-aari-needle-trio",
      name: "Japanese Tulip Aari Needle Trio (#14, #23, #24)",
      category: "Needles & Tools",
      priceInr: 540,
      compareAtInr: 650,
      stockQty: 60,
      imageUrl: "/images/kit-needles.jpg",
      description:
        "Original Tulip needles for silk thread, sugar bead loading, and fine zardosi work with smooth ergonomic grip.",
      courierWeightGrams: 120,
      isFeatured: false,
    },
    {
      slug: "antique-zardosi-bead-bridal-pack",
      name: "Antique Zardosi, Dabka & Cut-Bead Bridal Pack",
      category: "Beads & Zardosi",
      priceInr: 1490,
      compareAtInr: 1750,
      stockQty: 22,
      imageUrl: "/images/kit-zardosi.jpg",
      description:
        "Studio-graded antique gold dabka, French wire, #2 cut beads, champagne pearls, and kundan stones sufficient for two full bridal blouses.",
      courierWeightGrams: 750,
      isFeatured: false,
    },
    {
      slug: "aari-tracing-carbon-kit",
      name: "Aari Tracing Paper, Carbon & Washable Chalk Kit",
      category: "Needles & Tools",
      priceInr: 420,
      compareAtInr: 520,
      stockQty: 50,
      imageUrl: "/images/kit-tracing.jpg",
      description:
        "Includes 10 bridal motif tracing sheets, yellow & white fabric carbon, tracing wheel, and precision fabric marker.",
      courierWeightGrams: 300,
      isFeatured: false,
    },
  ];

  for (const mat of materialSeed) {
    await db
      .insert(materials)
      .values(mat)
      .onConflictDoUpdate({
        target: materials.slug,
        set: { imageUrl: mat.imageUrl },
      });
  }

  const portfolioSeed = [
    {
      title: "Peacock Emerald Bridal Maggam Blouse",
      category: "Bridal Maggam",
      imageUrl: "/images/portfolio-peacock.jpg",
      stitchHours: 64,
      craftNotes:
        "Hand-embroidered peacock plumage in antique zari, emerald silk shading, and 3D kundan stone framing.",
      isFeatured: true,
    },
    {
      title: "Royal Kasu & Zardosi Temple Sleeve",
      category: "Zardosi & Cutwork",
      imageUrl: "/images/portfolio-zardosi.jpg",
      stitchHours: 52,
      craftNotes:
        "Sculpted temple arch borders with matte gold dabka, Lakshmi kasu coins, and pearl drop edging.",
      isFeatured: true,
    },
    {
      title: "Ivory Lotus Organza Cutwork Back-Neck",
      category: "Zardosi & Cutwork",
      imageUrl: "/images/portfolio-cutwork.jpg",
      stitchHours: 48,
      craftNotes:
        "Delicate scalloped organza cutwork sealed in fine chain stitch with French knot floral centres.",
      isFeatured: true,
    },
    {
      title: "Kanjeevaram Maroon Silk Thread Paisley",
      category: "Silk Thread",
      imageUrl: "/images/portfolio-silk.jpg",
      stitchHours: 36,
      craftNotes:
        "Double-shaded lotus pink and antique gold silk thread paisley motifs tailored for Muhurtham drapes.",
      isFeatured: false,
    },
    {
      title: "Student Showcase: Bridal Doli & Barat Border",
      category: "Student Showcase",
      imageUrl: "/images/portfolio-student-doli.jpg",
      stitchHours: 42,
      craftNotes:
        "Completed during Week 7 of Bridal Advanced Batch — finely proportioned doli figures with bead lattice.",
      isFeatured: false,
    },
    {
      title: "Student Showcase: Floral Jaal Practice Frame",
      category: "Student Showcase",
      imageUrl: "/images/portfolio-student-jaal.jpg",
      stitchHours: 18,
      craftNotes:
        "First-month Basic Batch student submission showcasing even chain tension and bead border work.",
      isFeatured: false,
    },
  ];

  for (const item of portfolioSeed) {
    const existing = await db
      .select({ id: portfolioItems.id })
      .from(portfolioItems)
      .where(eq(portfolioItems.title, item.title))
      .limit(1);

    if (existing[0]) {
      await db
        .update(portfolioItems)
        .set({ imageUrl: item.imageUrl })
        .where(eq(portfolioItems.id, existing[0].id));
    } else {
      await db.insert(portfolioItems).values(item);
    }
  }

  const categorySeed: Array<{
    scope: "portfolio" | "material";
    name: string;
    sortOrder: number;
  }> = [
    { scope: "portfolio", name: "Bridal Maggam", sortOrder: 1 },
    { scope: "portfolio", name: "Zardosi & Cutwork", sortOrder: 2 },
    { scope: "portfolio", name: "Silk Thread", sortOrder: 3 },
    { scope: "portfolio", name: "Student Showcase", sortOrder: 4 },
    { scope: "material", name: "Starter Kits", sortOrder: 1 },
    { scope: "material", name: "Stands & Frames", sortOrder: 2 },
    { scope: "material", name: "Zari & Threads", sortOrder: 3 },
    { scope: "material", name: "Needles & Tools", sortOrder: 4 },
    { scope: "material", name: "Beads & Zardosi", sortOrder: 5 },
  ];

  for (const cat of categorySeed) {
    await db
      .insert(studioCategories)
      .values(cat)
      .onConflictDoNothing();
  }

  const existingSlots = await db.select({ id: studioSlots.id }).from(studioSlots).limit(1);
  if (existingSlots.length === 0) {
    await db.insert(studioSlots).values([
      { label: "Morning", timeRange: "10:00 AM – 12:00 PM", dayGroup: "weekday", sortOrder: 1 },
      { label: "Afternoon", timeRange: "2:00 PM – 4:00 PM", dayGroup: "weekday", sortOrder: 2 },
      { label: "Evening", timeRange: "6:00 PM – 8:00 PM", dayGroup: "weekday", sortOrder: 3 },
      { label: "Weekend", timeRange: "Sat–Sun · 10:00 AM – 1:00 PM", dayGroup: "weekend", sortOrder: 4 },
    ]);
  }

  const existingBatches = await db.select({ id: studioBatches.id }).from(studioBatches).limit(1);
  if (existingBatches.length === 0) {
    const allCourses = await db.select({ id: courses.id, slug: courses.slug }).from(courses);
    const allSlots = await db.select({ id: studioSlots.id, label: studioSlots.label }).from(studioSlots);
    const basicCourseId = allCourses.find((c) => c.slug === "basic-aari-embroidery")?.id ?? allCourses[0]?.id ?? null;
    const bridalCourseId = allCourses.find((c) => c.slug === "bridal-advanced-maggam")?.id ?? allCourses[1]?.id ?? basicCourseId;
    const morningSlotId = allSlots.find((s) => s.label === "Morning")?.id ?? allSlots[0]?.id ?? null;
    const weekendSlotId = allSlots.find((s) => s.label === "Weekend")?.id ?? allSlots[allSlots.length - 1]?.id ?? null;

    await db.insert(studioBatches).values([
      {
        batchCode: "SAA-BAT-101",
        name: "Morning Basic Aari Batch",
        courseId: basicCourseId,
        slotId: morningSlotId,
        learningMode: "Chennai Studio",
        instructorName: "Dyana Benjamin",
        scheduledDays: ["Mon", "Tue", "Wed", "Thu", "Fri"],
        startDate: new Date().toISOString().slice(0, 10),
        maxCapacity: 15,
        status: "active",
      },
      {
        batchCode: "SAA-BAT-102",
        name: "Weekend Bridal Maggam Batch",
        courseId: bridalCourseId,
        slotId: weekendSlotId,
        learningMode: "Hybrid",
        instructorName: "Dyana Benjamin",
        scheduledDays: ["Sat", "Sun"],
        startDate: new Date().toISOString().slice(0, 10),
        maxCapacity: 12,
        status: "active",
      },
    ]);
  }
}

const isDirectExecution =
  typeof process !== "undefined" &&
  process.argv[1] &&
  process.argv[1].replace(/\\/g, "/").endsWith("src/db/seed.ts");

if (isDirectExecution) {
  seedDatabase()
    .then(() => {
      console.log("Seeded Sarah Ann Aari database successfully.");
      process.exit(0);
    })
    .catch((err) => {
      console.error("Failed to seed database:", err);
      process.exit(1);
    });
}
