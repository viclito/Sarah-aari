"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  BookOpen,
  CalendarDays,
  CheckCircle2,
  CheckSquare,
  Clock,
  LayoutDashboard,
  Lock,
  LogOut,
  MessageCircle,
  Package,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Upload,
  X,
} from "lucide-react";
import type {
  AttendanceAuditLogRow,
  Course,
  CurriculumModule,
  Enrollment,
  Order,
  OrderItem,
  StudentAttendanceRow,
  StudentKitDispatchRow,
  StudentProgressRow,
  StudioBatch,
  StudioSlot,
} from "@/db/schema";
import { BrandLogo } from "./BrandLogo";
import { PhotoUploadField } from "./PhotoUploadField";
import { isNavbarAdmin, Navbar, type NavbarUser } from "./Navbar";
import { resolveThemedImage, type StudioThemeKey } from "@/lib/theme-shared";
import { formatShortDate } from "@/lib/dates";
import { buildWhatsAppUrl, STUDIO_WHATSAPP } from "@/lib/whatsapp";

interface PortalBatch extends StudioBatch {
  slotLabel: string;
  slotTimeRange: string;
}

interface PortalAttendanceRegisterRow {
  id: string;
  enrollmentId: number;
  batchId: number | null;
  batchName: string;
  attendanceDate: string;
  weekday: string;
  status: "present" | "absent" | "late" | "excused" | "unmarked";
  derivedAbsent: boolean;
}

interface PortalOverviewResponse {
  todayIso?: string;
  portalAccess: "approved" | "admin_preview" | "pending_approval";
  isAdminPreview: boolean;
  user: NavbarUser;
  pendingRequests: Enrollment[];
  availableCourses: Course[];
  availableSlots: StudioSlot[];
  enrollments: Enrollment[];
  courses: Course[];
  modules: CurriculumModule[];
  batches: PortalBatch[];
  attendance: StudentAttendanceRow[];
  attendanceRegister?: PortalAttendanceRegisterRow[];
  attendanceAuditLogs: AttendanceAuditLogRow[];
  attendanceSummary: {
    present: number;
    late: number;
    absent: number;
    excused: number;
    total: number;
    percentage: number | null;
  };
  progress: StudentProgressRow[];
  orders: Array<Order & { items: OrderItem[] }>;
  kitDispatches?: StudentKitDispatchRow[];
}

export type PortalSection = "overview" | "attendance" | "syllabus" | "orders";

const PORTAL_NAV: Array<{
  id: PortalSection;
  href: string;
  label: string;
  mobileLabel: string;
  icon: typeof LayoutDashboard;
}> = [
  { id: "overview", href: "/portal", label: "Overview", mobileLabel: "Home", icon: LayoutDashboard },
  {
    id: "attendance",
    href: "/portal/attendance",
    label: "Attendance & Fees",
    mobileLabel: "Attend",
    icon: CheckSquare,
  },
  {
    id: "syllabus",
    href: "/portal/syllabus",
    label: "Stitch Syllabus",
    mobileLabel: "Syllabus",
    icon: BookOpen,
  },
  {
    id: "orders",
    href: "/portal/orders",
    label: "Class Kits & Orders",
    mobileLabel: "Kits",
    icon: Package,
  },
];

function initials(name: string): string {
  const parts = name.trim().split(/\s+/);
  return ((parts[0]?.[0] ?? "S") + (parts[1]?.[0] ?? parts[0]?.[1] ?? "A")).toUpperCase();
}

export function PortalClient({
  theme,
  initialUser,
  authError,
  section = "overview",
}: {
  theme: StudioThemeKey;
  initialUser: NavbarUser | null;
  authError?: string;
  section?: PortalSection;
}) {
  const [data, setData] = useState<PortalOverviewResponse | null>(null);
  const [attendanceTab, setAttendanceTab] = useState<"attendance" | "fees">("attendance");
  const [attendanceFilter, setAttendanceFilter] = useState<
    "all" | "present" | "absent" | "late" | "excused"
  >("all");
  const [ordersTab, setOrdersTab] = useState<"kits" | "orders">("kits");
  const [loading, setLoading] = useState(Boolean(initialUser));
  const [error, setError] = useState<string | null>(null);

  const [activeSubmission, setActiveSubmission] = useState<{
    enrollmentId: number;
    mod: CurriculumModule;
  } | null>(null);
  const [submissionUrl, setSubmissionUrl] = useState("");
  const [studentNotes, setStudentNotes] = useState("");
  const [saving, setSaving] = useState(false);

  // Student Batch Request form (shown on Waiting screen before batch approval)
  const [reqName, setReqName] = useState(initialUser?.fullName ?? "");
  const [reqPhone, setReqPhone] = useState("");
  const [reqAltPhone, setReqAltPhone] = useState("");
  const [reqDob, setReqDob] = useState("");
  const [reqGuardianName, setReqGuardianName] = useState("");
  const [reqGuardianPhone, setReqGuardianPhone] = useState("");
  const [reqAddress, setReqAddress] = useState("");
  const [reqCity, setReqCity] = useState("");
  const [reqPincode, setReqPincode] = useState("");
  const [reqCourseId, setReqCourseId] = useState("");
  const [reqMode, setReqMode] = useState<"Online Live" | "Chennai Studio" | "Hybrid">("Hybrid");
  const [reqSlot, setReqSlot] = useState("");
  const [reqNotes, setReqNotes] = useState("");
  const [reqSubmitting, setReqSubmitting] = useState(false);
  const [reqMessage, setReqMessage] = useState<string | null>(null);

  async function loadOverview() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/portal/overview");
      if (!res.ok) {
        if (res.status === 401) {
          setData(null);
          return;
        }
        throw new Error("Could not load portal data");
      }
      const json = (await res.json()) as PortalOverviewResponse;
      setData(json);
      if (json.availableSlots?.length && !reqSlot) {
        const s = json.availableSlots[0];
        setReqSlot(`${s.label} (${s.timeRange})`);
      }
      if (json.availableCourses?.length && !reqCourseId) {
        setReqCourseId(String(json.availableCourses[0].id));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load portal");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (initialUser) {
      void loadOverview();
    }
  }, [initialUser]);

  async function handleSubmitPractice(e: React.FormEvent) {
    e.preventDefault();
    if (!activeSubmission) return;
    setSaving(true);
    setError(null);

    try {
      const res = await fetch("/api/portal/progress", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          enrollmentId: activeSubmission.enrollmentId,
          moduleId: activeSubmission.mod.id,
          submissionImageUrl: submissionUrl,
          studentNotes,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Failed to save submission");
        return;
      }
      setActiveSubmission(null);
      setSubmissionUrl("");
      setStudentNotes("");
      await loadOverview();
    } catch {
      setError("Network error submitting practice frame");
    } finally {
      setSaving(false);
    }
  }

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    window.location.href = "/";
  }

  async function handleSubmitBatchRequest(e: React.FormEvent) {
    e.preventDefault();
    if (!initialUser) return;
    setReqSubmitting(true);
    setError(null);
    setReqMessage(null);
    try {
      const slotFallback =
        data?.availableSlots?.[0]
          ? `${data.availableSlots[0].label} (${data.availableSlots[0].timeRange})`
          : "Morning (10:00 AM – 12:00 PM)";
      const res = await fetch("/api/enrollments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          studentName: reqName || initialUser.fullName,
          whatsappPhone: reqPhone,
          alternatePhone: reqAltPhone,
          dateOfBirth: reqDob,
          guardianName: reqGuardianName,
          guardianPhone: reqGuardianPhone,
          address: reqAddress,
          city: reqCity,
          pincode: reqPincode,
          email: initialUser.email,
          courseId: reqCourseId ? Number(reqCourseId) : null,
          isFreeTrial: false,
          learningMode: reqMode,
          experienceLevel: "Complete Beginner",
          preferredSlot: reqSlot || slotFallback,
          notes: reqNotes || "Student portal access request",
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(json.error || "Could not submit batch request");
        return;
      }
      setReqMessage(
        `Request ${json.enrollment?.referenceCode ?? ""} sent to administration. Once your email is added to a batch, refresh this page.`
      );
      setReqPhone("");
      setReqNotes("");
      await loadOverview();
    } finally {
      setReqSubmitting(false);
    }
  }

  const summary = useMemo(() => {
    const enrollments = data?.enrollments ?? [];
    const courses = data?.courses ?? [];
    const modules = data?.modules ?? [];
    const progress = data?.progress ?? [];
    const orders = data?.orders ?? [];
    const kitDispatches = data?.kitDispatches ?? [];

    const allModuleSlots = enrollments.flatMap((enr) => {
      const courseMods = modules.filter((m) => m.courseId === enr.courseId);
      return courseMods.map((mod) => {
        const prog = progress.find(
          (p) => p.enrollmentId === enr.id && p.moduleId === mod.id
        );
        return {
          enrollment: enr,
          mod,
          prog,
          status: prog?.status ?? ("not_started" as const),
        };
      });
    });

    const notStarted = allModuleSlots.filter((s) => s.status === "not_started");
    const submitted = allModuleSlots.filter((s) => s.status === "submitted");
    const needsRevision = allModuleSlots.filter((s) => s.status === "needs_revision");
    const approved = allModuleSlots.filter((s) => s.status === "approved");
    const masteryPct =
      allModuleSlots.length > 0
        ? Math.round((approved.length / allModuleSlots.length) * 100)
        : 0;

    return {
      enrollments,
      courses,
      modules,
      progress,
      orders,
      kitDispatches,
      allModuleSlots,
      notStarted,
      submitted,
      needsRevision,
      approved,
      masteryPct,
    };
  }, [data]);

  if (!initialUser) {
    return (
      <>
        <Navbar user={null} />
        <PortalGatewayBackdrop theme={theme} step={1}>
          <div className="space-y-6">
            <div>
              <div className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-brand-wash text-brand-text">
                <Lock className="h-5 w-5" />
              </div>
              <p className="mt-4 text-[11px] font-bold tracking-wider text-brand-text uppercase">
                Student Identity Verification
              </p>
              <h2 className="font-display mt-1 text-3xl font-bold text-ink-primary uppercase">
                Sign In to Student Portal
              </h2>
              <p className="mt-2 text-xs leading-relaxed text-ink-muted text-pretty">
                Access your assigned batch schedule, daily attendance register, fee statement, and
                stitch feedback using the Google email ID registered with Sarah Ann Aari Studio.
              </p>
            </div>

            {authError && (
              <p className="rounded-xl bg-red-50 px-3.5 py-2.5 text-xs font-semibold text-red-700">
                Sign-in did not complete ({authError}). Please try again.
              </p>
            )}

            <a
              href="/api/auth/google"
              className="inline-flex h-12 w-full items-center justify-center gap-2.5 rounded-full bg-brand-primary text-xs font-semibold text-brand-on-primary shadow-sm transition hover:bg-brand-hover"
            >
              <ShieldCheck className="h-4 w-4" />
              Continue with Google
            </a>

            <div className="rounded-2xl border border-ink-primary/10 bg-brand-canvas p-4 text-xs text-ink-muted">
              New student? Sign in with Google first to link your email, or{" "}
              <Link href="/#classes" className="font-semibold text-brand-text underline">
                browse studio classes &amp; fee tracks
              </Link>
              . Just buying Aari materials?{" "}
              <Link href="/account" className="font-semibold text-brand-text underline">
                Open Buyer Account
              </Link>{" "}
              or{" "}
              <Link href="/track" className="font-semibold text-brand-text underline">
                Track Order
              </Link>
              .
            </div>
          </div>
        </PortalGatewayBackdrop>
      </>
    );
  }

  const activeNav = PORTAL_NAV.find((n) => n.id === section) ?? PORTAL_NAV[0];

  if (!loading && data?.portalAccess === "pending_approval") {
    const pendingList = data.pendingRequests ?? [];
    const availCourses = data.availableCourses ?? [];
    const availSlots = data.availableSlots ?? [];
    const hasSubmittedRequest = pendingList.length > 0;
    const latestReq = pendingList[0];

    return (
      <>
        <Navbar user={initialUser} />
        <PortalGatewayBackdrop theme={theme} step={hasSubmittedRequest ? 2 : 1}>
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="truncate rounded-full bg-brand-canvas px-3 py-1 text-[11px] font-semibold text-ink-muted">
                {initialUser.email}
              </span>
            </div>

            <div>
              <h2 className="font-display text-3xl font-bold text-ink-primary uppercase">
                {hasSubmittedRequest
                  ? "Wait for Administration Approval"
                  : "Request Batch Placement"}
              </h2>
              <p className="mt-1.5 text-xs leading-relaxed text-ink-muted text-pretty">
                {hasSubmittedRequest ? (
                  <>
                    Your request is queued with our academy team. As soon as an administrator links{" "}
                    <strong className="text-ink-primary">{initialUser.email}</strong> to your assigned
                    batch, your full student dashboard will unlock automatically.
                  </>
                ) : (
                  <>
                    Signed in as <strong className="text-ink-primary">{initialUser.email}</strong>.
                    Only students whose email has been added to a batch by studio administration can
                    access the portal. Submit your admission details below for approval.
                  </>
                )}
              </p>
            </div>

            {reqMessage && (
              <div className="flex items-center gap-2 rounded-xl border border-brand-primary/20 bg-brand-wash px-4 py-3 text-xs font-semibold text-brand-deep">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>{reqMessage}</span>
              </div>
            )}

            {error && (
              <p className="rounded-xl bg-red-50 px-4 py-2.5 text-xs font-semibold text-red-700">
                {error}
              </p>
            )}

            {hasSubmittedRequest ? (
              <div className="space-y-4">
                {/* EXECUTIVE APPROVAL TRACKER */}
                <div className="space-y-2.5 rounded-2xl border border-ink-primary/10 bg-brand-canvas p-4">
                  <div className="flex items-center gap-3 text-xs">
                    <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brand-primary text-brand-on-primary">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                    </span>
                    <div className="min-w-0">
                      <p className="font-bold text-ink-primary">Google Account Verified</p>
                      <p className="truncate text-[11px] text-ink-muted">{initialUser.email}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3 text-xs">
                    <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brand-primary text-brand-on-primary">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                    </span>
                    <div className="min-w-0">
                      <p className="font-bold text-ink-primary">
                        Request Recorded ({latestReq.referenceCode})
                      </p>
                      <p className="text-[11px] text-ink-muted">
                        {latestReq.learningMode} · {latestReq.preferredSlot}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3 text-xs">
                    <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 border-brand-primary bg-white text-brand-text">
                      <Clock className="h-3.5 w-3.5" />
                    </span>
                    <div>
                      <p className="font-bold text-brand-text">
                        Administration Batch Placement (In Progress)
                      </p>
                      <p className="text-[11px] text-ink-muted">
                        Waiting for studio coordinator to assign your batch.
                      </p>
                    </div>
                  </div>
                </div>

                {pendingList.length > 1 && (
                  <p className="text-[11px] text-ink-muted">
                    {pendingList.length} pending requests linked to this account.
                  </p>
                )}

                <a
                  href={buildWhatsAppUrl(
                    STUDIO_WHATSAPP.classes,
                    `Hello Sarah Ann Aari Studio, I submitted batch request ${latestReq.referenceCode} from ${initialUser.email} and am awaiting batch approval.`
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-full border border-brand-primary/25 bg-brand-wash text-xs font-semibold text-brand-deep transition hover:bg-brand-on-dark"
                >
                  <MessageCircle className="h-4 w-4" />
                  Contact Studio Desk on WhatsApp
                </a>
              </div>
            ) : (
              <form
                onSubmit={handleSubmitBatchRequest}
                className="space-y-3 rounded-2xl border border-ink-primary/10 bg-brand-canvas p-4 sm:p-5"
              >
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-ink-primary">
                      Full Name *
                    </label>
                    <input
                      required
                      value={reqName}
                      onChange={(e) => setReqName(e.target.value)}
                      placeholder="Your Full Name"
                      className="h-10 w-full rounded-xl border border-ink-primary/15 bg-white px-3 text-xs text-ink-primary"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-ink-primary">
                      WhatsApp Phone *
                    </label>
                    <input
                      required
                      value={reqPhone}
                      onChange={(e) => setReqPhone(e.target.value)}
                      placeholder="10-Digit Number"
                      className="h-10 w-full rounded-xl border border-ink-primary/15 bg-white px-3 text-xs text-ink-primary"
                    />
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-ink-primary">
                      Alternate Phone
                    </label>
                    <input
                      value={reqAltPhone}
                      onChange={(e) => setReqAltPhone(e.target.value)}
                      placeholder="Optional Secondary Number"
                      className="h-10 w-full rounded-xl border border-ink-primary/15 bg-white px-3 text-xs text-ink-primary"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-ink-primary">
                      Date of Birth *
                    </label>
                    <input
                      type="date"
                      required
                      value={reqDob}
                      onChange={(e) => setReqDob(e.target.value)}
                      className="h-10 w-full rounded-xl border border-ink-primary/15 bg-white px-3 text-xs text-ink-primary"
                    />
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-ink-primary">
                      Guardian / Parent Name *
                    </label>
                    <input
                      required
                      value={reqGuardianName}
                      onChange={(e) => setReqGuardianName(e.target.value)}
                      placeholder="Parent or Spouse Name"
                      className="h-10 w-full rounded-xl border border-ink-primary/15 bg-white px-3 text-xs text-ink-primary"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-ink-primary">
                      Guardian Phone *
                    </label>
                    <input
                      required
                      value={reqGuardianPhone}
                      onChange={(e) => setReqGuardianPhone(e.target.value)}
                      placeholder="Emergency Contact Number"
                      className="h-10 w-full rounded-xl border border-ink-primary/15 bg-white px-3 text-xs text-ink-primary"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-ink-primary">
                    Residential Address *
                  </label>
                  <input
                    required
                    value={reqAddress}
                    onChange={(e) => setReqAddress(e.target.value)}
                    placeholder="House / Street / Area"
                    className="h-10 w-full rounded-xl border border-ink-primary/15 bg-white px-3 text-xs text-ink-primary"
                  />
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-ink-primary">
                      City *
                    </label>
                    <input
                      required
                      value={reqCity}
                      onChange={(e) => setReqCity(e.target.value)}
                      placeholder="e.g., Chennai"
                      className="h-10 w-full rounded-xl border border-ink-primary/15 bg-white px-3 text-xs text-ink-primary"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-ink-primary">
                      Pincode *
                    </label>
                    <input
                      required
                      value={reqPincode}
                      onChange={(e) => setReqPincode(e.target.value)}
                      placeholder="6-Digit Pincode"
                      className="h-10 w-full rounded-xl border border-ink-primary/15 bg-white px-3 text-xs text-ink-primary"
                    />
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-ink-primary">
                      Course Track
                    </label>
                    <select
                      value={reqCourseId}
                      onChange={(e) => setReqCourseId(e.target.value)}
                      className="h-10 w-full rounded-xl border border-ink-primary/15 bg-white px-3 text-xs text-ink-primary"
                    >
                      <option value="">General Aari Batch</option>
                      {availCourses.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.title}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-ink-primary">
                      Learning Mode
                    </label>
                    <select
                      value={reqMode}
                      onChange={(e) =>
                        setReqMode(
                          e.target.value as "Online Live" | "Chennai Studio" | "Hybrid"
                        )
                      }
                      className="h-10 w-full rounded-xl border border-ink-primary/15 bg-white px-3 text-xs text-ink-primary"
                    >
                      <option value="Hybrid">Hybrid</option>
                      <option value="Chennai Studio">Chennai Studio</option>
                      <option value="Online Live">Online Live</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-ink-primary">
                    Preferred Batch Slot
                  </label>
                  <select
                    value={reqSlot}
                    onChange={(e) => setReqSlot(e.target.value)}
                    className="h-10 w-full rounded-xl border border-ink-primary/15 bg-white px-3 text-xs text-ink-primary"
                  >
                    {availSlots.length > 0 ? (
                      availSlots.map((s) => (
                        <option key={s.id} value={`${s.label} (${s.timeRange})`}>
                          {s.label} ({s.timeRange})
                        </option>
                      ))
                    ) : (
                      <option value="Morning (10:00 AM – 12:00 PM)">
                        Morning (10:00 AM – 12:00 PM)
                      </option>
                    )}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-ink-primary">
                    Note to Administration (Optional)
                  </label>
                  <input
                    value={reqNotes}
                    onChange={(e) => setReqNotes(e.target.value)}
                    placeholder="e.g., Joined Weekend Bridal batch, paid advance fee"
                    className="h-10 w-full rounded-xl border border-ink-primary/15 bg-white px-3 text-xs text-ink-primary"
                  />
                </div>

                <button
                  type="submit"
                  disabled={reqSubmitting}
                  className="inline-flex h-11 w-full items-center justify-center rounded-full bg-brand-primary text-xs font-semibold text-brand-on-primary transition hover:bg-brand-hover disabled:opacity-60"
                >
                  {reqSubmitting ? "Submitting Request..." : "Submit Batch Access Request"}
                </button>
              </form>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-ink-primary/10 pt-4">
              <button
                type="button"
                onClick={() => void loadOverview()}
                className="inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-full bg-brand-primary px-4 text-xs font-semibold text-brand-on-primary transition hover:bg-brand-hover"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Check Approval Status
              </button>
              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex h-10 items-center justify-center gap-1.5 rounded-full border border-ink-primary/15 bg-white px-4 text-xs font-semibold text-ink-primary hover:bg-brand-canvas"
              >
                <LogOut className="h-3.5 w-3.5" />
                Switch Account
              </button>
            </div>
          </div>
        </PortalGatewayBackdrop>
      </>
    );
  }

  return (
    <div className="min-h-screen bg-brand-canvas text-ink-primary lg:flex">
      {/* DESKTOP SIDEBAR */}
      <aside className="hidden lg:sticky lg:top-0 lg:flex lg:h-screen lg:w-64 lg:shrink-0 lg:flex-col lg:justify-between lg:overflow-y-auto border-r border-ink-primary/10 bg-white">
        <div>
          <div className="flex h-16 items-center justify-between border-b border-ink-primary/10 px-6">
            <BrandLogo short size="sm" />
            <span className="rounded-full bg-brand-wash px-2.5 py-0.5 text-[10px] font-bold text-brand-text uppercase">
              Student
            </span>
          </div>

          <div className="p-4">
            <p className="px-3 text-[11px] font-semibold tracking-wider text-ink-muted uppercase">
              Learning
            </p>
            <nav className="mt-2 space-y-1">
              {PORTAL_NAV.map((item) => {
                const Icon = item.icon;
                const active = section === item.id;
                return (
                  <Link
                    key={item.id}
                    href={item.href}
                    className={`flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left text-xs font-semibold transition ${
                      active
                        ? "bg-brand-wash text-brand-deep"
                        : "text-ink-muted hover:bg-brand-canvas hover:text-ink-primary"
                    }`}
                  >
                    <span className="flex items-center gap-2.5">
                      <Icon className="h-4 w-4" />
                      {item.label}
                    </span>
                  </Link>
                );
              })}
            </nav>

            <p className="mt-6 px-3 text-[11px] font-semibold tracking-wider text-ink-muted uppercase">
              Studio
            </p>
            <div className="mt-2 space-y-1">
              <Link
                href="/"
                className="flex items-center justify-between rounded-xl px-3 py-2 text-xs font-semibold text-ink-muted hover:bg-brand-canvas hover:text-ink-primary"
              >
                <span>Storefront Home</span>
                <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
              {isNavbarAdmin(initialUser) ? (
                <Link
                  href="/admin"
                  className="flex items-center justify-between rounded-xl px-3 py-2 text-xs font-semibold text-brand-text hover:bg-brand-wash"
                >
                  <span className="flex items-center gap-2">
                    <ShieldCheck className="h-3.5 w-3.5" />
                    Admin Workspace
                  </span>
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </Link>
              ) : (
                <Link
                  href="/admin"
                  className="flex items-center justify-between rounded-xl px-3 py-2 text-xs font-semibold text-ink-muted hover:bg-brand-canvas hover:text-ink-primary"
                >
                  <span>
                    {initialUser.adminStatus === "pending"
                      ? "Admin Request Pending"
                      : "Request Admin Access"}
                  </span>
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </Link>
              )}
            </div>
          </div>
        </div>

        <div className="border-t border-ink-primary/10 p-4">
          <div className="flex items-center justify-between gap-2 rounded-xl bg-brand-canvas p-3">
            <div className="flex min-w-0 items-center gap-2.5">
              <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand-primary text-xs font-bold text-brand-on-primary">
                {initials(initialUser.fullName)}
              </span>
              <div className="min-w-0">
                <p className="truncate text-xs font-bold text-ink-primary">
                  {initialUser.fullName}
                </p>
                <p className="truncate text-[11px] text-ink-muted">{initialUser.email}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              aria-label="Sign out"
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-ink-muted hover:bg-white hover:text-ink-primary"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* MOBILE TOP BAR */}
      <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-2 border-b border-ink-primary/10 bg-white/95 px-3 backdrop-blur-md lg:hidden">
        <div className="flex min-w-0 items-center gap-1.5">
          <BrandLogo short size="sm" />
          <span className="truncate text-xs font-semibold text-brand-text">· {activeNav.mobileLabel}</span>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          {isNavbarAdmin(initialUser) && (
            <Link
              href="/admin"
              className="inline-flex h-8 items-center rounded-full bg-brand-wash px-2.5 text-[11px] font-bold text-brand-text"
            >
              Admin
            </Link>
          )}
          <button
            type="button"
            onClick={() => void loadOverview()}
            aria-label="Refresh"
            className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-ink-primary/15 text-ink-primary"
          >
            <RefreshCw className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={handleLogout}
            aria-label="Sign out"
            className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-ink-primary/15 text-ink-primary"
          >
            <LogOut className="h-3.5 w-3.5" />
          </button>
        </div>
      </header>

      {/* MAIN CONTENT */}
      <main className="min-w-0 flex-1 px-0 pt-0 pb-24 sm:p-6 lg:p-8 lg:pb-10">
        <div className="mb-5 hidden items-center justify-between border-b border-ink-primary/10 bg-white px-6 py-3.5 lg:-mx-8 lg:-mt-8 lg:mb-6 lg:flex">
          <div>
            <h1 className="text-lg font-bold leading-tight tracking-tight text-ink-primary xl:text-[20px]">
              {activeNav.label}
            </h1>
            <p className="mt-1 text-[11px] leading-snug text-ink-muted">
              Welcome back, {initialUser.fullName}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void loadOverview()}
              aria-label="Refresh"
              title="Refresh"
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-ink-primary/12 bg-white text-ink-muted shadow-2xs transition hover:border-ink-primary/25 hover:bg-brand-canvas/60 hover:text-ink-primary"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            </button>
            <Link
              href="/#materials"
              className="inline-flex h-8 items-center rounded-lg bg-brand-primary px-3.5 text-xs font-semibold text-brand-on-primary shadow-2xs transition hover:bg-brand-hover"
            >
              Shop Kits
            </Link>
          </div>
        </div>

        {data?.portalAccess === "admin_preview" && (
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-none border-y border-brand-primary/20 bg-brand-wash px-3.5 py-2.5 text-xs font-semibold text-brand-deep sm:mb-4 sm:rounded-xl sm:border sm:px-4">
            <span>
              Admin Preview Mode — Student users must be added to a studio batch by email to open
              this portal.
            </span>
            <Link href="/admin/batches" className="underline">
              Manage Batches &amp; Students →
            </Link>
          </div>
        )}

        {error && (
          <p className="mb-4 rounded-xl bg-red-50 px-4 py-3 text-xs font-semibold text-red-700">
            {error}
          </p>
        )}

        {loading ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[1, 2, 3, 4].map((n) => (
              <div key={n} className="h-28 animate-pulse rounded-2xl bg-white" />
            ))}
          </div>
        ) : section === "overview" ? (() => {
          const primaryEnrollment = summary.enrollments[0];
          const primaryBatch = primaryEnrollment
            ? (data?.batches ?? []).find((b) => b.id === primaryEnrollment.batchId)
            : undefined;
          const totalCourseFee = summary.enrollments.reduce(
            (sum, e) => sum + (e.feeTotalInr ?? 0),
            0
          );
          const totalPaidFee = summary.enrollments.reduce(
            (sum, e) => sum + (e.feePaidInr ?? 0),
            0
          );
          const totalBalance = Math.max(0, totalCourseFee - totalPaidFee);
          const recentAttendance = (data?.attendanceRegister ?? []).slice(0, 5);
          const latestKit = summary.kitDispatches[0];

          return (
            <div className="space-y-4 sm:space-y-6">
              {/* ACTIVE BATCH / ENROLLMENT SUMMARY BANNER */}
              <section className="flex flex-col justify-between gap-4 rounded-none border-y border-ink-primary/12 bg-white px-4 py-4 shadow-2xs sm:flex-row sm:items-center sm:rounded-2xl sm:border sm:px-6 sm:py-5">
                <div className="min-w-0">
                  {primaryEnrollment ? (
                    <>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="inline-flex items-center rounded-md bg-brand-wash px-2 py-0.5 text-[10px] font-bold tracking-wider text-brand-deep uppercase">
                          {primaryBatch?.batchCode ?? primaryEnrollment.referenceCode}
                        </span>
                        <span className="inline-flex items-center rounded-md bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 capitalize ring-1 ring-emerald-200/70">
                          {primaryEnrollment.status}
                        </span>
                        <span className="text-[11px] font-medium text-ink-muted">
                          {primaryEnrollment.learningMode}
                        </span>
                      </div>
                      <h2 className="mt-1.5 truncate text-lg font-bold tracking-tight text-ink-primary sm:text-xl">
                        {primaryBatch?.name ?? primaryEnrollment.preferredSlot}
                      </h2>
                      <p className="mt-0.5 text-xs text-ink-muted">
                        {primaryBatch
                          ? `${primaryBatch.slotLabel}${
                              primaryBatch.slotTimeRange ? ` (${primaryBatch.slotTimeRange})` : ""
                            } · Instructor: ${primaryBatch.instructorName}`
                          : "Batch timing assigned by studio administration"}
                      </p>
                    </>
                  ) : (
                    <>
                      <p className="text-[11px] font-bold tracking-wider text-brand-text uppercase">
                        Student Workspace
                      </p>
                      <h2 className="mt-0.5 text-lg font-bold tracking-tight text-ink-primary">
                        Welcome, {initialUser.fullName}
                      </h2>
                      <p className="mt-0.5 text-xs text-ink-muted">
                        No active batch linked to <strong>{initialUser.email}</strong> yet.
                      </p>
                    </>
                  )}
                </div>

                <div className="flex shrink-0 flex-wrap items-center gap-2">
                  <Link
                    href="/portal/syllabus"
                    className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-brand-primary px-3.5 text-xs font-semibold text-brand-on-primary shadow-2xs transition hover:bg-brand-hover"
                  >
                    <Upload className="h-3.5 w-3.5" />
                    Submit Practice
                  </Link>
                  <Link
                    href="/portal/attendance"
                    className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-ink-primary/15 bg-white px-3.5 text-xs font-semibold text-ink-primary transition hover:bg-brand-canvas/60"
                  >
                    <CalendarDays className="h-3.5 w-3.5 text-ink-muted" />
                    Attendance
                  </Link>
                </div>
              </section>

              {/* 4 UNIFORM EXECUTIVE KPI CARDS */}
              <div className="grid grid-cols-2 gap-2 px-2 sm:gap-4 sm:p-0 lg:grid-cols-4">
                <Link
                  href="/portal/syllabus"
                  className="flex flex-col justify-between rounded-xl border border-ink-primary/12 bg-white p-4 shadow-2xs transition hover:border-brand-primary/35 sm:rounded-2xl sm:p-5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold text-ink-muted">Course Mastery</span>
                    <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-brand-wash text-brand-deep">
                      <BookOpen className="h-3.5 w-3.5" />
                    </span>
                  </div>
                  <p className="tabular-nums mt-2 text-2xl font-bold tracking-tight text-ink-primary sm:text-3xl">
                    {summary.masteryPct}%
                  </p>
                  <div className="mt-2.5 space-y-1.5">
                    <div className="h-1.5 overflow-hidden rounded-full bg-brand-canvas">
                      <div
                        className="h-full rounded-full bg-brand-primary transition-all"
                        style={{ width: `${summary.masteryPct}%` }}
                      />
                    </div>
                    <p className="text-[11px] text-ink-muted tabular-nums">
                      {summary.approved.length} of {summary.allModuleSlots.length} approved
                    </p>
                  </div>
                </Link>

                <Link
                  href="/portal/attendance"
                  className="flex flex-col justify-between rounded-xl border border-ink-primary/12 bg-white p-4 shadow-2xs transition hover:border-brand-primary/35 sm:rounded-2xl sm:p-5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold text-ink-muted">Attendance</span>
                    <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700">
                      <CheckSquare className="h-3.5 w-3.5" />
                    </span>
                  </div>
                  <p className="tabular-nums mt-2 text-2xl font-bold tracking-tight text-ink-primary sm:text-3xl">
                    {data?.attendanceSummary?.percentage !== null &&
                    data?.attendanceSummary?.percentage !== undefined
                      ? `${data.attendanceSummary.percentage}%`
                      : "—"}
                  </p>
                  <p className="mt-2.5 text-[11px] text-ink-muted tabular-nums">
                    {(data?.attendanceSummary?.present ?? 0) + (data?.attendanceSummary?.late ?? 0)}{" "}
                    present ·{" "}
                    <span
                      className={
                        (data?.attendanceSummary?.absent ?? 0) > 0
                          ? "font-semibold text-red-700"
                          : ""
                      }
                    >
                      {data?.attendanceSummary?.absent ?? 0} absent
                    </span>
                  </p>
                </Link>

                <Link
                  href="/portal/attendance"
                  className="flex flex-col justify-between rounded-xl border border-ink-primary/12 bg-white p-4 shadow-2xs transition hover:border-brand-primary/35 sm:rounded-2xl sm:p-5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold text-ink-muted">Fee Balance</span>
                    <span
                      className={`inline-flex h-7 w-7 items-center justify-center rounded-lg ${
                        totalBalance > 0
                          ? "bg-red-50 text-red-700"
                          : "bg-emerald-50 text-emerald-700"
                      }`}
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                    </span>
                  </div>
                  <p
                    className={`tabular-nums mt-2 text-2xl font-bold tracking-tight sm:text-3xl ${
                      totalBalance > 0 ? "text-red-700" : "text-ink-primary"
                    }`}
                  >
                    {totalBalance > 0 ? `₹${totalBalance.toLocaleString("en-IN")}` : "Paid"}
                  </p>
                  <p className="mt-2.5 text-[11px] text-ink-muted tabular-nums">
                    Paid ₹{totalPaidFee.toLocaleString("en-IN")} of ₹
                    {totalCourseFee.toLocaleString("en-IN")}
                  </p>
                </Link>

                <Link
                  href="/portal/orders"
                  className="flex flex-col justify-between rounded-xl border border-ink-primary/12 bg-white p-4 shadow-2xs transition hover:border-brand-primary/35 sm:rounded-2xl sm:p-5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold text-ink-muted">Kits &amp; Orders</span>
                    <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-brand-canvas text-ink-primary">
                      <Package className="h-3.5 w-3.5" />
                    </span>
                  </div>
                  <p className="tabular-nums mt-2 text-2xl font-bold tracking-tight text-ink-primary sm:text-3xl">
                    {summary.kitDispatches.length + summary.orders.length}
                  </p>
                  <p className="mt-2.5 text-[11px] text-ink-muted tabular-nums">
                    {summary.kitDispatches.length} class kit(s) · {summary.orders.length} store
                  </p>
                </Link>
              </div>

              {/* MAIN 2-COLUMN WORKSPACE GRID */}
              <div className="grid grid-cols-1 gap-4 sm:gap-5 lg:grid-cols-12">
                {/* LEFT: MODULE PROGRESS BOARD */}
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4 lg:col-span-8">
                  <StudentStageColumn
                    title="To Practice"
                    count={summary.notStarted.length}
                    tone="neutral"
                    emptyText="All modules started"
                    items={summary.notStarted.slice(0, 3)}
                    onAction={(slot) => {
                      setError(null);
                      setActiveSubmission({ enrollmentId: slot.enrollment.id, mod: slot.mod });
                      setSubmissionUrl("");
                      setStudentNotes("");
                    }}
                  />
                  <StudentStageColumn
                    title="Submitted"
                    count={summary.submitted.length}
                    tone="amber"
                    emptyText="No frames awaiting review"
                    items={summary.submitted.slice(0, 3)}
                    onAction={(slot) => {
                      setError(null);
                      setActiveSubmission({ enrollmentId: slot.enrollment.id, mod: slot.mod });
                      setSubmissionUrl(slot.prog?.submissionImageUrl ?? "");
                      setStudentNotes(slot.prog?.studentNotes ?? "");
                    }}
                  />
                  <StudentStageColumn
                    title="Needs Revision"
                    count={summary.needsRevision.length}
                    tone="red"
                    emptyText="No revisions requested"
                    items={summary.needsRevision.slice(0, 3)}
                    onAction={(slot) => {
                      setError(null);
                      setActiveSubmission({ enrollmentId: slot.enrollment.id, mod: slot.mod });
                      setSubmissionUrl(slot.prog?.submissionImageUrl ?? "");
                      setStudentNotes(slot.prog?.studentNotes ?? "");
                    }}
                  />
                  <StudentStageColumn
                    title="Approved"
                    count={summary.approved.length}
                    tone="emerald"
                    emptyText="Complete your first module"
                    items={summary.approved.slice(0, 3)}
                    done
                    onAction={(slot) => {
                      setError(null);
                      setActiveSubmission({ enrollmentId: slot.enrollment.id, mod: slot.mod });
                      setSubmissionUrl(slot.prog?.submissionImageUrl ?? "");
                      setStudentNotes(slot.prog?.studentNotes ?? "");
                    }}
                  />
                </div>

                {/* RIGHT: RECENT ATTENDANCE & CLASS KIT SNAPSHOT */}
                <div className="space-y-4 lg:col-span-4">
                  <div className="overflow-hidden rounded-none border-y border-ink-primary/12 bg-white shadow-2xs sm:rounded-2xl sm:border">
                    <div className="flex items-center justify-between border-b border-ink-primary/10 px-4 py-3">
                      <h3 className="text-xs font-bold tracking-wider text-ink-primary uppercase">
                        Recent Attendance
                      </h3>
                      <Link
                        href="/portal/attendance"
                        className="text-[11px] font-semibold text-brand-text hover:underline"
                      >
                        Full register →
                      </Link>
                    </div>
                    {recentAttendance.length === 0 ? (
                      <p className="px-4 py-6 text-center text-xs text-ink-muted">
                        No scheduled sessions yet.
                      </p>
                    ) : (
                      <div className="divide-y divide-ink-primary/10">
                        {recentAttendance.map((att) => (
                          <div
                            key={att.id}
                            className={`flex items-center justify-between px-4 py-2.5 text-xs ${
                              att.status === "absent" ? "bg-red-50/45" : ""
                            }`}
                          >
                            <span className="tabular-nums font-medium text-ink-primary">
                              {formatShortDate(att.attendanceDate)}{" "}
                              <span className="text-ink-muted">· {att.weekday}</span>
                            </span>
                            <span
                              className={`rounded-md px-2 py-0.5 text-[10px] font-bold uppercase ${
                                att.status === "present"
                                  ? "bg-emerald-50 text-emerald-700"
                                  : att.status === "absent"
                                  ? "bg-red-100 text-red-700"
                                  : att.status === "late"
                                  ? "bg-amber-50 text-amber-700"
                                  : att.status === "excused"
                                  ? "bg-sky-50 text-sky-700"
                                  : "bg-brand-canvas text-ink-muted"
                              }`}
                            >
                              {att.status === "unmarked" ? "Pending" : att.status}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="overflow-hidden rounded-none border-y border-ink-primary/12 bg-white shadow-2xs sm:rounded-2xl sm:border">
                    <div className="flex items-center justify-between border-b border-ink-primary/10 px-4 py-3">
                      <h3 className="text-xs font-bold tracking-wider text-ink-primary uppercase">
                        Class Kit Status
                      </h3>
                      <Link
                        href="/portal/orders"
                        className="text-[11px] font-semibold text-brand-text hover:underline"
                      >
                        View all →
                      </Link>
                    </div>
                    {latestKit ? (
                      <div className="space-y-2 p-4 text-xs">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-brand-text tabular-nums">
                            {latestKit.dispatchCode}
                          </span>
                          <span className="rounded-md bg-brand-wash px-2 py-0.5 text-[10px] font-bold text-brand-deep uppercase">
                            {latestKit.dispatchStatus.replace("_", " ")}
                          </span>
                        </div>
                        <p className="font-semibold text-ink-primary">{latestKit.kitTitle}</p>
                        <p className="text-[11px] text-ink-muted">
                          {latestKit.deliveryMode === "studio_handover"
                            ? "Studio Handover"
                            : "Courier Dispatch"}
                          {latestKit.trackingNumber
                            ? ` · Tracking: ${latestKit.trackingNumber}`
                            : ""}
                        </p>
                      </div>
                    ) : (
                      <p className="px-4 py-5 text-center text-xs text-ink-muted">
                        No class kit dispatched yet.
                      </p>
                    )}
                  </div>
                </div>
              </div>
            </div>
          );
        })() : section === "attendance" ? (() => {
          const registerRows = data?.attendanceRegister ?? [];
          const filteredRegister = registerRows.filter((row) =>
            attendanceFilter === "all" ? true : row.status === attendanceFilter
          );
          const totalCourseFee = summary.enrollments.reduce(
            (sum, e) => sum + (e.feeTotalInr ?? 0),
            0
          );
          const totalPaidFee = summary.enrollments.reduce(
            (sum, e) => sum + (e.feePaidInr ?? 0),
            0
          );
          const totalBalance = Math.max(0, totalCourseFee - totalPaidFee);

          return (
            <div className="overflow-hidden rounded-none border-y border-ink-primary/12 bg-white sm:rounded-2xl sm:border sm:shadow-xs">
              {/* TOP TAB BAR: ATTENDANCE VS FEES */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-ink-primary/10 bg-white px-3.5 py-3 sm:px-5">
                <div
                  role="tablist"
                  aria-label="Attendance and Fees view"
                  className="inline-flex items-center gap-1 rounded-lg border border-ink-primary/10 bg-brand-canvas/60 p-0.5"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={attendanceTab === "attendance"}
                    onClick={() => setAttendanceTab("attendance")}
                    className={`inline-flex h-7 items-center gap-1.5 rounded-md px-3 text-xs transition ${
                      attendanceTab === "attendance"
                        ? "bg-white font-semibold text-ink-primary shadow-2xs"
                        : "font-medium text-ink-muted hover:text-ink-primary"
                    }`}
                  >
                    <span>Daily Attendance</span>
                    <span className="rounded bg-brand-wash px-1.5 py-0.5 text-[10px] leading-none font-semibold text-brand-text tabular-nums">
                      {data?.attendanceSummary?.percentage !== null &&
                      data?.attendanceSummary?.percentage !== undefined
                        ? `${data.attendanceSummary.percentage}%`
                        : "—"}
                    </span>
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={attendanceTab === "fees"}
                    onClick={() => setAttendanceTab("fees")}
                    className={`inline-flex h-7 items-center gap-1.5 rounded-md px-3 text-xs transition ${
                      attendanceTab === "fees"
                        ? "bg-white font-semibold text-ink-primary shadow-2xs"
                        : "font-medium text-ink-muted hover:text-ink-primary"
                    }`}
                  >
                    <span>Fees &amp; Payments</span>
                    <span
                      className={`rounded px-1.5 py-0.5 text-[10px] leading-none font-semibold tabular-nums ${
                        totalBalance > 0
                          ? "bg-red-50 text-red-700"
                          : "bg-emerald-50 text-emerald-700"
                      }`}
                    >
                      {totalBalance > 0 ? `Due ₹${totalBalance.toLocaleString("en-IN")}` : "Paid"}
                    </span>
                  </button>
                </div>

                {attendanceTab === "attendance" && (
                  <div className="flex flex-wrap items-center gap-1">
                    {(["all", "present", "absent", "late", "excused"] as const).map((st) => (
                      <button
                        key={st}
                        type="button"
                        onClick={() => setAttendanceFilter(st)}
                        className={`h-7 rounded-md px-2.5 text-[11px] capitalize transition ${
                          attendanceFilter === st
                            ? st === "absent"
                              ? "bg-red-600 font-semibold text-white"
                              : "bg-brand-primary font-semibold text-brand-on-primary"
                            : "bg-brand-canvas/60 font-medium text-ink-muted hover:text-ink-primary"
                        }`}
                      >
                        {st}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {attendanceTab === "attendance" ? (
                <div>
                  {/* SUMMARY METRICS STRIP */}
                  <div className="grid grid-cols-2 gap-px border-b border-ink-primary/10 bg-ink-primary/10 sm:grid-cols-5">
                    <div className="bg-brand-wash-soft px-4 py-3">
                      <p className="text-[10px] font-bold tracking-wider text-ink-muted uppercase">
                        Rate
                      </p>
                      <p className="tabular-nums mt-0.5 text-lg font-bold text-brand-deep">
                        {data?.attendanceSummary?.percentage !== null &&
                        data?.attendanceSummary?.percentage !== undefined
                          ? `${data.attendanceSummary.percentage}%`
                          : "—"}
                      </p>
                    </div>
                    <div className="bg-white px-4 py-3">
                      <p className="text-[10px] font-bold tracking-wider text-ink-muted uppercase">
                        Present
                      </p>
                      <p className="tabular-nums mt-0.5 text-lg font-bold text-emerald-700">
                        {data?.attendanceSummary?.present ?? 0}
                      </p>
                    </div>
                    <div className="bg-white px-4 py-3">
                      <p className="text-[10px] font-bold tracking-wider text-ink-muted uppercase">
                        Absent
                      </p>
                      <p className="tabular-nums mt-0.5 text-lg font-bold text-red-700">
                        {data?.attendanceSummary?.absent ?? 0}
                      </p>
                    </div>
                    <div className="bg-white px-4 py-3">
                      <p className="text-[10px] font-bold tracking-wider text-ink-muted uppercase">
                        Late
                      </p>
                      <p className="tabular-nums mt-0.5 text-lg font-bold text-amber-700">
                        {data?.attendanceSummary?.late ?? 0}
                      </p>
                    </div>
                    <div className="col-span-2 bg-white px-4 py-3 sm:col-span-1">
                      <p className="text-[10px] font-bold tracking-wider text-ink-muted uppercase">
                        Excused
                      </p>
                      <p className="tabular-nums mt-0.5 text-lg font-bold text-ink-primary">
                        {data?.attendanceSummary?.excused ?? 0}
                      </p>
                    </div>
                  </div>

                  {filteredRegister.length === 0 ? (
                    <div className="p-8 text-center text-xs text-ink-muted">
                      No {attendanceFilter === "all" ? "scheduled" : attendanceFilter} attendance
                      sessions yet.
                    </div>
                  ) : (
                    <>
                      <div className="hidden overflow-x-auto md:block">
                        <table className="w-full border-collapse text-left text-xs">
                          <thead>
                            <tr className="border-b border-ink-primary/10 bg-brand-wash-soft/50 text-[10px] font-bold tracking-wider text-ink-muted uppercase">
                              <th className="py-2.5 pr-3 pl-5">Date</th>
                              <th className="px-3 py-2.5">Day</th>
                              <th className="px-3 py-2.5">Batch</th>
                              <th className="py-2.5 pr-5 pl-3 text-right">Status</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-ink-primary/10">
                            {filteredRegister.map((att) => (
                              <tr
                                key={att.id}
                                className={
                                  att.status === "absent"
                                    ? "bg-red-50/45"
                                    : "even:bg-brand-tint-alt/40"
                                }
                              >
                                <td className="tabular-nums py-2.5 pr-3 pl-5 font-semibold text-ink-primary">
                                  <span className="inline-flex items-center gap-2">
                                    <CalendarDays className="h-3.5 w-3.5 text-brand-text" />
                                    {formatShortDate(att.attendanceDate)}{" "}
                                    <span className="font-normal text-ink-muted">
                                      ({att.attendanceDate})
                                    </span>
                                  </span>
                                </td>
                                <td className="px-3 py-2.5 font-medium text-ink-muted">
                                  {att.weekday}
                                </td>
                                <td className="px-3 py-2.5 text-ink-primary">{att.batchName}</td>
                                <td className="py-2.5 pr-5 pl-3 text-right">
                                  <span
                                    className={`inline-flex items-center rounded-md px-2.5 py-0.5 text-[11px] font-semibold uppercase ${
                                      att.status === "present"
                                        ? "bg-emerald-50 text-emerald-800 ring-1 ring-emerald-200/80"
                                        : att.status === "absent"
                                        ? "bg-red-100 text-red-800 ring-1 ring-red-200/80"
                                        : att.status === "late"
                                        ? "bg-amber-50 text-amber-800 ring-1 ring-amber-200/80"
                                        : att.status === "excused"
                                        ? "bg-sky-50 text-sky-800 ring-1 ring-sky-200/80"
                                        : "bg-brand-canvas text-ink-muted"
                                    }`}
                                  >
                                    {att.status === "unmarked" ? "Pending" : att.status}
                                  </span>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>

                      <div className="divide-y divide-ink-primary/10 md:hidden">
                        {filteredRegister.map((att) => (
                          <div
                            key={att.id}
                            className={`flex items-center justify-between gap-3 px-3.5 py-3 text-xs ${
                              att.status === "absent" ? "bg-red-50/45" : ""
                            }`}
                          >
                            <div className="min-w-0">
                              <p className="font-semibold text-ink-primary tabular-nums">
                                {formatShortDate(att.attendanceDate)} · {att.weekday}
                              </p>
                              <p className="truncate text-[11px] text-ink-muted">
                                {att.batchName}
                              </p>
                            </div>
                            <span
                              className={`shrink-0 rounded-md px-2.5 py-0.5 text-[11px] font-semibold uppercase ${
                                att.status === "present"
                                  ? "bg-emerald-50 text-emerald-800"
                                  : att.status === "absent"
                                  ? "bg-red-100 text-red-800"
                                  : att.status === "late"
                                  ? "bg-amber-50 text-amber-800"
                                  : att.status === "excused"
                                  ? "bg-sky-50 text-sky-800"
                                  : "bg-brand-canvas text-ink-muted"
                              }`}
                            >
                              {att.status === "unmarked" ? "Pending" : att.status}
                            </span>
                          </div>
                        ))}
                      </div>
                    </>
                  )}
                </div>
              ) : (
                <div>
                  {/* FEES SUMMARY STRIP */}
                  <div className="grid grid-cols-1 gap-px border-b border-ink-primary/10 bg-ink-primary/10 sm:grid-cols-3">
                    <div className="bg-white px-5 py-4">
                      <p className="text-[10px] font-bold tracking-wider text-ink-muted uppercase">
                        Total Course Fee
                      </p>
                      <p className="tabular-nums mt-1 text-2xl font-bold text-ink-primary">
                        ₹{totalCourseFee.toLocaleString("en-IN")}
                      </p>
                    </div>
                    <div className="bg-white px-5 py-4">
                      <p className="text-[10px] font-bold tracking-wider text-ink-muted uppercase">
                        Total Paid
                      </p>
                      <p className="tabular-nums mt-1 text-2xl font-bold text-emerald-700">
                        ₹{totalPaidFee.toLocaleString("en-IN")}
                      </p>
                    </div>
                    <div className="bg-brand-wash-soft px-5 py-4">
                      <p className="text-[10px] font-bold tracking-wider text-ink-muted uppercase">
                        Balance Due
                      </p>
                      <p
                        className={`tabular-nums mt-1 text-2xl font-bold ${
                          totalBalance > 0 ? "text-red-700" : "text-emerald-700"
                        }`}
                      >
                        {totalBalance > 0
                          ? `₹${totalBalance.toLocaleString("en-IN")}`
                          : "All Paid"}
                      </p>
                    </div>
                  </div>

                  {summary.enrollments.length === 0 ? (
                    <div className="p-8 text-center text-xs text-ink-muted">
                      No fee records linked to <strong>{initialUser.email}</strong> yet.
                    </div>
                  ) : (
                    <div className="divide-y divide-ink-primary/10">
                      {summary.enrollments.map((enr) => {
                        const batch = (data?.batches ?? []).find((b) => b.id === enr.batchId);
                        const totalFee = enr.feeTotalInr ?? 0;
                        const paidFee = enr.feePaidInr ?? 0;
                        const balance = Math.max(0, totalFee - paidFee);
                        const paidPct =
                          totalFee > 0 ? Math.min(100, Math.round((paidFee / totalFee) * 100)) : 100;

                        return (
                          <div key={enr.id} className="space-y-3 px-4 py-4 sm:px-6 sm:py-5">
                            <div className="flex flex-wrap items-start justify-between gap-2">
                              <div>
                                <p className="text-[11px] font-bold text-brand-text uppercase tabular-nums">
                                  {enr.referenceCode} · {enr.paymentMode || "Pending"}
                                  {enr.admissionDate ? ` · Joined ${enr.admissionDate}` : ""}
                                </p>
                                <h3 className="mt-0.5 text-base font-bold text-ink-primary">
                                  {batch ? batch.name : enr.preferredSlot}
                                </h3>
                                {batch && (
                                  <p className="text-xs text-ink-muted">
                                    {batch.batchCode} · {batch.slotLabel}
                                    {batch.slotTimeRange ? ` (${batch.slotTimeRange})` : ""} ·{" "}
                                    {batch.instructorName}
                                  </p>
                                )}
                              </div>
                              <span
                                className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-bold ${
                                  balance === 0
                                    ? "bg-emerald-50 text-emerald-700"
                                    : "bg-red-50 text-red-700"
                                }`}
                              >
                                {balance === 0
                                  ? "Paid in Full"
                                  : `Due ₹${balance.toLocaleString("en-IN")}`}
                              </span>
                            </div>

                            <div className="space-y-1.5">
                              <div className="flex items-center justify-between text-xs">
                                <span className="text-ink-muted tabular-nums">
                                  Paid{" "}
                                  <strong className="text-ink-primary">
                                    ₹{paidFee.toLocaleString("en-IN")}
                                  </strong>{" "}
                                  of ₹{totalFee.toLocaleString("en-IN")}
                                </span>
                                <span className="font-semibold text-brand-text tabular-nums">
                                  {paidPct}%
                                </span>
                              </div>
                              <div className="h-2 overflow-hidden rounded-full bg-brand-canvas">
                                <div
                                  className={`h-full rounded-full transition-all ${
                                    balance === 0 ? "bg-emerald-600" : "bg-brand-primary"
                                  }`}
                                  style={{ width: `${paidPct}%` }}
                                />
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })() : section === "syllabus" ? (
          <div className="space-y-4 sm:space-y-6">
            {summary.enrollments.length === 0 ? (
              <div className="rounded-none border-y border-ink-primary/10 bg-white p-6 text-sm text-ink-muted sm:rounded-2xl sm:border">
                No enrollments matched <strong>{initialUser.email}</strong> yet.
              </div>
            ) : (
              summary.enrollments.map((enr) => {
                const course = summary.courses.find((c) => c.id === enr.courseId);
                const courseModules = summary.modules.filter(
                  (m) => m.courseId === enr.courseId
                );
                const approvedCount = courseModules.filter((m) => {
                  const prog = summary.progress.find(
                    (p) => p.enrollmentId === enr.id && p.moduleId === m.id
                  );
                  return prog?.status === "approved";
                }).length;
                const progressPct =
                  courseModules.length > 0
                    ? Math.round((approvedCount / courseModules.length) * 100)
                    : 0;

                return (
                  <div
                    key={enr.id}
                    className="overflow-hidden rounded-none border-y border-ink-primary/12 bg-white sm:rounded-2xl sm:border sm:shadow-xs"
                  >
                    <div className="flex flex-col gap-3 border-b border-ink-primary/10 bg-brand-wash-soft/60 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
                      <div>
                        <p className="tabular-nums text-[11px] font-bold tracking-wider text-brand-text uppercase">
                          {enr.referenceCode} · {enr.learningMode}
                        </p>
                        <h2 className="font-display mt-0.5 text-xl font-bold text-ink-primary sm:text-2xl">
                          {course?.title || "Free Trial Consultation"}
                        </h2>
                      </div>
                      {courseModules.length > 0 && (
                        <div className="w-full sm:w-52">
                          <div className="flex items-center justify-between text-xs font-semibold">
                            <span className="text-ink-muted">
                              {approvedCount} of {courseModules.length} approved
                            </span>
                            <span className="text-brand-deep tabular-nums">{progressPct}%</span>
                          </div>
                          <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-white ring-1 ring-ink-primary/10">
                            <div
                              className="h-full rounded-full bg-brand-primary transition-all"
                              style={{ width: `${progressPct}%` }}
                            />
                          </div>
                        </div>
                      )}
                    </div>

                    {courseModules.length === 0 ? (
                      <div className="p-6 text-xs text-ink-muted">
                        Modules for this track will appear here once published by your instructor.
                      </div>
                    ) : (
                      <div className="divide-y divide-ink-primary/10">
                        {courseModules.map((mod) => {
                          const prog = summary.progress.find(
                            (p) => p.enrollmentId === enr.id && p.moduleId === mod.id
                          );
                          const status = prog?.status ?? "not_started";
                          const badgeClass =
                            status === "approved"
                              ? "bg-emerald-50 text-emerald-800 ring-1 ring-emerald-200/80"
                              : status === "submitted"
                              ? "bg-amber-50 text-amber-800 ring-1 ring-amber-200/80"
                              : status === "needs_revision"
                              ? "bg-red-50 text-red-700 ring-1 ring-red-200/80"
                              : "bg-brand-canvas text-ink-muted";
                          const numClass =
                            status === "approved"
                              ? "bg-emerald-600 text-white"
                              : status === "submitted"
                              ? "bg-amber-500 text-white"
                              : status === "needs_revision"
                              ? "bg-red-600 text-white"
                              : "bg-brand-wash text-brand-deep";

                          return (
                            <div
                              key={mod.id}
                              className="flex flex-col gap-3 px-4 py-4 sm:flex-row sm:items-start sm:justify-between sm:px-6"
                            >
                              <div className="flex min-w-0 items-start gap-3">
                                <span
                                  className={`tabular-nums mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-xs font-bold ${numClass}`}
                                >
                                  M{mod.moduleOrder}
                                </span>
                                <div className="min-w-0 space-y-1">
                                  <div className="flex flex-wrap items-center gap-2">
                                    <h3 className="text-sm font-bold text-ink-primary">
                                      {mod.title}
                                    </h3>
                                    <span className="rounded bg-brand-canvas px-1.5 py-0.5 text-[10px] font-semibold text-ink-muted tabular-nums">
                                      {mod.stitchCount} stitches
                                    </span>
                                  </div>
                                  <p className="text-xs leading-relaxed text-ink-muted">
                                    {mod.description}
                                  </p>
                                  {mod.youtubeTutorialUrl && (
                                    <a
                                      href={mod.youtubeTutorialUrl}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="inline-flex items-center gap-1 pt-0.5 text-xs font-semibold text-brand-text hover:underline"
                                    >
                                      Watch Tutorial
                                      <ArrowUpRight className="h-3 w-3" />
                                    </a>
                                  )}
                                  {prog?.instructorFeedback && (
                                    <div className="mt-2 rounded-lg border border-brand-primary/15 bg-brand-wash-soft px-3 py-2 text-xs text-ink-primary">
                                      <span className="font-bold text-brand-deep">
                                        Instructor Note:
                                      </span>{" "}
                                      {prog.instructorFeedback}
                                    </div>
                                  )}
                                </div>
                              </div>

                              <div className="flex shrink-0 items-center gap-2 pl-11 sm:flex-col sm:items-end sm:pl-0">
                                <span
                                  className={`rounded-md px-2.5 py-1 text-[10px] font-bold uppercase ${badgeClass}`}
                                >
                                  {status.replace("_", " ")}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setActiveSubmission({ enrollmentId: enr.id, mod });
                                    setSubmissionUrl(prog?.submissionImageUrl ?? "");
                                    setStudentNotes(prog?.studentNotes ?? "");
                                  }}
                                  className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-brand-primary px-3 text-xs font-semibold text-brand-on-primary transition hover:bg-brand-hover"
                                >
                                  <Upload className="h-3.5 w-3.5" />
                                  {prog ? "Update Photo" : "Submit Frame"}
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        ) : (
          <div className="overflow-hidden rounded-none border-y border-ink-primary/12 bg-white sm:rounded-2xl sm:border sm:shadow-xs">
            {/* TOP TAB BAR: CLASS KITS VS STORE ORDERS */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-ink-primary/10 bg-white px-3.5 py-3 sm:px-5">
              <div
                role="tablist"
                aria-label="Class kits and store orders"
                className="inline-flex items-center gap-1 rounded-lg border border-ink-primary/10 bg-brand-canvas/60 p-0.5"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={ordersTab === "kits"}
                  onClick={() => setOrdersTab("kits")}
                  className={`inline-flex h-7 items-center gap-1.5 rounded-md px-3 text-xs transition ${
                    ordersTab === "kits"
                      ? "bg-white font-semibold text-ink-primary shadow-2xs"
                      : "font-medium text-ink-muted hover:text-ink-primary"
                  }`}
                >
                  <span>Class Kits</span>
                  <span className="rounded bg-brand-wash px-1.5 py-0.5 text-[10px] leading-none font-semibold text-brand-text tabular-nums">
                    {summary.kitDispatches.length}
                  </span>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={ordersTab === "orders"}
                  onClick={() => setOrdersTab("orders")}
                  className={`inline-flex h-7 items-center gap-1.5 rounded-md px-3 text-xs transition ${
                    ordersTab === "orders"
                      ? "bg-white font-semibold text-ink-primary shadow-2xs"
                      : "font-medium text-ink-muted hover:text-ink-primary"
                  }`}
                >
                  <span>Store Orders</span>
                  <span className="rounded bg-brand-wash px-1.5 py-0.5 text-[10px] leading-none font-semibold text-brand-text tabular-nums">
                    {summary.orders.length}
                  </span>
                </button>
              </div>

              <div className="flex items-center gap-3 text-xs font-semibold">
                {ordersTab === "orders" && (
                  <Link href="/track" className="text-brand-text hover:underline">
                    Track Order ID →
                  </Link>
                )}
                <Link href="/#materials" className="text-ink-muted hover:text-ink-primary">
                  Shop Store →
                </Link>
              </div>
            </div>

            {ordersTab === "kits" ? (
              summary.kitDispatches.length === 0 ? (
                <div className="p-8 text-center text-xs text-ink-muted">
                  No included class material kits have been dispatched to your enrollment yet.
                </div>
              ) : (
                <div className="divide-y divide-ink-primary/10">
                  {summary.kitDispatches.map((kd) => (
                    <div key={kd.id} className="space-y-2 px-4 py-4 sm:px-6">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <p className="text-xs font-bold text-brand-text uppercase tabular-nums">
                            {kd.dispatchCode} ·{" "}
                            {kd.deliveryMode === "studio_handover"
                              ? "Studio Handover"
                              : "Courier Dispatch"}
                          </p>
                          <p className="mt-0.5 text-sm font-bold text-ink-primary">{kd.kitTitle}</p>
                          {kd.kitNotes && (
                            <p className="mt-0.5 text-xs text-ink-muted">{kd.kitNotes}</p>
                          )}
                        </div>
                        <span className="inline-flex items-center gap-1 rounded-full bg-brand-wash px-3 py-1 text-xs font-semibold text-brand-deep uppercase">
                          <Package className="h-3.5 w-3.5" />
                          {kd.dispatchStatus.replace("_", " ")}
                        </span>
                      </div>
                      {kd.trackingNumber && (
                        <p className="rounded-lg bg-brand-canvas px-3 py-2 text-xs text-ink-primary">
                          <strong>{kd.courierPartner || "Courier"} Tracking:</strong>{" "}
                          <span className="font-mono font-bold">{kd.trackingNumber}</span>
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              )
            ) : summary.orders.length === 0 ? (
              <div className="p-8 text-center text-xs text-ink-muted">
                No personal store orders linked to <strong>{initialUser.email}</strong> yet.
              </div>
            ) : (
              <div className="divide-y divide-ink-primary/10">
                {summary.orders.map((ord) => (
                  <div key={ord.id} className="space-y-2.5 px-4 py-4 sm:px-6">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <p className="tabular-nums text-xs font-bold text-brand-text uppercase">
                          {ord.orderCode}
                        </p>
                        <p className="tabular-nums mt-0.5 text-base font-bold text-ink-primary">
                          ₹{ord.totalInr.toLocaleString("en-IN")}
                        </p>
                        <p className="mt-0.5 text-xs text-ink-muted">
                          {ord.items.map((it) => `${it.materialName} ×${it.quantity}`).join(", ")}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="inline-flex items-center gap-1 rounded-full bg-brand-wash px-3 py-1 text-xs font-semibold text-brand-deep uppercase">
                          <Package className="h-3.5 w-3.5" />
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
                      <p className="rounded-lg bg-brand-canvas px-3 py-2 text-xs text-ink-primary">
                        <strong>{ord.courierPartner || "Courier"} Tracking:</strong>{" "}
                        <span className="font-mono font-bold">{ord.trackingNumber}</span>
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </main>

      {/* MOBILE BOTTOM APP BAR */}
      <nav
        aria-label="Mobile student navigation"
        className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-ink-primary/10 bg-white/95 py-1.5 backdrop-blur-md lg:hidden"
      >
        {PORTAL_NAV.map((item) => {
          const Icon = item.icon;
          const active = section === item.id;
          return (
            <Link
              key={item.id}
              href={item.href}
              className={`flex flex-col items-center justify-center gap-1 py-1 text-[11px] font-semibold ${
                active ? "text-brand-text" : "text-ink-muted"
              }`}
            >
              <Icon className="h-4 w-4" />
              <span>{item.mobileLabel}</span>
            </Link>
          );
        })}
        <Link
          href="/#materials"
          className="flex flex-col items-center justify-center gap-1 py-1 text-[11px] font-semibold text-ink-muted"
        >
          <ArrowUpRight className="h-4 w-4" />
          <span>Store</span>
        </Link>
      </nav>

      {/* Practice Frame Submission Modal */}
      {activeSubmission && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-ink-primary/60 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) setActiveSubmission(null);
          }}
        >
          <div className="relative w-full max-w-md overflow-hidden rounded-2xl border border-ink-primary/10 bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-ink-primary/10 bg-brand-wash-soft px-6 py-4">
              <div>
                <p className="text-xs font-semibold text-brand-text uppercase">
                  {activeSubmission.mod.title}
                </p>
                <h3 className="font-display text-2xl font-bold text-ink-primary uppercase">
                  Submit Practice Frame
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setActiveSubmission(null)}
                aria-label="Close submission modal"
                className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-ink-primary/15 bg-white text-ink-primary hover:bg-brand-wash"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSubmitPractice} className="space-y-3 p-6">
              <PhotoUploadField
                label="Practice Frame Photo"
                target="submissions"
                imageUrl={submissionUrl}
                onChangeUrl={(url) => setSubmissionUrl(url)}
              />

              <div>
                <label className="mb-1 block text-xs font-semibold text-ink-primary">
                  Notes
                </label>
                <textarea
                  rows={3}
                  value={studentNotes}
                  onChange={(e) => setStudentNotes(e.target.value)}
                  placeholder="Questions for Dyana Benjamin..."
                  className="w-full rounded-xl border border-ink-primary/15 bg-white p-3 text-xs text-ink-primary outline-none focus:border-brand-primary"
                />
              </div>

              <button
                type="submit"
                disabled={saving}
                className="inline-flex h-10 w-full items-center justify-center rounded-full bg-brand-primary text-xs font-semibold text-brand-on-primary transition hover:bg-brand-hover disabled:opacity-60"
              >
                {saving ? "Submitting..." : "Submit for Review"}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

function PortalGatewayBackdrop({
  theme,
  step,
  children,
}: {
  theme: StudioThemeKey;
  step: 1 | 2;
  children: React.ReactNode;
}) {
  return (
    <main className="relative min-h-[calc(100vh-4rem)] overflow-hidden bg-brand-darkest px-4 py-10 sm:px-6 lg:py-16">
      {/* Studio Photography Background Texture + Deep Gradient */}
      <img
        src={resolveThemedImage("/images/hero-bridal-aari.jpg", theme)}
        alt=""
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-20"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-br from-brand-darkest/95 via-brand-deep/90 to-brand-darkest/95"
      />

      <div className="relative mx-auto grid max-w-6xl items-center gap-8 lg:grid-cols-[1.08fr_1fr] lg:gap-12">
        {/* LEFT EDITORIAL BRAND SHOWCASE */}
        <section className="space-y-6 text-white">
          <div>
            <h1 className="font-display text-3xl leading-[1.15] font-bold text-white sm:text-4xl lg:text-[44px]">
              Precision Aari Craft &amp; Student Workspace
            </h1>
            <p className="mt-3 max-w-xl text-xs leading-relaxed text-brand-on-dark/90 sm:text-sm text-pretty">
              Track daily batch attendance, upload practice stitch frames for instructor critique,
              check fee balances, and monitor material kit deliveries in one studio portal.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:gap-4">
            <div className="group relative overflow-hidden rounded-2xl border border-white/15 bg-brand-deep">
              <img
                src={resolveThemedImage("/images/portfolio-peacock.jpg", theme)}
                alt="Bridal Zardosi Aari work showcase"
                className="h-36 w-full object-cover opacity-90 sm:h-44"
              />
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-brand-darkest/95 via-brand-darkest/60 to-transparent p-3">
                <p className="text-[10px] font-semibold tracking-wider text-brand-on-dark uppercase">
                  Curated Syllabus
                </p>
                <p className="text-xs font-bold text-white">Bridal Maggam &amp; Zardosi</p>
              </div>
            </div>

            <div className="group relative overflow-hidden rounded-2xl border border-white/15 bg-brand-deep">
              <img
                src={resolveThemedImage("/images/portfolio-cutwork.jpg", theme)}
                alt="Silk Thread & Cutwork Aari work showcase"
                className="h-36 w-full object-cover opacity-90 sm:h-44"
              />
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-brand-darkest/95 via-brand-darkest/60 to-transparent p-3">
                <p className="text-[10px] font-semibold tracking-wider text-brand-on-dark uppercase">
                  Mentored Practice
                </p>
                <p className="text-xs font-bold text-white">1-on-1 Stitch Review</p>
              </div>
            </div>
          </div>

          <div className="grid gap-2.5 rounded-2xl border border-white/10 bg-white/5 p-4 backdrop-blur-sm sm:grid-cols-3">
            <div className="text-xs">
              <p className="text-[10px] font-bold tracking-wider text-brand-on-dark uppercase">
                Step 01 · Identity
              </p>
              <p className="mt-0.5 font-semibold text-white">Google Sign-In</p>
            </div>
            <div className="text-xs">
              <p className="text-[10px] font-bold tracking-wider text-brand-on-dark uppercase">
                Step 02 · Studio Check
              </p>
              <p className="mt-0.5 font-semibold text-white">
                {step >= 2 ? "Pending Batch Approval" : "Admin Batch Placement"}
              </p>
            </div>
            <div className="text-xs">
              <p className="text-[10px] font-bold tracking-wider text-brand-on-dark uppercase">
                Step 03 · Workspace
              </p>
              <p className="mt-0.5 font-semibold text-white">Attendance &amp; Modules</p>
            </div>
          </div>
        </section>

        {/* RIGHT ELEVATED ACTION SURFACE */}
        <section className="rounded-3xl border border-white/20 bg-white p-6 text-ink-primary shadow-2xl sm:p-8">
          {children}
        </section>
      </div>
    </main>
  );
}

function StudentStageColumn({
  title,
  count,
  emptyText,
  items,
  tone = "neutral",
  done = false,
  onAction,
}: {
  title: string;
  count: number;
  emptyText: string;
  items: Array<{
    enrollment: Enrollment;
    mod: CurriculumModule;
    prog?: StudentProgressRow;
  }>;
  tone?: "neutral" | "amber" | "red" | "emerald";
  done?: boolean;
  onAction: (item: {
    enrollment: Enrollment;
    mod: CurriculumModule;
    prog?: StudentProgressRow;
  }) => void;
}) {
  const dotClass =
    tone === "emerald"
      ? "bg-emerald-500"
      : tone === "amber"
      ? "bg-amber-500"
      : tone === "red"
      ? "bg-red-500"
      : "bg-ink-muted/40";

  return (
    <div className="min-w-0 rounded-none border-y border-ink-primary/12 bg-white shadow-2xs sm:rounded-2xl sm:border">
      <div className="flex items-center justify-between border-b border-ink-primary/10 px-4 py-3">
        <span className="flex items-center gap-2 text-xs font-bold tracking-wider text-ink-primary uppercase">
          <span className={`h-2 w-2 rounded-full ${dotClass}`} />
          {title}
        </span>
        <span className="tabular-nums rounded-md bg-brand-canvas px-2 py-0.5 text-[11px] font-bold text-ink-primary">
          {count}
        </span>
      </div>
      <div className="p-3">
        {items.length === 0 ? (
          <p className="py-6 text-center text-xs text-ink-muted">{emptyText}</p>
        ) : (
          <div className="space-y-2">
            {items.map((slot) => (
              <button
                key={`${slot.enrollment.id}-${slot.mod.id}`}
                type="button"
                onClick={() => onAction(slot)}
                className="flex w-full items-center justify-between gap-2.5 rounded-xl border border-ink-primary/10 bg-brand-canvas/40 p-2.5 text-left transition hover:border-brand-primary/30 hover:bg-brand-wash/40"
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <span className="tabular-nums inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-brand-wash text-[10px] font-bold text-brand-deep">
                    M{slot.mod.moduleOrder}
                  </span>
                  <p className="truncate text-xs font-semibold text-ink-primary">
                    {slot.mod.title}
                  </p>
                </div>
                {done ? (
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                ) : (
                  <Clock className="h-3.5 w-3.5 shrink-0 text-ink-muted" />
                )}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
