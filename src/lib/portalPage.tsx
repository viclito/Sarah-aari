import { getSessionUser } from "@/lib/auth";
import { getStudioTheme } from "@/lib/theme";
import { PortalClient, type PortalSection } from "@/components/PortalClient";

export async function renderPortalPage(section: PortalSection, authError?: string) {
  const [user, theme] = await Promise.all([getSessionUser(), getStudioTheme()]);

  return (
    <PortalClient
      theme={theme}
      section={section}
      initialUser={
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
      authError={authError}
    />
  );
}
