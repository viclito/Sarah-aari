"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  BookOpen,
  CalendarDays,
  CheckCircle2,
  CheckSquare,
  ClipboardList,
  Clock,
  Image as ImageIcon,
  LayoutDashboard,
  LogOut,
  MessageCircle,
  MoreHorizontal,
  Package,
  Pencil,
  Plus,
  RefreshCw,
  Settings2,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Users,
  X,
} from "lucide-react";
import type {
  Course,
  CurriculumModule,
  Enrollment,
  Material,
  Order,
  OrderItem,
  PortfolioItem,
  StudentProgressRow,
  StudioBatch,
  StudioCategory,
  StudioSlot,
  StudioThemeKey,
} from "@/db/schema";
import {
  FESTIVAL_META,
  FESTIVAL_MODES,
  resolveActiveFestival,
  resolveThemedImage,
  STUDIO_THEMES,
  type ActiveFestivalKey,
  type FestivalModeSetting,
} from "@/lib/theme-shared";
import { buildWhatsAppUrl } from "@/lib/whatsapp";
import { BrandLogo } from "./BrandLogo";
import { PhotoUploadField } from "./PhotoUploadField";
import {
  CategoryManagerModal,
  CourseFormModal,
  MaterialFormModal,
  ModalShell,
  ModuleFormModal,
  PortfolioEditModal,
  SlotManagerModal,
} from "./admin/AdminModals";
import { TeamManagementView, type TeamMemberRow } from "./admin/TeamManagementView";
import {
  BatchDetailClient,
  BatchFormModal,
  StudentProfileModal,
} from "./admin/BatchDetailClient";
import { isNavbarAdmin, Navbar, type NavbarUser } from "./Navbar";

interface CourseWithModules extends Course {
  modules: CurriculumModule[];
}

export interface AdminBatchSummary extends StudioBatch {
  courseTitle: string;
  slotLabel: string;
  slotTimeRange: string;
  enrolledCount: number;
  presentTodayCount: number;
}

interface AdminOverviewResponse {
  todayIso?: string;
  theme?: StudioThemeKey;
  festivalMode?: FestivalModeSetting;
  activeFestival?: ActiveFestivalKey;
  anniversaryDate?: string | null;
  festivalAutoTheme?: boolean;
  enrollments: Array<
    Enrollment & {
      courseTitle: string;
      batchName?: string | null;
      batchCode?: string | null;
    }
  >;
  batches: AdminBatchSummary[];
  submissions: Array<
    StudentProgressRow & {
      studentName: string;
      whatsappPhone: string;
      moduleTitle: string;
    }
  >;
  orders: Array<Order & { items: OrderItem[] }>;
  materials: Material[];
  portfolio: PortfolioItem[];
  courses: CourseWithModules[];
  categories: StudioCategory[];
  slots: StudioSlot[];
  teamMembers: TeamMemberRow[];
}

export type AdminSection =
  | "overview"
  | "enrollments"
  | "batches"
  | "batchDetail"
  | "classes"
  | "classDetail"
  | "submissions"
  | "orders"
  | "portfolio"
  | "team";

const NAV_ITEMS: Array<{
  id: Exclude<AdminSection, "classDetail" | "batchDetail">;
  href: string;
  label: string;
  mobileLabel: string;
  icon: typeof LayoutDashboard;
  permission?:
    | "registrations"
    | "batches"
    | "classes"
    | "reviews"
    | "orders"
    | "portfolio"
    | "team";
}> = [
  { id: "overview", href: "/admin", label: "Overview", mobileLabel: "Home", icon: LayoutDashboard },
  {
    id: "enrollments",
    href: "/admin/registrations",
    label: "Registrations",
    mobileLabel: "Trials",
    icon: Users,
    permission: "registrations",
  },
  {
    id: "batches",
    href: "/admin/batches",
    label: "Batches & Attendance",
    mobileLabel: "Batches",
    icon: CheckSquare,
    permission: "batches",
  },
  {
    id: "classes",
    href: "/admin/classes",
    label: "Course Tracks",
    mobileLabel: "Courses",
    icon: BookOpen,
    permission: "classes",
  },
  {
    id: "submissions",
    href: "/admin/reviews",
    label: "Stitch Reviews",
    mobileLabel: "Reviews",
    icon: ClipboardList,
    permission: "reviews",
  },
  {
    id: "orders",
    href: "/admin/orders",
    label: "Orders & Stock",
    mobileLabel: "Orders",
    icon: Package,
    permission: "orders",
  },
  {
    id: "portfolio",
    href: "/admin/portfolio",
    label: "Portfolio",
    mobileLabel: "Gallery",
    icon: ImageIcon,
    permission: "portfolio",
  },
  {
    id: "team",
    href: "/admin/team",
    label: "Admin Team",
    mobileLabel: "Team",
    icon: ShieldCheck,
    permission: "team",
  },
];

const WEEK_DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] as const;

function initials(name: string): string {
  const parts = name.trim().split(/\s+/);
  return ((parts[0]?.[0] ?? "S") + (parts[1]?.[0] ?? parts[0]?.[1] ?? "A")).toUpperCase();
}

function slotDayMatches(slot: StudioSlot, dayIndex: number): boolean {
  if (slot.dayGroup === "daily") return true;
  if (slot.dayGroup === "weekend") return dayIndex >= 5;
  return dayIndex < 5;
}

function enrollmentMatchesCell(
  enrollment: Enrollment & { batchId?: number | null },
  batches: AdminBatchSummary[],
  day: string,
  slot: StudioSlot,
  dayIndex: number
): boolean {
  if (enrollment.batchId) {
    const batch = batches.find((b) => b.id === enrollment.batchId);
    if (batch) {
      const slotMatches =
        batch.slotId !== null && batch.slotId !== undefined
          ? batch.slotId === slot.id
          : batch.slotLabel.toLowerCase() === slot.label.toLowerCase();
      if (!slotMatches) return false;
      const days =
        batch.scheduledDays && batch.scheduledDays.length > 0
          ? batch.scheduledDays
          : slot.dayGroup === "weekend"
          ? ["Sat", "Sun"]
          : slot.dayGroup === "daily"
          ? [...WEEK_DAYS]
          : ["Mon", "Tue", "Wed", "Thu", "Fri"];
      return days.includes(day);
    }
  }

  const lower = enrollment.preferredSlot.toLowerCase();
  if (!lower.includes(slot.label.toLowerCase())) return false;

  const hasExplicitDay = WEEK_DAYS.some((d) =>
    new RegExp(`\\b${d.toLowerCase()}\\b`).test(lower)
  );
  if (hasExplicitDay) {
    return new RegExp(`\\b${day.toLowerCase()}\\b`).test(lower);
  }
  if (slot.dayGroup === "weekend") return dayIndex === 5 || dayIndex === 6;
  return dayIndex === 0 || dayIndex === 2 || dayIndex === 4;
}

export function AdminClient({
  user,
  superAdminHint,
  section = "overview",
  courseId,
  batchId,
  initialTheme = "red",
  initialFestivalMode = "auto",
  initialAnniversaryDate = null,
  initialFestivalAutoTheme = false,
}: {
  user: NavbarUser | null;
  superAdminHint: string;
  section?: AdminSection;
  courseId?: number;
  batchId?: number;
  initialTheme?: StudioThemeKey;
  initialFestivalMode?: FestivalModeSetting;
  initialAnniversaryDate?: string | null;
  initialFestivalAutoTheme?: boolean;
}) {
  const [data, setData] = useState<AdminOverviewResponse | null>(null);
  const [theme, setTheme] = useState<StudioThemeKey>(initialTheme);
  const [festivalMode, setFestivalMode] =
    useState<FestivalModeSetting>(initialFestivalMode);
  const [anniversaryDate, setAnniversaryDate] = useState(initialAnniversaryDate ?? "");
  const [festivalAutoTheme, setFestivalAutoTheme] = useState(initialFestivalAutoTheme);
  const [switchingTheme, setSwitchingTheme] = useState(false);
  const isApprovedAdmin = isNavbarAdmin(user);
  const [loading, setLoading] = useState(isApprovedAdmin);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [accessNote, setAccessNote] = useState("");
  const [requestingAccess, setRequestingAccess] = useState(false);
  const [localAdminStatus, setLocalAdminStatus] = useState(user?.adminStatus ?? "none");
  const [loginUsername, setLoginUsername] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [loginError, setLoginError] = useState<string | null>(null);
  const [loggingIn, setLoggingIn] = useState(false);

  const [enrollmentFilter, setEnrollmentFilter] = useState<string>("all");
  const [orderFilter, setOrderFilter] = useState<string>("all");
  const [scheduleModeFilter, setScheduleModeFilter] = useState<string>("All");

  // Modals
  const [categoryScopeModal, setCategoryScopeModal] = useState<
    "portfolio" | "material" | null
  >(null);
  const [slotManagerOpen, setSlotManagerOpen] = useState(false);
  const [mobileMoreOpen, setMobileMoreOpen] = useState(false);
  const [materialModal, setMaterialModal] = useState<{
    open: boolean;
    item: Material | null;
  }>({ open: false, item: null });
  const [courseModal, setCourseModal] = useState<{
    open: boolean;
    item: Course | null;
  }>({ open: false, item: null });
  const [moduleModal, setModuleModal] = useState<{
    courseId: number;
    item: CurriculumModule | null;
    nextOrder: number;
  } | null>(null);
  const [editingPortfolio, setEditingPortfolio] = useState<PortfolioItem | null>(null);
  const [createBatchOpen, setCreateBatchOpen] = useState(false);
  const [editingRegistration, setEditingRegistration] = useState<Enrollment | null>(null);

  // Weekly slot booking modal state
  const [slotModal, setSlotModal] = useState<{
    day: string;
    slot: StudioSlot;
  } | null>(null);
  const [slotActionMode, setSlotActionMode] = useState<"assign" | "create">("create");
  const [assignEnrollmentId, setAssignEnrollmentId] = useState<string>("");
  const [newStudentName, setNewStudentName] = useState("");
  const [newWhatsapp, setNewWhatsapp] = useState("");
  const [newCourseId, setNewCourseId] = useState<string>("");
  const [newLearningMode, setNewLearningMode] = useState<
    "Online Live" | "Chennai Studio" | "Hybrid"
  >("Chennai Studio");
  const [slotSaving, setSlotSaving] = useState(false);

  // Portfolio create form state
  const [pfTitle, setPfTitle] = useState("");
  const [pfCategory, setPfCategory] = useState("Bridal Maggam");
  const [pfImageUrl, setPfImageUrl] = useState("");
  const [pfPublicId, setPfPublicId] = useState("");
  const [pfHours, setPfHours] = useState(32);
  const [pfNotes, setPfNotes] = useState("");
  const [pfFeatured, setPfFeatured] = useState(true);

  async function loadAdmin() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/overview");
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || "Failed to load studio dashboard");
      }
      const json = (await res.json()) as AdminOverviewResponse;
      setData(json);
      if (json.theme) {
        setTheme(json.theme);
        document.documentElement.dataset.theme = json.theme;
      }
      if (json.festivalMode) {
        setFestivalMode(json.festivalMode);
      }
      if (typeof json.anniversaryDate === "string") {
        setAnniversaryDate(json.anniversaryDate);
      }
      if (typeof json.festivalAutoTheme === "boolean") {
        setFestivalAutoTheme(json.festivalAutoTheme);
      }
      const firstPfCat = json.categories.find((c) => c.scope === "portfolio")?.name;
      if (firstPfCat && !json.categories.some((c) => c.scope === "portfolio" && c.name === pfCategory)) {
        setPfCategory(firstPfCat);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load admin dashboard");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (isApprovedAdmin) {
      void loadAdmin();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isApprovedAdmin]);

  async function submitAccessRequest(e: React.FormEvent) {
    e.preventDefault();
    setRequestingAccess(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/access-request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ note: accessNote }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(json.error || "Could not submit access request");
        return;
      }
      setLocalAdminStatus("pending");
    } finally {
      setRequestingAccess(false);
    }
  }

  async function handleReloadWithMsg(msg: string) {
    setMessage(msg);
    await loadAdmin();
  }

  async function updateEnrollment(
    id: number,
    patch: {
      status?: "pending" | "confirmed" | "active" | "completed";
      preferredSlot?: string;
      learningMode?: "Online Live" | "Chennai Studio" | "Hybrid";
    }
  ) {
    setError(null);
    const res = await fetch(`/api/admin/enrollments/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      setError(json.error || `Failed to update registration #${id}`);
      return false;
    }
    setMessage(`Updated registration #${id}.`);
    await loadAdmin();
    return true;
  }

  async function gradeSubmission(
    id: number,
    status: "approved" | "needs_revision",
    feedback: string
  ) {
    setError(null);
    const res = await fetch(`/api/admin/progress/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        status,
        instructorFeedback:
          feedback ||
          (status === "approved"
            ? "Clean tension and neat finishing."
            : "Adjust chain spacing and upload a closer frame photo."),
      }),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      setError(json.error || `Failed to grade stitch review #${id}`);
      return;
    }
    setMessage(`Stitch review #${id} marked ${status.replace("_", " ")}.`);
    await loadAdmin();
  }

  async function updateOrder(
    id: number,
    courierStatus: "pending" | "packed" | "shipped" | "delivered",
    trackingNumber: string
  ) {
    setError(null);
    const res = await fetch(`/api/admin/orders/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ courierStatus, trackingNumber }),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      setError(json.error || `Failed to update order #${id}`);
      return;
    }
    setMessage(`Order #${id} updated to ${courierStatus}.`);
    await loadAdmin();
  }

  async function updateMaterialStock(id: number, stockQty: number, priceInr: number) {
    setError(null);
    const res = await fetch(`/api/admin/materials/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ stockQty, priceInr }),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      setError(json.error || `Failed to update inventory item #${id}`);
      return;
    }
    setMessage(`Inventory updated for item #${id}.`);
    await loadAdmin();
  }

  async function deleteMaterial(item: Material) {
    if (!window.confirm(`Delete "${item.name}" from Material Store?`)) return;
    setError(null);
    const res = await fetch(`/api/admin/materials/${item.id}`, { method: "DELETE" });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      setError(json.error || "Could not delete material item");
      return;
    }
    setMessage(`Deleted "${item.name}".`);
    await loadAdmin();
  }

  async function deleteCourse(course: Course) {
    if (!window.confirm(`Delete class "${course.title}" and its syllabus modules?`)) return;
    setError(null);
    const res = await fetch(`/api/admin/courses/${course.id}`, { method: "DELETE" });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      setError(json.error || "Could not delete class");
      return;
    }
    setMessage(`Deleted "${course.title}".`);
    if (section === "classDetail") {
      window.location.href = "/admin/classes";
      return;
    }
    await loadAdmin();
  }

  async function deleteModule(mod: CurriculumModule) {
    if (!window.confirm(`Delete module "${mod.title}"?`)) return;
    setError(null);
    const res = await fetch(`/api/admin/modules/${mod.id}`, { method: "DELETE" });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      setError(json.error || "Could not delete module");
      return;
    }
    setMessage(`Removed module "${mod.title}".`);
    await loadAdmin();
  }

  async function publishPortfolio(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const res = await fetch("/api/admin/portfolio", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: pfTitle,
        category: pfCategory,
        imageUrl: pfImageUrl,
        cloudinaryPublicId: pfPublicId,
        stitchHours: Number(pfHours),
        craftNotes: pfNotes,
        isFeatured: pfFeatured,
      }),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      setError(json.error || "Could not publish portfolio item");
      return;
    }
    setPfTitle("");
    setPfImageUrl("");
    setPfPublicId("");
    setPfNotes("");
    setMessage("Published new bridal piece to portfolio.");
    await loadAdmin();
  }

  async function deletePortfolio(item: PortfolioItem) {
    if (!window.confirm(`Delete "${item.title}" from the bridal portfolio?`)) return;
    setError(null);
    const res = await fetch(`/api/admin/portfolio/${item.id}`, { method: "DELETE" });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      setError(json.error || "Could not delete portfolio piece");
      return;
    }
    setMessage(`Removed "${item.title}" from portfolio.`);
    await loadAdmin();
  }

  function openSlotModal(day: string, slot: StudioSlot) {
    setError(null);
    setSlotModal({ day, slot });
    setSlotActionMode(metrics.enrollments.length > 0 ? "assign" : "create");
    setAssignEnrollmentId(metrics.enrollments[0] ? String(metrics.enrollments[0].id) : "");
    setNewStudentName("");
    setNewWhatsapp("");
    setNewCourseId(metrics.courses[0] ? String(metrics.courses[0].id) : "");
  }

  async function handleSlotSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!slotModal) return;
    setSlotSaving(true);
    setError(null);

    const formattedSlot = `${slotModal.day} · ${slotModal.slot.label} (${slotModal.slot.timeRange})`;
    try {
      if (slotActionMode === "assign" && assignEnrollmentId) {
        const ok = await updateEnrollment(Number(assignEnrollmentId), {
          preferredSlot: formattedSlot,
          learningMode: newLearningMode,
          status: "confirmed",
        });
        if (ok) setSlotModal(null);
      } else {
        const res = await fetch("/api/enrollments", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            courseId: newCourseId ? Number(newCourseId) : null,
            isFreeTrial: !newCourseId,
            studentName: newStudentName,
            whatsappPhone: newWhatsapp,
            learningMode: newLearningMode,
            experienceLevel: "Complete Beginner",
            preferredSlot: formattedSlot,
            notes: `Scheduled from studio weekly calendar (${slotModal.day})`,
          }),
        });
        const json = await res.json().catch(() => ({}));
        if (!res.ok) {
          setError(json.error || "Could not schedule slot");
          return;
        }
        await fetch(`/api/admin/enrollments/${json.enrollment.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ status: "confirmed" }),
        });
        setMessage(`Scheduled ${newStudentName} for ${formattedSlot}.`);
        setSlotModal(null);
        await loadAdmin();
      }
    } finally {
      setSlotSaving(false);
    }
  }

  async function handleTestLogin(e: React.FormEvent) {
    e.preventDefault();
    setLoggingIn(true);
    setLoginError(null);
    try {
      const res = await fetch("/api/auth/admin-login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: loginUsername, password: loginPassword }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setLoginError(json.error || "Invalid username or password");
        return;
      }
      window.location.href = "/admin";
    } finally {
      setLoggingIn(false);
    }
  }

  async function switchTheme(nextTheme: StudioThemeKey) {
    if (nextTheme === theme) return;
    const prevTheme = theme;
    setTheme(nextTheme);
    document.documentElement.dataset.theme = nextTheme;
    setSwitchingTheme(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/theme", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ theme: nextTheme }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setTheme(prevTheme);
        document.documentElement.dataset.theme = prevTheme;
        setError(json.error || "Could not update theme");
        return;
      }
      const label = STUDIO_THEMES.find((t) => t.key === nextTheme)?.label ?? nextTheme;
      setMessage(`Site-wide theme switched to ${label}.`);
    } finally {
      setSwitchingTheme(false);
    }
  }

  async function updateFestivalSettings(patch: {
    festivalMode?: FestivalModeSetting;
    anniversaryDate?: string;
    festivalAutoTheme?: boolean;
  }) {
    const nextMode = patch.festivalMode ?? festivalMode;
    const nextAnniv = patch.anniversaryDate ?? anniversaryDate;
    const nextAuto = patch.festivalAutoTheme ?? festivalAutoTheme;

    const prevMode = festivalMode;
    const prevAnniv = anniversaryDate;
    const prevAuto = festivalAutoTheme;

    setFestivalMode(nextMode);
    setAnniversaryDate(nextAnniv);
    setFestivalAutoTheme(nextAuto);

    const activeFest = resolveActiveFestival(nextMode, new Date(), nextAnniv || null);
    window.dispatchEvent(
      new CustomEvent("sa-festival-mode-change", {
        detail: {
          festivalMode: nextMode,
          activeFestival: activeFest,
          anniversaryDate: nextAnniv || null,
        },
      })
    );

    setSwitchingTheme(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/theme", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setFestivalMode(prevMode);
        setAnniversaryDate(prevAnniv);
        setFestivalAutoTheme(prevAuto);
        window.dispatchEvent(
          new CustomEvent("sa-festival-mode-change", {
            detail: {
              festivalMode: prevMode,
              activeFestival: resolveActiveFestival(prevMode, new Date(), prevAnniv || null),
              anniversaryDate: prevAnniv || null,
            },
          })
        );
        setError(json.error || "Could not update festival setting");
        return;
      }
      if (json.effectiveTheme) {
        setTheme(json.effectiveTheme);
        document.documentElement.dataset.theme = json.effectiveTheme;
      }
      const label =
        FESTIVAL_MODES.find((m) => m.key === nextMode)?.label ??
        (activeFest !== "none" ? FESTIVAL_META[activeFest].label : "Off");
      setMessage(`Festival display updated: ${label}.`);
    } finally {
      setSwitchingTheme(false);
    }
  }

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    window.location.href = "/";
  }

  const metrics = useMemo(() => {
    const enrollments = data?.enrollments ?? [];
    const batches = data?.batches ?? [];
    const submissions = data?.submissions ?? [];
    const orders = data?.orders ?? [];
    const materials = data?.materials ?? [];
    const portfolio = data?.portfolio ?? [];
    const courses = data?.courses ?? [];
    const categories = data?.categories ?? [];
    const slots = data?.slots ?? [];
    const activeSlots = slots.filter((s) => s.isActive);
    const teamMembers = data?.teamMembers ?? [];
    const pendingTeamRequests = teamMembers.filter((m) => m.adminStatus === "pending").length;

    const pendingTrials = enrollments.filter((e) => e.status === "pending");
    const activeLearners = enrollments.filter(
      (e) => e.status === "confirmed" || e.status === "active"
    );
    const pendingReviews = submissions.filter((s) => s.status === "submitted");
    const openOrders = orders.filter(
      (o) => o.courierStatus === "pending" || o.courierStatus === "packed"
    );
    const shippedOrders = orders.filter(
      (o) => o.courierStatus === "shipped" || o.courierStatus === "delivered"
    );
    const lowStock = materials.filter((m) => m.stockQty <= 10).length;

    const pfCategories = categories
      .filter((c) => c.scope === "portfolio")
      .map((c) => c.name);

    return {
      enrollments,
      batches,
      submissions,
      orders,
      materials,
      portfolio,
      courses,
      categories,
      slots,
      activeSlots,
      teamMembers,
      pendingTeamRequests,
      pfCategories,
      pendingTrials,
      activeLearners,
      pendingReviews,
      openOrders,
      shippedOrders,
      lowStock,
    };
  }, [data]);

  const scheduleEnrollments = useMemo(() => {
    return metrics.enrollments.filter((e) => {
      if (e.status === "completed") return false;
      if (scheduleModeFilter === "All") return true;
      return e.learningMode === scheduleModeFilter;
    });
  }, [metrics.enrollments, scheduleModeFilter]);

  if (!user) {
    return (
      <>
        <Navbar user={null} />
        <main className="mx-auto max-w-md px-4 py-14">
          <div className="rounded-2xl border border-ink-primary/10 bg-brand-wash-soft p-8">
            <div className="text-center">
              <p className="text-xs font-semibold text-brand-text uppercase">
                Sarah Ann Aari Studio
              </p>
              <h1 className="font-display mt-2 text-4xl font-bold text-ink-primary uppercase">
                Admin Sign In
              </h1>
              <p className="mt-2 text-xs text-ink-muted">
                Sign in with {superAdminHint} or test admin credentials.
              </p>
            </div>

            <form onSubmit={handleTestLogin} className="mt-6 space-y-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-ink-primary">
                  Username
                </label>
                <input
                  required
                  value={loginUsername}
                  onChange={(e) => setLoginUsername(e.target.value)}
                  placeholder="admin"
                  autoComplete="username"
                  className="h-10 w-full rounded-xl border border-ink-primary/15 bg-white px-3 text-xs text-ink-primary outline-none focus:border-brand-primary"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-ink-primary">
                  Password
                </label>
                <input
                  required
                  type="password"
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  placeholder="••••••••"
                  autoComplete="current-password"
                  className="h-10 w-full rounded-xl border border-ink-primary/15 bg-white px-3 text-xs text-ink-primary outline-none focus:border-brand-primary"
                />
              </div>
              {loginError && (
                <p className="rounded-xl bg-red-50 px-3 py-2 text-xs font-semibold text-red-700">
                  {loginError}
                </p>
              )}
              <button
                type="submit"
                disabled={loggingIn}
                className="inline-flex h-11 w-full items-center justify-center rounded-full bg-brand-primary text-xs font-semibold text-brand-on-primary transition hover:bg-brand-hover disabled:opacity-60"
              >
                {loggingIn ? "Signing In..." : "Sign In"}
              </button>
            </form>

            <div className="my-5 flex items-center gap-3 text-[11px] font-semibold text-ink-muted">
              <span className="h-px flex-1 bg-ink-primary/10" />
              <span>OR</span>
              <span className="h-px flex-1 bg-ink-primary/10" />
            </div>

            <a
              href="/api/auth/google"
              className="inline-flex h-11 w-full items-center justify-center rounded-full border border-ink-primary/20 bg-white text-xs font-semibold text-ink-primary hover:bg-brand-wash"
            >
              Continue with Google
            </a>
          </div>
        </main>
      </>
    );
  }

  if (!isApprovedAdmin) {
    return (
      <>
        <Navbar user={user} />
        <main className="mx-auto max-w-lg px-4 py-16">
          <div className="rounded-2xl border border-ink-primary/10 bg-brand-wash-soft p-8 text-center">
            <ShieldAlert className="mx-auto h-10 w-10 text-brand-text" />
            <h1 className="font-display mt-3 text-3xl font-bold text-ink-primary uppercase">
              {localAdminStatus === "pending"
                ? "Admin Approval Pending"
                : localAdminStatus === "rejected"
                ? "Admin Request Declined"
                : "Admin Access Required"}
            </h1>
            <p className="mt-2 text-xs text-ink-muted">
              Signed in as <strong>{user.email}</strong>.{" "}
              {localAdminStatus === "pending"
                ? `Your request is waiting for approval and role assignment from the Super Admin (${superAdminHint}).`
                : `Only the Super Admin (${superAdminHint}) or admins approved by them can open the studio workspace.`}
            </p>

            {localAdminStatus !== "pending" && (
              <form onSubmit={submitAccessRequest} className="mt-5 space-y-3 text-left">
                <input
                  required
                  value={accessNote}
                  onChange={(e) => setAccessNote(e.target.value)}
                  placeholder="Your studio role (e.g., Aari Class Instructor, Store Manager) *"
                  className="h-10 w-full rounded-xl border border-ink-primary/15 bg-white px-3 text-xs text-ink-primary outline-none focus:border-brand-primary"
                />
                {error && (
                  <p className="rounded-lg bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-700">
                    {error}
                  </p>
                )}
                <button
                  type="submit"
                  disabled={requestingAccess}
                  className="inline-flex h-10 w-full items-center justify-center rounded-full bg-brand-primary text-xs font-semibold text-brand-on-primary transition hover:bg-brand-hover disabled:opacity-60"
                >
                  {requestingAccess ? "Sending Request..." : "Request Admin Approval"}
                </button>
              </form>
            )}

            <div className="mt-5 flex justify-center gap-3">
              <Link
                href="/portal"
                className="inline-flex h-10 items-center rounded-full border border-ink-primary/15 bg-white px-5 text-xs font-semibold text-ink-primary"
              >
                Open Student Portal
              </Link>
              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex h-10 items-center rounded-full border border-ink-primary/15 bg-white px-5 text-xs font-semibold text-ink-primary"
              >
                Switch Account
              </button>
            </div>
          </div>
        </main>
      </>
    );
  }

  const isSuperAdmin = user.role === "super_admin";
  const userPerms = user.adminPermissions ?? [];
  const hasPerm = (perm?: string) => {
    if (isSuperAdmin) return true;
    if (!perm) return true;
    if (perm === "team") return false;
    return userPerms.includes(perm);
  };

  const visibleNavItems = NAV_ITEMS.filter((item) => hasPerm(item.permission));

  const badgeCounts: Record<Exclude<AdminSection, "classDetail" | "batchDetail">, number | null> = {
    overview: null,
    enrollments: metrics.pendingTrials.length || metrics.enrollments.length,
    batches: metrics.batches.filter((b) => b.status === "active").length,
    classes: metrics.courses.length,
    submissions: metrics.pendingReviews.length,
    orders: metrics.openOrders.length,
    portfolio: metrics.portfolio.length,
    team: metrics.pendingTeamRequests,
  };

  const navSection =
    section === "classDetail"
      ? "classes"
      : section === "batchDetail"
      ? "batches"
      : section;
  const activeNav = visibleNavItems.find((n) => n.id === navSection) ?? visibleNavItems[0];
  const currentRequiredPerm =
    navSection === "team"
      ? "team"
      : NAV_ITEMS.find((n) => n.id === navSection)?.permission;
  const canViewCurrentSection = hasPerm(currentRequiredPerm);

  const sectionSubtitle =
    section === "classes"
      ? "Add, edit, or delete course tracks, or open any card to manage syllabus modules"
      : section === "classDetail"
      ? "Course track details, syllabus modules, and enrolled learners"
      : section === "batches"
      ? "Manage individual batches, seat limits, and daily attendance registers"
      : section === "batchDetail"
      ? "Daily attendance checkboxes, student fees, and correction audit log"
      : section === "enrollments"
      ? "Review trial bookings, update student details, and schedule slots"
      : section === "submissions"
      ? "Review student practice frames and publish stitch feedback"
      : section === "orders"
      ? "Manage courier dispatches, categories, and store inventory"
      : section === "portfolio"
      ? "Upload and edit bridal Aari gallery pieces"
      : section === "team"
      ? "Manage admin approvals and studio role permissions"
      : `Sarah Ann Aari Studio · ${user.email}`;
  const slotMatchesForModal = slotModal
    ? scheduleEnrollments.filter((e) =>
        enrollmentMatchesCell(
          e,
          metrics.batches,
          slotModal.day,
          slotModal.slot,
          WEEK_DAYS.indexOf(slotModal.day as (typeof WEEK_DAYS)[number])
        )
      )
    : [];

  return (
    <div className="min-h-screen bg-brand-canvas text-ink-primary lg:flex">
      {/* DESKTOP FIXED SIDEBAR */}
      <aside className="hidden lg:flex lg:w-64 lg:shrink-0 lg:flex-col lg:justify-between border-r border-ink-primary/10 bg-white">
        <div>
          <div className="flex h-16 items-center justify-between border-b border-ink-primary/10 px-6">
            <BrandLogo short size="sm" />
            <span className="rounded-full bg-brand-wash px-2.5 py-0.5 text-[10px] font-bold text-brand-text uppercase">
              Studio
            </span>
          </div>

          <div className="p-4">
            <p className="px-3 text-[11px] font-semibold tracking-wider text-ink-muted uppercase">
              Workspace
            </p>
            <nav className="mt-2 space-y-1">
              {visibleNavItems.map((item) => {
                const Icon = item.icon;
                const active = navSection === item.id;
                const count = badgeCounts[item.id];
                return (
                  <Link
                    key={item.id}
                    href={item.href}
                    className={`flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-xs font-semibold transition ${
                      active
                        ? "bg-brand-wash text-brand-deep"
                        : "text-ink-muted hover:bg-brand-canvas hover:text-ink-primary"
                    }`}
                  >
                    <span className="flex items-center gap-2.5">
                      <Icon className="h-4 w-4" />
                      {item.label}
                    </span>
                    {count !== null && count > 0 && (
                      <span className="tabular-nums rounded-full bg-white px-2 py-0.5 text-[11px] font-bold text-brand-text">
                        {count}
                      </span>
                    )}
                  </Link>
                );
              })}
            </nav>

            <p className="mt-6 px-3 text-[11px] font-semibold tracking-wider text-ink-muted uppercase">
              Shortcuts
            </p>
            <div className="mt-2 space-y-1">
              <Link
                href="/"
                className="flex items-center justify-between rounded-xl px-3 py-2 text-xs font-semibold text-ink-muted hover:bg-brand-canvas hover:text-ink-primary"
              >
                <span>Public Storefront</span>
                <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
              <Link
                href="/portal"
                className="flex items-center justify-between rounded-xl px-3 py-2 text-xs font-semibold text-ink-muted hover:bg-brand-canvas hover:text-ink-primary"
              >
                <span>Student View</span>
                <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>
        </div>

        <div className="border-t border-ink-primary/10 p-4">
          <div className="flex items-center justify-between gap-2 rounded-xl bg-brand-canvas p-3">
            <div className="flex min-w-0 items-center gap-2.5">
              <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand-deep text-xs font-bold text-white">
                {initials(user.fullName)}
              </span>
              <div className="min-w-0">
                <p className="truncate text-xs font-bold text-ink-primary">{user.fullName}</p>
                <p className="truncate text-[11px] text-ink-muted">
                  {isSuperAdmin ? "Super Admin" : user.adminRoleName || "Admin"}
                </p>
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
      <header className="sticky top-0 z-30 border-b border-ink-primary/10 bg-white/95 backdrop-blur-md lg:hidden">
        <div className="flex h-12 items-center justify-between gap-2 px-3">
          <div className="flex min-w-0 items-center gap-1.5">
            <BrandLogo short size="sm" />
            <span className="truncate text-xs font-semibold text-brand-text">
              · {activeNav.mobileLabel}
            </span>
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={() => void loadAdmin()}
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
        </div>

        <div className="flex items-center justify-between gap-2 border-t border-ink-primary/10 bg-brand-canvas/60 px-3 py-1.5">
          <div
            role="group"
            aria-label="Theme color"
            className="inline-flex shrink-0 items-center gap-1 rounded-full border border-ink-primary/15 bg-white p-0.5"
          >
            {STUDIO_THEMES.map((t) => {
              const active = theme === t.key;
              return (
                <button
                  key={t.key}
                  type="button"
                  disabled={switchingTheme}
                  onClick={() => void switchTheme(t.key)}
                  aria-label={`Switch theme to ${t.label}`}
                  title={`${t.label} theme`}
                  className={`inline-flex h-6 w-6 items-center justify-center rounded-full transition ${
                    active ? "bg-brand-wash ring-1 ring-ink-primary" : "opacity-75 hover:opacity-100"
                  }`}
                >
                  <span
                    className="h-3.5 w-3.5 rounded-full"
                    style={{ backgroundColor: t.swatch }}
                  />
                </button>
              );
            })}
          </div>

          <div className="flex min-w-0 items-center gap-1.5">
            <select
              aria-label="Festival Animation Mode"
              value={festivalMode}
              disabled={switchingTheme}
              onChange={(e) =>
                void updateFestivalSettings({ festivalMode: e.target.value as FestivalModeSetting })
              }
              className="h-7 max-w-[168px] truncate rounded-full border border-ink-primary/15 bg-white px-2.5 text-[11px] font-semibold text-ink-primary outline-none"
            >
              {FESTIVAL_MODES.map((m) => (
                <option key={m.key} value={m.key} disabled={m.disabled}>
                  {m.label}
                </option>
              ))}
            </select>
            <button
              type="button"
              disabled={switchingTheme}
              onClick={() =>
                void updateFestivalSettings({ festivalAutoTheme: !festivalAutoTheme })
              }
              title="Automatically match theme color to active festival"
              className={`inline-flex h-7 shrink-0 items-center rounded-full px-2.5 text-[11px] font-semibold transition ${
                festivalAutoTheme
                  ? "bg-brand-primary text-brand-on-primary"
                  : "border border-ink-primary/15 bg-white text-ink-muted"
              }`}
            >
              Auto
            </button>
          </div>
        </div>
      </header>

      {/* MAIN WORKSPACE */}
      <main className="min-w-0 flex-1 pb-24 lg:pb-10">
        <div className="hidden min-h-16 items-center justify-between gap-4 border-b border-ink-primary/10 bg-white px-6 py-3.5 lg:flex">
          <div>
            <h1 className="font-display text-2xl font-bold text-ink-primary uppercase sm:text-3xl">
              {activeNav.label}
            </h1>
            <p className="text-xs text-ink-muted">{sectionSubtitle}</p>
          </div>
          <div className="flex shrink-0 items-center gap-2.5">
            <div
              role="group"
              aria-label="Site Theme Color"
              className="inline-flex items-center gap-1 rounded-full border border-ink-primary/15 bg-brand-canvas p-1"
            >
              {STUDIO_THEMES.map((t) => {
                const active = theme === t.key;
                return (
                  <button
                    key={t.key}
                    type="button"
                    disabled={switchingTheme}
                    onClick={() => void switchTheme(t.key)}
                    className={`inline-flex h-7 items-center gap-1.5 rounded-full px-2.5 text-[11px] font-semibold transition ${
                      active
                        ? "bg-white text-ink-primary shadow-2xs"
                        : "text-ink-muted hover:text-ink-primary"
                    }`}
                  >
                    <span
                      className="h-2.5 w-2.5 rounded-full"
                      style={{ backgroundColor: t.swatch }}
                    />
                    {t.label}
                  </button>
                );
              })}
            </div>
            <div className="inline-flex items-center gap-1 rounded-full border border-ink-primary/15 bg-brand-canvas p-1">
              <select
                aria-label="Festival Season Effect"
                value={festivalMode}
                disabled={switchingTheme}
                onChange={(e) =>
                  void updateFestivalSettings({
                    festivalMode: e.target.value as FestivalModeSetting,
                  })
                }
                className="h-7 rounded-full bg-white px-2.5 text-[11px] font-semibold text-ink-primary shadow-2xs outline-none"
              >
                {FESTIVAL_MODES.map((m) => (
                  <option key={m.key} value={m.key} disabled={m.disabled}>
                    {m.label}
                  </option>
                ))}
              </select>
              <button
                type="button"
                disabled={switchingTheme}
                onClick={() =>
                  void updateFestivalSettings({ festivalAutoTheme: !festivalAutoTheme })
                }
                title="Automatically switch theme colors (Red/Yellow/Green) to match the active festival"
                className={`inline-flex h-7 items-center rounded-full px-2.5 text-[11px] font-semibold transition ${
                  festivalAutoTheme
                    ? "bg-brand-primary text-brand-on-primary shadow-2xs"
                    : "text-ink-muted hover:text-ink-primary"
                }`}
              >
                Auto Color
              </button>
              {festivalMode === "womens_day" && (
                <input
                  type="text"
                  value={anniversaryDate}
                  onChange={(e) => setAnniversaryDate(e.target.value)}
                  onBlur={() => {
                    if (!anniversaryDate || /^\d{2}-\d{2}$/.test(anniversaryDate)) {
                      void updateFestivalSettings({ anniversaryDate });
                    }
                  }}
                  placeholder="MM-DD"
                  title="Custom Studio Anniversary Date (MM-DD, e.g. 03-08)"
                  className="h-7 w-16 rounded-full border border-ink-primary/15 bg-white px-2 text-center text-[11px] font-semibold text-ink-primary outline-none tabular-nums"
                />
              )}
            </div>
            <button
              type="button"
              onClick={() => void loadAdmin()}
              className="inline-flex h-9 items-center gap-1.5 rounded-full border border-ink-primary/15 bg-white px-4 text-xs font-semibold text-ink-primary hover:bg-brand-wash"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Refresh
            </button>
            {section === "classes" && canViewCurrentSection ? (
              <button
                type="button"
                onClick={() => setCourseModal({ open: true, item: null })}
                className="inline-flex h-9 items-center gap-1.5 rounded-full bg-brand-primary px-4 text-xs font-semibold text-brand-on-primary transition hover:bg-brand-hover"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Course Track
              </button>
            ) : section === "batches" && canViewCurrentSection ? (
              <button
                type="button"
                onClick={() => setCreateBatchOpen(true)}
                className="inline-flex h-9 items-center gap-1.5 rounded-full bg-brand-primary px-4 text-xs font-semibold text-brand-on-primary transition hover:bg-brand-hover"
              >
                <Plus className="h-3.5 w-3.5" />
                Create Studio Batch
              </button>
            ) : section === "orders" && canViewCurrentSection ? (
              <button
                type="button"
                onClick={() => setMaterialModal({ open: true, item: null })}
                className="inline-flex h-9 items-center gap-1.5 rounded-full bg-brand-primary px-4 text-xs font-semibold text-brand-on-primary transition hover:bg-brand-hover"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Material
              </button>
            ) : section === "overview" && hasPerm("portfolio") ? (
              <Link
                href="/admin/portfolio"
                className="inline-flex h-9 items-center gap-1.5 rounded-full bg-brand-primary px-4 text-xs font-semibold text-brand-on-primary transition hover:bg-brand-hover"
              >
                <Plus className="h-3.5 w-3.5" />
                Publish Work
              </Link>
            ) : null}
          </div>
        </div>

        <div className="p-4 sm:p-5 lg:p-6">
        {message && (
          <div className="mb-4 flex items-center justify-between rounded-xl border border-brand-primary/20 bg-brand-wash px-4 py-2.5 text-xs font-semibold text-brand-deep">
            <span className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4" />
              {message}
            </span>
            <button type="button" onClick={() => setMessage(null)} className="text-[11px] underline">
              Dismiss
            </button>
          </div>
        )}

        {error && (
          <div className="mb-4 rounded-xl bg-red-50 px-4 py-2.5 text-xs font-semibold text-red-700">
            {error}
          </div>
        )}

        {loading || !data ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[1, 2, 3, 4].map((n) => (
              <div key={n} className="h-28 animate-pulse rounded-2xl bg-white" />
            ))}
          </div>
        ) : !canViewCurrentSection ? (
          <div className="rounded-2xl border border-ink-primary/10 bg-white p-8 text-center">
            <ShieldAlert className="mx-auto h-9 w-9 text-brand-text" />
            <h2 className="font-display mt-3 text-3xl font-bold text-ink-primary uppercase">
              Role Permission Required
            </h2>
            <p className="mt-2 text-xs text-ink-muted">
              Your assigned role ({user.adminRoleName || "Admin"}) does not include access to{" "}
              <strong>{activeNav.label}</strong>. Ask the Super Admin to update your role.
            </p>
            <Link
              href="/admin"
              className="mt-5 inline-flex h-9 items-center rounded-full bg-brand-primary px-5 text-xs font-semibold text-brand-on-primary transition hover:bg-brand-hover"
            >
              Back to Overview
            </Link>
          </div>
        ) : section === "team" ? (
          <TeamManagementView
            members={metrics.teamMembers}
            onChanged={handleReloadWithMsg}
            onError={(err) => setError(err)}
          />
        ) : section === "overview" ? (
          <div className="space-y-6">
            {/* ROW 1: 4 SUMMARY CARDS */}
            <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
              <Link
                href="/admin/registrations"
                className="card-lift flex flex-col justify-between rounded-2xl bg-brand-deep p-4 text-left text-white sm:p-5"
              >
                <div className="flex items-center justify-between text-xs text-brand-on-dark">
                  <span>Trials &amp; Batches</span>
                  <Users className="h-4 w-4" />
                </div>
                <p className="font-display tabular-nums mt-2 text-4xl font-bold">
                  {metrics.enrollments.length}
                </p>
                <p className="mt-2 text-[11px] text-brand-on-dark">
                  {metrics.pendingTrials.length} pending review
                </p>
              </Link>

              <Link
                href="/admin/batches"
                className="card-lift flex flex-col justify-between rounded-2xl bg-brand-primary p-4 text-left text-brand-on-primary sm:p-5"
              >
                <div className="flex items-center justify-between text-xs opacity-80">
                  <span>Batches &amp; Attendance</span>
                  <CheckSquare className="h-4 w-4" />
                </div>
                <p className="font-display tabular-nums mt-2 text-4xl font-bold">
                  {metrics.batches.length}
                </p>
                <p className="mt-2 text-[11px] opacity-80">
                  {metrics.batches.reduce((s, b) => s + b.presentTodayCount, 0)} marked present today
                </p>
              </Link>

              <Link
                href="/admin/orders"
                className="card-lift flex flex-col justify-between rounded-2xl bg-brand-wash p-4 text-left text-ink-primary sm:p-5"
              >
                <div className="flex items-center justify-between text-xs font-semibold text-brand-text">
                  <span>Orders &amp; Stock</span>
                  <Package className="h-4 w-4" />
                </div>
                <p className="font-display tabular-nums mt-2 text-4xl font-bold">
                  {metrics.openOrders.length}
                </p>
                <p className="mt-2 text-[11px] text-ink-muted">
                  {metrics.materials.length} store items · {metrics.lowStock} low stock
                </p>
              </Link>

              <Link
                href="/admin/portfolio"
                className="card-lift flex flex-col justify-between rounded-2xl border border-ink-primary/10 bg-white p-4 text-left text-ink-primary sm:p-5"
              >
                <div className="flex items-center justify-between text-xs text-ink-muted">
                  <span>Portfolio Gallery</span>
                  <ImageIcon className="h-4 w-4 text-brand-text" />
                </div>
                <p className="font-display tabular-nums mt-2 text-4xl font-bold">
                  {metrics.portfolio.length}
                </p>
                <p className="mt-2 text-[11px] text-ink-muted">
                  {metrics.pfCategories.length} categories
                </p>
              </Link>
            </div>

            {/* ROW 2: 4-COLUMN PIPELINE */}
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
              <PipelineColumn
                title="New Trials"
                count={metrics.pendingTrials.length}
                emptyText="No pending trials"
                href="/admin/registrations"
                items={metrics.pendingTrials.slice(0, 3).map((e) => ({
                  id: String(e.id),
                  badge: initials(e.studentName),
                  title: e.studentName,
                  sub: e.courseTitle,
                  done: false,
                }))}
              />
              <PipelineColumn
                title="Active Batches"
                count={metrics.activeLearners.length}
                emptyText="No active learners"
                href="/admin/registrations"
                items={metrics.activeLearners.slice(0, 3).map((e) => ({
                  id: String(e.id),
                  badge: initials(e.studentName),
                  title: e.studentName,
                  sub: e.preferredSlot,
                  done: false,
                }))}
              />
              <PipelineColumn
                title="Stitch Queue"
                count={metrics.pendingReviews.length}
                emptyText="All frames reviewed"
                href="/admin/reviews"
                items={metrics.pendingReviews.slice(0, 3).map((s) => ({
                  id: String(s.id),
                  badge: initials(s.studentName),
                  title: s.moduleTitle,
                  sub: s.studentName,
                  done: false,
                }))}
              />
              <PipelineColumn
                title="Shipped Orders"
                count={metrics.shippedOrders.length}
                emptyText="No dispatched orders"
                href="/admin/orders"
                items={metrics.shippedOrders.slice(0, 3).map((o) => ({
                  id: String(o.id),
                  badge: "OR",
                  title: `${o.customerName} (${o.orderCode})`,
                  sub: o.trackingNumber || o.courierStatus,
                  done: true,
                }))}
              />
            </div>

            {/* ROW 3A: DESKTOP INTERACTIVE WEEKLY BATCH SCHEDULE */}
            <section className="hidden rounded-2xl border border-ink-primary/10 bg-white p-6 lg:block">
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-ink-primary/10 pb-4">
                <div>
                  <h2 className="font-display text-2xl font-bold text-ink-primary uppercase">
                    Weekly Batch &amp; Trial Schedule
                  </h2>
                  <p className="text-xs text-ink-muted">
                    Click any slot to schedule students, or edit time slots
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <div className="flex rounded-full bg-brand-canvas p-1">
                    {(["All", "Online Live", "Chennai Studio"] as const).map((mode) => (
                      <button
                        key={mode}
                        type="button"
                        onClick={() => setScheduleModeFilter(mode)}
                        className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
                          scheduleModeFilter === mode
                            ? "bg-brand-primary text-brand-on-primary"
                            : "text-ink-muted hover:text-ink-primary"
                        }`}
                      >
                        {mode}
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={() => setSlotManagerOpen(true)}
                    className="inline-flex h-8 items-center gap-1.5 rounded-full border border-ink-primary/15 px-3.5 text-xs font-semibold text-ink-primary hover:bg-brand-wash"
                  >
                    <Settings2 className="h-3.5 w-3.5" />
                    Manage Slots
                  </button>
                  {metrics.activeSlots[0] && (
                    <button
                      type="button"
                      onClick={() => openSlotModal("Mon", metrics.activeSlots[0])}
                      className="inline-flex h-8 items-center gap-1 rounded-full bg-brand-deep px-3.5 text-xs font-semibold text-white transition hover:bg-brand-darkest"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Book Slot
                    </button>
                  )}
                </div>
              </div>

              <div className="mt-5 overflow-x-auto">
                <div className="min-w-[760px]">
                  <div className="grid grid-cols-8 gap-2 pb-3 text-xs font-semibold text-ink-muted">
                    <span className="flex items-center gap-1">
                      <CalendarDays className="h-3.5 w-3.5" />
                      Slot
                    </span>
                    {WEEK_DAYS.map((d) => (
                      <span key={d} className="text-center text-ink-primary">
                        {d}
                      </span>
                    ))}
                  </div>

                  <div className="space-y-3">
                    {metrics.activeSlots.map((slot, rowIdx) => (
                      <div
                        key={slot.id}
                        className="grid grid-cols-8 items-center gap-2 border-t border-ink-primary/10 pt-3"
                      >
                        <div>
                          <p className="text-xs font-bold text-ink-primary">{slot.label}</p>
                          <p className="tabular-nums text-[10px] text-ink-muted">
                            {slot.timeRange}
                          </p>
                        </div>

                        {WEEK_DAYS.map((day, colIdx) => {
                          if (!slotDayMatches(slot, colIdx)) {
                            return <div key={day} className="h-16 rounded-xl bg-brand-canvas/60" />;
                          }

                          const cellMatches = scheduleEnrollments.filter((e) =>
                            enrollmentMatchesCell(e, metrics.batches, day, slot, colIdx)
                          );

                          if (cellMatches.length === 0) {
                            return (
                              <button
                                key={day}
                                type="button"
                                onClick={() => openSlotModal(day, slot)}
                                className="flex h-16 items-center justify-center rounded-xl border border-dashed border-ink-primary/15 text-[11px] font-semibold text-ink-muted transition hover:border-brand-primary hover:bg-brand-wash/50 hover:text-brand-text"
                              >
                                + Open
                              </button>
                            );
                          }

                          const primary = cellMatches[0];
                          const isDark = (rowIdx + colIdx) % 2 === 0;
                          return (
                            <button
                              key={day}
                              type="button"
                              onClick={() => openSlotModal(day, slot)}
                              className={`flex h-16 flex-col justify-between rounded-xl p-2 text-left transition hover:opacity-90 ${
                                isDark
                                  ? "bg-brand-primary text-brand-on-primary"
                                  : "bg-brand-wash text-ink-primary"
                              }`}
                            >
                              <div className="flex w-full items-center justify-between gap-1">
                                <p className="truncate text-[11px] font-bold">
                                  {primary.studentName}
                                </p>
                                {cellMatches.length > 1 && (
                                  <span className="tabular-nums shrink-0 rounded-full bg-white/25 px-1.5 text-[10px] font-bold">
                                    +{cellMatches.length - 1}
                                  </span>
                                )}
                              </div>
                              <p
                                className={`truncate text-[10px] ${
                                  isDark ? "opacity-80" : "text-brand-text"
                                }`}
                              >
                                {primary.learningMode}
                              </p>
                            </button>
                          );
                        })}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </section>

            {/* ROW 3B: MOBILE AGENDA STACK */}
            <section className="space-y-3 lg:hidden">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display text-2xl font-bold text-ink-primary uppercase">
                  Studio Schedule
                </h2>
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    onClick={() => setSlotManagerOpen(true)}
                    className="inline-flex h-8 items-center gap-1 rounded-full border border-ink-primary/15 bg-white px-3 text-xs font-semibold text-ink-primary"
                  >
                    <Settings2 className="h-3.5 w-3.5" />
                    Slots
                  </button>
                  {metrics.activeSlots[0] && (
                    <button
                      type="button"
                      onClick={() => openSlotModal("Mon", metrics.activeSlots[0])}
                      className="inline-flex h-8 items-center gap-1 rounded-full bg-brand-primary px-3 text-xs font-semibold text-brand-on-primary transition hover:bg-brand-hover"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Book
                    </button>
                  )}
                </div>
              </div>

              {metrics.enrollments.length === 0 ? (
                <div className="rounded-2xl border border-ink-primary/10 bg-white p-5 text-xs text-ink-muted">
                  No registrations yet. Tap Book above to schedule a learner.
                </div>
              ) : (
                <div className="space-y-2.5">
                  {metrics.enrollments.slice(0, 5).map((enr) => (
                    <div
                      key={enr.id}
                      className="flex items-center justify-between gap-3 rounded-2xl border border-ink-primary/10 bg-white p-4"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="text-[11px] font-semibold text-brand-text uppercase">
                          {enr.preferredSlot} · {enr.learningMode}
                        </p>
                        <p className="truncate text-sm font-bold text-ink-primary">
                          {enr.studentName}
                        </p>
                        <p className="truncate text-xs text-ink-muted">{enr.courseTitle}</p>
                      </div>
                      <a
                        href={buildWhatsAppUrl(
                          enr.whatsappPhone.replace(/\D/g, ""),
                          `Hello ${enr.studentName}, confirming your ${enr.courseTitle} request (${enr.referenceCode}) at Sarah Ann Aari Studio.`
                        )}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-wash text-brand-text"
                        aria-label={`Message ${enr.studentName} on WhatsApp`}
                      >
                        <MessageCircle className="h-4 w-4" />
                      </a>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        ) : section === "enrollments" ? (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap gap-2">
                {(["all", "pending", "confirmed", "active", "completed"] as const).map(
                  (st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setEnrollmentFilter(st)}
                      className={`h-8 rounded-full px-3.5 text-xs font-semibold capitalize transition ${
                        enrollmentFilter === st
                          ? "bg-brand-primary text-brand-on-primary"
                          : "border border-ink-primary/15 bg-white text-ink-muted"
                      }`}
                    >
                      {st}
                    </button>
                  )
                )}
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setSlotManagerOpen(true)}
                  className="inline-flex h-9 items-center gap-1.5 rounded-full border border-ink-primary/15 bg-white px-4 text-xs font-semibold text-ink-primary hover:bg-brand-wash"
                >
                  <Settings2 className="h-3.5 w-3.5" />
                  Manage Slots
                </button>
                {metrics.activeSlots[0] && (
                  <button
                    type="button"
                    onClick={() => openSlotModal("Mon", metrics.activeSlots[0])}
                    className="inline-flex h-9 items-center gap-1.5 rounded-full bg-brand-primary px-4 text-xs font-semibold text-brand-on-primary transition hover:bg-brand-hover"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add Walk-in
                  </button>
                )}
              </div>
            </div>

            {metrics.enrollments.filter(
              (e) => enrollmentFilter === "all" || e.status === enrollmentFilter
            ).length === 0 ? (
              <div className="rounded-2xl border border-ink-primary/10 bg-white p-6 text-sm text-ink-muted">
                No registrations match this status.
              </div>
            ) : (
              metrics.enrollments
                .filter((e) => enrollmentFilter === "all" || e.status === enrollmentFilter)
                .map((enr) => (
                  <div
                    key={enr.id}
                    className="flex flex-col justify-between gap-4 rounded-2xl border border-ink-primary/10 bg-white p-5 sm:flex-row sm:items-center"
                  >
                    <div className="min-w-0">
                      <p className="tabular-nums text-xs font-bold text-brand-text">
                        {enr.referenceCode} · {enr.isFreeTrial ? "FREE TRIAL" : "BATCH"} ·{" "}
                        {enr.learningMode}
                      </p>
                      <h3 className="mt-1 text-base font-bold text-ink-primary">
                        {enr.studentName} — {enr.courseTitle}
                      </h3>
                      <p className="text-xs text-ink-muted">
                        WhatsApp: {enr.whatsappPhone} · {enr.preferredSlot}
                        {enr.city ? ` · ${enr.city}` : ""}
                        {enr.batchName ? ` · Batch: ${enr.batchName}` : ""}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setEditingRegistration(enr)}
                        className="inline-flex h-10 items-center gap-1.5 rounded-full border border-ink-primary/15 px-3.5 text-xs font-semibold text-ink-primary hover:bg-brand-wash"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                        {enr.batchId ? "Batch & Profile" : "Assign Batch & Fees"}
                      </button>
                      <a
                        href={buildWhatsAppUrl(
                          enr.whatsappPhone.replace(/\D/g, ""),
                          `Hello ${enr.studentName}, regarding your Sarah Ann Aari registration ${enr.referenceCode}.`
                        )}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex h-10 items-center gap-1.5 rounded-full border border-ink-primary/15 px-4 text-xs font-semibold text-ink-primary hover:bg-brand-wash"
                      >
                        <MessageCircle className="h-3.5 w-3.5 text-brand-text" />
                        Chat
                      </a>
                      <select
                        value={enr.status}
                        onChange={(e) =>
                          void updateEnrollment(enr.id, {
                            status: e.target.value as
                              | "pending"
                              | "confirmed"
                              | "active"
                              | "completed",
                          })
                        }
                        className="h-10 shrink-0 rounded-full border border-ink-primary/15 bg-brand-canvas px-4 py-0 text-xs font-semibold leading-none text-ink-primary"
                      >
                        <option value="pending">pending</option>
                        <option value="confirmed">confirmed</option>
                        <option value="active">active</option>
                        <option value="completed">completed</option>
                      </select>
                    </div>
                  </div>
                ))
            )}
          </div>
        ) : section === "batches" ? (
          <div className="space-y-5">
            <div className="flex items-center justify-between gap-3 lg:hidden">
              <p className="text-xs text-ink-muted">Individual batches &amp; seat capacity</p>
              <button
                type="button"
                onClick={() => setCreateBatchOpen(true)}
                className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full bg-brand-primary px-4 text-xs font-semibold text-brand-on-primary transition hover:bg-brand-hover"
              >
                <Plus className="h-3.5 w-3.5" />
                Create Batch
              </button>
            </div>

            {metrics.batches.length === 0 ? (
              <div className="rounded-2xl border border-ink-primary/10 bg-white p-8 text-center text-sm text-ink-muted">
                No studio batches created yet. Click <strong>Create Studio Batch</strong> to get
                started.
              </div>
            ) : (
              <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                {metrics.batches.map((b) => {
                  const full = b.enrolledCount >= b.maxCapacity;
                  const pct = Math.min(
                    100,
                    Math.round((b.enrolledCount / Math.max(1, b.maxCapacity)) * 100)
                  );
                  return (
                    <Link
                      key={b.id}
                      href={`/admin/batches/${b.id}`}
                      className="card-lift flex flex-col justify-between rounded-2xl border border-ink-primary/10 bg-white p-5 transition hover:border-brand-primary"
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="rounded-full bg-brand-wash px-2.5 py-0.5 text-[10px] font-bold text-brand-text uppercase">
                            {b.batchCode}
                          </span>
                          <span className="rounded-full bg-brand-canvas px-2.5 py-0.5 text-[10px] font-bold text-ink-primary capitalize">
                            {b.status}
                          </span>
                        </div>

                        <h3 className="font-display mt-3 text-2xl font-bold text-ink-primary uppercase">
                          {b.name}
                        </h3>
                        <p className="mt-1 text-xs text-ink-muted">
                          {b.courseTitle} · {b.slotLabel}
                          {b.slotTimeRange ? ` (${b.slotTimeRange})` : ""}
                        </p>
                        <p className="mt-1 text-[11px] text-ink-muted">
                          {b.scheduledDays?.length ? b.scheduledDays.join(", ") : "Scheduled"} ·{" "}
                          {b.learningMode}
                        </p>

                        <div className="mt-4 rounded-xl bg-brand-wash-soft p-3">
                          <div className="flex items-center justify-between text-xs font-semibold">
                            <span className="text-ink-muted">Students Enrolled</span>
                            <span
                              className={`tabular-nums font-bold ${
                                full ? "text-red-700" : "text-brand-text"
                              }`}
                            >
                              {b.enrolledCount} / {b.maxCapacity}
                            </span>
                          </div>
                          <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-white">
                            <div
                              className={`h-full rounded-full ${
                                full ? "bg-red-600" : "bg-brand-primary"
                              }`}
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                          <p className="mt-1.5 text-[11px] text-ink-muted tabular-nums">
                            Present today: <strong className="text-ink-primary">{b.presentTodayCount}</strong>{" "}
                            / {b.enrolledCount}
                          </p>
                        </div>
                      </div>

                      <div className="mt-4 flex items-center justify-between border-t border-ink-primary/10 pt-3 text-xs font-semibold text-brand-text">
                        <span>Open Attendance &amp; Roster</span>
                        <ArrowUpRight className="h-4 w-4" />
                      </div>
                    </Link>
                  );
                })}
              </div>
            )}
          </div>
        ) : section === "batchDetail" && batchId ? (
          <BatchDetailClient
            batchId={batchId}
            actorName={user.fullName || user.email}
            onGlobalMessage={(msg) => setMessage(msg)}
            onGlobalError={(err) => setError(err)}
          />
        ) : section === "classes" ? (
          <div className="space-y-5">
            <div className="flex items-center justify-between gap-3 lg:hidden">
              <p className="text-xs text-ink-muted">Tap any card to manage syllabus</p>
              <button
                type="button"
                onClick={() => setCourseModal({ open: true, item: null })}
                className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full bg-brand-primary px-4 text-xs font-semibold text-brand-on-primary transition hover:bg-brand-hover"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Course Track
              </button>
            </div>

            {metrics.courses.length === 0 ? (
              <div className="rounded-2xl border border-ink-primary/10 bg-white p-8 text-center text-sm text-ink-muted">
                No course tracks yet. Click &ldquo;Add Course Track&rdquo; to create your first
                course.
              </div>
            ) : (
              <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
                {metrics.courses.map((course) => (
                  <div
                    key={course.id}
                    className="card-lift flex flex-col justify-between rounded-2xl border border-ink-primary/10 bg-white p-6 transition hover:border-brand-primary/40"
                  >
                    <Link href={`/admin/classes/${course.id}`} className="block">
                      <div className="flex items-center justify-between gap-2 text-xs font-bold">
                        <span className="text-brand-text uppercase">{course.level}</span>
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[10px] uppercase ${
                            course.isActive
                              ? "bg-brand-wash text-brand-text"
                              : "bg-stone-100 text-ink-muted"
                          }`}
                        >
                          {course.isActive ? "Visible" : "Hidden"}
                        </span>
                      </div>

                      <h3 className="font-display mt-3 text-2xl leading-snug font-bold text-ink-primary hover:text-brand-text">
                        {course.title}
                      </h3>
                      <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-ink-muted text-pretty">
                        {course.summary}
                      </p>

                      <div className="mt-5 flex items-end justify-between border-t border-ink-primary/10 pt-4">
                        <div>
                          <p className="tabular-nums font-display text-2xl font-bold text-ink-primary">
                            ₹{course.feeInr.toLocaleString("en-IN")}
                          </p>
                          <p className="tabular-nums text-[11px] text-ink-muted">
                            {course.durationWeeks} Weeks · {course.mode} · {course.modules.length}{" "}
                            Modules
                          </p>
                        </div>
                        <span className="inline-flex items-center gap-1 text-xs font-bold text-brand-text">
                          Syllabus
                          <ArrowUpRight className="h-3.5 w-3.5" />
                        </span>
                      </div>
                    </Link>

                    <div className="mt-4 flex items-center gap-2 border-t border-ink-primary/10 pt-3">
                      <button
                        type="button"
                        onClick={() => setCourseModal({ open: true, item: course })}
                        className="inline-flex h-8 flex-1 items-center justify-center gap-1.5 rounded-full border border-ink-primary/15 text-xs font-semibold text-ink-primary hover:bg-brand-wash"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                        Edit Track
                      </button>
                      <button
                        type="button"
                        onClick={() => void deleteCourse(course)}
                        className="inline-flex h-8 items-center justify-center gap-1 rounded-full border border-red-200 px-3 text-xs font-semibold text-red-700 hover:bg-red-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Delete
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : section === "classDetail" ? (
          (() => {
            const course = metrics.courses.find((c) => c.id === courseId);
            if (!course) {
              return (
                <div className="rounded-2xl border border-ink-primary/10 bg-white p-8 text-center">
                  <p className="text-sm font-semibold text-ink-primary">Course track not found.</p>
                  <Link
                    href="/admin/classes"
                    className="mt-4 inline-flex h-9 items-center rounded-full bg-brand-primary px-5 text-xs font-semibold text-brand-on-primary transition hover:bg-brand-hover"
                  >
                    ← Back to Course Tracks
                  </Link>
                </div>
              );
            }
            const courseEnrollments = metrics.enrollments.filter((e) => e.courseId === course.id);
            return (
              <div className="space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <Link
                    href="/admin/classes"
                    className="inline-flex h-9 items-center rounded-full border border-ink-primary/15 bg-white px-4 text-xs font-semibold text-ink-primary hover:bg-brand-wash"
                  >
                    ← Back to Course Tracks
                  </Link>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setCourseModal({ open: true, item: course })}
                      className="inline-flex h-9 items-center gap-1.5 rounded-full bg-brand-primary px-4 text-xs font-semibold text-brand-on-primary transition hover:bg-brand-hover"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                      Edit Course Track
                    </button>
                    <button
                      type="button"
                      onClick={() => void deleteCourse(course)}
                      className="inline-flex h-9 items-center gap-1.5 rounded-full border border-red-200 bg-white px-4 text-xs font-semibold text-red-700 hover:bg-red-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Delete Course Track
                    </button>
                  </div>
                </div>

                {/* Course Summary Card */}
                <div className="rounded-2xl border border-ink-primary/10 bg-white p-6">
                  <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
                    <span className="text-brand-text uppercase">{course.level}</span>
                    <span className="tabular-nums text-ink-muted">
                      · {course.durationWeeks} Weeks · {course.mode}
                    </span>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[10px] uppercase ${
                        course.isActive
                          ? "bg-brand-wash text-brand-text"
                          : "bg-stone-100 text-ink-muted"
                      }`}
                    >
                      {course.isActive ? "Visible on Storefront" : "Hidden"}
                    </span>
                  </div>
                  <div className="mt-2 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
                    <div>
                      <h2 className="font-display text-4xl font-bold text-ink-primary uppercase">
                        {course.title}
                      </h2>
                      <p className="mt-2 max-w-2xl text-sm text-ink-muted">{course.summary}</p>
                    </div>
                    <p className="tabular-nums font-display text-4xl font-bold text-ink-primary">
                      ₹{course.feeInr.toLocaleString("en-IN")}
                    </p>
                  </div>
                  {course.highlights.length > 0 && (
                    <div className="mt-5 grid gap-2 border-t border-ink-primary/10 pt-4 sm:grid-cols-2">
                      {course.highlights.map((hl) => (
                        <p key={hl} className="text-xs text-ink-muted">
                          • {hl}
                        </p>
                      ))}
                    </div>
                  )}
                </div>

                {/* Syllabus Modules */}
                <div className="rounded-2xl border border-ink-primary/10 bg-white p-6">
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-ink-primary/10 pb-4">
                    <div>
                      <h3 className="font-display text-2xl font-bold text-ink-primary uppercase">
                        Syllabus Modules ({course.modules.length})
                      </h3>
                      <p className="text-xs text-ink-muted">
                        Modules appear inside the class card and Student Portal
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setModuleModal({
                          courseId: course.id,
                          item: null,
                          nextOrder: course.modules.length + 1,
                        })
                      }
                      className="inline-flex h-9 items-center gap-1.5 rounded-full bg-brand-primary px-4 text-xs font-semibold text-brand-on-primary transition hover:bg-brand-hover"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Add Module
                    </button>
                  </div>

                  {course.modules.length === 0 ? (
                    <p className="py-6 text-center text-xs text-ink-muted">
                      No syllabus modules yet. Click &ldquo;Add Module&rdquo; to create the first one.
                    </p>
                  ) : (
                    <div className="mt-4 divide-y divide-ink-primary/10">
                      {course.modules.map((mod) => (
                        <div
                          key={mod.id}
                          className="flex flex-col justify-between gap-3 py-4 sm:flex-row sm:items-center"
                        >
                          <div className="min-w-0">
                            <p className="text-sm font-bold text-ink-primary">
                              {mod.moduleOrder}. {mod.title}{" "}
                              <span className="tabular-nums text-xs font-semibold text-brand-text">
                                ({mod.stitchCount} stitches)
                              </span>
                            </p>
                            <p className="mt-0.5 text-xs text-ink-muted">{mod.description}</p>
                          </div>
                          <div className="flex shrink-0 gap-2">
                            <button
                              type="button"
                              onClick={() =>
                                setModuleModal({
                                  courseId: course.id,
                                  item: mod,
                                  nextOrder: mod.moduleOrder,
                                })
                              }
                              className="inline-flex h-8 items-center gap-1 rounded-full border border-ink-primary/15 px-3 text-xs font-semibold text-ink-primary hover:bg-brand-wash"
                            >
                              <Pencil className="h-3 w-3" />
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => void deleteModule(mod)}
                              className="inline-flex h-8 items-center gap-1 rounded-full border border-red-200 px-3 text-xs font-semibold text-red-700 hover:bg-red-50"
                            >
                              <Trash2 className="h-3 w-3" />
                              Delete
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Enrolled Students for this track */}
                <div className="rounded-2xl border border-ink-primary/10 bg-white p-6">
                  <h3 className="font-display text-2xl font-bold text-ink-primary uppercase">
                    Enrolled Learners ({courseEnrollments.length})
                  </h3>
                  {courseEnrollments.length === 0 ? (
                    <p className="mt-2 text-xs text-ink-muted">
                      No students enrolled in this track yet.
                    </p>
                  ) : (
                    <div className="mt-3 space-y-2">
                      {courseEnrollments.map((enr) => (
                        <div
                          key={enr.id}
                          className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-brand-canvas p-3 text-xs"
                        >
                          <div>
                            <span className="font-bold text-ink-primary">{enr.studentName}</span>{" "}
                            <span className="text-ink-muted">
                              · {enr.referenceCode} · {enr.preferredSlot}
                            </span>
                          </div>
                          <span className="rounded-full bg-white px-2.5 py-0.5 font-semibold uppercase text-brand-text">
                            {enr.status}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            );
          })()
        ) : section === "submissions" ? (
          <div className="grid gap-4 sm:grid-cols-2">
            {metrics.submissions.length === 0 ? (
              <div className="rounded-2xl border border-ink-primary/10 bg-white p-6 text-sm text-ink-muted sm:col-span-2">
                No student practice frames uploaded yet.
              </div>
            ) : (
              metrics.submissions.map((sub) => (
                <SubmissionReviewCard
                  key={sub.id}
                  submission={sub}
                  onGrade={gradeSubmission}
                />
              ))
            )}
          </div>
        ) : section === "orders" ? (
          <div className="space-y-8">
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-xs font-bold tracking-wider text-ink-muted uppercase">
                  Customer Dispatch Queue ({metrics.orders.length})
                </h2>
                <div className="flex flex-wrap gap-1.5">
                  {(["all", "pending", "packed", "shipped", "delivered"] as const).map(
                    (st) => (
                      <button
                        key={st}
                        type="button"
                        onClick={() => setOrderFilter(st)}
                        className={`h-8 rounded-full px-3 text-xs font-semibold capitalize ${
                          orderFilter === st
                            ? "bg-brand-primary text-brand-on-primary"
                            : "border border-ink-primary/15 bg-white text-ink-muted"
                        }`}
                      >
                        {st}
                      </button>
                    )
                  )}
                </div>
              </div>
              {metrics.orders.filter(
                (o) => orderFilter === "all" || o.courierStatus === orderFilter
              ).length === 0 ? (
                <div className="rounded-2xl border border-ink-primary/10 bg-white p-6 text-sm text-ink-muted">
                  No material orders match this filter.
                </div>
              ) : (
                metrics.orders
                  .filter((o) => orderFilter === "all" || o.courierStatus === orderFilter)
                  .map((ord) => (
                    <OrderAdminCard key={ord.id} order={ord} onUpdate={updateOrder} />
                  ))
              )}
            </div>

            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-xs font-bold tracking-wider text-ink-muted uppercase">
                  Store Inventory ({metrics.materials.length})
                </h2>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => setCategoryScopeModal("material")}
                    className="inline-flex h-9 items-center gap-1.5 rounded-full border border-ink-primary/15 bg-white px-4 text-xs font-semibold text-ink-primary hover:bg-brand-wash"
                  >
                    <Settings2 className="h-3.5 w-3.5" />
                    Manage Categories
                  </button>
                  <button
                    type="button"
                    onClick={() => setMaterialModal({ open: true, item: null })}
                    className="inline-flex h-9 items-center gap-1.5 rounded-full bg-brand-primary px-4 text-xs font-semibold text-brand-on-primary transition hover:bg-brand-hover lg:hidden"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add Material
                  </button>
                </div>
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                {metrics.materials.map((mat) => (
                  <MaterialStockCard
                    key={mat.id}
                    material={mat}
                    onSave={updateMaterialStock}
                    onEdit={() => setMaterialModal({ open: true, item: mat })}
                    onDelete={() => void deleteMaterial(mat)}
                  />
                ))}
              </div>
            </div>
          </div>
        ) : (
          <div className="grid gap-6 lg:grid-cols-12">
            <form
              onSubmit={publishPortfolio}
              className="space-y-3 self-start rounded-2xl border border-ink-primary/10 bg-white p-6 lg:col-span-5"
            >
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display text-2xl font-bold text-ink-primary uppercase">
                  Publish Bridal Work
                </h2>
                <button
                  type="button"
                  onClick={() => setCategoryScopeModal("portfolio")}
                  className="inline-flex h-8 items-center gap-1 rounded-full border border-ink-primary/15 px-3 text-[11px] font-semibold text-ink-primary hover:bg-brand-wash"
                >
                  <Settings2 className="h-3 w-3" />
                  Categories
                </button>
              </div>
              <input
                required
                value={pfTitle}
                onChange={(e) => setPfTitle(e.target.value)}
                placeholder="Title (e.g., Emerald Kasu Bridal Sleeve)"
                className="h-10 w-full rounded-xl border border-ink-primary/15 px-3 text-xs outline-none focus:border-brand-primary"
              />
              <div className="grid grid-cols-2 gap-2.5">
                <select
                  value={pfCategory}
                  onChange={(e) => setPfCategory(e.target.value)}
                  className="h-10 rounded-xl border border-ink-primary/15 px-3 text-xs"
                >
                  {(metrics.pfCategories.length > 0
                    ? metrics.pfCategories
                    : ["Bridal Maggam", "Zardosi & Cutwork", "Silk Thread", "Student Showcase"]
                  ).map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  min={1}
                  value={pfHours}
                  onChange={(e) => setPfHours(Number(e.target.value))}
                  placeholder="Hours"
                  className="tabular-nums h-10 rounded-xl border border-ink-primary/15 px-3 text-xs"
                />
              </div>

              <PhotoUploadField
                label="Work Photo"
                target="portfolio"
                imageUrl={pfImageUrl}
                onChangeUrl={(url, pid) => {
                  setPfImageUrl(url);
                  if (pid) setPfPublicId(pid);
                }}
              />

              <textarea
                required
                rows={3}
                value={pfNotes}
                onChange={(e) => setPfNotes(e.target.value)}
                placeholder="Craftsmanship notes..."
                className="w-full rounded-xl border border-ink-primary/15 p-3 text-xs outline-none focus:border-brand-primary"
              />
              <label className="flex items-center gap-2 text-xs font-semibold text-ink-primary">
                <input
                  type="checkbox"
                  checked={pfFeatured}
                  onChange={(e) => setPfFeatured(e.target.checked)}
                />
                Feature near top of gallery
              </label>
              <button
                type="submit"
                className="inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-full bg-brand-primary text-xs font-semibold text-brand-on-primary transition hover:bg-brand-hover"
              >
                <Plus className="h-4 w-4" />
                Publish to Gallery
              </button>
            </form>

            <div className="grid gap-4 sm:grid-cols-2 lg:col-span-7">
              {metrics.portfolio.map((item) => (
                <div
                  key={item.id}
                  className="flex flex-col justify-between overflow-hidden rounded-2xl border border-ink-primary/10 bg-white"
                >
                  <div>
                    <img
                      src={resolveThemedImage(item.imageUrl, theme)}
                      alt={item.title}
                      className="aspect-[4/3] w-full object-cover"
                    />
                    <div className="p-4">
                      <div className="flex items-center justify-between gap-2">
                        <p className="tabular-nums text-xs font-semibold text-brand-text">
                          {item.category} · {item.stitchHours} hrs
                        </p>
                        {item.isFeatured && (
                          <span className="rounded-full bg-brand-wash px-2 py-0.5 text-[10px] font-bold text-brand-text uppercase">
                            Featured
                          </span>
                        )}
                      </div>
                      <h3 className="mt-1 text-sm font-bold text-ink-primary">{item.title}</h3>
                      <p className="mt-1 line-clamp-2 text-xs text-ink-muted">
                        {item.craftNotes}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 border-t border-ink-primary/10 px-4 py-3">
                    <button
                      type="button"
                      onClick={() => {
                        setError(null);
                        setEditingPortfolio(item);
                      }}
                      className="inline-flex h-8 flex-1 items-center justify-center gap-1.5 rounded-full border border-ink-primary/15 text-xs font-semibold text-ink-primary hover:bg-brand-wash"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => void deletePortfolio(item)}
                      className="inline-flex h-8 items-center justify-center gap-1 rounded-full border border-red-200 px-3 text-xs font-semibold text-red-700 hover:bg-red-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Delete
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
        </div>
      </main>

      {/* MOBILE BOTTOM APP TAB BAR + OVERFLOW SHEET */}
      {(() => {
        const useMoreSheet = visibleNavItems.length > 5;
        const primaryIds = new Set<AdminSection>([
          "overview",
          "enrollments",
          "batches",
          "orders",
        ]);
        const primaryItems = useMoreSheet
          ? visibleNavItems.filter((item) => primaryIds.has(item.id))
          : visibleNavItems;
        const overflowItems = useMoreSheet
          ? visibleNavItems.filter((item) => !primaryIds.has(item.id))
          : [];
        const overflowActive = overflowItems.some((item) => item.id === navSection);

        return (
          <>
            {mobileMoreOpen && overflowItems.length > 0 && (
              <div
                className="fixed inset-0 z-40 bg-ink-primary/30 backdrop-blur-[1px] lg:hidden"
                onClick={() => setMobileMoreOpen(false)}
              >
                <div
                  onClick={(e) => e.stopPropagation()}
                  className="fixed inset-x-3 bottom-16 rounded-2xl border border-ink-primary/10 bg-white p-3 shadow-xl"
                >
                  <div className="mb-2 flex items-center justify-between px-1">
                    <span className="text-[11px] font-bold tracking-wider text-ink-muted uppercase">
                      More Workspace Tools
                    </span>
                    <button
                      type="button"
                      onClick={() => setMobileMoreOpen(false)}
                      aria-label="Close workspace menu"
                      className="inline-flex h-7 w-7 items-center justify-center rounded-full text-ink-muted hover:bg-brand-canvas"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {overflowItems.map((item) => {
                      const Icon = item.icon;
                      const active = navSection === item.id;
                      const count = badgeCounts[item.id];
                      return (
                        <Link
                          key={item.id}
                          href={item.href}
                          onClick={() => setMobileMoreOpen(false)}
                          className={`flex items-center justify-between rounded-xl px-3 py-2.5 text-xs font-semibold ${
                            active
                              ? "bg-brand-wash text-brand-deep"
                              : "bg-brand-canvas text-ink-primary"
                          }`}
                        >
                          <span className="flex items-center gap-2">
                            <Icon className="h-4 w-4 text-brand-text" />
                            {item.mobileLabel}
                          </span>
                          {count !== null && count > 0 && (
                            <span className="tabular-nums rounded-full bg-white px-2 py-0.5 text-[10px] font-bold text-brand-text">
                              {count}
                            </span>
                          )}
                        </Link>
                      );
                    })}
                    <Link
                      href="/"
                      onClick={() => setMobileMoreOpen(false)}
                      className="flex items-center justify-between rounded-xl border border-ink-primary/10 px-3 py-2 text-xs font-semibold text-ink-muted"
                    >
                      <span>Storefront</span>
                      <ArrowUpRight className="h-3.5 w-3.5" />
                    </Link>
                    <Link
                      href="/portal"
                      onClick={() => setMobileMoreOpen(false)}
                      className="flex items-center justify-between rounded-xl border border-ink-primary/10 px-3 py-2 text-xs font-semibold text-ink-muted"
                    >
                      <span>Student View</span>
                      <ArrowUpRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                </div>
              </div>
            )}

            <nav
              aria-label="Mobile dashboard navigation"
              className="fixed inset-x-0 bottom-0 z-40 flex items-center justify-around border-t border-ink-primary/10 bg-white/95 py-1.5 backdrop-blur-md lg:hidden"
            >
              {primaryItems.map((item) => {
                const Icon = item.icon;
                const active = navSection === item.id;
                return (
                  <Link
                    key={item.id}
                    href={item.href}
                    onClick={() => setMobileMoreOpen(false)}
                    className={`flex flex-1 flex-col items-center justify-center gap-1 py-1 text-[10px] font-semibold ${
                      active ? "text-brand-text" : "text-ink-muted"
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                    <span>{item.mobileLabel}</span>
                  </Link>
                );
              })}

              {useMoreSheet && (
                <button
                  type="button"
                  onClick={() => setMobileMoreOpen((prev) => !prev)}
                  aria-expanded={mobileMoreOpen}
                  className={`flex flex-1 flex-col items-center justify-center gap-1 py-1 text-[10px] font-semibold ${
                    overflowActive || mobileMoreOpen ? "text-brand-text" : "text-ink-muted"
                  }`}
                >
                  <MoreHorizontal className="h-4 w-4" />
                  <span>More</span>
                </button>
              )}
            </nav>
          </>
        );
      })()}

      {/* MODALS */}
      {categoryScopeModal && (
        <CategoryManagerModal
          scope={categoryScopeModal}
          categories={metrics.categories}
          onClose={() => setCategoryScopeModal(null)}
          onChanged={handleReloadWithMsg}
          onError={(err) => setError(err)}
        />
      )}

      {slotManagerOpen && (
        <SlotManagerModal
          slots={metrics.slots}
          onClose={() => setSlotManagerOpen(false)}
          onChanged={handleReloadWithMsg}
          onError={(err) => setError(err)}
        />
      )}

      {materialModal.open && (
        <MaterialFormModal
          material={materialModal.item}
          categories={metrics.categories}
          onClose={() => setMaterialModal({ open: false, item: null })}
          onChanged={handleReloadWithMsg}
          onError={(err) => setError(err)}
        />
      )}

      {courseModal.open && (
        <CourseFormModal
          course={courseModal.item}
          onClose={() => setCourseModal({ open: false, item: null })}
          onChanged={handleReloadWithMsg}
          onError={(err) => setError(err)}
        />
      )}

      {moduleModal && (
        <ModuleFormModal
          courseId={moduleModal.courseId}
          moduleItem={moduleModal.item}
          nextOrder={moduleModal.nextOrder}
          onClose={() => setModuleModal(null)}
          onChanged={handleReloadWithMsg}
          onError={(err) => setError(err)}
        />
      )}

      {editingPortfolio && (
        <PortfolioEditModal
          item={editingPortfolio}
          categories={metrics.categories}
          onClose={() => setEditingPortfolio(null)}
          onChanged={handleReloadWithMsg}
          onError={(err) => setError(err)}
        />
      )}

      {createBatchOpen && (
        <BatchFormModal
          batch={null}
          courses={metrics.courses}
          slots={metrics.slots}
          onClose={() => setCreateBatchOpen(false)}
          onSaved={async (msg) => {
            setCreateBatchOpen(false);
            await handleReloadWithMsg(msg);
          }}
          onError={(err) => setError(err)}
        />
      )}

      {editingRegistration && (
        <StudentProfileModal
          student={editingRegistration}
          batches={metrics.batches}
          onClose={() => setEditingRegistration(null)}
          onSaved={async (msg) => {
            setEditingRegistration(null);
            await handleReloadWithMsg(msg);
          }}
          onError={(err) => setError(err)}
        />
      )}

      {slotModal && (
        <ModalShell
          subtitle={`${slotModal.day} · ${slotModal.slot.label}`}
          title="Schedule Batch / Trial Slot"
          onClose={() => setSlotModal(null)}
        >
          <div className="space-y-4 p-6">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-ink-primary">Day</label>
                <select
                  value={slotModal.day}
                  onChange={(e) =>
                    setSlotModal((prev) =>
                      prev ? { ...prev, day: e.target.value } : null
                    )
                  }
                  className="h-10 w-full rounded-xl border border-ink-primary/15 px-3 text-xs"
                >
                  {WEEK_DAYS.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-ink-primary">
                  Time Window
                </label>
                <select
                  value={slotModal.slot.id}
                  onChange={(e) => {
                    const found = metrics.activeSlots.find(
                      (s) => s.id === Number(e.target.value)
                    );
                    if (found) {
                      setSlotModal((prev) => (prev ? { ...prev, slot: found } : null));
                    }
                  }}
                  className="h-10 w-full rounded-xl border border-ink-primary/15 px-3 text-xs"
                >
                  {metrics.activeSlots.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.label} ({s.timeRange})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {slotMatchesForModal.length > 0 && (
              <div className="space-y-2 rounded-xl bg-brand-canvas p-3">
                <p className="text-xs font-bold text-ink-primary uppercase">
                  Currently Scheduled ({slotMatchesForModal.length})
                </p>
                {slotMatchesForModal.map((enr) => (
                  <div
                    key={enr.id}
                    className="flex items-center justify-between gap-2 rounded-lg bg-white p-2.5 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-bold text-ink-primary">{enr.studentName}</p>
                      <p className="truncate text-[11px] text-ink-muted">
                        {enr.courseTitle} · {enr.learningMode}
                      </p>
                    </div>
                    <select
                      value={enr.status}
                      onChange={(e) =>
                        void updateEnrollment(enr.id, {
                          status: e.target.value as
                            | "pending"
                            | "confirmed"
                            | "active"
                            | "completed",
                        })
                      }
                      className="h-8 rounded-full border border-ink-primary/15 bg-brand-canvas px-2.5 text-[11px] font-semibold"
                    >
                      <option value="pending">pending</option>
                      <option value="confirmed">confirmed</option>
                      <option value="active">active</option>
                      <option value="completed">completed</option>
                    </select>
                  </div>
                ))}
              </div>
            )}

            <form
              onSubmit={handleSlotSubmit}
              className="space-y-3 border-t border-ink-primary/10 pt-4"
            >
              {metrics.enrollments.length > 0 && (
                <div className="grid grid-cols-2 gap-2 rounded-full bg-brand-canvas p-1">
                  <button
                    type="button"
                    onClick={() => setSlotActionMode("assign")}
                    className={`h-8 rounded-full text-xs font-semibold ${
                      slotActionMode === "assign"
                        ? "bg-brand-primary text-brand-on-primary"
                        : "text-ink-muted"
                    }`}
                  >
                    Assign Existing
                  </button>
                  <button
                    type="button"
                    onClick={() => setSlotActionMode("create")}
                    className={`h-8 rounded-full text-xs font-semibold ${
                      slotActionMode === "create"
                        ? "bg-brand-primary text-brand-on-primary"
                        : "text-ink-muted"
                    }`}
                  >
                    New Student
                  </button>
                </div>
              )}

              {slotActionMode === "assign" && metrics.enrollments.length > 0 ? (
                <select
                  required
                  value={assignEnrollmentId}
                  onChange={(e) => setAssignEnrollmentId(e.target.value)}
                  className="h-10 w-full rounded-xl border border-ink-primary/15 px-3 text-xs"
                >
                  {metrics.enrollments.map((enr) => (
                    <option key={enr.id} value={enr.id}>
                      {enr.studentName} ({enr.referenceCode} · {enr.status})
                    </option>
                  ))}
                </select>
              ) : (
                <>
                  <div className="grid grid-cols-2 gap-2.5">
                    <input
                      required
                      value={newStudentName}
                      onChange={(e) => setNewStudentName(e.target.value)}
                      placeholder="Student Name *"
                      className="h-10 rounded-xl border border-ink-primary/15 px-3 text-xs"
                    />
                    <input
                      required
                      value={newWhatsapp}
                      onChange={(e) => setNewWhatsapp(e.target.value)}
                      placeholder="WhatsApp Phone *"
                      className="h-10 rounded-xl border border-ink-primary/15 px-3 text-xs"
                    />
                  </div>
                  <select
                    value={newCourseId}
                    onChange={(e) => setNewCourseId(e.target.value)}
                    className="h-10 w-full rounded-xl border border-ink-primary/15 px-3 text-xs"
                  >
                    <option value="">Free Trial Class</option>
                    {metrics.courses.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.title}
                      </option>
                    ))}
                  </select>
                </>
              )}

              <select
                value={newLearningMode}
                onChange={(e) =>
                  setNewLearningMode(
                    e.target.value as "Online Live" | "Chennai Studio" | "Hybrid"
                  )
                }
                className="h-10 w-full rounded-xl border border-ink-primary/15 px-3 text-xs"
              >
                <option value="Chennai Studio">Chennai Studio</option>
                <option value="Online Live">Online Live</option>
                <option value="Hybrid">Hybrid</option>
              </select>

              <button
                type="submit"
                disabled={slotSaving}
                className="inline-flex h-10 w-full items-center justify-center rounded-full bg-brand-primary text-xs font-semibold text-brand-on-primary transition hover:bg-brand-hover disabled:opacity-60"
              >
                {slotSaving
                  ? "Saving..."
                  : slotActionMode === "assign"
                  ? `Assign to ${slotModal.day} · ${slotModal.slot.label}`
                  : `Book ${slotModal.day} · ${slotModal.slot.label}`}
              </button>
            </form>
          </div>
        </ModalShell>
      )}
    </div>
  );
}

function PipelineColumn({
  title,
  count,
  emptyText,
  items,
  href,
}: {
  title: string;
  count: number;
  emptyText: string;
  items: Array<{ id: string; badge: string; title: string; sub: string; done: boolean }>;
  href: string;
}) {
  return (
    <div className="flex flex-col justify-between rounded-2xl border border-ink-primary/10 bg-white p-4">
      <div>
        <div className="flex items-center justify-between pb-3">
          <h3 className="text-sm font-bold text-ink-primary">{title}</h3>
          <span className="tabular-nums rounded-full bg-brand-canvas px-2.5 py-0.5 text-xs font-bold text-brand-text">
            {count}
          </span>
        </div>

        {items.length === 0 ? (
          <p className="py-6 text-center text-xs text-ink-muted">{emptyText}</p>
        ) : (
          <div className="space-y-2.5">
            {items.map((item) => (
              <div
                key={item.id}
                className="flex items-center justify-between gap-2.5 rounded-xl bg-brand-canvas p-2.5"
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-brand-primary text-[10px] font-bold text-brand-on-primary">
                    {item.badge}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-ink-primary">
                      {item.title}
                    </p>
                    <p className="truncate text-[11px] text-ink-muted">{item.sub}</p>
                  </div>
                </div>
                {item.done ? (
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-brand-text" />
                ) : (
                  <Clock className="h-3.5 w-3.5 shrink-0 text-ink-muted" />
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      <Link
        href={href}
        className="mt-3 text-left text-xs font-semibold text-brand-text hover:underline"
      >
        Open list →
      </Link>
    </div>
  );
}

function SubmissionReviewCard({
  submission,
  onGrade,
}: {
  submission: AdminOverviewResponse["submissions"][number];
  onGrade: (id: number, status: "approved" | "needs_revision", feedback: string) => Promise<void>;
}) {
  const [feedback, setFeedback] = useState(submission.instructorFeedback ?? "");
  return (
    <div className="rounded-2xl border border-ink-primary/10 bg-white p-5">
      <div className="flex items-center justify-between text-xs font-bold">
        <span className="text-brand-text">{submission.studentName}</span>
        <span className="rounded-full bg-brand-canvas px-2.5 py-0.5 text-[11px] uppercase text-ink-primary">
          {submission.status.replace("_", " ")}
        </span>
      </div>
      <h3 className="mt-1 text-sm font-bold text-ink-primary">{submission.moduleTitle}</h3>
      {submission.submissionImageUrl && (
        <a
          href={submission.submissionImageUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-2.5 block overflow-hidden rounded-xl border border-ink-primary/10"
        >
          <img
            src={submission.submissionImageUrl}
            alt={submission.moduleTitle}
            className="h-44 w-full object-cover"
          />
        </a>
      )}
      {submission.studentNotes && (
        <p className="mt-2 text-xs text-ink-muted">
          <strong>Student:</strong> {submission.studentNotes}
        </p>
      )}
      <input
        value={feedback}
        onChange={(e) => setFeedback(e.target.value)}
        placeholder="Instructor feedback..."
        className="mt-3 h-10 w-full rounded-xl border border-ink-primary/15 px-3 text-xs outline-none focus:border-brand-primary"
      />
      <div className="mt-2.5 flex gap-2">
        <button
          type="button"
          onClick={() => void onGrade(submission.id, "approved", feedback)}
          className="h-9 flex-1 rounded-full bg-brand-primary text-xs font-semibold text-brand-on-primary transition hover:bg-brand-hover"
        >
          Approve
        </button>
        <button
          type="button"
          onClick={() => void onGrade(submission.id, "needs_revision", feedback)}
          className="h-9 flex-1 rounded-full border border-ink-primary/15 text-xs font-semibold text-ink-primary hover:bg-brand-canvas"
        >
          Needs Revision
        </button>
      </div>
    </div>
  );
}

function OrderAdminCard({
  order,
  onUpdate,
}: {
  order: AdminOverviewResponse["orders"][number];
  onUpdate: (
    id: number,
    courierStatus: "pending" | "packed" | "shipped" | "delivered",
    trackingNumber: string
  ) => Promise<void>;
}) {
  const [status, setStatus] = useState(order.courierStatus);
  const [tracking, setTracking] = useState(order.trackingNumber ?? "");
  return (
    <div className="flex flex-col justify-between gap-3 rounded-2xl border border-ink-primary/10 bg-white p-5 sm:flex-row sm:items-center">
      <div>
        <p className="tabular-nums text-xs font-bold text-brand-text">
          {order.orderCode} · ₹{order.totalInr.toLocaleString("en-IN")} · Pincode {order.pincode}
        </p>
        <p className="mt-1 text-sm font-bold text-ink-primary">
          {order.customerName} ({order.whatsappPhone})
        </p>
        <p className="text-xs text-ink-muted">
          {order.items.map((it) => `${it.materialName} ×${it.quantity}`).join(", ")}
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <input
          value={tracking}
          onChange={(e) => setTracking(e.target.value)}
          placeholder="Tracking ID"
          className="h-10 w-36 rounded-full border border-ink-primary/15 px-3 text-xs outline-none focus:border-brand-primary"
        />
        <select
          value={status}
          onChange={(e) =>
            setStatus(e.target.value as "pending" | "packed" | "shipped" | "delivered")
          }
          className="h-10 rounded-full border border-ink-primary/15 bg-brand-canvas px-3 text-xs font-semibold"
        >
          <option value="pending">pending</option>
          <option value="packed">packed</option>
          <option value="shipped">shipped</option>
          <option value="delivered">delivered</option>
        </select>
        <button
          type="button"
          onClick={() => void onUpdate(order.id, status, tracking)}
          className="h-10 rounded-full bg-brand-primary px-4 text-xs font-semibold text-brand-on-primary transition hover:bg-brand-hover"
        >
          Save
        </button>
      </div>
    </div>
  );
}

function MaterialStockCard({
  material,
  onSave,
  onEdit,
  onDelete,
}: {
  material: Material;
  onSave: (id: number, stockQty: number, priceInr: number) => Promise<void>;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const [stockQty, setStockQty] = useState(material.stockQty);
  const [priceInr, setPriceInr] = useState(material.priceInr);

  useEffect(() => {
    setStockQty(material.stockQty);
    setPriceInr(material.priceInr);
  }, [material.stockQty, material.priceInr]);

  return (
    <div className="flex flex-col justify-between gap-3 rounded-2xl border border-ink-primary/10 bg-white p-4">
      <div className="flex items-start gap-3">
        <img
          src={material.imageUrl}
          alt={material.name}
          className="h-16 w-20 shrink-0 rounded-xl border border-ink-primary/10 object-cover"
        />
        <div className="min-w-0 flex-1">
          <p className="text-[11px] font-bold text-brand-text uppercase">{material.category}</p>
          <p className="truncate text-sm font-bold text-ink-primary">{material.name}</p>
          <p className="mt-0.5 line-clamp-1 text-xs text-ink-muted">{material.description}</p>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-ink-primary/10 pt-3">
        <div className="flex items-center gap-1.5">
          <input
            type="number"
            value={priceInr}
            onChange={(e) => setPriceInr(Number(e.target.value))}
            aria-label="Price INR"
            className="tabular-nums h-8 w-20 rounded-xl border border-ink-primary/15 px-2 text-xs"
          />
          <input
            type="number"
            value={stockQty}
            onChange={(e) => setStockQty(Number(e.target.value))}
            aria-label="Stock quantity"
            className="tabular-nums h-8 w-16 rounded-xl border border-ink-primary/15 px-2 text-xs"
          />
          <button
            type="button"
            onClick={() => void onSave(material.id, stockQty, priceInr)}
            className="h-8 rounded-full bg-brand-primary px-3 text-xs font-semibold text-brand-on-primary transition hover:bg-brand-hover"
          >
            Save
          </button>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onEdit}
            className="inline-flex h-8 items-center gap-1 rounded-full border border-ink-primary/15 px-3 text-xs font-semibold text-ink-primary hover:bg-brand-wash"
          >
            <Pencil className="h-3 w-3" />
            Edit
          </button>
          <button
            type="button"
            onClick={onDelete}
            aria-label={`Delete ${material.name}`}
            className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-red-200 text-red-700 hover:bg-red-50"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}
