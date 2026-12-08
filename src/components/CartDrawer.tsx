"use client";

import { useEffect, useState } from "react";
import { Check, MessageCircle, Minus, Plus, Trash2, Truck, X } from "lucide-react";
import type { Material } from "@/db/schema";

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
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#11221E]/60 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Material Bag and Checkout"
      onClick={(e) => {
        if (e.target === e.currentTarget) handleClose();
      }}
    >
      <div
        className={`relative max-h-[90vh] w-full overflow-y-auto rounded-2xl border border-[#11221E]/10 bg-white shadow-xl ${
          items.length > 0 && !orderReceipt ? "max-w-3xl" : "max-w-md"
        }`}
      >
        <div className="flex items-center justify-between border-b border-[#11221E]/10 px-6 py-4">
          <div>
            <p className="text-xs font-semibold text-[#0F5C4D] uppercase">
              Pan-India Courier
            </p>
            <h3 className="font-display text-2xl font-bold text-[#11221E] uppercase">
              Material Bag
            </h3>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Close bag"
            className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[#11221E]/15 text-[#11221E] transition hover:bg-[#F3F8F6]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {orderReceipt ? (
          <div className="space-y-5 p-8 text-center">
            <div className="mx-auto inline-flex h-12 w-12 items-center justify-center rounded-full bg-[#E6F3EE] text-[#0F5C4D]">
              <Check className="h-6 w-6" />
            </div>
            <div>
              <p className="text-xs font-semibold text-[#0F5C4D] uppercase">
                Order Recorded
              </p>
              <h4 className="font-display mt-1 text-3xl font-bold text-[#11221E] uppercase">
                {orderReceipt.orderCode}
              </h4>
              <p className="tabular-nums mt-1 text-base font-bold text-[#11221E]">
                Total: ₹{orderReceipt.totalInr.toLocaleString("en-IN")}
              </p>
              <p className="mt-2 text-xs text-[#4A5E58]">
                Confirm UPI &amp; dispatch on WhatsApp (+91 90940 47777).
              </p>
            </div>
            <div className="flex flex-col gap-2.5">
              <a
                href={orderReceipt.whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-full bg-[#0F5C4D] text-xs font-semibold text-white hover:bg-[#0E3B31]"
              >
                <MessageCircle className="h-4 w-4" />
                Confirm on WhatsApp
              </a>
              <button
                type="button"
                onClick={handleClose}
                className="inline-flex h-10 w-full items-center justify-center rounded-full border border-[#11221E]/15 text-xs font-semibold text-[#11221E] hover:bg-[#F3F8F6]"
              >
                Done
              </button>
            </div>
          </div>
        ) : items.length === 0 ? (
          <div className="p-8 text-center">
            <p className="font-display text-2xl font-bold text-[#11221E] uppercase">
              Your Bag is Empty
            </p>
            <p className="mt-2 text-xs text-[#4A5E58]">
              Add Aari kits, stands, or threads to place a courier order.
            </p>
            <button
              type="button"
              onClick={handleClose}
              className="mt-5 inline-flex h-10 items-center rounded-full bg-[#0F5C4D] px-6 text-xs font-semibold text-white hover:bg-[#0E3B31]"
            >
              Browse Store
            </button>
          </div>
        ) : (
          <div className="grid md:grid-cols-12">
            {/* Left column: Bag items & summary */}
            <div className="flex flex-col justify-between bg-[#F3F8F6] p-6 md:col-span-6">
              <div className="space-y-4">
                <div className="rounded-xl bg-white p-3.5 border border-[#11221E]/10">
                  <div className="flex items-center gap-2 text-xs font-semibold text-[#11221E]">
                    <Truck className="h-4 w-4 text-[#0F5C4D]" />
                    {remainingForFree === 0 ? (
                      <span>Free Pan-India Courier Unlocked</span>
                    ) : (
                      <span className="tabular-nums">
                        Add ₹{remainingForFree.toLocaleString("en-IN")} for free courier
                      </span>
                    )}
                  </div>
                  <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-[#E6F3EE]">
                    <div
                      className="h-full rounded-full bg-[#0F5C4D] transition-all"
                      style={{ width: `${progressPct}%` }}
                    />
                  </div>
                </div>

                <div className="max-h-64 space-y-2.5 overflow-y-auto pr-1">
                  {items.map(({ material, quantity }) => (
                    <div
                      key={material.id}
                      className="flex items-center justify-between gap-3 rounded-xl border border-[#11221E]/10 bg-white p-3"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-xs font-bold text-[#11221E]">
                          {material.name}
                        </p>
                        <p className="tabular-nums text-xs text-[#4A5E58]">
                          ₹{material.priceInr.toLocaleString("en-IN")}
                        </p>
                      </div>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => onUpdateQty(material.id, -1)}
                          aria-label="Decrease quantity"
                          className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-[#11221E]/15 text-[#11221E] hover:bg-[#F3F8F6]"
                        >
                          <Minus className="h-3 w-3" />
                        </button>
                        <span className="tabular-nums w-6 text-center text-xs font-bold text-[#11221E]">
                          {quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => onUpdateQty(material.id, 1)}
                          disabled={quantity >= material.stockQty}
                          aria-label="Increase quantity"
                          className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-[#11221E]/15 text-[#11221E] hover:bg-[#F3F8F6] disabled:opacity-40"
                        >
                          <Plus className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onRemoveItem(material.id)}
                          aria-label="Remove item"
                          className="ml-1 inline-flex h-7 w-7 items-center justify-center rounded-full text-red-600 hover:bg-red-50"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="mt-5 space-y-1.5 border-t border-[#11221E]/10 pt-4 text-xs">
                <div className="flex justify-between text-[#4A5E58]">
                  <span>Subtotal</span>
                  <span className="tabular-nums font-semibold text-[#11221E]">
                    ₹{subtotal.toLocaleString("en-IN")}
                  </span>
                </div>
                <div className="flex justify-between text-[#4A5E58]">
                  <span>Courier</span>
                  <span className="tabular-nums font-semibold text-[#11221E]">
                    {shipping === 0 ? "FREE" : `₹${shipping}`}
                  </span>
                </div>
                <div className="flex justify-between pt-1.5 text-sm font-bold text-[#11221E]">
                  <span>Total</span>
                  <span className="tabular-nums">₹{total.toLocaleString("en-IN")}</span>
                </div>
              </div>
            </div>

            {/* Right column: Shipping form */}
            <form
              id="checkout-form"
              onSubmit={handleCheckout}
              className="flex flex-col justify-between p-6 md:col-span-6"
            >
              <div className="space-y-3">
                <p className="text-xs font-bold text-[#11221E] uppercase">
                  Delivery Address
                </p>
                <input
                  required
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="Full Name *"
                  className="h-10 w-full rounded-xl border border-[#11221E]/15 bg-white px-3 text-xs text-[#11221E] outline-none focus:border-[#0F5C4D]"
                />
                <div className="grid grid-cols-2 gap-2.5">
                  <input
                    required
                    value={whatsappPhone}
                    onChange={(e) => setWhatsappPhone(e.target.value)}
                    placeholder="WhatsApp *"
                    className="h-10 w-full rounded-xl border border-[#11221E]/15 bg-white px-3 text-xs text-[#11221E] outline-none focus:border-[#0F5C4D]"
                  />
                  <input
                    required
                    value={pincode}
                    onChange={(e) => setPincode(e.target.value)}
                    placeholder="Pincode *"
                    className="tabular-nums h-10 w-full rounded-xl border border-[#11221E]/15 bg-white px-3 text-xs text-[#11221E] outline-none focus:border-[#0F5C4D]"
                  />
                </div>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Email (optional)"
                  className="h-10 w-full rounded-xl border border-[#11221E]/15 bg-white px-3 text-xs text-[#11221E] outline-none focus:border-[#0F5C4D]"
                />
                <textarea
                  required
                  rows={3}
                  value={shippingAddress}
                  onChange={(e) => setShippingAddress(e.target.value)}
                  placeholder="Door No, Street, City, State *"
                  className="w-full rounded-xl border border-[#11221E]/15 bg-white p-3 text-xs text-[#11221E] outline-none focus:border-[#0F5C4D]"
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
                className="mt-5 inline-flex h-11 w-full items-center justify-center rounded-full bg-[#0F5C4D] text-xs font-semibold text-white transition hover:bg-[#0E3B31] disabled:opacity-60"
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
