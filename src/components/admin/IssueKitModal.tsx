"use client";

import { useState } from "react";
import type { Enrollment, Material } from "@/db/schema";
import { ModalShell } from "./AdminModals";

export function IssueKitModal({
  enrollments,
  fixedStudent,
  materials,
  defaultCourseTitle,
  onClose,
  onCreated,
  onError,
}: {
  enrollments: Array<Enrollment & { courseTitle?: string; batchName?: string | null }>;
  fixedStudent?: Enrollment & { courseTitle?: string; batchName?: string | null };
  materials: Material[];
  defaultCourseTitle?: string;
  onClose: () => void;
  onCreated: (msg: string) => Promise<void> | void;
  onError: (err: string) => void;
}) {
  const initialStudent =
    fixedStudent ??
    enrollments.find((e) => e.batchId !== null) ??
    enrollments[0];

  const [enrollmentId, setEnrollmentId] = useState<number>(initialStudent?.id ?? 0);
  const selectedStudent =
    fixedStudent ?? enrollments.find((e) => e.id === enrollmentId) ?? initialStudent;

  const [kitTitle, setKitTitle] = useState(
    defaultCourseTitle
      ? `${defaultCourseTitle} — Included Kit`
      : selectedStudent?.courseTitle
      ? `${selectedStudent.courseTitle} — Included Kit`
      : "Studio Class Starter Kit"
  );
  const [deliveryMode, setDeliveryMode] = useState<"studio_handover" | "courier">(
    selectedStudent?.learningMode === "Online Live" ? "courier" : "studio_handover"
  );
  const [shippingAddress, setShippingAddress] = useState(selectedStudent?.address ?? "");
  const [pincode, setPincode] = useState(selectedStudent?.pincode ?? "");
  const [kitNotes, setKitNotes] = useState("");
  const [deductStock, setDeductStock] = useState(false);
  const [materialId, setMaterialId] = useState<number>(materials[0]?.id ?? 0);
  const [saving, setSaving] = useState(false);

  function handleStudentChange(nextId: number) {
    setEnrollmentId(nextId);
    const stu = enrollments.find((e) => e.id === nextId);
    if (stu) {
      setDeliveryMode(stu.learningMode === "Online Live" ? "courier" : "studio_handover");
      setShippingAddress(stu.address ?? "");
      setPincode(stu.pincode ?? "");
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedStudent) return;
    setSaving(true);
    try {
      const res = await fetch("/api/admin/kit-dispatches", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          enrollmentId: selectedStudent.id,
          kitTitle,
          kitNotes,
          deliveryMode,
          shippingAddress,
          pincode,
          materialId: deductStock && materialId > 0 ? materialId : null,
          deductStock: Boolean(deductStock && materialId > 0),
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        onError(json.error || "Could not create class kit dispatch.");
        return;
      }
      await onCreated(
        `Class kit ${json.kitDispatch?.dispatchCode ?? ""} issued for ${selectedStudent.studentName}.`
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <ModalShell
      subtitle={
        fixedStudent
          ? `${fixedStudent.studentName} · ${fixedStudent.referenceCode}`
          : "Included course kit (separate from store purchases)"
      }
      title="Issue Student Class Kit"
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="space-y-3.5 p-6">
        {!fixedStudent && (
          <div>
            <label className="mb-1 block text-xs font-semibold text-ink-primary">
              Enrolled Student *
            </label>
            <select
              required
              value={enrollmentId}
              onChange={(e) => handleStudentChange(Number(e.target.value))}
              className="h-10 w-full rounded-xl border border-ink-primary/15 px-3 text-xs text-ink-primary"
            >
              {enrollments.map((enr) => (
                <option key={enr.id} value={enr.id}>
                  {enr.studentName} ({enr.referenceCode}
                  {enr.batchName ? ` · ${enr.batchName}` : ""})
                </option>
              ))}
            </select>
          </div>
        )}

        <div>
          <label className="mb-1 block text-xs font-semibold text-ink-primary">
            Class Kit Name *
          </label>
          <input
            required
            value={kitTitle}
            onChange={(e) => setKitTitle(e.target.value)}
            placeholder="e.g., Bridal Aari Complete Course Kit"
            className="h-10 w-full rounded-xl border border-ink-primary/15 px-3 text-xs text-ink-primary outline-none focus:border-brand-primary"
          />
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-semibold text-ink-primary">
            Handover / Delivery Mode
          </label>
          <div className="grid grid-cols-2 gap-2">
            {(
              [
                { key: "studio_handover", label: "Studio Handover" },
                { key: "courier", label: "Courier Dispatch" },
              ] as const
            ).map((opt) => (
              <button
                key={opt.key}
                type="button"
                onClick={() => setDeliveryMode(opt.key)}
                className={`h-9 rounded-xl border text-xs font-semibold transition ${
                  deliveryMode === opt.key
                    ? "border-brand-primary bg-brand-primary text-brand-on-primary"
                    : "border-ink-primary/15 bg-white text-ink-primary hover:bg-brand-canvas"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {deliveryMode === "courier" && (
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-semibold text-ink-primary">
                Delivery Address
              </label>
              <input
                value={shippingAddress}
                onChange={(e) => setShippingAddress(e.target.value)}
                placeholder="Door no, street, area, city"
                className="h-10 w-full rounded-xl border border-ink-primary/15 px-3 text-xs text-ink-primary"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-ink-primary">Pincode</label>
              <input
                value={pincode}
                onChange={(e) => setPincode(e.target.value)}
                placeholder="600118"
                className="tabular-nums h-10 w-full rounded-xl border border-ink-primary/15 px-3 text-xs text-ink-primary"
              />
            </div>
          </div>
        )}

        <div>
          <label className="mb-1 block text-xs font-semibold text-ink-primary">
            Kit Contents / Packing Notes
          </label>
          <textarea
            rows={2}
            value={kitNotes}
            onChange={(e) => setKitNotes(e.target.value)}
            placeholder="Frame, needles #14 & #23, silk threads, zardosi pouch..."
            className="w-full rounded-xl border border-ink-primary/15 p-3 text-xs text-ink-primary outline-none focus:border-brand-primary"
          />
        </div>

        {materials.length > 0 && (
          <div className="space-y-2 rounded-xl border border-ink-primary/10 bg-brand-canvas/60 p-3">
            <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-ink-primary">
              <input
                type="checkbox"
                checked={deductStock}
                onChange={(e) => setDeductStock(e.target.checked)}
              />
              Optional: Deduct 1 unit from Store Inventory stock
            </label>
            {deductStock && (
              <select
                value={materialId}
                onChange={(e) => setMaterialId(Number(e.target.value))}
                className="h-9 w-full rounded-lg border border-ink-primary/15 bg-white px-2.5 text-xs text-ink-primary"
              >
                {materials.map((mat) => (
                  <option key={mat.id} value={mat.id} disabled={mat.stockQty <= 0}>
                    {mat.name} (Stock: {mat.stockQty})
                  </option>
                ))}
              </select>
            )}
          </div>
        )}

        <button
          type="submit"
          disabled={saving || !selectedStudent}
          className="inline-flex h-10 w-full items-center justify-center rounded-full bg-brand-primary text-xs font-semibold text-brand-on-primary transition hover:bg-brand-hover disabled:opacity-60"
        >
          {saving ? "Creating Dispatch..." : "Confirm Class Kit Issue"}
        </button>
      </form>
    </ModalShell>
  );
}
