import { renderAdminPage } from "@/lib/adminPage";

export const dynamic = "force-dynamic";

export default async function AdminBatchDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const batchId = Number(id);
  return renderAdminPage("batchDetail", undefined, Number.isInteger(batchId) ? batchId : undefined);
}
