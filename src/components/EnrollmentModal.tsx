"use client";

import { useEffect, useState } from "react";
import { Check, MessageCircle, X } from "lucide-react";

import type { StudioSlot } from "@/db/schema";
import { STUDIO_WHATSAPP } from "@/lib/whatsapp";

export interface CourseSummary {
  id: number;
  title: string;
  level: string;
  mode: string;
  durationWeeks: number;
  feeInr: number;
}

interface EnrollmentModalProps {
  open: boolean;
  onClose: () => void;
  courses: CourseSummary[];
  slots: StudioSlot[];
  initialCourseId: number | null;
  initialFreeTrial: boolean;
  defaultEmail?: string;
  defaultName?: string;
}

export function EnrollmentModal({
  open,
  onClose,
  courses,
  slots,
  initialCourseId,
  initialFreeTrial,
  defaultEmail = "",
  defaultName = "",
}: EnrollmentModalProps) {
  const slotOptions =
    slots.length > 0
      ? slots.map((s) => ({ key: s.id, label: `${s.label} (${s.timeRange})`, value: `${s.label} (${s.timeRange})` }))
      : [
          { key: 1, label: "Morning (10:00 AM – 12:00 PM)", value: "Morning (10:00 AM – 12:00 PM)" },
          { key: 2, label: "Afternoon (2:00 PM – 4:00 PM)", value: "Afternoon (2:00 PM – 4:00 PM)" },
          { key: 3, label: "Evening (6:00 PM – 8:00 PM)", value: "Evening (6:00 PM – 8:00 PM)" },
          { key: 4, label: "Weekend (Sat–Sun)", value: "Weekend (Sat–Sun)" },
        ];

  const [courseId, setCourseId] = useState<number | null>(initialCourseId);
  const [isFreeTrial, setIsFreeTrial] = useState(initialFreeTrial);
  const [studentName, setStudentName] = useState(defaultName);
  const [whatsappPhone, setWhatsappPhone] = useState("");
  const [alternatePhone, setAlternatePhone] = useState("");
  const [dateOfBirth, setDateOfBirth] = useState("");
  const [city, setCity] = useState("");
  const [pincode, setPincode] = useState("");
  const [address, setAddress] = useState("");
  const [guardianName, setGuardianName] = useState("");
  const [guardianPhone, setGuardianPhone] = useState("");
  const [email, setEmail] = useState(defaultEmail);
  const [learningMode, setLearningMode] = useState<"Online Live" | "Chennai Studio" | "Hybrid">(
    "Online Live"
  );
  const [experienceLevel, setExperienceLevel] = useState<
    "Complete Beginner" | "Basic Chain Stitch" | "Tailoring Background" | "Intermediate"
  >("Complete Beginner");
  const [preferredSlot, setPreferredSlot] = useState(slotOptions[0].value);
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmation, setConfirmation] = useState<{
    referenceCode: string;
    whatsappUrl: string;
  } | null>(null);

  useEffect(() => {
    if (open) {
      setCourseId(initialCourseId);
      setIsFreeTrial(initialFreeTrial);
      setError(null);
      setConfirmation(null);
    }
  }, [open, initialCourseId, initialFreeTrial]);

  useEffect(() => {
    if (defaultName && !studentName) setStudentName(defaultName);
    if (defaultEmail && !email) setEmail(defaultEmail);
  }, [defaultName, defaultEmail, studentName, email]);

  if (!open) return null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      const res = await fetch("/api/enrollments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          courseId,
          isFreeTrial,
          studentName,
          whatsappPhone,
          alternatePhone: !isFreeTrial ? alternatePhone : "",
          dateOfBirth: !isFreeTrial ? dateOfBirth : "",
          city: !isFreeTrial ? city : "",
          pincode: !isFreeTrial ? pincode : "",
          address: !isFreeTrial ? address : "",
          guardianName: !isFreeTrial ? guardianName : "",
          guardianPhone: !isFreeTrial ? guardianPhone : "",
          email,
          learningMode,
          experienceLevel,
          preferredSlot,
          notes,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not submit registration.");
        return;
      }

      setConfirmation({
        referenceCode: data.enrollment.referenceCode,
        whatsappUrl: data.whatsappUrl,
      });
    } catch {
      setError("Network error while saving your request. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  function handleClose() {
    setConfirmation(null);
    onClose();
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink-primary/60 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Class Enrollment and Free Trial"
      onClick={(e) => {
        if (e.target === e.currentTarget) handleClose();
      }}
    >
      <div className="relative max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-ink-primary/10 bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-ink-primary/10 bg-brand-wash-soft px-6 py-4">
          <div>
            <p className="text-xs font-semibold text-brand-text uppercase">
              Demo Studio · Online Live
            </p>
            <h3 className="font-display text-2xl font-bold text-ink-primary uppercase">
              {isFreeTrial ? "Book Free Aari Trial" : "Enroll in Aari Batch"}
            </h3>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Close modal"
            className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-ink-primary/15 bg-white text-ink-primary hover:bg-brand-wash"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {confirmation ? (
          <div className="space-y-5 p-8 text-center">
            <div className="mx-auto inline-flex h-12 w-12 items-center justify-center rounded-full bg-brand-wash text-brand-text">
              <Check className="h-6 w-6" />
            </div>
            <div>
              <p className="text-xs font-semibold text-brand-text uppercase">
                Saved to Studio Roster
              </p>
              <h4 className="font-display mt-1 text-3xl font-bold text-ink-primary uppercase">
                Reference #{confirmation.referenceCode}
              </h4>
              <p className="mt-2 text-xs text-ink-muted">
                Send your reference ID to WhatsApp ({STUDIO_WHATSAPP.classesDisplay}) to confirm your slot.
              </p>
            </div>
            <div className="flex flex-col justify-center gap-3 sm:flex-row">
              <a
                href={confirmation.whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-10 items-center justify-center gap-2 rounded-full bg-brand-primary px-6 text-xs font-semibold text-brand-on-primary transition hover:bg-brand-hover"
              >
                <MessageCircle className="h-4 w-4" />
                Confirm on WhatsApp
              </a>
              <button
                type="button"
                onClick={handleClose}
                className="inline-flex h-10 items-center justify-center rounded-full border border-ink-primary/15 px-6 text-xs font-semibold text-ink-primary hover:bg-brand-wash-soft"
              >
                Done
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4 p-6">
            <div className="grid grid-cols-2 gap-2 rounded-full bg-brand-wash-soft p-1">
              <button
                type="button"
                onClick={() => setIsFreeTrial(true)}
                className={`h-9 rounded-full text-xs font-semibold transition ${
                  isFreeTrial
                    ? "bg-brand-primary text-brand-on-primary"
                    : "text-ink-muted hover:text-ink-primary"
                }`}
              >
                Free Trial Class
              </button>
              <button
                type="button"
                onClick={() => setIsFreeTrial(false)}
                className={`h-9 rounded-full text-xs font-semibold transition ${
                  !isFreeTrial
                    ? "bg-brand-primary text-brand-on-primary"
                    : "text-ink-muted hover:text-ink-primary"
                }`}
              >
                Full Batch Enrollment
              </button>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-ink-primary">
                  Full Name *
                </label>
                <input
                  required
                  value={studentName}
                  onChange={(e) => setStudentName(e.target.value)}
                  placeholder="Divya Ramesh"
                  className="h-10 w-full rounded-xl border border-ink-primary/15 bg-white px-3 text-xs text-ink-primary outline-none focus:border-brand-primary"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-ink-primary">
                  WhatsApp Number *
                </label>
                <input
                  required
                  value={whatsappPhone}
                  onChange={(e) => setWhatsappPhone(e.target.value)}
                  placeholder="10-digit WhatsApp"
                  className="h-10 w-full rounded-xl border border-ink-primary/15 bg-white px-3 text-xs text-ink-primary outline-none focus:border-brand-primary"
                />
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-ink-primary">
                  Course Track
                </label>
                <select
                  value={courseId ?? ""}
                  onChange={(e) =>
                    setCourseId(e.target.value ? Number(e.target.value) : null)
                  }
                  className="h-10 w-full rounded-xl border border-ink-primary/15 bg-white px-3 text-xs text-ink-primary outline-none focus:border-brand-primary"
                >
                  <option value="">General Free Trial</option>
                  {courses.map((course) => (
                    <option key={course.id} value={course.id}>
                      {course.title} (₹{course.feeInr.toLocaleString("en-IN")})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-ink-primary">
                  Email (Portal Sync)
                </label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="optional@gmail.com"
                  className="h-10 w-full rounded-xl border border-ink-primary/15 bg-white px-3 text-xs text-ink-primary outline-none focus:border-brand-primary"
                />
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-ink-primary">
                  Mode
                </label>
                <select
                  value={learningMode}
                  onChange={(e) =>
                    setLearningMode(
                      e.target.value as "Online Live" | "Chennai Studio" | "Hybrid"
                    )
                  }
                  className="h-10 w-full rounded-xl border border-ink-primary/15 bg-white px-3 text-xs text-ink-primary"
                >
                  <option value="Online Live">Online Live</option>
                  <option value="Chennai Studio">Chennai Studio</option>
                  <option value="Hybrid">Hybrid</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-ink-primary">
                  Level
                </label>
                <select
                  value={experienceLevel}
                  onChange={(e) =>
                    setExperienceLevel(
                      e.target.value as
                        | "Complete Beginner"
                        | "Basic Chain Stitch"
                        | "Tailoring Background"
                        | "Intermediate"
                    )
                  }
                  className="h-10 w-full rounded-xl border border-ink-primary/15 bg-white px-3 text-xs text-ink-primary"
                >
                  <option value="Complete Beginner">Complete Beginner</option>
                  <option value="Basic Chain Stitch">Basic Chain Stitch</option>
                  <option value="Tailoring Background">Tailoring Background</option>
                  <option value="Intermediate">Intermediate</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-ink-primary">
                  Preferred Slot
                </label>
                <select
                  value={preferredSlot}
                  onChange={(e) => setPreferredSlot(e.target.value)}
                  className="h-10 w-full rounded-xl border border-ink-primary/15 bg-white px-3 text-xs text-ink-primary"
                >
                  {slotOptions.map((opt) => (
                    <option key={opt.key} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {!isFreeTrial && (
              <div className="space-y-3 rounded-2xl border border-ink-primary/10 bg-brand-wash-soft p-4">
                <p className="text-[11px] font-bold tracking-wider text-brand-text uppercase">
                  Student Admission Details
                </p>
                <div className="grid gap-2.5 sm:grid-cols-3">
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-ink-primary">
                      Alternate Phone
                    </label>
                    <input
                      value={alternatePhone}
                      onChange={(e) => setAlternatePhone(e.target.value)}
                      placeholder="Secondary number"
                      className="h-9 w-full rounded-xl border border-ink-primary/15 bg-white px-3 text-xs text-ink-primary"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-ink-primary">
                      Date of Birth
                    </label>
                    <input
                      type="date"
                      value={dateOfBirth}
                      onChange={(e) => setDateOfBirth(e.target.value)}
                      className="h-9 w-full rounded-xl border border-ink-primary/15 bg-white px-3 text-xs text-ink-primary"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-ink-primary">
                      City
                    </label>
                    <input
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      placeholder="e.g., Chennai"
                      className="h-9 w-full rounded-xl border border-ink-primary/15 bg-white px-3 text-xs text-ink-primary"
                    />
                  </div>
                </div>
                <div className="grid gap-2.5 sm:grid-cols-3">
                  <div className="sm:col-span-2">
                    <label className="mb-1 block text-[11px] font-semibold text-ink-primary">
                      Residential Address
                    </label>
                    <input
                      value={address}
                      onChange={(e) => setAddress(e.target.value)}
                      placeholder="House / Street / Area"
                      className="h-9 w-full rounded-xl border border-ink-primary/15 bg-white px-3 text-xs text-ink-primary"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-ink-primary">
                      Pincode
                    </label>
                    <input
                      value={pincode}
                      onChange={(e) => setPincode(e.target.value)}
                      placeholder="6-Digit Pincode"
                      className="h-9 w-full rounded-xl border border-ink-primary/15 bg-white px-3 text-xs text-ink-primary"
                    />
                  </div>
                </div>
                <div className="grid gap-2.5 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-ink-primary">
                      Guardian / Parent Name
                    </label>
                    <input
                      value={guardianName}
                      onChange={(e) => setGuardianName(e.target.value)}
                      placeholder="Guardian or Emergency Contact"
                      className="h-9 w-full rounded-xl border border-ink-primary/15 bg-white px-3 text-xs text-ink-primary"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-ink-primary">
                      Guardian Phone
                    </label>
                    <input
                      value={guardianPhone}
                      onChange={(e) => setGuardianPhone(e.target.value)}
                      placeholder="Emergency Contact Number"
                      className="h-9 w-full rounded-xl border border-ink-primary/15 bg-white px-3 text-xs text-ink-primary"
                    />
                  </div>
                </div>
              </div>
            )}

            <div>
              <label className="mb-1 block text-xs font-semibold text-ink-primary">
                Notes (Optional)
              </label>
              <textarea
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Starter kit or timing questions..."
                className="w-full rounded-xl border border-ink-primary/15 bg-white p-3 text-xs text-ink-primary outline-none focus:border-brand-primary"
              />
            </div>

            {error && (
              <p className="rounded-xl bg-red-50 px-3 py-2 text-xs font-semibold text-red-700">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="inline-flex h-11 w-full items-center justify-center rounded-full bg-brand-primary text-xs font-semibold text-brand-on-primary transition hover:bg-brand-hover disabled:opacity-60"
            >
              {submitting
                ? "Saving..."
                : isFreeTrial
                ? "Confirm Free Trial"
                : "Submit Enrollment"}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
