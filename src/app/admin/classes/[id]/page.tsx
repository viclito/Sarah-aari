import { notFound } from "next/navigation";
import { renderAdminPage } from "@/lib/adminPage";

export const dynamic = "force-dynamic";

export default async function AdminClassDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const courseId = Number(id);
  if (!Number.isInteger(courseId) || courseId <= 0) {
    notFound();
  }
  return renderAdminPage("classDetail", courseId);
}
