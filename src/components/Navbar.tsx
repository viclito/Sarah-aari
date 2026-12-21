"use client";

import { useState } from "react";
import Link from "next/link";
import { Menu, ShoppingBag, X } from "lucide-react";
import { BrandLogo } from "./BrandLogo";

export interface NavbarUser {
  id: number;
  email: string;
  fullName: string;
  role: "customer" | "student" | "admin" | "super_admin";
  adminStatus?: "none" | "pending" | "approved" | "rejected";
  adminRoleName?: string | null;
  adminPermissions?: string[];
}

export function isNavbarAdmin(user: NavbarUser | null): boolean {
  if (!user) return false;
  return user.role === "super_admin" || (user.role === "admin" && user.adminStatus === "approved");
}

interface NavbarProps {
  user: NavbarUser | null;
  cartCount?: number;
  onOpenCart?: () => void;
  onOpenTrial?: () => void;
}

export function Navbar({ user, cartCount = 0, onOpenCart, onOpenTrial }: NavbarProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const isAdmin = isNavbarAdmin(user);
  const isCustomer = Boolean(user && !isAdmin && user.role === "customer");
  const portalHref = isAdmin ? "/admin" : isCustomer ? "/account" : "/portal";
  const portalLabel = isAdmin ? "Admin" : isCustomer ? "My Orders" : "Portal";

  return (
    <header className="sticky top-0 z-30 border-b border-ink-primary/10 bg-white/95 backdrop-blur-md">
      <div className="mx-auto flex h-14 max-w-[1200px] items-center justify-between gap-1.5 px-2.5 sm:h-16 sm:gap-4 sm:px-6">
        <BrandLogo compactOnMobile />

        <nav className="hidden items-center gap-5 text-sm font-semibold text-ink-muted lg:flex xl:gap-6">
          <Link href="/#portfolio" className="whitespace-nowrap hover:text-ink-primary">
            Portfolio
          </Link>
          <Link href="/#classes" className="whitespace-nowrap hover:text-ink-primary">
            Classes
          </Link>
          <Link href="/#materials" className="whitespace-nowrap hover:text-ink-primary">
            Materials
          </Link>
          <Link href="/#tutorials" className="whitespace-nowrap hover:text-ink-primary">
            Tutorials
          </Link>
          <Link href="/track" className="whitespace-nowrap hover:text-ink-primary">
            Track Order
          </Link>
          <Link href={portalHref} className="whitespace-nowrap text-brand-text hover:text-ink-primary">
            {portalLabel}
          </Link>
        </nav>

        <div className="flex shrink-0 items-center gap-1 sm:gap-2">
          {onOpenCart && (
            <button
              type="button"
              onClick={onOpenCart}
              aria-label="Open material bag"
              className="inline-flex h-8 items-center gap-1 rounded-full border border-ink-primary/15 bg-white px-2 text-xs font-semibold text-ink-primary transition hover:bg-brand-wash-soft sm:h-9 sm:gap-2 sm:px-3.5"
            >
              <ShoppingBag className="h-3.5 w-3.5" />
              <span className="tabular-nums">{cartCount}</span>
            </button>
          )}

          {onOpenTrial ? (
            <button
              type="button"
              onClick={onOpenTrial}
              className="inline-flex h-8 items-center whitespace-nowrap rounded-full bg-brand-primary px-2.5 text-[11px] font-semibold text-brand-on-primary transition hover:bg-brand-hover sm:h-9 sm:px-5 sm:text-xs"
            >
              Book Free Trial
            </button>
          ) : (
            <Link
              href="/#classes"
              className="inline-flex h-8 items-center whitespace-nowrap rounded-full bg-brand-primary px-2.5 text-[11px] font-semibold text-brand-on-primary transition hover:bg-brand-hover sm:h-9 sm:px-5 sm:text-xs"
            >
              Book Free Trial
            </Link>
          )}

          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-label={mobileMenuOpen ? "Close navigation menu" : "Open navigation menu"}
            aria-expanded={mobileMenuOpen}
            className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-ink-primary/15 text-ink-primary sm:h-9 sm:w-9 lg:hidden"
          >
            {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {mobileMenuOpen && (
        <nav
          aria-label="Mobile navigation"
          className="border-t border-ink-primary/10 bg-white px-4 py-3 lg:hidden"
        >
          <div className="grid grid-cols-2 gap-2 text-xs font-semibold text-ink-primary">
            <Link
              href="/#portfolio"
              onClick={() => setMobileMenuOpen(false)}
              className="rounded-xl bg-brand-wash-soft px-3.5 py-2.5"
            >
              Portfolio
            </Link>
            <Link
              href="/#classes"
              onClick={() => setMobileMenuOpen(false)}
              className="rounded-xl bg-brand-wash-soft px-3.5 py-2.5"
            >
              Classes
            </Link>
            <Link
              href="/#materials"
              onClick={() => setMobileMenuOpen(false)}
              className="rounded-xl bg-brand-wash-soft px-3.5 py-2.5"
            >
              Materials
            </Link>
            <Link
              href="/#tutorials"
              onClick={() => setMobileMenuOpen(false)}
              className="rounded-xl bg-brand-wash-soft px-3.5 py-2.5"
            >
              Tutorials
            </Link>
            <Link
              href="/track"
              onClick={() => setMobileMenuOpen(false)}
              className="rounded-xl bg-brand-wash-soft px-3.5 py-2.5"
            >
              Track Order
            </Link>
            <Link
              href="/account"
              onClick={() => setMobileMenuOpen(false)}
              className="rounded-xl bg-brand-wash-soft px-3.5 py-2.5"
            >
              Buyer Account
            </Link>
            <Link
              href={portalHref}
              onClick={() => setMobileMenuOpen(false)}
              className="col-span-2 rounded-xl bg-brand-wash px-3.5 py-2.5 text-center text-brand-text"
            >
              Open {portalLabel}
            </Link>
          </div>
        </nav>
      )}
    </header>
  );
}
