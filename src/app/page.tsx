import { getSessionUser } from "@/lib/auth";
import { getPublicCatalog } from "@/lib/catalog";
import { buildStudioJsonLdGraph } from "@/lib/seo";
import { StorefrontClient } from "@/components/StorefrontClient";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [user, catalog] = await Promise.all([
    getSessionUser(),
    getPublicCatalog().catch(() => ({
      courses: [],
      materials: [],
      portfolio: [],
      portfolioCategories: [],
      materialCategories: [],
      slots: [],
    })),
  ]);

  const jsonLd = buildStudioJsonLdGraph({
    courses: catalog.courses,
    materials: catalog.materials,
    portfolio: catalog.portfolio,
    slots: catalog.slots,
  });

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <StorefrontClient
        user={
          user
            ? {
                id: user.id,
                email: user.email,
                fullName: user.fullName,
                role: user.role,
                adminStatus: user.adminStatus,
                adminRoleName: user.adminRoleName,
                adminPermissions: user.adminPermissions,
              }
            : null
        }
        courses={catalog.courses}
        materials={catalog.materials}
        portfolio={catalog.portfolio}
        portfolioCategories={catalog.portfolioCategories}
        materialCategories={catalog.materialCategories}
        slots={catalog.slots}
      />
    </>
  );
}
