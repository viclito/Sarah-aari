import { getSessionUser } from "@/lib/auth";
import { Navbar } from "@/components/Navbar";
import { OrderTrackingClient } from "@/components/OrderTrackingClient";

export const dynamic = "force-dynamic";

export default async function TrackOrderPage({
  searchParams,
}: {
  searchParams: Promise<{ code?: string }>;
}) {
  const [user, resolvedParams] = await Promise.all([getSessionUser(), searchParams]);

  return (
    <div className="min-h-screen bg-brand-canvas text-ink-primary">
      <Navbar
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
      />
      <OrderTrackingClient
        initialCode={resolvedParams.code ?? ""}
        isSignedIn={Boolean(user)}
      />
    </div>
  );
}
