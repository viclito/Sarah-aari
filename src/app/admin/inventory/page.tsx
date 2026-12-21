import { renderAdminPage } from "@/lib/adminPage";

export const dynamic = "force-dynamic";

export default async function AdminInventoryPage() {
  return renderAdminPage("inventory");
}
