import { renderAdminPage } from "@/lib/adminPage";

export const dynamic = "force-dynamic";

export default async function AdminRegistrationsPage() {
  return renderAdminPage("enrollments");
}
