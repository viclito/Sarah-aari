"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { CheckCircle2, Copy, MessageCircle, Package, Search, Truck } from "lucide-react";
import { buildWhatsAppUrl, STUDIO_WHATSAPP } from "@/lib/whatsapp";

interface TrackedOrder {
  orderCode: string;
  customerName: string;
  pincode: string;
  shippingAddress?: string | null;
  shippingInr: number;
  totalInr: number;
  courierStatus: "pending" | "packed" | "shipped" | "delivered";
  courierPartner?: string | null;
  trackingNumber?: string | null;
  trackingUrl?: string | null;
  createdAt: string;
}

interface TrackedItem {
  id: number;
  materialName: string;
  quantity: number;
  unitPriceInr: number;
}

const STEPS: Array<{
  key: TrackedOrder["courierStatus"];
  label: string;
  sub: string;
}> = [
  { key: "pending", label: "Order Placed", sub: "Received & confirming UPI" },
  { key: "packed", label: "Packed", sub: "Checked & sealed at studio" },
  { key: "shipped", label: "Shipped", sub: "Dispatched via courier" },
  { key: "delivered", label: "Delivered", sub: "Handed to recipient" },
];

export function OrderTrackingClient({
  initialCode = "",
  isSignedIn = false,
}: {
  initialCode?: string;
  isSignedIn?: boolean;
}) {
  const [code, setCode] = useState(initialCode);
  const [phone, setPhone] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [result, setResult] = useState<{
    order: TrackedOrder;
    items: TrackedItem[];
  } | null>(null);

  const performLookup = useCallback(async (orderCode: string, phoneVal: string) => {
    if (!orderCode.trim()) return;
    setLoading(true);
    setError(null);
    try {
      const qs = new URLSearchParams({ code: orderCode.trim() });
      if (phoneVal.trim()) qs.set("phone", phoneVal.trim());
      const res = await fetch(`/api/orders/track?${qs.toString()}`);
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setResult(null);
        setError(json.error || "Unable to locate order.");
        return;
      }
      setResult(json);
    } catch {
      setError("Network error while fetching tracking status.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (initialCode && isSignedIn) {
      void performLookup(initialCode, "");
    }
  }, [initialCode, isSignedIn, performLookup]);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    void performLookup(code, phone);
  }

  function handleCopyTracking(num: string) {
    void navigator.clipboard?.writeText(num);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  }

  const activeStepIdx = result
    ? STEPS.findIndex((s) => s.key === result.order.courierStatus)
    : -1;

  return (
    <div className="mx-auto max-w-3xl space-y-6 px-3 py-8 sm:px-6 sm:py-12">
      <div className="rounded-none border-y border-ink-primary/10 bg-white px-4 py-6 sm:rounded-2xl sm:border sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-[11px] font-bold tracking-wider text-brand-text uppercase">
              Demo Aari Store · Courier Lookup
            </p>
            <h1 className="font-display mt-1 text-2xl font-bold text-ink-primary sm:text-3xl">
              Track Your Material Order
            </h1>
            <p className="mt-1 text-xs text-ink-muted">
              Check live packing and courier dispatch status using your Order ID — no class
              admission required.
            </p>
          </div>
          <Link
            href="/account"
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-ink-primary/15 bg-brand-canvas/60 px-3 text-xs font-semibold text-ink-primary hover:bg-brand-wash"
          >
            {isSignedIn ? "My Order History →" : "Buyer Sign In →"}
          </Link>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 grid gap-3 sm:grid-cols-12">
          <div className="sm:col-span-5">
            <label className="mb-1 block text-xs font-semibold text-ink-primary">
              Order ID *
            </label>
            <input
              required
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="e.g. SAA-ORD-1234"
              className="h-10 w-full rounded-xl border border-ink-primary/15 bg-white px-3 text-xs uppercase text-ink-primary outline-none focus:border-brand-primary"
            />
          </div>
          <div className="sm:col-span-4">
            <label className="mb-1 block text-xs font-semibold text-ink-primary">
              {isSignedIn ? "Phone (if guest order)" : "WhatsApp Phone / Last 4 Digits *"}
            </label>
            <input
              required={!isSignedIn}
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="Last 4 digits or full number"
              className="tabular-nums h-10 w-full rounded-xl border border-ink-primary/15 bg-white px-3 text-xs text-ink-primary outline-none focus:border-brand-primary"
            />
          </div>
          <div className="flex items-end sm:col-span-3">
            <button
              type="submit"
              disabled={loading}
              className="inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-xl bg-brand-primary px-4 text-xs font-semibold text-brand-on-primary transition hover:bg-brand-hover disabled:opacity-60"
            >
              <Search className="h-3.5 w-3.5" />
              {loading ? "Checking..." : "Track Order"}
            </button>
          </div>
        </form>

        {error && (
          <p className="mt-4 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-semibold text-red-700">
            {error}
          </p>
        )}
      </div>

      {result && (
        <div className="space-y-4 rounded-none border-y border-ink-primary/10 bg-white px-4 py-6 sm:rounded-2xl sm:border sm:p-8">
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-ink-primary/10 pb-4">
            <div>
              <p className="text-xs font-bold text-brand-text uppercase tabular-nums">
                {result.order.orderCode}
              </p>
              <h2 className="mt-1 text-lg font-bold text-ink-primary">
                {result.order.customerName}
              </h2>
              <p className="mt-0.5 text-xs text-ink-muted tabular-nums">
                Pincode {result.order.pincode}
                {result.order.shippingAddress ? ` · ${result.order.shippingAddress}` : ""}
              </p>
            </div>
            <div className="text-right">
              <span className="inline-flex items-center gap-1 rounded-full bg-brand-wash px-3 py-1 text-xs font-bold text-brand-deep uppercase">
                <Truck className="h-3.5 w-3.5" />
                {result.order.courierStatus}
              </span>
              <p className="mt-1 text-sm font-bold text-ink-primary tabular-nums">
                ₹{result.order.totalInr.toLocaleString("en-IN")}
              </p>
            </div>
          </div>

          {/* 4-STEP TIMELINE */}
          <div className="grid grid-cols-2 gap-3 py-2 sm:grid-cols-4">
            {STEPS.map((st, idx) => {
              const reached = idx <= activeStepIdx;
              return (
                <div
                  key={st.key}
                  className={`rounded-xl border p-3 ${
                    reached
                      ? "border-brand-primary/30 bg-brand-wash-soft"
                      : "border-ink-primary/10 bg-brand-canvas/40 opacity-65"
                  }`}
                >
                  <div className="flex items-center gap-1.5 text-xs font-bold text-ink-primary">
                    <CheckCircle2
                      className={`h-4 w-4 shrink-0 ${
                        reached ? "text-brand-primary" : "text-ink-muted/50"
                      }`}
                    />
                    <span>{st.label}</span>
                  </div>
                  <p className="mt-1 text-[11px] text-ink-muted">{st.sub}</p>
                </div>
              );
            })}
          </div>

          {result.order.trackingNumber && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-brand-primary/20 bg-brand-wash-soft px-4 py-3 text-xs">
              <div>
                <p className="font-semibold text-ink-muted">
                  {result.order.courierPartner || "Courier Tracking Number"}
                </p>
                <p className="mt-0.5 font-mono text-sm font-bold text-ink-primary">
                  {result.order.trackingNumber}
                </p>
              </div>
              <button
                type="button"
                onClick={() => handleCopyTracking(result.order.trackingNumber!)}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-ink-primary/15 bg-white px-3 text-xs font-semibold text-ink-primary hover:bg-brand-wash"
              >
                <Copy className="h-3.5 w-3.5" />
                {copied ? "Copied" : "Copy ID"}
              </button>
            </div>
          )}

          {/* ITEMS SUMMARY */}
          <div className="space-y-2 border-t border-ink-primary/10 pt-4">
            <p className="flex items-center gap-1.5 text-xs font-bold text-ink-muted uppercase">
              <Package className="h-3.5 w-3.5 text-brand-text" />
              Order Items ({result.items.length})
            </p>
            <div className="divide-y divide-ink-primary/10 rounded-xl border border-ink-primary/10">
              {result.items.map((it) => (
                <div
                  key={it.id}
                  className="flex items-center justify-between px-3.5 py-2.5 text-xs"
                >
                  <span className="font-medium text-ink-primary">
                    {it.materialName} × {it.quantity}
                  </span>
                  <span className="font-semibold text-ink-primary tabular-nums">
                    ₹{(it.unitPriceInr * it.quantity).toLocaleString("en-IN")}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
            <a
              href={buildWhatsAppUrl(
                STUDIO_WHATSAPP.materials,
                `Hello, checking dispatch status for my order ${result.order.orderCode}.`
              )}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-ink-primary/15 bg-white px-4 text-xs font-semibold text-ink-primary hover:bg-brand-wash"
            >
              <MessageCircle className="h-3.5 w-3.5 text-brand-text" />
              Ask Studio Support on WhatsApp
            </a>
            <Link
              href="/#materials"
              className="text-xs font-semibold text-brand-text hover:underline"
            >
              Continue Shopping →
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
