import { renderPortalPage } from "@/lib/portalPage";

export const dynamic = "force-dynamic";

export default async function PortalOrdersPage() {
  return renderPortalPage("orders");
}
