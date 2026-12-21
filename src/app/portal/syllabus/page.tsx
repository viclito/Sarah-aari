import { renderPortalPage } from "@/lib/portalPage";

export const dynamic = "force-dynamic";

export default async function PortalSyllabusPage() {
  return renderPortalPage("syllabus");
}
