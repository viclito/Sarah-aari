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
  StudentProgressRow,
  StudioBatch,
  StudioSlot,
} from "@/db/schema";
import { BrandLogo } from "./BrandLogo";
import { PhotoUploadField } from "./PhotoUploadField";
import { isNavbarAdmin, Navbar, type NavbarUser } from "./Navbar";
import { buildWhatsAppUrl, STUDIO_WHATSAPP } from "@/lib/whatsapp";

interface PortalBatch extends StudioBatch {
  slotLabel: string;
  slotTimeRange: string;
}

interface PortalOverviewResponse {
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
}

type PortalSection = "overview" | "attendance" | "syllabus" | "orders";

const PORTAL_NAV: Array<{
  id: PortalSection;
  label: string;
  mobileLabel: string;
  icon: typeof LayoutDashboard;
}> = [
  { id: "overview", label: "Overview", mobileLabel: "Home", icon: LayoutDashboard },
  { id: "attendance", label: "Attendance & Fees", mobileLabel: "Attend", icon: CheckSquare },
  { id: "syllabus", label: "Stitch Syllabus", mobileLabel: "Syllabus", icon: BookOpen },
  { id: "orders", label: "Material Orders", mobileLabel: "Orders", icon: Package },
];

function initials(name: string): string {
  const parts = name.trim().split(/\s+/);
  return ((parts[0]?.[0] ?? "S") + (parts[1]?.[0] ?? parts[0]?.[1] ?? "A")).toUpperCase();
}

export function PortalClient({
  initialUser,
  authError,
}: {
  initialUser: NavbarUser | null;
  authError?: string;
}) {
  const [section, setSection] = useState<PortalSection>("overview");
  const [data, setData] = useState<PortalOverviewResponse | null>(null);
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
        <PortalGatewayBackdrop step={1}>
          <div className="space-y-6">
            <div>
              <div className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-[#E3F3EE] text-[#0F5C4D]">
                <Lock className="h-5 w-5" />
              </div>
              <p className="mt-4 text-[11px] font-bold tracking-wider text-[#0F5C4D] uppercase">
                Student Identity Verification
              </p>
              <h2 className="font-display mt-1 text-3xl font-bold text-[#11221E] uppercase">
                Sign In to Student Portal
              </h2>
              <p className="mt-2 text-xs leading-relaxed text-[#4A5E58] text-pretty">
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
              className="inline-flex h-12 w-full items-center justify-center gap-2.5 rounded-full bg-[#0F5C4D] text-xs font-semibold text-white shadow-sm transition hover:bg-[#0E3B31]"
            >
              <ShieldCheck className="h-4 w-4" />
              Continue with Google
            </a>

            <div className="rounded-2xl border border-[#11221E]/10 bg-[#F4F7F6] p-4 text-xs text-[#4A5E58]">
              New student? Sign in with Google first to link your email, or{" "}
              <Link href="/#classes" className="font-semibold text-[#0F5C4D] underline">
                browse studio classes &amp; fee tracks
              </Link>{" "}
              on our main page.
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
        <PortalGatewayBackdrop step={hasSubmittedRequest ? 2 : 1}>
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="truncate rounded-full bg-[#F4F7F6] px-3 py-1 text-[11px] font-semibold text-[#4A5E58]">
                {initialUser.email}
              </span>
            </div>

            <div>
              <h2 className="font-display text-3xl font-bold text-[#11221E] uppercase">
                {hasSubmittedRequest
                  ? "Wait for Administration Approval"
                  : "Request Batch Placement"}
              </h2>
              <p className="mt-1.5 text-xs leading-relaxed text-[#4A5E58] text-pretty">
                {hasSubmittedRequest ? (
                  <>
                    Your request is queued with our academy team. As soon as an administrator links{" "}
                    <strong className="text-[#11221E]">{initialUser.email}</strong> to your assigned
                    batch, your full student dashboard will unlock automatically.
                  </>
                ) : (
                  <>
                    Signed in as <strong className="text-[#11221E]">{initialUser.email}</strong>.
                    Only students whose email has been added to a batch by studio administration can
                    access the portal. Submit your admission details below for approval.
                  </>
                )}
              </p>
            </div>

            {reqMessage && (
              <div className="flex items-center gap-2 rounded-xl border border-[#0F5C4D]/20 bg-[#E3F3EE] px-4 py-3 text-xs font-semibold text-[#0E3B31]">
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
                <div className="space-y-2.5 rounded-2xl border border-[#11221E]/10 bg-[#F4F7F6] p-4">
                  <div className="flex items-center gap-3 text-xs">
                    <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#0F5C4D] text-white">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                    </span>
                    <div className="min-w-0">
                      <p className="font-bold text-[#11221E]">Google Account Verified</p>
                      <p className="truncate text-[11px] text-[#4A5E58]">{initialUser.email}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3 text-xs">
                    <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#0F5C4D] text-white">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                    </span>
                    <div className="min-w-0">
                      <p className="font-bold text-[#11221E]">
                        Request Recorded ({latestReq.referenceCode})
                      </p>
                      <p className="text-[11px] text-[#4A5E58]">
                        {latestReq.learningMode} · {latestReq.preferredSlot}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3 text-xs">
                    <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 border-[#0F5C4D] bg-white text-[#0F5C4D]">
                      <Clock className="h-3.5 w-3.5" />
                    </span>
                    <div>
                      <p className="font-bold text-[#0F5C4D]">
                        Administration Batch Placement (In Progress)
                      </p>
                      <p className="text-[11px] text-[#4A5E58]">
                        Waiting for studio coordinator to assign your batch.
                      </p>
                    </div>
                  </div>
                </div>

                {pendingList.length > 1 && (
                  <p className="text-[11px] text-[#4A5E58]">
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
                  className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-full border border-[#0F5C4D]/25 bg-[#E3F3EE] text-xs font-semibold text-[#0E3B31] transition hover:bg-[#CFE7DF]"
                >
                  <MessageCircle className="h-4 w-4" />
                  Contact Studio Desk on WhatsApp
                </a>
              </div>
            ) : (
              <form
                onSubmit={handleSubmitBatchRequest}
                className="space-y-3 rounded-2xl border border-[#11221E]/10 bg-[#F4F7F6] p-4 sm:p-5"
              >
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-[#11221E]">
                      Full Name *
                    </label>
                    <input
                      required
                      value={reqName}
                      onChange={(e) => setReqName(e.target.value)}
                      placeholder="Your Full Name"
                      className="h-10 w-full rounded-xl border border-[#11221E]/15 bg-white px-3 text-xs text-[#11221E]"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-[#11221E]">
                      WhatsApp Phone *
                    </label>
                    <input
                      required
                      value={reqPhone}
                      onChange={(e) => setReqPhone(e.target.value)}
                      placeholder="10-Digit Number"
                      className="h-10 w-full rounded-xl border border-[#11221E]/15 bg-white px-3 text-xs text-[#11221E]"
                    />
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-[#11221E]">
                      Alternate Phone
                    </label>
                    <input
                      value={reqAltPhone}
                      onChange={(e) => setReqAltPhone(e.target.value)}
                      placeholder="Optional Secondary Number"
                      className="h-10 w-full rounded-xl border border-[#11221E]/15 bg-white px-3 text-xs text-[#11221E]"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-[#11221E]">
                      Date of Birth *
                    </label>
                    <input
                      type="date"
                      required
                      value={reqDob}
                      onChange={(e) => setReqDob(e.target.value)}
                      className="h-10 w-full rounded-xl border border-[#11221E]/15 bg-white px-3 text-xs text-[#11221E]"
                    />
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-[#11221E]">
                      Guardian / Parent Name *
                    </label>
                    <input
                      required
                      value={reqGuardianName}
                      onChange={(e) => setReqGuardianName(e.target.value)}
                      placeholder="Parent or Spouse Name"
                      className="h-10 w-full rounded-xl border border-[#11221E]/15 bg-white px-3 text-xs text-[#11221E]"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-[#11221E]">
                      Guardian Phone *
                    </label>
                    <input
                      required
                      value={reqGuardianPhone}
                      onChange={(e) => setReqGuardianPhone(e.target.value)}
                      placeholder="Emergency Contact Number"
                      className="h-10 w-full rounded-xl border border-[#11221E]/15 bg-white px-3 text-xs text-[#11221E]"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-[#11221E]">
                    Residential Address *
                  </label>
                  <input
                    required
                    value={reqAddress}
                    onChange={(e) => setReqAddress(e.target.value)}
                    placeholder="House / Street / Area"
                    className="h-10 w-full rounded-xl border border-[#11221E]/15 bg-white px-3 text-xs text-[#11221E]"
                  />
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-[#11221E]">
                      City *
                    </label>
                    <input
                      required
                      value={reqCity}
                      onChange={(e) => setReqCity(e.target.value)}
                      placeholder="e.g., Chennai"
                      className="h-10 w-full rounded-xl border border-[#11221E]/15 bg-white px-3 text-xs text-[#11221E]"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-[#11221E]">
                      Pincode *
                    </label>
                    <input
                      required
                      value={reqPincode}
                      onChange={(e) => setReqPincode(e.target.value)}
                      placeholder="6-Digit Pincode"
                      className="h-10 w-full rounded-xl border border-[#11221E]/15 bg-white px-3 text-xs text-[#11221E]"
                    />
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-[#11221E]">
                      Course Track
                    </label>
                    <select
                      value={reqCourseId}
                      onChange={(e) => setReqCourseId(e.target.value)}
                      className="h-10 w-full rounded-xl border border-[#11221E]/15 bg-white px-3 text-xs text-[#11221E]"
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
                    <label className="mb-1 block text-[11px] font-semibold text-[#11221E]">
                      Learning Mode
                    </label>
                    <select
                      value={reqMode}
                      onChange={(e) =>
                        setReqMode(
                          e.target.value as "Online Live" | "Chennai Studio" | "Hybrid"
                        )
                      }
                      className="h-10 w-full rounded-xl border border-[#11221E]/15 bg-white px-3 text-xs text-[#11221E]"
                    >
                      <option value="Hybrid">Hybrid</option>
                      <option value="Chennai Studio">Chennai Studio</option>
                      <option value="Online Live">Online Live</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-[#11221E]">
                    Preferred Batch Slot
                  </label>
                  <select
                    value={reqSlot}
                    onChange={(e) => setReqSlot(e.target.value)}
                    className="h-10 w-full rounded-xl border border-[#11221E]/15 bg-white px-3 text-xs text-[#11221E]"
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
                  <label className="mb-1 block text-[11px] font-semibold text-[#11221E]">
                    Note to Administration (Optional)
                  </label>
                  <input
                    value={reqNotes}
                    onChange={(e) => setReqNotes(e.target.value)}
                    placeholder="e.g., Joined Weekend Bridal batch, paid advance fee"
                    className="h-10 w-full rounded-xl border border-[#11221E]/15 bg-white px-3 text-xs text-[#11221E]"
                  />
                </div>

                <button
                  type="submit"
                  disabled={reqSubmitting}
                  className="inline-flex h-11 w-full items-center justify-center rounded-full bg-[#0F5C4D] text-xs font-semibold text-white transition hover:bg-[#0E3B31] disabled:opacity-60"
                >
                  {reqSubmitting ? "Submitting Request..." : "Submit Batch Access Request"}
                </button>
              </form>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#11221E]/10 pt-4">
              <button
                type="button"
                onClick={() => void loadOverview()}
                className="inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-full bg-[#0F5C4D] px-4 text-xs font-semibold text-white hover:bg-[#0E3B31]"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Check Approval Status
              </button>
              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex h-10 items-center justify-center gap-1.5 rounded-full border border-[#11221E]/15 bg-white px-4 text-xs font-semibold text-[#11221E] hover:bg-[#F4F7F6]"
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
    <div className="min-h-screen bg-[#F4F7F6] text-[#11221E] lg:flex">
      {/* DESKTOP SIDEBAR */}
      <aside className="hidden lg:flex lg:w-64 lg:shrink-0 lg:flex-col lg:justify-between border-r border-[#11221E]/10 bg-white">
        <div>
          <div className="flex h-16 items-center justify-between border-b border-[#11221E]/10 px-6">
            <BrandLogo short size="sm" />
            <span className="rounded-full bg-[#E3F3EE] px-2.5 py-0.5 text-[10px] font-bold text-[#0F5C4D] uppercase">
              Student
            </span>
          </div>

          <div className="p-4">
            <p className="px-3 text-[11px] font-semibold tracking-wider text-[#4A5E58] uppercase">
              Learning
            </p>
            <nav className="mt-2 space-y-1">
              {PORTAL_NAV.map((item) => {
                const Icon = item.icon;
                const active = section === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setSection(item.id)}
                    className={`flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left text-xs font-semibold transition ${
                      active
                        ? "bg-[#E3F3EE] text-[#0E3B31]"
                        : "text-[#4A5E58] hover:bg-[#F4F7F6] hover:text-[#11221E]"
                    }`}
                  >
                    <span className="flex items-center gap-2.5">
                      <Icon className="h-4 w-4" />
                      {item.label}
                    </span>
                  </button>
                );
              })}
            </nav>

            <p className="mt-6 px-3 text-[11px] font-semibold tracking-wider text-[#4A5E58] uppercase">
              Studio
            </p>
            <div className="mt-2 space-y-1">
              <Link
                href="/"
                className="flex items-center justify-between rounded-xl px-3 py-2 text-xs font-semibold text-[#4A5E58] hover:bg-[#F4F7F6] hover:text-[#11221E]"
              >
                <span>Storefront Home</span>
                <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
              {isNavbarAdmin(initialUser) ? (
                <Link
                  href="/admin"
                  className="flex items-center justify-between rounded-xl px-3 py-2 text-xs font-semibold text-[#0F5C4D] hover:bg-[#E3F3EE]"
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
                  className="flex items-center justify-between rounded-xl px-3 py-2 text-xs font-semibold text-[#4A5E58] hover:bg-[#F4F7F6] hover:text-[#11221E]"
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

        <div className="border-t border-[#11221E]/10 p-4">
          <div className="flex items-center justify-between gap-2 rounded-xl bg-[#F4F7F6] p-3">
            <div className="flex min-w-0 items-center gap-2.5">
              <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#0F5C4D] text-xs font-bold text-white">
                {initials(initialUser.fullName)}
              </span>
              <div className="min-w-0">
                <p className="truncate text-xs font-bold text-[#11221E]">
                  {initialUser.fullName}
                </p>
                <p className="truncate text-[11px] text-[#4A5E58]">{initialUser.email}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              aria-label="Sign out"
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[#4A5E58] hover:bg-white hover:text-[#11221E]"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* MOBILE TOP BAR */}
      <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-2 border-b border-[#11221E]/10 bg-white/95 px-4 backdrop-blur-md lg:hidden">
        <div className="flex min-w-0 items-center gap-2">
          <BrandLogo short size="sm" />
          <span className="truncate text-xs font-semibold text-[#0F5C4D]">· {activeNav.label}</span>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          {isNavbarAdmin(initialUser) && (
            <Link
              href="/admin"
              className="inline-flex h-8 items-center rounded-full bg-[#E3F3EE] px-3 text-[11px] font-bold text-[#0F5C4D]"
            >
              Admin
            </Link>
          )}
          <button
            type="button"
            onClick={() => void loadOverview()}
            aria-label="Refresh"
            className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[#11221E]/15 text-[#11221E]"
          >
            <RefreshCw className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={handleLogout}
            aria-label="Sign out"
            className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[#11221E]/15 text-[#11221E]"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </header>

      {/* MAIN CONTENT */}
      <main className="min-w-0 flex-1 p-4 pb-24 sm:p-6 lg:p-8 lg:pb-10">
        <div className="mb-6 hidden items-center justify-between lg:flex">
          <div>
            <h1 className="font-display text-3xl font-bold text-[#11221E] uppercase">
              {activeNav.label}
            </h1>
            <p className="text-xs text-[#4A5E58]">
              Welcome back, {initialUser.fullName}
            </p>
          </div>
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => void loadOverview()}
              className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[#11221E]/15 bg-white px-4 text-xs font-semibold text-[#11221E] hover:bg-[#E3F3EE]"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Refresh
            </button>
            <Link
              href="/#materials"
              className="inline-flex h-9 items-center rounded-full bg-[#0F5C4D] px-4 text-xs font-semibold text-white hover:bg-[#0E3B31]"
            >
              Shop Kits
            </Link>
          </div>
        </div>

        {data?.portalAccess === "admin_preview" && (
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#0F5C4D]/20 bg-[#E3F3EE] px-4 py-2.5 text-xs font-semibold text-[#0E3B31]">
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
        ) : section === "overview" ? (
          <div className="space-y-6">
            {/* 4 SUMMARY CARDS (Desktop 4-col, Mobile 2x2) */}
            <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
              <div className="rounded-2xl bg-[#0E3B31] p-4 text-white sm:p-5">
                <p className="text-xs text-[#CFE7DF]">Overall Mastery</p>
                <p className="font-display tabular-nums mt-2 text-4xl font-bold">
                  {summary.masteryPct}%
                </p>
                <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-white/15">
                  <div
                    className="h-full rounded-full bg-[#CFE7DF]"
                    style={{ width: `${Math.max(8, summary.masteryPct)}%` }}
                  />
                </div>
              </div>

              <button
                type="button"
                onClick={() => setSection("attendance")}
                className="card-lift rounded-2xl bg-[#0F5C4D] p-4 text-left text-white sm:p-5"
              >
                <p className="text-xs text-[#E3F3EE]">Attendance Rate</p>
                <p className="font-display tabular-nums mt-2 text-4xl font-bold">
                  {data?.attendanceSummary?.percentage !== null &&
                  data?.attendanceSummary?.percentage !== undefined
                    ? `${data.attendanceSummary.percentage}%`
                    : "—"}
                </p>
                <p className="mt-2 text-[11px] text-[#E3F3EE]">
                  {data?.attendanceSummary?.total
                    ? `${(data.attendanceSummary.present ?? 0) + (data.attendanceSummary.late ?? 0)}/${data.attendanceSummary.total} sessions`
                    : `${summary.enrollments.length} active track(s)`}
                </p>
              </button>

              <button
                type="button"
                onClick={() => setSection("syllabus")}
                className="card-lift rounded-2xl bg-[#E3F3EE] p-4 text-left text-[#11221E] sm:p-5"
              >
                <p className="text-xs text-[#0F5C4D]">In Review</p>
                <p className="font-display tabular-nums mt-2 text-4xl font-bold">
                  {summary.submitted.length}
                </p>
                <p className="mt-2 text-[11px] text-[#4A5E58]">
                  {summary.approved.length} approved frames
                </p>
              </button>

              <button
                type="button"
                onClick={() => setSection("orders")}
                className="card-lift rounded-2xl border border-[#11221E]/10 bg-white p-4 text-left text-[#11221E] sm:p-5"
              >
                <p className="text-xs text-[#4A5E58]">Material Orders</p>
                <p className="font-display tabular-nums mt-2 text-4xl font-bold">
                  {summary.orders.length}
                </p>
                <p className="mt-2 text-[11px] text-[#4A5E58]">Courier tracking</p>
              </button>
            </div>

            {/* 4-COLUMN MODULE PIPELINE (Desktop 4-col, Mobile clean vertical stack) */}
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
              <StudentStageColumn
                title="To Practice"
                count={summary.notStarted.length}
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

            {/* QUICK MOBILE/DESKTOP NEXT ACTION */}
            {summary.enrollments.length === 0 && (
              <div className="rounded-2xl border border-[#11221E]/10 bg-white p-6 text-sm text-[#4A5E58]">
                No classes linked to <strong>{initialUser.email}</strong> yet.{" "}
                <Link href="/#classes" className="font-semibold text-[#0F5C4D] underline">
                  Book a free trial or enroll
                </Link>{" "}
                with this email to unlock your module syllabus here.
              </div>
            )}
          </div>
        ) : section === "attendance" ? (
          <div className="space-y-6">
            {/* ASSIGNED BATCHES & FEES */}
            {summary.enrollments.length === 0 ? (
              <div className="rounded-2xl border border-[#11221E]/10 bg-white p-6 text-sm text-[#4A5E58]">
                No course admissions linked to <strong>{initialUser.email}</strong> yet.
              </div>
            ) : (
              <div className="grid gap-4 md:grid-cols-2">
                {summary.enrollments.map((enr) => {
                  const batch = (data?.batches ?? []).find((b) => b.id === enr.batchId);
                  const totalFee = enr.feeTotalInr ?? 0;
                  const paidFee = enr.feePaidInr ?? 0;
                  const balance = Math.max(0, totalFee - paidFee);
                  return (
                    <div
                      key={enr.id}
                      className="rounded-2xl border border-[#11221E]/10 bg-white p-5"
                    >
                      <div className="flex items-center justify-between text-xs font-bold text-[#0F5C4D]">
                        <span>{enr.referenceCode}</span>
                        <span className="rounded-full bg-[#E3F3EE] px-2.5 py-0.5 uppercase">
                          {enr.status}
                        </span>
                      </div>
                      <h2 className="font-display mt-2 text-2xl font-bold text-[#11221E] uppercase">
                        {batch ? batch.name : enr.preferredSlot}
                      </h2>
                      <p className="mt-1 text-xs text-[#4A5E58]">
                        {batch
                          ? `${batch.batchCode} · ${batch.slotLabel}${batch.slotTimeRange ? ` (${batch.slotTimeRange})` : ""} · Instructor: ${batch.instructorName}`
                          : `Mode: ${enr.learningMode} · Pending batch assignment`}
                      </p>

                      <div className="mt-4 grid grid-cols-3 gap-2 rounded-xl bg-[#F3F8F6] p-3 text-center">
                        <div>
                          <p className="text-[10px] font-semibold text-[#4A5E58] uppercase">
                            Course Fee
                          </p>
                          <p className="tabular-nums mt-0.5 text-sm font-bold text-[#11221E]">
                            ₹{totalFee.toLocaleString("en-IN")}
                          </p>
                        </div>
                        <div>
                          <p className="text-[10px] font-semibold text-[#4A5E58] uppercase">
                            Paid
                          </p>
                          <p className="tabular-nums mt-0.5 text-sm font-bold text-[#0F5C4D]">
                            ₹{paidFee.toLocaleString("en-IN")}
                          </p>
                        </div>
                        <div>
                          <p className="text-[10px] font-semibold text-[#4A5E58] uppercase">
                            Balance
                          </p>
                          <p
                            className={`tabular-nums mt-0.5 text-sm font-bold ${
                              balance > 0 ? "text-red-700" : "text-[#0F5C4D]"
                            }`}
                          >
                            ₹{balance.toLocaleString("en-IN")}
                          </p>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* DAILY ATTENDANCE HISTORY */}
            <div className="rounded-2xl border border-[#11221E]/10 bg-white p-5 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="font-display text-xl font-bold text-[#11221E] uppercase">
                    Daily Attendance Register
                  </h3>
                  <p className="text-xs text-[#4A5E58]">
                    Synced live from your Sarah Ann Aari studio batch register.
                  </p>
                </div>
                {data?.attendanceSummary && (
                  <div className="flex flex-wrap gap-2 text-[11px] font-semibold">
                    <span className="rounded-full bg-[#E3F3EE] px-3 py-1 text-[#0F5C4D]">
                      Present: {data.attendanceSummary.present}
                    </span>
                    <span className="rounded-full bg-[#F4F7F6] px-3 py-1 text-[#11221E]">
                      Late: {data.attendanceSummary.late}
                    </span>
                    <span className="rounded-full bg-red-50 px-3 py-1 text-red-700">
                      Absent: {data.attendanceSummary.absent}
                    </span>
                  </div>
                )}
              </div>

              {(data?.attendance ?? []).length === 0 ? (
                <div className="mt-4 rounded-xl bg-[#F4F7F6] p-6 text-center text-xs text-[#4A5E58]">
                  No attendance sessions recorded yet for your account.
                </div>
              ) : (
                <div className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                  {(data?.attendance ?? []).map((att) => (
                    <div
                      key={att.id}
                      className="flex items-center justify-between rounded-xl border border-[#11221E]/10 bg-[#F4F7F6] px-4 py-3 text-xs"
                    >
                      <span className="flex items-center gap-2 font-semibold text-[#11221E]">
                        <CalendarDays className="h-3.5 w-3.5 text-[#0F5C4D]" />
                        {att.attendanceDate}
                      </span>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase ${
                          att.status === "present"
                            ? "bg-[#0F5C4D] text-white"
                            : att.status === "absent"
                            ? "bg-red-100 text-red-700"
                            : "bg-white text-[#11221E]"
                        }`}
                      >
                        {att.status}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        ) : section === "syllabus" ? (
          <div className="space-y-6">
            {summary.enrollments.length === 0 ? (
              <div className="rounded-2xl border border-[#11221E]/10 bg-white p-6 text-sm text-[#4A5E58]">
                No enrollments matched <strong>{initialUser.email}</strong> yet.
              </div>
            ) : (
              summary.enrollments.map((enr) => {
                const course = summary.courses.find((c) => c.id === enr.courseId);
                const courseModules = summary.modules.filter(
                  (m) => m.courseId === enr.courseId
                );
                return (
                  <div
                    key={enr.id}
                    className="rounded-2xl border border-[#11221E]/10 bg-white p-6"
                  >
                    <div className="border-b border-[#11221E]/10 pb-4">
                      <p className="tabular-nums text-xs font-bold text-[#0F5C4D] uppercase">
                        {enr.referenceCode} · {enr.learningMode} · {enr.status}
                      </p>
                      <h2 className="font-display mt-1 text-2xl font-bold text-[#11221E] uppercase">
                        {course?.title || "Free Trial Consultation"}
                      </h2>
                    </div>

                    {courseModules.length > 0 && (
                      <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2">
                        {courseModules.map((mod) => {
                          const prog = summary.progress.find(
                            (p) => p.enrollmentId === enr.id && p.moduleId === mod.id
                          );
                          const status = prog?.status ?? "not_started";
                          return (
                            <div
                              key={mod.id}
                              className="flex flex-col justify-between rounded-2xl bg-[#F4F7F6] p-4"
                            >
                              <div>
                                <div className="flex items-center justify-between text-xs font-bold">
                                  <span className="text-[#0F5C4D]">
                                    Module {mod.moduleOrder}
                                  </span>
                                  <span className="rounded-full bg-white px-2.5 py-0.5 text-[11px] uppercase text-[#11221E]">
                                    {status.replace("_", " ")}
                                  </span>
                                </div>
                                <h3 className="mt-1.5 text-sm font-bold text-[#11221E]">
                                  {mod.title}
                                </h3>
                                <p className="mt-1 text-xs text-[#4A5E58]">{mod.description}</p>
                                {prog?.instructorFeedback && (
                                  <p className="mt-2 rounded-xl bg-white p-2.5 text-xs text-[#11221E]">
                                    <strong>Instructor:</strong> {prog.instructorFeedback}
                                  </p>
                                )}
                              </div>
                              <button
                                type="button"
                                onClick={() => {
                                  setActiveSubmission({ enrollmentId: enr.id, mod });
                                  setSubmissionUrl(prog?.submissionImageUrl ?? "");
                                  setStudentNotes(prog?.studentNotes ?? "");
                                }}
                                className="mt-4 inline-flex h-10 items-center justify-center gap-1.5 rounded-full bg-[#0F5C4D] px-4 text-xs font-semibold text-white hover:bg-[#0E3B31]"
                              >
                                <Upload className="h-3.5 w-3.5" />
                                {prog ? "Update Practice Photo" : "Submit Practice Frame"}
                              </button>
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
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {summary.orders.length === 0 ? (
              <div className="rounded-2xl border border-[#11221E]/10 bg-white p-6 text-sm text-[#4A5E58] sm:col-span-2">
                No material orders linked to <strong>{initialUser.email}</strong> yet.
              </div>
            ) : (
              summary.orders.map((ord) => (
                <div
                  key={ord.id}
                  className="rounded-2xl border border-[#11221E]/10 bg-white p-5"
                >
                  <div className="flex items-center justify-between">
                    <span className="tabular-nums text-xs font-bold text-[#0F5C4D]">
                      {ord.orderCode}
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#E3F3EE] px-3 py-1 text-xs font-semibold text-[#0F5C4D] uppercase">
                      <Package className="h-3.5 w-3.5" />
                      {ord.courierStatus}
                    </span>
                  </div>
                  <p className="tabular-nums mt-2 text-lg font-bold text-[#11221E]">
                    ₹{ord.totalInr.toLocaleString("en-IN")}
                  </p>
                  <p className="mt-1 text-xs text-[#4A5E58]">
                    {ord.items.map((it) => `${it.materialName} ×${it.quantity}`).join(", ")}
                  </p>
                  {ord.trackingNumber && (
                    <p className="tabular-nums mt-2 text-xs font-semibold text-[#0F5C4D]">
                      Tracking ID: {ord.trackingNumber}
                    </p>
                  )}
                </div>
              ))
            )}
          </div>
        )}
      </main>

      {/* MOBILE BOTTOM APP BAR */}
      <nav
        aria-label="Mobile student navigation"
        className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-4 border-t border-[#11221E]/10 bg-white/95 py-1.5 backdrop-blur-md lg:hidden"
      >
        {PORTAL_NAV.map((item) => {
          const Icon = item.icon;
          const active = section === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setSection(item.id)}
              className={`flex flex-col items-center justify-center gap-1 py-1 text-[11px] font-semibold ${
                active ? "text-[#0F5C4D]" : "text-[#4A5E58]"
              }`}
            >
              <Icon className="h-4 w-4" />
              <span>{item.mobileLabel}</span>
            </button>
          );
        })}
        <Link
          href="/#materials"
          className="flex flex-col items-center justify-center gap-1 py-1 text-[11px] font-semibold text-[#4A5E58]"
        >
          <ArrowUpRight className="h-4 w-4" />
          <span>Store</span>
        </Link>
      </nav>

      {/* Practice Frame Submission Modal */}
      {activeSubmission && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#11221E]/60 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) setActiveSubmission(null);
          }}
        >
          <div className="relative w-full max-w-md overflow-hidden rounded-2xl border border-[#11221E]/10 bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-[#11221E]/10 bg-[#F3F8F6] px-6 py-4">
              <div>
                <p className="text-xs font-semibold text-[#0F5C4D] uppercase">
                  {activeSubmission.mod.title}
                </p>
                <h3 className="font-display text-2xl font-bold text-[#11221E] uppercase">
                  Submit Practice Frame
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setActiveSubmission(null)}
                aria-label="Close submission modal"
                className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[#11221E]/15 bg-white text-[#11221E] hover:bg-[#E6F3EE]"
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
                <label className="mb-1 block text-xs font-semibold text-[#11221E]">
                  Notes
                </label>
                <textarea
                  rows={3}
                  value={studentNotes}
                  onChange={(e) => setStudentNotes(e.target.value)}
                  placeholder="Questions for Dyana Benjamin..."
                  className="w-full rounded-xl border border-[#11221E]/15 bg-white p-3 text-xs text-[#11221E] outline-none focus:border-[#0F5C4D]"
                />
              </div>

              <button
                type="submit"
                disabled={saving}
                className="inline-flex h-10 w-full items-center justify-center rounded-full bg-[#0F5C4D] text-xs font-semibold text-white hover:bg-[#0E3B31] disabled:opacity-60"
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
  step,
  children,
}: {
  step: 1 | 2;
  children: React.ReactNode;
}) {
  return (
    <main className="relative min-h-[calc(100vh-4rem)] overflow-hidden bg-[#0B2A23] px-4 py-10 sm:px-6 lg:py-16">
      {/* Studio Photography Background Texture + Deep Forest Gradient */}
      <img
        src="/images/hero-bridal-aari.jpg"
        alt=""
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-20"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-br from-[#0B2A23]/95 via-[#0E3B31]/90 to-[#081F1A]/95"
      />

      <div className="relative mx-auto grid max-w-6xl items-center gap-8 lg:grid-cols-[1.08fr_1fr] lg:gap-12">
        {/* LEFT EDITORIAL BRAND SHOWCASE */}
        <section className="space-y-6 text-white">
          <div>
            <h1 className="font-display text-3xl leading-[1.15] font-bold text-white sm:text-4xl lg:text-[44px]">
              Precision Aari Craft &amp; Student Workspace
            </h1>
            <p className="mt-3 max-w-xl text-xs leading-relaxed text-[#CFE7DF]/90 sm:text-sm text-pretty">
              Track daily batch attendance, upload practice stitch frames for instructor critique,
              check fee balances, and monitor material kit deliveries in one studio portal.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:gap-4">
            <div className="group relative overflow-hidden rounded-2xl border border-white/15 bg-[#0E3B31]">
              <img
                src="/images/portfolio-zardosi.jpg"
                alt="Bridal Zardosi Aari work showcase"
                className="h-36 w-full object-cover opacity-90 sm:h-44"
              />
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#081F1A]/95 via-[#081F1A]/60 to-transparent p-3">
                <p className="text-[10px] font-semibold tracking-wider text-[#CFE7DF] uppercase">
                  Curated Syllabus
                </p>
                <p className="text-xs font-bold text-white">Bridal Maggam &amp; Zardosi</p>
              </div>
            </div>

            <div className="group relative overflow-hidden rounded-2xl border border-white/15 bg-[#0E3B31]">
              <img
                src="/images/portfolio-silk.jpg"
                alt="Silk Thread Aari work showcase"
                className="h-36 w-full object-cover opacity-90 sm:h-44"
              />
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#081F1A]/95 via-[#081F1A]/60 to-transparent p-3">
                <p className="text-[10px] font-semibold tracking-wider text-[#CFE7DF] uppercase">
                  Mentored Practice
                </p>
                <p className="text-xs font-bold text-white">1-on-1 Stitch Review</p>
              </div>
            </div>
          </div>

          <div className="grid gap-2.5 rounded-2xl border border-white/10 bg-white/5 p-4 backdrop-blur-sm sm:grid-cols-3">
            <div className="text-xs">
              <p className="text-[10px] font-bold tracking-wider text-[#CFE7DF] uppercase">
                Step 01 · Identity
              </p>
              <p className="mt-0.5 font-semibold text-white">Google Sign-In</p>
            </div>
            <div className="text-xs">
              <p className="text-[10px] font-bold tracking-wider text-[#CFE7DF] uppercase">
                Step 02 · Studio Check
              </p>
              <p className="mt-0.5 font-semibold text-white">
                {step >= 2 ? "Pending Batch Approval" : "Admin Batch Placement"}
              </p>
            </div>
            <div className="text-xs">
              <p className="text-[10px] font-bold tracking-wider text-[#CFE7DF] uppercase">
                Step 03 · Workspace
              </p>
              <p className="mt-0.5 font-semibold text-white">Attendance &amp; Modules</p>
            </div>
          </div>
        </section>

        {/* RIGHT ELEVATED ACTION SURFACE */}
        <section className="rounded-3xl border border-white/20 bg-white p-6 text-[#11221E] shadow-2xl sm:p-8">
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
  done?: boolean;
  onAction: (item: {
    enrollment: Enrollment;
    mod: CurriculumModule;
    prog?: StudentProgressRow;
  }) => void;
}) {
  return (
    <div className="min-w-0 rounded-2xl border border-[#11221E]/10 bg-white p-4">
      <div className="flex items-center justify-between pb-3">
        <h3 className="text-sm font-bold text-[#11221E]">{title}</h3>
        <span className="tabular-nums rounded-full bg-[#F4F7F6] px-2.5 py-0.5 text-xs font-bold text-[#0F5C4D]">
          {count}
        </span>
      </div>
      {items.length === 0 ? (
        <p className="py-6 text-center text-xs text-[#4A5E58]">{emptyText}</p>
      ) : (
        <div className="space-y-2.5">
          {items.map((slot) => (
            <button
              key={`${slot.enrollment.id}-${slot.mod.id}`}
              type="button"
              onClick={() => onAction(slot)}
              className="flex w-full items-center justify-between gap-2.5 rounded-xl bg-[#F4F7F6] p-2.5 text-left hover:bg-[#E3F3EE]"
            >
              <div className="flex min-w-0 items-center gap-2.5">
                <span className="tabular-nums inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#0F5C4D] text-[10px] font-bold text-white">
                  M{slot.mod.moduleOrder}
                </span>
                <p className="truncate text-xs font-semibold text-[#11221E]">
                  {slot.mod.title}
                </p>
              </div>
              {done ? (
                <CheckCircle2 className="h-4 w-4 shrink-0 text-[#0F5C4D]" />
              ) : (
                <Clock className="h-3.5 w-3.5 shrink-0 text-[#4A5E58]" />
              )}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
