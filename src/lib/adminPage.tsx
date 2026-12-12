import { getSessionUser } from "@/lib/auth";
import { getStudioVisualSettings } from "@/lib/theme";
import { AdminClient, type AdminSection } from "@/components/AdminClient";

export async function renderAdminPage(
  section: AdminSection,
  courseId?: number,
  batchId?: number
) {
  const [user, visual] = await Promise.all([
    getSessionUser(),
    getStudioVisualSettings(),
  ]);
  const superAdminHint = process.env.SUPER_ADMIN_EMAIL || "studio super admin";

  return (
    <AdminClient
      section={section}
      courseId={courseId}
      batchId={batchId}
      initialTheme={visual.effectiveTheme}
      initialFestivalMode={visual.festivalMode}
      initialAnniversaryDate={visual.anniversaryDate}
      initialFestivalAutoTheme={visual.festivalAutoTheme}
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
      superAdminHint={superAdminHint}
    />
  );
}
