"use client";

import { useState } from "react";
import { Plus, Trash2, X } from "lucide-react";
import type {
  Course,
  CurriculumModule,
  Material,
  PortfolioItem,
  StudioCategory,
  StudioSlot,
} from "@/db/schema";
import { PhotoUploadField } from "@/components/PhotoUploadField";

export function CategoryManagerModal({
  scope,
  categories,
  onClose,
  onChanged,
  onError,
}: {
  scope: "portfolio" | "material";
  categories: StudioCategory[];
  onClose: () => void;
  onChanged: (msg: string) => Promise<void>;
  onError: (err: string) => void;
}) {
  const [newName, setNewName] = useState("");
  const [saving, setSaving] = useState(false);

  const scoped = categories.filter((c) => c.scope === scope);

  async function addCategory(e: React.FormEvent) {
    e.preventDefault();
    if (!newName.trim()) return;
    setSaving(true);
    try {
      const res = await fetch("/api/admin/categories", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ scope, name: newName.trim() }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        onError(json.error || "Could not add category");
        return;
      }
      setNewName("");
      await onChanged(`Added "${json.category.name}" category.`);
    } finally {
      setSaving(false);
    }
  }

  return (
    <ModalShell
      subtitle={scope === "portfolio" ? "Portfolio Gallery" : "Material Store"}
      title="Manage Categories"
      onClose={onClose}
    >
      <div className="space-y-4 p-6">
        <form onSubmit={addCategory} className="flex gap-2">
          <input
            required
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="New category name..."
            className="h-10 flex-1 rounded-xl border border-ink-primary/15 px-3 text-xs outline-none focus:border-brand-primary"
          />
          <button
            type="submit"
            disabled={saving}
            className="inline-flex h-10 items-center gap-1 rounded-full bg-brand-primary px-4 text-xs font-semibold text-brand-on-primary transition hover:bg-brand-hover"
          >
            <Plus className="h-3.5 w-3.5" />
            Add
          </button>
        </form>

        <div className="space-y-2">
          {scoped.map((cat) => (
            <CategoryRow
              key={cat.id}
              category={cat}
              onChanged={onChanged}
              onError={onError}
            />
          ))}
        </div>
      </div>
    </ModalShell>
  );
}

function CategoryRow({
  category,
  onChanged,
  onError,
}: {
  category: StudioCategory;
  onChanged: (msg: string) => Promise<void>;
  onError: (err: string) => void;
}) {
  const [name, setName] = useState(category.name);
  const [busy, setBusy] = useState(false);

  async function save() {
    setBusy(true);
    try {
      const res = await fetch(`/api/admin/categories/${category.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        onError(json.error || "Could not rename category");
        return;
      }
      await onChanged(`Renamed category to "${name}".`);
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (!window.confirm(`Delete category "${category.name}"?`)) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/admin/categories/${category.id}`, {
        method: "DELETE",
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        onError(json.error || "Could not delete category");
        return;
      }
      await onChanged(`Deleted category "${category.name}".`);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex items-center gap-2 rounded-xl border border-ink-primary/10 bg-brand-canvas p-2.5">
      <input
        value={name}
        onChange={(e) => setName(e.target.value)}
        className="h-9 flex-1 rounded-lg border border-ink-primary/15 bg-white px-3 text-xs"
      />
      <button
        type="button"
        disabled={busy || name.trim() === category.name}
        onClick={() => void save()}
        className="h-9 rounded-full bg-brand-primary px-3.5 text-xs font-semibold text-brand-on-primary transition hover:bg-brand-hover disabled:opacity-40"
      >
        Save
      </button>
      <button
        type="button"
        disabled={busy}
        onClick={() => void remove()}
        aria-label={`Delete ${category.name}`}
        className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-red-200 bg-white text-red-700 hover:bg-red-50"
      >
        <Trash2 className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}

export function SlotManagerModal({
  slots,
  onClose,
  onChanged,
  onError,
}: {
  slots: StudioSlot[];
  onClose: () => void;
  onChanged: (msg: string) => Promise<void>;
  onError: (err: string) => void;
}) {
  const [label, setLabel] = useState("");
  const [timeRange, setTimeRange] = useState("");
  const [dayGroup, setDayGroup] = useState<"weekday" | "weekend" | "daily">("weekday");
  const [adding, setAdding] = useState(false);

  async function addSlot(e: React.FormEvent) {
    e.preventDefault();
    setAdding(true);
    try {
      const res = await fetch("/api/admin/slots", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ label, timeRange, dayGroup, isActive: true }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        onError(json.error || "Could not add slot");
        return;
      }
      setLabel("");
      setTimeRange("");
      await onChanged(`Added time slot "${json.slot.label}".`);
    } finally {
      setAdding(false);
    }
  }

  return (
    <ModalShell subtitle="Weekly Schedule & Trial Form" title="Manage Time Slots" onClose={onClose} maxWidth="max-w-2xl">
      <div className="space-y-5 p-6">
        <div className="space-y-2.5">
          {slots.map((slot) => (
            <SlotRow key={slot.id} slot={slot} onChanged={onChanged} onError={onError} />
          ))}
        </div>

        <form onSubmit={addSlot} className="space-y-3 border-t border-ink-primary/10 pt-4">
          <p className="text-xs font-bold text-ink-primary uppercase">Add New Time Slot</p>
          <div className="grid gap-2.5 sm:grid-cols-3">
            <input
              required
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              placeholder="Slot Name (e.g., Early Bird)"
              className="h-10 rounded-xl border border-ink-primary/15 px-3 text-xs"
            />
            <input
              required
              value={timeRange}
              onChange={(e) => setTimeRange(e.target.value)}
              placeholder="Time (e.g., 7:30 AM – 9:00 AM)"
              className="h-10 rounded-xl border border-ink-primary/15 px-3 text-xs"
            />
            <select
              value={dayGroup}
              onChange={(e) => setDayGroup(e.target.value as "weekday" | "weekend" | "daily")}
              className="h-10 rounded-xl border border-ink-primary/15 px-3 text-xs"
            >
              <option value="weekday">Weekdays (Mon–Fri)</option>
              <option value="weekend">Weekends (Sat–Sun)</option>
              <option value="daily">All Week (Mon–Sun)</option>
            </select>
          </div>
          <button
            type="submit"
            disabled={adding}
            className="inline-flex h-10 items-center gap-1.5 rounded-full bg-brand-primary px-5 text-xs font-semibold text-brand-on-primary transition hover:bg-brand-hover"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Slot
          </button>
        </form>
      </div>
    </ModalShell>
  );
}

function SlotRow({
  slot,
  onChanged,
  onError,
}: {
  slot: StudioSlot;
  onChanged: (msg: string) => Promise<void>;
  onError: (err: string) => void;
}) {
  const [label, setLabel] = useState(slot.label);
  const [timeRange, setTimeRange] = useState(slot.timeRange);
  const [dayGroup, setDayGroup] = useState<"weekday" | "weekend" | "daily">(slot.dayGroup);
  const [isActive, setIsActive] = useState(slot.isActive);
  const [busy, setBusy] = useState(false);

  async function save() {
    setBusy(true);
    try {
      const res = await fetch(`/api/admin/slots/${slot.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ label, timeRange, dayGroup, isActive }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        onError(json.error || "Could not update slot");
        return;
      }
      await onChanged(`Updated slot "${label}".`);
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (!window.confirm(`Delete time slot "${slot.label}"?`)) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/admin/slots/${slot.id}`, { method: "DELETE" });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        onError(json.error || "Could not delete slot");
        return;
      }
      await onChanged(`Deleted slot "${slot.label}".`);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid items-center gap-2 rounded-xl border border-ink-primary/10 bg-brand-canvas p-3 sm:grid-cols-12">
      <input
        value={label}
        onChange={(e) => setLabel(e.target.value)}
        className="h-9 rounded-lg border border-ink-primary/15 bg-white px-2.5 text-xs sm:col-span-3"
      />
      <input
        value={timeRange}
        onChange={(e) => setTimeRange(e.target.value)}
        className="h-9 rounded-lg border border-ink-primary/15 bg-white px-2.5 text-xs sm:col-span-4"
      />
      <select
        value={dayGroup}
        onChange={(e) => setDayGroup(e.target.value as "weekday" | "weekend" | "daily")}
        className="h-9 rounded-lg border border-ink-primary/15 bg-white px-2 text-xs sm:col-span-2"
      >
        <option value="weekday">Mon–Fri</option>
        <option value="weekend">Sat–Sun</option>
        <option value="daily">Daily</option>
      </select>
      <label className="flex items-center gap-1 text-[11px] font-semibold sm:col-span-1">
        <input
          type="checkbox"
          checked={isActive}
          onChange={(e) => setIsActive(e.target.checked)}
        />
        On
      </label>
      <div className="flex justify-end gap-1.5 sm:col-span-2">
        <button
          type="button"
          disabled={busy}
          onClick={() => void save()}
          className="h-9 rounded-full bg-brand-primary px-3 text-xs font-semibold text-brand-on-primary transition hover:bg-brand-hover"
        >
          Save
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={() => void remove()}
          aria-label={`Delete ${slot.label}`}
          className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-red-200 bg-white text-red-700"
        >
          <Trash2 className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}

export function MaterialFormModal({
  material,
  categories,
  onClose,
  onChanged,
  onError,
}: {
  material: Material | null;
  categories: StudioCategory[];
  onClose: () => void;
  onChanged: (msg: string) => Promise<void>;
  onError: (err: string) => void;
}) {
  const matCats = categories.filter((c) => c.scope === "material").map((c) => c.name);
  const [name, setName] = useState(material?.name ?? "");
  const [category, setCategory] = useState(material?.category ?? matCats[0] ?? "Starter Kits");
  const [priceInr, setPriceInr] = useState(material?.priceInr ?? 990);
  const [compareAtInr, setCompareAtInr] = useState(
    material?.compareAtInr ? String(material.compareAtInr) : ""
  );
  const [stockQty, setStockQty] = useState(material?.stockQty ?? 20);
  const [courierWeightGrams, setCourierWeightGrams] = useState(
    material?.courierWeightGrams ?? 500
  );
  const [imageUrl, setImageUrl] = useState(material?.imageUrl ?? "");
  const [description, setDescription] = useState(material?.description ?? "");
  const [isFeatured, setIsFeatured] = useState(material?.isFeatured ?? false);
  const [saving, setSaving] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        name,
        category,
        priceInr: Number(priceInr),
        compareAtInr: compareAtInr ? Number(compareAtInr) : null,
        stockQty: Number(stockQty),
        courierWeightGrams: Number(courierWeightGrams),
        imageUrl,
        description,
        isFeatured,
      };
      const url = material ? `/api/admin/materials/${material.id}` : "/api/admin/materials";
      const res = await fetch(url, {
        method: material ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        onError(json.error || "Could not save material");
        return;
      }
      await onChanged(material ? `Updated "${name}".` : `Added "${name}" to store.`);
      onClose();
    } finally {
      setSaving(false);
    }
  }

  return (
    <ModalShell
      subtitle="Material Store Inventory"
      title={material ? "Edit Material Item" : "Add New Material"}
      onClose={onClose}
      maxWidth="max-w-xl"
    >
      <form onSubmit={handleSubmit} className="space-y-3 p-6">
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-semibold text-ink-primary">Item Name</label>
            <input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., Gold Zari Thread Pack"
              className="h-10 w-full rounded-xl border border-ink-primary/15 px-3 text-xs"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-ink-primary">Category</label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="h-10 w-full rounded-xl border border-ink-primary/15 px-3 text-xs"
            >
              {(matCats.length > 0 ? matCats : [category]).map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div>
            <label className="mb-1 block text-xs font-semibold text-ink-primary">Price (₹)</label>
            <input
              required
              type="number"
              min={10}
              value={priceInr}
              onChange={(e) => setPriceInr(Number(e.target.value))}
              className="tabular-nums h-10 w-full rounded-xl border border-ink-primary/15 px-3 text-xs"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-ink-primary">MRP (₹)</label>
            <input
              type="number"
              min={10}
              value={compareAtInr}
              onChange={(e) => setCompareAtInr(e.target.value)}
              placeholder="Optional"
              className="tabular-nums h-10 w-full rounded-xl border border-ink-primary/15 px-3 text-xs"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-ink-primary">Stock</label>
            <input
              required
              type="number"
              min={0}
              value={stockQty}
              onChange={(e) => setStockQty(Number(e.target.value))}
              className="tabular-nums h-10 w-full rounded-xl border border-ink-primary/15 px-3 text-xs"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-ink-primary">Weight (g)</label>
            <input
              required
              type="number"
              min={10}
              value={courierWeightGrams}
              onChange={(e) => setCourierWeightGrams(Number(e.target.value))}
              className="tabular-nums h-10 w-full rounded-xl border border-ink-primary/15 px-3 text-xs"
            />
          </div>
        </div>

        <PhotoUploadField
          label="Product Photo"
          target="materials"
          imageUrl={imageUrl}
          onChangeUrl={(url) => setImageUrl(url)}
        />

        <div>
          <label className="mb-1 block text-xs font-semibold text-ink-primary">Description</label>
          <textarea
            required
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Kit contents and dimensions..."
            className="w-full rounded-xl border border-ink-primary/15 p-3 text-xs"
          />
        </div>

        <label className="flex items-center gap-2 text-xs font-semibold text-ink-primary">
          <input
            type="checkbox"
            checked={isFeatured}
            onChange={(e) => setIsFeatured(e.target.checked)}
          />
          Highlight in featured store section
        </label>

        <div className="flex gap-2 pt-2">
          <button
            type="submit"
            disabled={saving}
            className="h-10 flex-1 rounded-full bg-brand-primary text-xs font-semibold text-brand-on-primary transition hover:bg-brand-hover disabled:opacity-60"
          >
            {saving ? "Saving..." : material ? "Save Changes" : "Add Material"}
          </button>
          <button
            type="button"
            onClick={onClose}
            className="h-10 rounded-full border border-ink-primary/15 px-5 text-xs font-semibold"
          >
            Cancel
          </button>
        </div>
      </form>
    </ModalShell>
  );
}

export function CourseFormModal({
  course,
  onClose,
  onChanged,
  onError,
}: {
  course: Course | null;
  onClose: () => void;
  onChanged: (msg: string) => Promise<void>;
  onError: (err: string) => void;
}) {
  const [title, setTitle] = useState(course?.title ?? "");
  const [level, setLevel] = useState(course?.level ?? "Basic");
  const [mode, setMode] = useState<"Online" | "Studio" | "Hybrid">(
    (course?.mode as "Online" | "Studio" | "Hybrid") ?? "Hybrid"
  );
  const [durationWeeks, setDurationWeeks] = useState(course?.durationWeeks ?? 6);
  const [feeInr, setFeeInr] = useState(course?.feeInr ?? 4500);
  const [summary, setSummary] = useState(course?.summary ?? "");
  const [highlightsText, setHighlightsText] = useState(
    (course?.highlights ?? []).join("\n")
  );
  const [isActive, setIsActive] = useState(course?.isActive ?? true);
  const [saving, setSaving] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        title,
        level,
        mode,
        durationWeeks: Number(durationWeeks),
        feeInr: Number(feeInr),
        summary,
        highlights: highlightsText
          .split("\n")
          .map((s) => s.trim())
          .filter(Boolean),
        isActive,
      };
      const url = course ? `/api/admin/courses/${course.id}` : "/api/admin/courses";
      const res = await fetch(url, {
        method: course ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        onError(json.error || "Could not save class track");
        return;
      }
      await onChanged(course ? `Updated "${title}".` : `Created class "${title}".`);
      onClose();
    } finally {
      setSaving(false);
    }
  }

  return (
    <ModalShell
      subtitle="Tailored Classes for Every Learner"
      title={course ? "Edit Course Track" : "Add New Course Track"}
      onClose={onClose}
      maxWidth="max-w-xl"
    >
      <form onSubmit={handleSubmit} className="space-y-3 p-6">
        <div>
          <label className="mb-1 block text-xs font-semibold text-ink-primary">Course Track Title</label>
          <input
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g., Bridal Zardosi & Cutwork Mastery"
            className="h-10 w-full rounded-xl border border-ink-primary/15 px-3 text-xs"
          />
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div>
            <label className="mb-1 block text-xs font-semibold text-ink-primary">Level</label>
            <input
              required
              value={level}
              onChange={(e) => setLevel(e.target.value)}
              className="h-10 w-full rounded-xl border border-ink-primary/15 px-3 text-xs"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-ink-primary">Mode</label>
            <select
              value={mode}
              onChange={(e) => setMode(e.target.value as "Online" | "Studio" | "Hybrid")}
              className="h-10 w-full rounded-xl border border-ink-primary/15 px-3 text-xs"
            >
              <option value="Hybrid">Hybrid</option>
              <option value="Online">Online</option>
              <option value="Studio">Studio</option>
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-ink-primary">Weeks</label>
            <input
              required
              type="number"
              min={1}
              value={durationWeeks}
              onChange={(e) => setDurationWeeks(Number(e.target.value))}
              className="tabular-nums h-10 w-full rounded-xl border border-ink-primary/15 px-3 text-xs"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-ink-primary">Fee (₹)</label>
            <input
              required
              type="number"
              min={100}
              value={feeInr}
              onChange={(e) => setFeeInr(Number(e.target.value))}
              className="tabular-nums h-10 w-full rounded-xl border border-ink-primary/15 px-3 text-xs"
            />
          </div>
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold text-ink-primary">Summary</label>
          <textarea
            required
            rows={2}
            value={summary}
            onChange={(e) => setSummary(e.target.value)}
            className="w-full rounded-xl border border-ink-primary/15 p-3 text-xs"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold text-ink-primary">
            Highlights (one per line)
          </label>
          <textarea
            rows={3}
            value={highlightsText}
            onChange={(e) => setHighlightsText(e.target.value)}
            placeholder="24 foundational stitches&#10;Live feedback&#10;Certificate included"
            className="w-full rounded-xl border border-ink-primary/15 p-3 text-xs"
          />
        </div>
        <label className="flex items-center gap-2 text-xs font-semibold text-ink-primary">
          <input
            type="checkbox"
            checked={isActive}
            onChange={(e) => setIsActive(e.target.checked)}
          />
          Visible on public storefront
        </label>
        <div className="flex gap-2 pt-2">
          <button
            type="submit"
            disabled={saving}
            className="h-10 flex-1 rounded-full bg-brand-primary text-xs font-semibold text-brand-on-primary transition hover:bg-brand-hover disabled:opacity-60"
          >
            {saving ? "Saving..." : course ? "Save Changes" : "Create Class"}
          </button>
          <button
            type="button"
            onClick={onClose}
            className="h-10 rounded-full border border-ink-primary/15 px-5 text-xs font-semibold"
          >
            Cancel
          </button>
        </div>
      </form>
    </ModalShell>
  );
}

export function ModuleFormModal({
  courseId,
  moduleItem,
  nextOrder,
  onClose,
  onChanged,
  onError,
}: {
  courseId: number;
  moduleItem: CurriculumModule | null;
  nextOrder: number;
  onClose: () => void;
  onChanged: (msg: string) => Promise<void>;
  onError: (err: string) => void;
}) {
  const [moduleOrder, setModuleOrder] = useState(moduleItem?.moduleOrder ?? nextOrder);
  const [title, setTitle] = useState(moduleItem?.title ?? "");
  const [stitchCount, setStitchCount] = useState(moduleItem?.stitchCount ?? 6);
  const [description, setDescription] = useState(moduleItem?.description ?? "");
  const [youtubeTutorialUrl, setYoutubeTutorialUrl] = useState(
    moduleItem?.youtubeTutorialUrl ?? ""
  );
  const [saving, setSaving] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        moduleOrder: Number(moduleOrder),
        title,
        stitchCount: Number(stitchCount),
        description,
        youtubeTutorialUrl: youtubeTutorialUrl.trim() || null,
      };
      const url = moduleItem
        ? `/api/admin/modules/${moduleItem.id}`
        : `/api/admin/courses/${courseId}/modules`;
      const res = await fetch(url, {
        method: moduleItem ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        onError(json.error || "Could not save syllabus module");
        return;
      }
      await onChanged(moduleItem ? `Updated module "${title}".` : `Added module "${title}".`);
      onClose();
    } finally {
      setSaving(false);
    }
  }

  return (
    <ModalShell
      subtitle="Course Syllabus"
      title={moduleItem ? "Edit Syllabus Module" : "Add Syllabus Module"}
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="space-y-3 p-6">
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="mb-1 block text-xs font-semibold text-ink-primary">Order #</label>
            <input
              required
              type="number"
              min={1}
              value={moduleOrder}
              onChange={(e) => setModuleOrder(Number(e.target.value))}
              className="tabular-nums h-10 w-full rounded-xl border border-ink-primary/15 px-3 text-xs"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-ink-primary">Stitches</label>
            <input
              required
              type="number"
              min={1}
              value={stitchCount}
              onChange={(e) => setStitchCount(Number(e.target.value))}
              className="tabular-nums h-10 w-full rounded-xl border border-ink-primary/15 px-3 text-xs"
            />
          </div>
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold text-ink-primary">Module Title</label>
          <input
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="h-10 w-full rounded-xl border border-ink-primary/15 px-3 text-xs"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold text-ink-primary">Description</label>
          <textarea
            required
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="w-full rounded-xl border border-ink-primary/15 p-3 text-xs"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold text-ink-primary">
            Tutorial Video URL <span className="font-normal text-ink-muted">(optional)</span>
          </label>
          <input
            type="url"
            placeholder="https://www.youtube.com/watch?v=..."
            value={youtubeTutorialUrl}
            onChange={(e) => setYoutubeTutorialUrl(e.target.value)}
            className="h-10 w-full rounded-xl border border-ink-primary/15 px-3 text-xs"
          />
        </div>
        <div className="flex gap-2 pt-2">
          <button
            type="submit"
            disabled={saving}
            className="h-10 flex-1 rounded-full bg-brand-primary text-xs font-semibold text-brand-on-primary transition hover:bg-brand-hover"
          >
            {saving ? "Saving..." : moduleItem ? "Save Module" : "Add Module"}
          </button>
          <button
            type="button"
            onClick={onClose}
            className="h-10 rounded-full border border-ink-primary/15 px-5 text-xs font-semibold"
          >
            Cancel
          </button>
        </div>
      </form>
    </ModalShell>
  );
}

export function PortfolioEditModal({
  item,
  categories,
  onClose,
  onChanged,
  onError,
}: {
  item: PortfolioItem;
  categories: StudioCategory[];
  onClose: () => void;
  onChanged: (msg: string) => Promise<void>;
  onError: (err: string) => void;
}) {
  const pfCats = categories.filter((c) => c.scope === "portfolio").map((c) => c.name);
  const [title, setTitle] = useState(item.title);
  const [category, setCategory] = useState(item.category);
  const [imageUrl, setImageUrl] = useState(item.imageUrl);
  const [publicId, setPublicId] = useState(item.cloudinaryPublicId ?? "");
  const [stitchHours, setStitchHours] = useState(item.stitchHours);
  const [craftNotes, setCraftNotes] = useState(item.craftNotes);
  const [isFeatured, setIsFeatured] = useState(item.isFeatured);
  const [saving, setSaving] = useState(false);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch(`/api/admin/portfolio/${item.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          category,
          imageUrl,
          cloudinaryPublicId: publicId,
          stitchHours: Number(stitchHours),
          craftNotes,
          isFeatured,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        onError(json.error || "Could not update portfolio item");
        return;
      }
      await onChanged(`Updated "${title}".`);
      onClose();
    } finally {
      setSaving(false);
    }
  }

  return (
    <ModalShell
      subtitle={`Portfolio Item #${item.id}`}
      title="Edit Bridal Work"
      onClose={onClose}
    >
      <form onSubmit={save} className="space-y-3 p-6">
        <div>
          <label className="mb-1 block text-xs font-semibold text-ink-primary">Title</label>
          <input
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="h-10 w-full rounded-xl border border-ink-primary/15 px-3 text-xs"
          />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="mb-1 block text-xs font-semibold text-ink-primary">Category</label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="h-10 w-full rounded-xl border border-ink-primary/15 px-3 text-xs"
            >
              {Array.from(new Set([...pfCats, category])).map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-ink-primary">
              Stitch Hours
            </label>
            <input
              type="number"
              min={1}
              value={stitchHours}
              onChange={(e) => setStitchHours(Number(e.target.value))}
              className="tabular-nums h-10 w-full rounded-xl border border-ink-primary/15 px-3 text-xs"
            />
          </div>
        </div>

        <PhotoUploadField
          label="Work Photo"
          target="portfolio"
          imageUrl={imageUrl}
          onChangeUrl={(url, pid) => {
            setImageUrl(url);
            if (pid) setPublicId(pid);
          }}
        />

        <div>
          <label className="mb-1 block text-xs font-semibold text-ink-primary">
            Craftsmanship Notes
          </label>
          <textarea
            required
            rows={3}
            value={craftNotes}
            onChange={(e) => setCraftNotes(e.target.value)}
            className="w-full rounded-xl border border-ink-primary/15 p-3 text-xs"
          />
        </div>
        <label className="flex items-center gap-2 text-xs font-semibold text-ink-primary">
          <input
            type="checkbox"
            checked={isFeatured}
            onChange={(e) => setIsFeatured(e.target.checked)}
          />
          Featured in gallery
        </label>
        <div className="flex gap-2 pt-2">
          <button
            type="submit"
            disabled={saving}
            className="h-10 flex-1 rounded-full bg-brand-primary text-xs font-semibold text-brand-on-primary transition hover:bg-brand-hover"
          >
            {saving ? "Saving..." : "Save Changes"}
          </button>
          <button
            type="button"
            onClick={onClose}
            className="h-10 rounded-full border border-ink-primary/15 px-5 text-xs font-semibold"
          >
            Cancel
          </button>
        </div>
      </form>
    </ModalShell>
  );
}

export function ModalShell({
  subtitle,
  title,
  onClose,
  maxWidth = "max-w-lg",
  children,
}: {
  subtitle: string;
  title: string;
  onClose: () => void;
  maxWidth?: string;
  children: React.ReactNode;
}) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink-primary/60 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className={`relative max-h-[90vh] w-full ${maxWidth} overflow-y-auto rounded-2xl border border-ink-primary/10 bg-white shadow-xl`}
      >
        <div className="flex items-center justify-between border-b border-ink-primary/10 bg-brand-wash-soft px-6 py-4">
          <div>
            <p className="text-xs font-semibold text-brand-text uppercase">{subtitle}</p>
            <h3 className="font-display text-2xl font-bold text-ink-primary uppercase">{title}</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-ink-primary/15 bg-white text-ink-primary"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
