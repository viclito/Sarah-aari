import { getSessionUser } from "@/lib/auth";
import { Navbar } from "@/components/Navbar";
import { AccountClient } from "@/components/AccountClient";

export const dynamic = "force-dynamic";

export default async function AccountPage() {
  const user = await getSessionUser();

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
      <AccountClient
        initialUser={
          user
            ? {
                id: user.id,
                email: user.email,
                fullName: user.fullName,
                phone: user.phone,
                shippingAddress: user.shippingAddress,
                pincode: user.pincode,
                role: user.role,
                emailVerified: user.emailVerified,
              }
            : null
        }
      />
    </div>
  );
}
