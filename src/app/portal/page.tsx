import { renderPortalPage } from "@/lib/portalPage";

export const dynamic = "force-dynamic";

export default async function PortalPage({
  searchParams,
}: {
  searchParams: Promise<{ authError?: string }>;
}) {
  const params = await searchParams;
  return renderPortalPage("overview", params.authError);
}
