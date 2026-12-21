"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Check, MessageCircle, Minus, Plus, Trash2, Truck, X } from "lucide-react";
import type { Material } from "@/db/schema";
import { STUDIO_WHATSAPP } from "@/lib/whatsapp";

export interface CartItem {
  material: Material;
  quantity: number;
}

interface CartDrawerProps {
  open: boolean;
  onClose: () => void;
  items: CartItem[];
  onUpdateQty: (materialId: number, delta: number) => void;
  onRemoveItem: (materialId: number) => void;
  onClearCart: () => void;
  defaultEmail?: string;
  defaultName?: string;
}

const FREE_COURIER_THRESHOLD = 1999;
const FLAT_COURIER_FEE = 120;

export function CartDrawer({
  open,
  onClose,
  items,
  onUpdateQty,
  onRemoveItem,
  onClearCart,
  defaultEmail = "",
  defaultName = "",
}: CartDrawerProps) {
  const [customerName, setCustomerName] = useState(defaultName);
  const [whatsappPhone, setWhatsappPhone] = useState("");
  const [email, setEmail] = useState(defaultEmail);
  const [shippingAddress, setShippingAddress] = useState("");
  const [pincode, setPincode] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [orderReceipt, setOrderReceipt] = useState<{
    orderCode: string;
    totalInr: number;
    whatsappUrl: string;
  } | null>(null);

  useEffect(() => {
    if (open) {
      setError(null);
      if (items.length > 0) {
        setOrderReceipt(null);
      }
    }
  }, [open, items.length]);

  useEffect(() => {
    if (defaultName && !customerName) setCustomerName(defaultName);
    if (defaultEmail && !email) setEmail(defaultEmail);
  }, [defaultName, defaultEmail, customerName, email]);

  if (!open) return null;

  const subtotal = items.reduce(
    (sum, entry) => sum + entry.material.priceInr * entry.quantity,
    0
  );
  const shipping = subtotal >= FREE_COURIER_THRESHOLD || subtotal === 0 ? 0 : FLAT_COURIER_FEE;
  const total = subtotal + shipping;
  const remainingForFree = Math.max(0, FREE_COURIER_THRESHOLD - subtotal);
  const progressPct = Math.min(100, Math.round((subtotal / FREE_COURIER_THRESHOLD) * 100));

  async function handleCheckout(e: React.FormEvent) {
    e.preventDefault();
    if (items.length === 0) return;

    setError(null);
    setSubmitting(true);

    try {
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customerName,
          whatsappPhone,
          email,
          shippingAddress,
          pincode,
          items: items.map((entry) => ({
            materialId: entry.material.id,
            quantity: entry.quantity,
          })),
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not place material order.");
        return;
      }

      setOrderReceipt({
        orderCode: data.order.orderCode,
        totalInr: data.order.totalInr,
        whatsappUrl: data.whatsappUrl,
      });
      onClearCart();
    } catch {
      setError("Network error while placing order. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  function handleClose() {
    setOrderReceipt(null);
    onClose();
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink-primary/60 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Material Bag and Checkout"
      onClick={(e) => {
        if (e.target === e.currentTarget) handleClose();
      }}
    >
      <div
        className={`relative max-h-[90vh] w-full overflow-x-hidden overflow-y-auto rounded-2xl border border-ink-primary/10 bg-white shadow-xl ${
          items.length > 0 && !orderReceipt ? "max-w-3xl" : "max-w-md"
        }`}
      >
        <div className="flex items-center justify-between border-b border-ink-primary/10 px-4 py-3.5 sm:px-6 sm:py-4">
          <div>
            <p className="text-xs font-semibold text-brand-text uppercase">
              Pan-India Courier
            </p>
            <h3 className="font-display text-2xl font-bold text-ink-primary uppercase">
              Material Bag
            </h3>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Close bag"
            className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-ink-primary/15 text-ink-primary transition hover:bg-brand-wash-soft"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {orderReceipt ? (
          <div className="space-y-5 p-8 text-center">
            <div className="mx-auto inline-flex h-12 w-12 items-center justify-center rounded-full bg-brand-wash text-brand-text">
              <Check className="h-6 w-6" />
            </div>
            <div>
              <p className="text-xs font-semibold text-brand-text uppercase">
                Order Recorded
              </p>
              <h4 className="font-display mt-1 text-3xl font-bold text-ink-primary uppercase">
                {orderReceipt.orderCode}
              </h4>
              <p className="tabular-nums mt-1 text-base font-bold text-ink-primary">
                Total: ₹{orderReceipt.totalInr.toLocaleString("en-IN")}
              </p>
              <p className="mt-2 text-xs text-ink-muted">
                Confirm UPI &amp; dispatch on WhatsApp ({STUDIO_WHATSAPP.materialsDisplay}).
              </p>
            </div>
            <div className="flex flex-col gap-2.5">
              <Link
                href={`/track?code=${encodeURIComponent(orderReceipt.orderCode)}`}
                onClick={handleClose}
                className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-full bg-brand-primary text-xs font-semibold text-brand-on-primary transition hover:bg-brand-hover"
              >
                <Truck className="h-4 w-4" />
                Track Order Status
              </Link>
              <a
                href={orderReceipt.whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-full border border-brand-primary/30 bg-brand-wash-soft text-xs font-semibold text-brand-deep transition hover:bg-brand-wash"
              >
                <MessageCircle className="h-4 w-4" />
                Confirm UPI on WhatsApp
              </a>
              <button
                type="button"
                onClick={handleClose}
                className="inline-flex h-10 w-full items-center justify-center rounded-full border border-ink-primary/15 text-xs font-semibold text-ink-primary hover:bg-brand-wash-soft"
              >
                Done
              </button>
            </div>
          </div>
        ) : items.length === 0 ? (
          <div className="p-8 text-center">
            <p className="font-display text-2xl font-bold text-ink-primary uppercase">
              Your Bag is Empty
            </p>
            <p className="mt-2 text-xs text-ink-muted">
              Add Aari kits, stands, or threads to place a courier order.
            </p>
            <button
              type="button"
              onClick={handleClose}
              className="mt-5 inline-flex h-10 items-center rounded-full bg-brand-primary px-6 text-xs font-semibold text-brand-on-primary transition hover:bg-brand-hover"
            >
              Browse Store
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-12">
            {/* Left column: Bag items & summary */}
            <div className="flex min-w-0 flex-col justify-between bg-brand-wash-soft p-4 sm:p-6 md:col-span-6">
              <div className="min-w-0 space-y-4">
                <div className="rounded-xl bg-white p-3.5 border border-ink-primary/10">
                  <div className="flex items-center gap-2 text-xs font-semibold text-ink-primary">
                    <Truck className="h-4 w-4 shrink-0 text-brand-text" />
                    {remainingForFree === 0 ? (
                      <span>Free Pan-India Courier Unlocked</span>
                    ) : (
                      <span className="tabular-nums">
                        Add ₹{remainingForFree.toLocaleString("en-IN")} for free courier
                      </span>
                    )}
                  </div>
                  <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-brand-wash">
                    <div
                      className="h-full rounded-full bg-brand-primary transition-all"
                      style={{ width: `${progressPct}%` }}
                    />
                  </div>
                </div>

                <div className="max-h-64 space-y-2.5 overflow-y-auto">
                  {items.map(({ material, quantity }) => (
                    <div
                      key={material.id}
                      className="flex min-w-0 items-center justify-between gap-2 rounded-xl border border-ink-primary/10 bg-white p-2.5 sm:gap-3 sm:p-3"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-xs font-bold text-ink-primary">
                          {material.name}
                        </p>
                        <p className="tabular-nums text-xs text-ink-muted">
                          ₹{material.priceInr.toLocaleString("en-IN")}
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-1">
                        <button
                          type="button"
                          onClick={() => onUpdateQty(material.id, -1)}
                          aria-label="Decrease quantity"
                          className="inline-flex h-6 w-6 items-center justify-center rounded-full border border-ink-primary/15 text-ink-primary hover:bg-brand-wash-soft sm:h-7 sm:w-7"
                        >
                          <Minus className="h-3 w-3" />
                        </button>
                        <span className="tabular-nums w-5 text-center text-xs font-bold text-ink-primary sm:w-6">
                          {quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => onUpdateQty(material.id, 1)}
                          disabled={quantity >= material.stockQty}
                          aria-label="Increase quantity"
                          className="inline-flex h-6 w-6 items-center justify-center rounded-full border border-ink-primary/15 text-ink-primary hover:bg-brand-wash-soft disabled:opacity-40 sm:h-7 sm:w-7"
                        >
                          <Plus className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onRemoveItem(material.id)}
                          aria-label="Remove item"
                          className="ml-0.5 inline-flex h-6 w-6 items-center justify-center rounded-full text-red-600 hover:bg-red-50 sm:ml-1 sm:h-7 sm:w-7"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="mt-5 space-y-1.5 border-t border-ink-primary/10 pt-4 text-xs">
                <div className="flex justify-between text-ink-muted">
                  <span>Subtotal</span>
                  <span className="tabular-nums font-semibold text-ink-primary">
                    ₹{subtotal.toLocaleString("en-IN")}
                  </span>
                </div>
                <div className="flex justify-between text-ink-muted">
                  <span>Courier</span>
                  <span className="tabular-nums font-semibold text-ink-primary">
                    {shipping === 0 ? "FREE" : `₹${shipping}`}
                  </span>
                </div>
                <div className="flex justify-between pt-1.5 text-sm font-bold text-ink-primary">
                  <span>Total</span>
                  <span className="tabular-nums">₹{total.toLocaleString("en-IN")}</span>
                </div>
              </div>
            </div>

            {/* Right column: Shipping form */}
            <form
              id="checkout-form"
              onSubmit={handleCheckout}
              className="flex min-w-0 flex-col justify-between p-4 sm:p-6 md:col-span-6"
            >
              <div className="min-w-0 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs font-bold text-ink-primary uppercase">
                    Delivery Address
                  </p>
                  {!defaultEmail && (
                    <Link
                      href="/account"
                      onClick={handleClose}
                      className="text-[11px] font-semibold text-brand-text hover:underline"
                    >
                      Have a Buyer Account? Sign In
                    </Link>
                  )}
                </div>
                <input
                  required
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="Full Name *"
                  className="h-10 w-full rounded-xl border border-ink-primary/15 bg-white px-3 text-xs text-ink-primary outline-none focus:border-brand-primary"
                />
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  <input
                    required
                    value={whatsappPhone}
                    onChange={(e) => setWhatsappPhone(e.target.value)}
                    placeholder="WhatsApp *"
                    className="h-10 w-full min-w-0 rounded-xl border border-ink-primary/15 bg-white px-3 text-xs text-ink-primary outline-none focus:border-brand-primary"
                  />
                  <input
                    required
                    value={pincode}
                    onChange={(e) => setPincode(e.target.value)}
                    placeholder="Pincode *"
                    className="tabular-nums h-10 w-full min-w-0 rounded-xl border border-ink-primary/15 bg-white px-3 text-xs text-ink-primary outline-none focus:border-brand-primary"
                  />
                </div>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Email (optional)"
                  className="h-10 w-full rounded-xl border border-ink-primary/15 bg-white px-3 text-xs text-ink-primary outline-none focus:border-brand-primary"
                />
                <textarea
                  required
                  rows={3}
                  value={shippingAddress}
                  onChange={(e) => setShippingAddress(e.target.value)}
                  placeholder="Door No, Street, City, State *"
                  className="w-full rounded-xl border border-ink-primary/15 bg-white p-3 text-xs text-ink-primary outline-none focus:border-brand-primary"
                />
                {error && (
                  <p className="rounded-xl bg-red-50 px-3 py-2 text-xs font-semibold text-red-700">
                    {error}
                  </p>
                )}
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="mt-5 inline-flex h-11 w-full items-center justify-center rounded-full bg-brand-primary text-xs font-semibold text-brand-on-primary transition hover:bg-brand-hover disabled:opacity-60"
              >
                {submitting ? "Placing Order..." : "Place Courier Order"}
              </button>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}
