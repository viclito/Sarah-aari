import { asc, desc, eq } from "drizzle-orm";
import { getDb } from "@/db";
import {
  courses,
  curriculumModules,
  materials,
  portfolioItems,
  studioCategories,
  studioSlots,
} from "@/db/schema";

export async function getPublicCatalog() {
  const db = getDb();

  const [courseRows, moduleRows, materialRows, portfolioRows, categoryRows, slotRows] =
    await Promise.all([
      db.select().from(courses).where(eq(courses.isActive, true)).orderBy(asc(courses.id)),
      db
        .select()
        .from(curriculumModules)
        .orderBy(asc(curriculumModules.courseId), asc(curriculumModules.moduleOrder)),
      db.select().from(materials).orderBy(desc(materials.isFeatured), asc(materials.id)),
      db
        .select()
        .from(portfolioItems)
        .orderBy(desc(portfolioItems.isFeatured), desc(portfolioItems.id)),
      db
        .select()
        .from(studioCategories)
        .orderBy(asc(studioCategories.sortOrder), asc(studioCategories.id)),
      db
        .select()
        .from(studioSlots)
        .where(eq(studioSlots.isActive, true))
        .orderBy(asc(studioSlots.sortOrder), asc(studioSlots.id)),
    ]);

  const modulesByCourse = new Map<number, typeof moduleRows>();
  for (const mod of moduleRows) {
    const existing = modulesByCourse.get(mod.courseId) ?? [];
    existing.push(mod);
    modulesByCourse.set(mod.courseId, existing);
  }

  return {
    courses: courseRows.map((course) => ({
      ...course,
      modules: modulesByCourse.get(course.id) ?? [],
    })),
    materials: materialRows,
    portfolio: portfolioRows,
    portfolioCategories: categoryRows
      .filter((c) => c.scope === "portfolio")
      .map((c) => c.name),
    materialCategories: categoryRows
      .filter((c) => c.scope === "material")
      .map((c) => c.name),
    slots: slotRows,
  };
}
