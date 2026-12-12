import type { Metadata } from "next";
import { getSessionUser } from "@/lib/auth";
import { getStudioTheme } from "@/lib/theme";
import { PortalClient } from "@/components/PortalClient";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Student Portal",
  robots: {
    index: false,
    follow: false,
  },
};

export default async function PortalPage({
  searchParams,
}: {
  searchParams: Promise<{ authError?: string }>;
}) {
  const [user, theme, params] = await Promise.all([
    getSessionUser(),
    getStudioTheme(),
    searchParams,
  ]);

  return (
    <PortalClient
      theme={theme}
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
      authError={params.authError}
    />
  );
}
