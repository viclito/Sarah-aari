import { renderPortalPage } from "@/lib/portalPage";

export const dynamic = "force-dynamic";

export default async function PortalAttendancePage() {
  return renderPortalPage("attendance");
}
