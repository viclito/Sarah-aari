"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  LogOut,
  MailCheck,
  MessageCircle,
  Package,
  RefreshCw,
  ShoppingBag,
  Truck,
} from "lucide-react";
import type { Order, OrderItem } from "@/db/schema";
import { buildWhatsAppUrl, STUDIO_WHATSAPP } from "@/lib/whatsapp";

interface CustomerOrder extends Order {
  items: OrderItem[];
}

interface CustomerProfile {
  id: number;
  email: string;
  fullName: string;
  phone?: string | null;
  shippingAddress?: string | null;
  pincode?: string | null;
  role: string;
  emailVerified?: boolean;
}

export function AccountClient({
  initialUser,
}: {
  initialUser: CustomerProfile | null;
}) {
  const [user, setUser] = useState<CustomerProfile | null>(initialUser);
  const [orders, setOrders] = useState<CustomerOrder[]>([]);
  const [loading, setLoading] = useState(Boolean(initialUser));
  const [authTab, setAuthTab] = useState<"login" | "signup">("login");
  const [otpSentEmail, setOtpSentEmail] = useState<string | null>(null);

  // Form fields
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [otp, setOtp] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const loadAccountOrders = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/account/orders");
      if (res.status === 401) {
        setUser(null);
        setOrders([]);
        return;
      }
      const json = await res.json().catch(() => ({}));
      if (res.ok && json.user) {
        setUser(json.user);
        setOrders(json.orders ?? []);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (initialUser) {
      void loadAccountOrders();
    }
  }, [initialUser, loadAccountOrders]);

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setSubmitting(true);
    try {
      const res = await fetch("/api/auth/customer/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(json.error || "Sign-in failed.");
        return;
      }
      await loadAccountOrders();
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSendOtp(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setSubmitting(true);
    try {
      const res = await fetch("/api/auth/customer/send-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fullName, email, phone, password }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(json.error || "Could not send OTP email.");
        return;
      }
      setOtpSentEmail(json.email || email.trim().toLowerCase());
      setNotice(`6-digit verification code sent to ${json.email || email}. Check your inbox.`);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleVerifyOtp(e: React.FormEvent) {
    e.preventDefault();
    if (!otpSentEmail) return;
    setError(null);
    setNotice(null);
    setSubmitting(true);
    try {
      const res = await fetch("/api/auth/customer/verify-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: otpSentEmail, otp }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(json.error || "Invalid verification code.");
        return;
      }
      setOtpSentEmail(null);
      await loadAccountOrders();
    } finally {
      setSubmitting(false);
    }
  }

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    setUser(null);
    setOrders([]);
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-md px-3 py-8 sm:px-6 sm:py-14">
        <div className="overflow-hidden rounded-none border-y border-ink-primary/10 bg-white sm:rounded-2xl sm:border sm:shadow-sm">
          <div className="border-b border-ink-primary/10 bg-brand-wash-soft px-5 py-5">
            <p className="text-[11px] font-bold tracking-wider text-brand-text uppercase">
              Demo Aari Store · Buyer Account
            </p>
            <h1 className="font-display mt-1 text-2xl font-bold text-ink-primary">
              Shopper Sign In &amp; Orders
            </h1>
            <p className="mt-1 text-xs text-ink-muted">
              Open to everyone — view your Aari kit purchases and courier tracking. Joining a class?{" "}
              <Link href="/portal" className="font-semibold text-brand-text underline">
                Open Student Portal
              </Link>
              .
            </p>
          </div>

          <div className="space-y-4 p-5 sm:p-6">
            <a
              href="/api/auth/google?intent=shop"
              className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl border border-ink-primary/15 bg-white text-xs font-semibold text-ink-primary transition hover:bg-brand-wash-soft"
            >
              Continue with Google
            </a>

            <div className="flex items-center gap-2 text-[11px] text-ink-muted">
              <span className="h-px flex-1 bg-ink-primary/10" />
              <span>or use verified email</span>
              <span className="h-px flex-1 bg-ink-primary/10" />
            </div>

            <div className="grid grid-cols-2 gap-1 rounded-lg bg-brand-canvas/70 p-0.5">
              <button
                type="button"
                onClick={() => {
                  setAuthTab("login");
                  setError(null);
                }}
                className={`h-8 rounded-md text-xs font-semibold transition ${
                  authTab === "login"
                    ? "bg-white text-ink-primary shadow-2xs"
                    : "text-ink-muted"
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => {
                  setAuthTab("signup");
                  setError(null);
                }}
                className={`h-8 rounded-md text-xs font-semibold transition ${
                  authTab === "signup"
                    ? "bg-white text-ink-primary shadow-2xs"
                    : "text-ink-muted"
                }`}
              >
                Create Account (OTP)
              </button>
            </div>

            {error && (
              <p className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-700">
                {error}
              </p>
            )}
            {notice && (
              <p className="rounded-xl border border-brand-primary/20 bg-brand-wash px-3 py-2 text-xs font-semibold text-brand-deep">
                {notice}
              </p>
            )}

            {authTab === "login" ? (
              <form onSubmit={handleLogin} className="space-y-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-ink-primary">
                    Email *
                  </label>
                  <input
                    required
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="h-10 w-full rounded-xl border border-ink-primary/15 px-3 text-xs outline-none focus:border-brand-primary"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-ink-primary">
                    Password *
                  </label>
                  <input
                    required
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="h-10 w-full rounded-xl border border-ink-primary/15 px-3 text-xs outline-none focus:border-brand-primary"
                  />
                </div>
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex h-10 w-full items-center justify-center rounded-xl bg-brand-primary text-xs font-semibold text-brand-on-primary transition hover:bg-brand-hover disabled:opacity-60"
                >
                  {submitting ? "Signing In..." : "Sign In"}
                </button>
              </form>
            ) : otpSentEmail ? (
              <form onSubmit={handleVerifyOtp} className="space-y-3">
                <div className="rounded-xl bg-brand-canvas/60 px-3 py-2.5 text-xs text-ink-primary">
                  <p className="flex items-center gap-1.5 font-semibold">
                    <MailCheck className="h-4 w-4 text-brand-text" />
                    Code sent to {otpSentEmail}
                  </p>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-ink-primary">
                    6-Digit Email OTP *
                  </label>
                  <input
                    required
                    inputMode="numeric"
                    maxLength={6}
                    value={otp}
                    onChange={(e) => setOtp(e.target.value.replace(/\D/g, ""))}
                    placeholder="123456"
                    className="tabular-nums h-11 w-full rounded-xl border border-ink-primary/15 text-center font-mono text-lg font-bold tracking-[0.4em] outline-none focus:border-brand-primary"
                  />
                </div>
                <button
                  type="submit"
                  disabled={submitting || otp.length !== 6}
                  className="inline-flex h-10 w-full items-center justify-center rounded-xl bg-brand-primary text-xs font-semibold text-brand-on-primary transition hover:bg-brand-hover disabled:opacity-60"
                >
                  {submitting ? "Verifying..." : "Verify & Create Account"}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setOtpSentEmail(null);
                    setOtp("");
                    setNotice(null);
                  }}
                  className="w-full text-center text-xs font-semibold text-ink-muted hover:text-ink-primary"
                >
                  Edit details or resend OTP
                </button>
              </form>
            ) : (
              <form onSubmit={handleSendOtp} className="space-y-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-ink-primary">
                    Full Name *
                  </label>
                  <input
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Your name"
                    className="h-10 w-full rounded-xl border border-ink-primary/15 px-3 text-xs outline-none focus:border-brand-primary"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-ink-primary">
                    Email * (OTP will be sent here)
                  </label>
                  <input
                    required
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="h-10 w-full rounded-xl border border-ink-primary/15 px-3 text-xs outline-none focus:border-brand-primary"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-ink-primary">
                    WhatsApp Phone *
                  </label>
                  <input
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="10-digit WhatsApp number"
                    className="tabular-nums h-10 w-full rounded-xl border border-ink-primary/15 px-3 text-xs outline-none focus:border-brand-primary"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-ink-primary">
                    Password * (min 6 chars)
                  </label>
                  <input
                    required
                    minLength={6}
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Create a password"
                    className="h-10 w-full rounded-xl border border-ink-primary/15 px-3 text-xs outline-none focus:border-brand-primary"
                  />
                </div>
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex h-10 w-full items-center justify-center rounded-xl bg-brand-primary text-xs font-semibold text-brand-on-primary transition hover:bg-brand-hover disabled:opacity-60"
                >
                  {submitting ? "Sending Code..." : "Send Email Verification OTP"}
                </button>
              </form>
            )}

            <div className="border-t border-ink-primary/10 pt-3 text-center">
              <Link
                href="/track"
                className="text-xs font-semibold text-brand-text hover:underline"
              >
                Placed a guest order? Track with Order ID →
              </Link>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl space-y-5 px-0 py-4 sm:px-6 sm:py-10">
      <div className="flex flex-wrap items-center justify-between gap-3 border-y border-ink-primary/10 bg-white px-4 py-5 sm:rounded-2xl sm:border sm:p-6">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-[11px] font-bold tracking-wider text-brand-text uppercase">
              Shopper Account
            </span>
            {user.emailVerified && (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                <CheckCircle2 className="h-3 w-3" />
                Verified Email
              </span>
            )}
          </div>
          <h1 className="font-display mt-1 text-2xl font-bold text-ink-primary">
            {user.fullName}
          </h1>
          <p className="text-xs text-ink-muted">
            {user.email}
            {user.phone ? ` · ${user.phone}` : ""}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void loadAccountOrders()}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-ink-primary/15 bg-white px-3 text-xs font-semibold text-ink-primary hover:bg-brand-wash"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </button>
          <Link
            href="/#materials"
            className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-brand-primary px-3.5 text-xs font-semibold text-brand-on-primary hover:bg-brand-hover"
          >
            <ShoppingBag className="h-3.5 w-3.5" />
            Shop Kits
          </Link>
          <button
            type="button"
            onClick={handleLogout}
            aria-label="Sign out"
            className="inline-flex h-9 items-center gap-1 rounded-xl border border-ink-primary/15 px-3 text-xs font-semibold text-ink-muted hover:text-ink-primary"
          >
            <LogOut className="h-3.5 w-3.5" />
            Sign Out
          </button>
        </div>
      </div>

      <div className="overflow-hidden rounded-none border-y border-ink-primary/10 bg-white sm:rounded-2xl sm:border">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-ink-primary/10 px-4 py-3.5 sm:px-6">
          <h2 className="flex items-center gap-2 text-sm font-bold text-ink-primary">
            <Package className="h-4 w-4 text-brand-text" />
            My Material Store Orders ({orders.length})
          </h2>
          <Link href="/track" className="text-xs font-semibold text-brand-text hover:underline">
            Track Guest Order by ID →
          </Link>
        </div>

        {loading ? (
          <div className="p-6 text-xs text-ink-muted">Loading your orders...</div>
        ) : orders.length === 0 ? (
          <div className="p-8 text-center">
            <p className="text-sm font-semibold text-ink-primary">No material orders yet</p>
            <p className="mt-1 text-xs text-ink-muted">
              Browse bridal needles, teakwood Aari frames, and zari thread kits in our store.
            </p>
            <Link
              href="/#materials"
              className="mt-4 inline-flex h-9 items-center rounded-xl bg-brand-primary px-4 text-xs font-semibold text-brand-on-primary"
            >
              Browse Store Kits
            </Link>
          </div>
        ) : (
          <div className="divide-y divide-ink-primary/10">
            {orders.map((ord) => (
              <div key={ord.id} className="space-y-3 px-4 py-4 sm:px-6">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="text-xs font-bold text-brand-text uppercase tabular-nums">
                      {ord.orderCode}
                    </p>
                    <p className="mt-0.5 text-sm font-bold text-ink-primary tabular-nums">
                      ₹{ord.totalInr.toLocaleString("en-IN")}{" "}
                      <span className="text-xs font-normal text-ink-muted">
                        · Pincode {ord.pincode}
                      </span>
                    </p>
                    <p className="mt-0.5 text-xs text-ink-muted">
                      {ord.items.map((it) => `${it.materialName} ×${it.quantity}`).join(", ")}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="inline-flex items-center gap-1 rounded-full bg-brand-wash px-3 py-1 text-xs font-semibold text-brand-deep uppercase">
                      <Truck className="h-3.5 w-3.5" />
                      {ord.courierStatus}
                    </span>
                    <Link
                      href={`/track?code=${encodeURIComponent(ord.orderCode)}`}
                      className="inline-flex h-8 items-center rounded-lg border border-ink-primary/15 px-3 text-xs font-semibold text-ink-primary hover:bg-brand-wash"
                    >
                      Track
                    </Link>
                  </div>
                </div>

                {ord.trackingNumber && (
                  <p className="rounded-lg bg-brand-wash-soft px-3 py-2 text-xs text-ink-primary">
                    <strong>{ord.courierPartner || "Courier"} Tracking:</strong>{" "}
                    <span className="font-mono font-bold">{ord.trackingNumber}</span>
                  </p>
                )}

                <a
                  href={buildWhatsAppUrl(
                    STUDIO_WHATSAPP.materials,
                    `Hello, checking my Demo Aari order ${ord.orderCode}.`
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-brand-text hover:underline"
                >
                  <MessageCircle className="h-3 w-3" />
                  WhatsApp Support
                </a>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
