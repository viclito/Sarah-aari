"use client";

import { useDeferredValue, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  BookOpen,
  Boxes,
  CalendarDays,
  CheckCircle2,
  CheckSquare,
  ChevronDown,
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
  Search,
  Settings2,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Truck,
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
  StudentKitDispatchRow,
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
import { IssueKitModal } from "./admin/IssueKitModal";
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
  kitDispatches?: Array<
    StudentKitDispatchRow & {
      enrollmentRef: string;
      courseTitle: string;
      batchName?: string | null;
      batchCode?: string | null;
    }
  >;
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
  | "inventory"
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
    label: "Classes & Syllabus",
    mobileLabel: "Classes",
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
    label: "Orders",
    mobileLabel: "Orders",
    icon: Package,
    permission: "orders",
  },
  {
    id: "inventory",
    href: "/admin/inventory",
    label: "Inventory",
    mobileLabel: "Stock",
    icon: Boxes,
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
  const [enrollmentSearch, setEnrollmentSearch] = useState<string>("");
  const deferredEnrollmentSearch = useDeferredValue(enrollmentSearch);
  const [orderFilter, setOrderFilter] = useState<string>("all");
  const [ordersTab, setOrdersTab] = useState<"store" | "kits">("store");
  const [orderSearch, setOrderSearch] = useState<string>("");
  const deferredOrderSearch = useDeferredValue(orderSearch);
  const [inventorySearch, setInventorySearch] = useState<string>("");
  const deferredInventorySearch = useDeferredValue(inventorySearch);
  const [issueKitOpen, setIssueKitOpen] = useState(false);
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
    trackingNumber: string,
    courierPartner?: string
  ) {
    setError(null);
    const res = await fetch(`/api/admin/orders/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ courierStatus, trackingNumber, courierPartner: courierPartner ?? "" }),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      setError(json.error || `Failed to update order #${id}`);
      return;
    }
    setMessage(`Order #${id} updated to ${courierStatus}.`);
    await loadAdmin();
  }

  async function updateKitDispatch(
    id: number,
    payload: {
      dispatchStatus: "pending" | "packed" | "handed_over" | "shipped" | "delivered";
      courierPartner?: string;
      trackingNumber?: string;
    }
  ) {
    setError(null);
    const res = await fetch(`/api/admin/kit-dispatches/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      setError(json.error || `Failed to update kit dispatch #${id}`);
      return;
    }
    setMessage(`Class kit dispatch #${id} updated to ${payload.dispatchStatus.replace("_", " ")}.`);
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
    const kitDispatches = data?.kitDispatches ?? [];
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
    const openKitDispatches = kitDispatches.filter(
      (k) => k.dispatchStatus === "pending" || k.dispatchStatus === "packed"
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
      kitDispatches,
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
      openKitDispatches,
      shippedOrders,
      lowStock,
    };
  }, [data]);

  // Precomputed lowercase search indexes for instant zero-lag filtering
  const searchIndexes = useMemo(() => {
    const enrollments = new Map<number, string>();
    for (const e of metrics.enrollments) {
      enrollments.set(
        e.id,
        `${e.studentName} ${e.referenceCode} ${e.whatsappPhone} ${e.courseTitle} ${e.batchName ?? ""} ${e.email ?? ""}`.toLowerCase()
      );
    }
    const orders = new Map<number, string>();
    for (const o of metrics.orders) {
      orders.set(
        o.id,
        `${o.orderCode} ${o.customerName} ${o.whatsappPhone} ${o.trackingNumber ?? ""} ${o.pincode}`.toLowerCase()
      );
    }
    const kits = new Map<number, string>();
    for (const k of metrics.kitDispatches) {
      kits.set(
        k.id,
        `${k.dispatchCode} ${k.recipientName} ${k.whatsappPhone} ${k.kitTitle} ${k.batchName ?? ""} ${k.trackingNumber ?? ""}`.toLowerCase()
      );
    }
    const materials = new Map<number, string>();
    for (const m of metrics.materials) {
      materials.set(m.id, `${m.name} ${m.category} ${m.description}`.toLowerCase());
    }
    return { enrollments, orders, kits, materials };
  }, [metrics.enrollments, metrics.orders, metrics.kitDispatches, metrics.materials]);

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
    orders: metrics.openOrders.length + metrics.openKitDispatches.length,
    inventory: metrics.materials.length,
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
      ? "Manage store buyer courier dispatches and enrolled student class kit handovers"
      : section === "inventory"
      ? "Manage store product catalog, pricing, photos, categories, and stock quantities"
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
      <aside className="hidden lg:sticky lg:top-0 lg:flex lg:h-screen lg:w-64 lg:shrink-0 lg:flex-col lg:justify-between lg:overflow-y-auto border-r border-ink-primary/10 bg-white">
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
            className="inline-flex h-7 shrink-0 items-center gap-0.5 rounded-lg border border-ink-primary/12 bg-white p-0.5"
          >
            {STUDIO_THEMES.map((t) => {
              const active = theme === t.key;
              return (
                <button
                  key={t.key}
                  type="button"
                  disabled={switchingTheme}
                  onClick={() => void switchTheme(t.key)}
                  aria-label={`${t.label} theme`}
                  aria-pressed={active}
                  title={`${t.label} theme`}
                  className={`inline-flex h-6 w-6 items-center justify-center rounded-md transition ${
                    active ? "bg-brand-wash ring-1 ring-ink-primary/25" : "opacity-75 hover:opacity-100"
                  }`}
                >
                  <span
                    className="h-3 w-3 rounded-full ring-1 ring-black/10"
                    style={{ backgroundColor: t.swatch }}
                  />
                </button>
              );
            })}
          </div>

          <div className="inline-flex h-7 min-w-0 items-center overflow-hidden rounded-lg border border-ink-primary/12 bg-white">
            <div className="relative flex h-full min-w-0 items-center gap-1.5 px-2 text-[11px] font-medium text-ink-primary hover:bg-brand-canvas/40">
              <CalendarDays className="h-3 w-3 shrink-0 text-ink-muted" />
              <span className="max-w-[98px] truncate whitespace-nowrap">
                {festivalMode === "auto"
                  ? "Auto Calendar"
                  : festivalMode === "off"
                  ? "Off"
                  : FESTIVAL_META[festivalMode]?.shortLabel ?? "Auto Calendar"}
              </span>
              <ChevronDown className="h-3 w-3 shrink-0 text-ink-muted" />
              <select
                aria-label="Festival Animation Mode"
                value={festivalMode}
                disabled={switchingTheme}
                onChange={(e) =>
                  void updateFestivalSettings({ festivalMode: e.target.value as FestivalModeSetting })
                }
                className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
              >
                {FESTIVAL_MODES.map((m) => (
                  <option key={m.key} value={m.key} disabled={m.disabled}>
                    {m.label}
                  </option>
                ))}
              </select>
            </div>
            <span className="h-3.5 w-px shrink-0 bg-ink-primary/12" />
            <button
              type="button"
              disabled={switchingTheme}
              onClick={() =>
                void updateFestivalSettings({ festivalAutoTheme: !festivalAutoTheme })
              }
              title="Automatically match theme color to active festival"
              className={`inline-flex h-full shrink-0 items-center px-2 text-[11px] font-medium transition ${
                festivalAutoTheme
                  ? "bg-brand-primary text-brand-on-primary"
                  : "text-ink-muted hover:text-ink-primary"
              }`}
            >
              Auto
            </button>
          </div>
        </div>
      </header>

      {/* MAIN WORKSPACE */}
      <main className="min-w-0 flex-1 pb-24 lg:pb-10">
        <div className="hidden items-center justify-between gap-4 border-b border-ink-primary/10 bg-white px-6 py-3 lg:flex">
          <div className="min-w-0 flex-1">
            <h1 className="truncate text-lg font-bold leading-tight tracking-tight text-ink-primary xl:text-[20px]">
              {activeNav.label}
            </h1>
            <p className="mt-1.5 truncate text-[11px] leading-snug text-ink-muted">
              {sectionSubtitle}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <div
              role="group"
              aria-label="Site Theme Color"
              title="Studio Theme Color"
              className="inline-flex h-8 items-center gap-0.5 rounded-lg border border-ink-primary/12 bg-brand-canvas/60 p-0.5"
            >
              {STUDIO_THEMES.map((t) => {
                const active = theme === t.key;
                return (
                  <button
                    key={t.key}
                    type="button"
                    disabled={switchingTheme}
                    onClick={() => void switchTheme(t.key)}
                    aria-label={`${t.label} theme`}
                    aria-pressed={active}
                    title={`${t.label} theme`}
                    className={`inline-flex h-7 w-7 items-center justify-center rounded-md transition ${
                      active
                        ? "bg-white shadow-2xs ring-1 ring-ink-primary/20"
                        : "opacity-75 hover:bg-white/60 hover:opacity-100"
                    }`}
                  >
                    <span
                      className="h-3.5 w-3.5 rounded-full ring-1 ring-black/10"
                      style={{ backgroundColor: t.swatch }}
                    />
                  </button>
                );
              })}
            </div>
            <div className="inline-flex h-8 items-center overflow-hidden rounded-lg border border-ink-primary/12 bg-white shadow-2xs">
              <div className="relative flex h-full items-center gap-1.5 px-2.5 text-xs font-medium text-ink-primary transition hover:bg-brand-canvas/40">
                <CalendarDays className="h-3.5 w-3.5 shrink-0 text-ink-muted" />
                <span className="whitespace-nowrap">
                  {festivalMode === "auto"
                    ? "Auto Calendar"
                    : festivalMode === "off"
                    ? "Off"
                    : FESTIVAL_META[festivalMode]?.shortLabel ?? "Auto Calendar"}
                </span>
                <ChevronDown className="h-3.5 w-3.5 shrink-0 text-ink-muted" />
                <select
                  aria-label="Festival Season Effect"
                  value={festivalMode}
                  disabled={switchingTheme}
                  onChange={(e) =>
                    void updateFestivalSettings({
                      festivalMode: e.target.value as FestivalModeSetting,
                    })
                  }
                  className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
                >
                  {FESTIVAL_MODES.map((m) => (
                    <option key={m.key} value={m.key} disabled={m.disabled}>
                      {m.label}
                    </option>
                  ))}
                </select>
              </div>
              <span className="h-4 w-px shrink-0 bg-ink-primary/12" />
              <button
                type="button"
                disabled={switchingTheme}
                aria-pressed={festivalAutoTheme}
                onClick={() =>
                  void updateFestivalSettings({ festivalAutoTheme: !festivalAutoTheme })
                }
                title="Automatically switch theme colors (Red/Yellow/Green) to match the active festival"
                className={`inline-flex h-full items-center px-2.5 text-[11px] font-medium transition ${
                  festivalAutoTheme
                    ? "bg-brand-primary text-brand-on-primary"
                    : "text-ink-muted hover:bg-brand-canvas/50 hover:text-ink-primary"
                }`}
              >
                Auto Color
              </button>
              {festivalMode === "womens_day" && (
                <>
                  <span className="h-4 w-px shrink-0 bg-ink-primary/12" />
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
                    className="h-full w-14 bg-transparent px-2 text-center text-[11px] font-medium text-ink-primary outline-none tabular-nums"
                  />
                </>
              )}
            </div>
            <button
              type="button"
              onClick={() => void loadAdmin()}
              aria-label="Refresh"
              title="Refresh data"
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-ink-primary/12 bg-white text-ink-muted shadow-2xs transition hover:border-ink-primary/25 hover:bg-brand-canvas/60 hover:text-ink-primary"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            </button>
            {section === "classes" && canViewCurrentSection ? (
              <button
                type="button"
                onClick={() => setCourseModal({ open: true, item: null })}
                className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg bg-brand-primary px-3.5 text-xs font-semibold text-brand-on-primary shadow-2xs transition hover:bg-brand-hover"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Course Track
              </button>
            ) : section === "batches" && canViewCurrentSection ? (
              <button
                type="button"
                onClick={() => setCreateBatchOpen(true)}
                className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg bg-brand-primary px-3.5 text-xs font-semibold text-brand-on-primary shadow-2xs transition hover:bg-brand-hover"
              >
                <Plus className="h-3.5 w-3.5" />
                Create Studio Batch
              </button>
            ) : section === "orders" && canViewCurrentSection ? (
              <button
                type="button"
                onClick={() => setIssueKitOpen(true)}
                className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg bg-brand-primary px-3.5 text-xs font-semibold text-brand-on-primary shadow-2xs transition hover:bg-brand-hover"
              >
                <Plus className="h-3.5 w-3.5" />
                Issue Class Kit
              </button>
            ) : section === "inventory" && canViewCurrentSection ? (
              <button
                type="button"
                onClick={() => setMaterialModal({ open: true, item: null })}
                className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg bg-brand-primary px-3.5 text-xs font-semibold text-brand-on-primary shadow-2xs transition hover:bg-brand-hover"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Material
              </button>
            ) : section === "overview" && hasPerm("portfolio") ? (
              <Link
                href="/admin/portfolio"
                className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg bg-brand-primary px-3.5 text-xs font-semibold text-brand-on-primary shadow-2xs transition hover:bg-brand-hover"
              >
                <Plus className="h-3.5 w-3.5" />
                Publish Work
              </Link>
            ) : null}
          </div>
        </div>

        <div className="p-0 pb-4 sm:p-5 lg:p-6">
        {message && (
          <div className="mb-3 flex items-center justify-between border-b border-brand-primary/20 bg-brand-wash px-3.5 py-2.5 text-xs font-semibold text-brand-deep sm:mb-4 sm:rounded-xl sm:border sm:px-4">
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
          <div className="mb-3 border-b border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-semibold text-red-700 sm:mb-4 sm:rounded-xl sm:border sm:px-4">
            {error}
          </div>
        )}

        {loading || !data ? (
          <div className="grid gap-3 p-3 sm:grid-cols-2 sm:gap-4 sm:p-0 lg:grid-cols-4">
            {[1, 2, 3, 4].map((n) => (
              <div key={n} className="h-28 animate-pulse rounded-xl bg-white sm:rounded-2xl" />
            ))}
          </div>
        ) : !canViewCurrentSection ? (
          <div className="rounded-none border-y border-ink-primary/10 bg-white p-8 text-center sm:rounded-2xl sm:border">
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
        ) : section === "overview" ? (() => {
          const activeBatches = metrics.batches.filter((b) => b.status === "active");
          const totalPresentToday = metrics.batches.reduce((s, b) => s + b.presentTodayCount, 0);
          const openFulfillment = metrics.openOrders.length + metrics.openKitDispatches.length;

          return (
            <div className="space-y-4 sm:space-y-6">
              {/* ROW 1: EXECUTIVE KPI STRIP */}
              <div className="grid grid-cols-2 gap-2.5 px-2 pt-2 sm:gap-4 sm:p-0 lg:grid-cols-4">
                <Link
                  href="/admin/registrations"
                  className="group flex flex-col justify-between rounded-xl border border-ink-primary/12 bg-white p-4 text-left shadow-2xs transition hover:border-brand-primary/35 hover:shadow-sm sm:rounded-2xl sm:p-5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-[11px] font-semibold tracking-wider text-ink-muted uppercase">
                      Registrations
                    </span>
                    <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-brand-wash text-brand-text">
                      <Users className="h-4 w-4" />
                    </span>
                  </div>
                  <p className="font-display tabular-nums mt-3 text-3xl font-bold text-ink-primary sm:text-[34px]">
                    {metrics.enrollments.length}
                  </p>
                  <div className="mt-2 flex items-center justify-between gap-2 text-[11px]">
                    <span className={metrics.pendingTrials.length > 0 ? "font-semibold text-amber-700" : "text-ink-muted"}>
                      {metrics.pendingTrials.length} pending review
                    </span>
                    <ArrowUpRight className="h-3.5 w-3.5 text-ink-muted/60 transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-brand-text" />
                  </div>
                </Link>

                <Link
                  href="/admin/batches"
                  className="group flex flex-col justify-between rounded-xl border border-ink-primary/12 bg-white p-4 text-left shadow-2xs transition hover:border-brand-primary/35 hover:shadow-sm sm:rounded-2xl sm:p-5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-[11px] font-semibold tracking-wider text-ink-muted uppercase">
                      Active Batches
                    </span>
                    <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700">
                      <CheckSquare className="h-4 w-4" />
                    </span>
                  </div>
                  <p className="font-display tabular-nums mt-3 text-3xl font-bold text-ink-primary sm:text-[34px]">
                    {activeBatches.length}
                  </p>
                  <div className="mt-2 flex items-center justify-between gap-2 text-[11px] text-ink-muted">
                    <span>{totalPresentToday} marked present today</span>
                    <ArrowUpRight className="h-3.5 w-3.5 text-ink-muted/60 transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-brand-text" />
                  </div>
                </Link>

                <Link
                  href="/admin/orders"
                  className="group flex flex-col justify-between rounded-xl border border-ink-primary/12 bg-white p-4 text-left shadow-2xs transition hover:border-brand-primary/35 hover:shadow-sm sm:rounded-2xl sm:p-5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-[11px] font-semibold tracking-wider text-ink-muted uppercase">
                      Orders &amp; Kits
                    </span>
                    <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-sky-50 text-sky-700">
                      <Package className="h-4 w-4" />
                    </span>
                  </div>
                  <p className="font-display tabular-nums mt-3 text-3xl font-bold text-ink-primary sm:text-[34px]">
                    {openFulfillment}
                  </p>
                  <div className="mt-2 flex items-center justify-between gap-2 text-[11px]">
                    <span className={metrics.lowStock > 0 ? "font-semibold text-red-700" : "text-ink-muted"}>
                      {metrics.lowStock} low stock · {metrics.materials.length} items
                    </span>
                    <ArrowUpRight className="h-3.5 w-3.5 text-ink-muted/60 transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-brand-text" />
                  </div>
                </Link>

                <Link
                  href="/admin/portfolio"
                  className="group flex flex-col justify-between rounded-xl border border-ink-primary/12 bg-white p-4 text-left shadow-2xs transition hover:border-brand-primary/35 hover:shadow-sm sm:rounded-2xl sm:p-5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-[11px] font-semibold tracking-wider text-ink-muted uppercase">
                      Portfolio
                    </span>
                    <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-brand-canvas text-ink-primary">
                      <ImageIcon className="h-4 w-4" />
                    </span>
                  </div>
                  <p className="font-display tabular-nums mt-3 text-3xl font-bold text-ink-primary sm:text-[34px]">
                    {metrics.portfolio.length}
                  </p>
                  <div className="mt-2 flex items-center justify-between gap-2 text-[11px] text-ink-muted">
                    <span>{metrics.pfCategories.length} categories published</span>
                    <ArrowUpRight className="h-3.5 w-3.5 text-ink-muted/60 transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-brand-text" />
                  </div>
                </Link>
              </div>

              {/* ROW 2: 4-COLUMN OPERATIONS PIPELINE */}
              <div className="grid gap-2 sm:gap-4 md:grid-cols-2 xl:grid-cols-4">
                <PipelineColumn
                  title="New Trials"
                  count={metrics.pendingTrials.length}
                  tone="amber"
                  emptyText="No pending trials"
                  href="/admin/registrations"
                  linkLabel="Review requests"
                  items={metrics.pendingTrials.slice(0, 4).map((e) => ({
                    id: String(e.id),
                    badge: initials(e.studentName),
                    title: e.studentName,
                    sub: e.courseTitle,
                    done: false,
                  }))}
                />
                <PipelineColumn
                  title="Active Batches"
                  count={activeBatches.length}
                  tone="emerald"
                  emptyText="No active batches"
                  href="/admin/batches"
                  linkLabel="Manage batches"
                  items={activeBatches.slice(0, 4).map((b) => {
                    const isFull = b.enrolledCount >= b.maxCapacity;
                    return {
                      id: String(b.id),
                      badge: (b.batchCode || b.name).replace(/[^a-zA-Z0-9]/g, "").slice(0, 2).toUpperCase() || "B",
                      title: b.name,
                      sub: `${b.batchCode} · ${b.slotLabel}`,
                      rightMeta: `${b.enrolledCount}/${b.maxCapacity}`,
                      rightMetaTone: isFull ? "warn" : "normal",
                      itemHref: `/admin/batches/${b.id}`,
                      done: true,
                    };
                  })}
                />
                <PipelineColumn
                  title="Stitch Queue"
                  count={metrics.pendingReviews.length}
                  tone="blue"
                  emptyText="All frames reviewed"
                  href="/admin/reviews"
                  linkLabel="Open reviews"
                  items={metrics.pendingReviews.slice(0, 4).map((s) => ({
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
                  tone="brand"
                  emptyText="No dispatched orders"
                  href="/admin/orders"
                  linkLabel="Track orders"
                  items={metrics.shippedOrders.slice(0, 4).map((o) => ({
                    id: String(o.id),
                    badge: "OR",
                    title: o.customerName,
                    sub: `${o.orderCode} · ${o.trackingNumber || o.courierStatus}`,
                    done: true,
                  }))}
                />
              </div>

              {/* ROW 3A: DESKTOP INTERACTIVE WEEKLY BATCH SCHEDULE */}
              <section className="hidden rounded-2xl border border-ink-primary/12 bg-white p-6 shadow-2xs lg:block">
                <div className="flex flex-wrap items-center justify-between gap-4 border-b border-ink-primary/10 pb-4">
                  <div>
                    <h2 className="text-base font-bold text-ink-primary">
                      Weekly Batch &amp; Trial Schedule
                    </h2>
                    <p className="mt-0.5 text-xs text-ink-muted">
                      Click any slot to schedule students or edit time slots
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="inline-flex h-8 items-center rounded-lg border border-ink-primary/10 bg-brand-canvas p-0.5">
                      {(["All", "Online Live", "Chennai Studio"] as const).map((mode) => (
                        <button
                          key={mode}
                          type="button"
                          onClick={() => setScheduleModeFilter(mode)}
                          className={`inline-flex h-7 items-center rounded-md px-2.5 text-xs font-semibold transition ${
                            scheduleModeFilter === mode
                              ? "bg-white text-ink-primary shadow-2xs"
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
                      className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-ink-primary/12 bg-white px-3 text-xs font-semibold text-ink-primary transition hover:bg-brand-canvas"
                    >
                      <Settings2 className="h-3.5 w-3.5" />
                      Manage Slots
                    </button>
                    {metrics.activeSlots[0] && (
                      <button
                        type="button"
                        onClick={() => openSlotModal("Mon", metrics.activeSlots[0])}
                        className="inline-flex h-8 items-center gap-1 rounded-lg bg-brand-deep px-3 text-xs font-semibold text-white transition hover:bg-brand-darkest"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        Book Slot
                      </button>
                    )}
                  </div>
                </div>

                <div className="mt-5 overflow-x-auto">
                  <div className="min-w-[760px]">
                    <div className="grid grid-cols-8 gap-2 pb-3 text-[11px] font-semibold tracking-wider text-ink-muted uppercase">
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

                    <div className="space-y-2.5">
                      {metrics.activeSlots.map((slot, rowIdx) => (
                        <div
                          key={slot.id}
                          className="grid grid-cols-8 items-center gap-2 border-t border-ink-primary/8 pt-2.5"
                        >
                          <div>
                            <p className="text-xs font-semibold text-ink-primary">{slot.label}</p>
                            <p className="tabular-nums text-[10px] text-ink-muted">
                              {slot.timeRange}
                            </p>
                          </div>

                          {WEEK_DAYS.map((day, colIdx) => {
                            if (!slotDayMatches(slot, colIdx)) {
                              return <div key={day} className="h-14 rounded-lg bg-brand-canvas/55" />;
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
                                  className="flex h-14 items-center justify-center rounded-lg border border-dashed border-ink-primary/15 text-[11px] font-medium text-ink-muted transition hover:border-brand-primary hover:bg-brand-wash/40 hover:text-brand-text"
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
                                className={`flex h-14 flex-col justify-between rounded-lg p-2 text-left transition hover:opacity-90 ${
                                  isDark
                                    ? "bg-brand-primary text-brand-on-primary"
                                    : "bg-brand-wash text-ink-primary"
                                }`}
                              >
                                <div className="flex w-full items-center justify-between gap-1">
                                  <p className="truncate text-[11px] font-semibold">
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
              <section className="space-y-2.5 lg:hidden">
                <div className="flex items-center justify-between gap-2 px-3 pt-1 sm:px-0">
                  <h2 className="text-base font-bold text-ink-primary">
                    Studio Schedule
                  </h2>
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      onClick={() => setSlotManagerOpen(true)}
                      className="inline-flex h-8 items-center gap-1 rounded-lg border border-ink-primary/12 bg-white px-2.5 text-xs font-semibold text-ink-primary"
                    >
                      <Settings2 className="h-3.5 w-3.5" />
                      Slots
                    </button>
                    {metrics.activeSlots[0] && (
                      <button
                        type="button"
                        onClick={() => openSlotModal("Mon", metrics.activeSlots[0])}
                        className="inline-flex h-8 items-center gap-1 rounded-lg bg-brand-deep px-2.5 text-xs font-semibold text-white transition hover:bg-brand-darkest"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        Book
                      </button>
                    )}
                  </div>
                </div>

                {metrics.enrollments.length === 0 ? (
                  <div className="rounded-none border-y border-ink-primary/10 bg-white px-3.5 py-5 text-xs text-ink-muted sm:rounded-2xl sm:border sm:p-5">
                    No registrations yet. Tap Book above to schedule a learner.
                  </div>
                ) : (
                  <div className="divide-y divide-ink-primary/10 border-y border-ink-primary/10 bg-white sm:space-y-2.5 sm:divide-y-0 sm:border-0 sm:bg-transparent">
                    {metrics.enrollments.slice(0, 5).map((enr) => (
                      <div
                        key={enr.id}
                        className="flex items-center justify-between gap-3 px-3.5 py-3.5 sm:rounded-2xl sm:border sm:border-ink-primary/10 sm:bg-white sm:p-4"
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
                          className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-brand-wash text-brand-text"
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
          );
        })() : section === "enrollments" ? (() => {
          const counts: Record<"all" | "pending" | "confirmed" | "active" | "completed", number> = {
            all: metrics.enrollments.length,
            pending: metrics.enrollments.filter((e) => e.status === "pending").length,
            confirmed: metrics.enrollments.filter((e) => e.status === "confirmed").length,
            active: metrics.enrollments.filter((e) => e.status === "active").length,
            completed: metrics.enrollments.filter((e) => e.status === "completed").length,
          };
          const query = deferredEnrollmentSearch.trim().toLowerCase();
          const filteredEnrollments = metrics.enrollments.filter((e) => {
            if (enrollmentFilter !== "all" && e.status !== enrollmentFilter) return false;
            if (!query) return true;
            return (searchIndexes.enrollments.get(e.id) ?? "").includes(query);
          });
          const statusSelectTone = (st: string) =>
            st === "active"
              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
              : st === "confirmed"
              ? "border-sky-200 bg-sky-50 text-sky-800"
              : st === "pending"
              ? "border-amber-200 bg-amber-50 text-amber-800"
              : "border-ink-primary/15 bg-brand-canvas/60 text-ink-primary";

          return (
            <div className="overflow-hidden rounded-none border-y border-ink-primary/12 bg-white sm:rounded-2xl sm:border sm:shadow-xs">
              {/* UNIFIED TABLE TOOLBAR & TABS */}
              <div className="flex flex-col gap-3 border-b border-ink-primary/10 bg-white px-3 py-3 sm:px-4 xl:flex-row xl:items-center xl:justify-between">
                <div
                  role="tablist"
                  aria-label="Registration status filter"
                  className="flex flex-wrap items-center gap-0.5 rounded-lg border border-ink-primary/10 bg-brand-canvas/60 p-0.5 xl:inline-flex xl:flex-nowrap"
                >
                  {(["all", "pending", "confirmed", "active", "completed"] as const).map(
                    (st) => {
                      const active = enrollmentFilter === st;
                      return (
                        <button
                          key={st}
                          type="button"
                          role="tab"
                          aria-selected={active}
                          onClick={() => setEnrollmentFilter(st)}
                          className={`inline-flex h-7 shrink-0 items-center gap-1.5 rounded-md px-2.5 text-xs capitalize transition ${
                            active
                              ? "bg-white font-semibold text-ink-primary shadow-2xs"
                              : "font-medium text-ink-muted hover:text-ink-primary"
                          }`}
                        >
                          <span>{st}</span>
                          <span
                            className={`rounded px-1.5 py-0.5 text-[10px] leading-none tabular-nums ${
                              active
                                ? "bg-brand-wash font-semibold text-brand-text"
                                : "bg-white/80 text-ink-muted"
                            }`}
                          >
                            {counts[st]}
                          </span>
                        </button>
                      );
                    }
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative w-full sm:w-48">
                    <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-ink-muted" />
                    <input
                      type="search"
                      value={enrollmentSearch}
                      onChange={(e) => setEnrollmentSearch(e.target.value)}
                      placeholder="Search student, ref..."
                      aria-label="Search registrations"
                      className="h-8 w-full rounded-lg border border-ink-primary/12 bg-brand-canvas/40 pr-2.5 pl-8 text-xs text-ink-primary placeholder:text-ink-muted/75 focus:border-brand-primary focus:bg-white focus:outline-none"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => setSlotManagerOpen(true)}
                    className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg border border-ink-primary/12 bg-white px-3 text-xs font-medium text-ink-primary transition hover:bg-brand-canvas/60"
                  >
                    <Settings2 className="h-3.5 w-3.5 text-ink-muted" />
                    Manage Slots
                  </button>
                  {metrics.activeSlots[0] && (
                    <button
                      type="button"
                      onClick={() => openSlotModal("Mon", metrics.activeSlots[0])}
                      className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg bg-brand-primary px-3 text-xs font-semibold text-brand-on-primary shadow-2xs transition hover:bg-brand-hover"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Add Walk-in
                    </button>
                  )}
                </div>
              </div>

              {filteredEnrollments.length === 0 ? (
                <div className="p-8 text-center text-xs text-ink-muted">
                  No registrations match the selected filter.
                </div>
              ) : (
                <>
                  {/* DESKTOP REGISTRATIONS TABLE */}
                  <div className="hidden overflow-x-auto md:block">
                    <table className="w-full border-collapse text-left text-xs">
                      <thead>
                        <tr className="border-b border-ink-primary/10 bg-brand-wash-soft/60 text-[10px] font-bold tracking-wider text-ink-muted uppercase">
                          <th className="py-2.5 pr-3 pl-4">Student</th>
                          <th className="px-3 py-2.5">Track &amp; Slot</th>
                          <th className="px-3 py-2.5">Batch</th>
                          <th className="px-3 py-2.5">Contact</th>
                          <th className="px-3 py-2.5">Status</th>
                          <th className="py-2.5 pr-4 pl-3 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-ink-primary/10">
                        {filteredEnrollments.map((enr) => (
                          <tr
                            key={enr.id}
                            onClick={() => setEditingRegistration(enr)}
                            className="cursor-pointer transition-colors even:bg-brand-tint-alt/50 hover:bg-brand-wash/35"
                          >
                            <td className="py-2.5 pr-3 pl-4 align-middle">
                              <div className="flex items-center gap-1.5">
                                <span className="font-semibold text-ink-primary">
                                  {enr.studentName}
                                </span>
                                {enr.isFreeTrial && (
                                  <span className="rounded bg-amber-50 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800 ring-1 ring-amber-200/80">
                                    Trial
                                  </span>
                                )}
                              </div>
                              <p className="mt-0.5 text-[11px] text-ink-muted tabular-nums">
                                {enr.referenceCode}
                                {enr.city ? ` · ${enr.city}` : ""}
                              </p>
                            </td>
                            <td className="px-3 py-2.5 align-middle">
                              <p className="max-w-[230px] truncate font-medium text-ink-primary">
                                {enr.courseTitle}
                              </p>
                              <p className="mt-0.5 text-[11px] text-ink-muted">
                                {enr.preferredSlot} · {enr.learningMode}
                              </p>
                            </td>
                            <td className="px-3 py-2.5 align-middle">
                              {enr.batchName ? (
                                <span className="inline-flex items-center rounded-md bg-brand-wash px-2 py-0.5 text-[11px] font-semibold text-brand-deep">
                                  {enr.batchName}
                                </span>
                              ) : (
                                <span className="inline-flex items-center rounded-md border border-dashed border-ink-primary/20 px-2 py-0.5 text-[11px] text-ink-muted">
                                  Unassigned
                                </span>
                              )}
                            </td>
                            <td className="px-3 py-2.5 align-middle">
                              <p className="font-medium text-ink-primary tabular-nums">
                                {enr.whatsappPhone}
                              </p>
                              {enr.email && (
                                <p className="mt-0.5 max-w-[170px] truncate text-[11px] text-ink-muted">
                                  {enr.email}
                                </p>
                              )}
                            </td>
                            <td
                              className="px-3 py-2.5 align-middle"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <select
                                aria-label={`Status for ${enr.studentName}`}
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
                                className={`h-7 cursor-pointer rounded-md border px-2 text-[11px] font-semibold capitalize outline-none transition ${statusSelectTone(
                                  enr.status
                                )}`}
                              >
                                <option value="pending">pending</option>
                                <option value="confirmed">confirmed</option>
                                <option value="active">active</option>
                                <option value="completed">completed</option>
                              </select>
                            </td>
                            <td
                              className="py-2.5 pr-4 pl-3 text-right align-middle"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <div className="inline-flex items-center justify-end gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => setEditingRegistration(enr)}
                                  className="inline-flex h-7 items-center gap-1 rounded-md border border-ink-primary/12 bg-white px-2.5 text-[11px] font-medium text-ink-primary transition hover:bg-brand-wash"
                                >
                                  <Pencil className="h-3 w-3 text-ink-muted" />
                                  {enr.batchId ? "Details" : "Assign"}
                                </button>
                                <a
                                  href={buildWhatsAppUrl(
                                    enr.whatsappPhone.replace(/\D/g, ""),
                                    `Hello ${enr.studentName}, regarding your Sarah Ann Aari registration ${enr.referenceCode}.`
                                  )}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  aria-label={`WhatsApp ${enr.studentName}`}
                                  title="WhatsApp"
                                  className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-ink-primary/12 bg-white text-brand-text transition hover:bg-brand-wash"
                                >
                                  <MessageCircle className="h-3.5 w-3.5" />
                                </a>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {/* MOBILE COMPACT LIST */}
                  <div className="divide-y divide-ink-primary/10 md:hidden">
                    {filteredEnrollments.map((enr) => (
                      <div
                        key={enr.id}
                        onClick={() => setEditingRegistration(enr)}
                        className="cursor-pointer space-y-2 px-3 py-3 hover:bg-brand-wash/25 sm:p-3.5"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <p className="truncate text-sm font-semibold text-ink-primary">
                                {enr.studentName}
                              </p>
                              {enr.isFreeTrial && (
                                <span className="shrink-0 rounded bg-amber-50 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800">
                                  Trial
                                </span>
                              )}
                            </div>
                            <p className="text-[11px] text-ink-muted tabular-nums">
                              {enr.referenceCode} · {enr.whatsappPhone}
                            </p>
                          </div>
                          <select
                            aria-label={`Status for ${enr.studentName}`}
                            value={enr.status}
                            onClick={(e) => e.stopPropagation()}
                            onChange={(e) =>
                              void updateEnrollment(enr.id, {
                                status: e.target.value as
                                  | "pending"
                                  | "confirmed"
                                  | "active"
                                  | "completed",
                              })
                            }
                            className={`h-7 shrink-0 rounded-md border px-2 text-[11px] font-semibold capitalize outline-none ${statusSelectTone(
                              enr.status
                            )}`}
                          >
                            <option value="pending">pending</option>
                            <option value="confirmed">confirmed</option>
                            <option value="active">active</option>
                            <option value="completed">completed</option>
                          </select>
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-ink-muted">
                          <span className="truncate">
                            {enr.courseTitle} · {enr.batchName ?? "Unassigned"}
                          </span>
                          <div
                            className="flex items-center gap-1.5"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <button
                              type="button"
                              onClick={() => setEditingRegistration(enr)}
                              className="inline-flex h-7 items-center gap-1 rounded-md border border-ink-primary/12 bg-white px-2.5 text-[11px] font-medium text-ink-primary"
                            >
                              <Pencil className="h-3 w-3" />
                              {enr.batchId ? "Details" : "Assign"}
                            </button>
                            <a
                              href={buildWhatsAppUrl(
                                enr.whatsappPhone.replace(/\D/g, ""),
                                `Hello ${enr.studentName}, regarding your Sarah Ann Aari registration ${enr.referenceCode}.`
                              )}
                              target="_blank"
                              rel="noopener noreferrer"
                              aria-label={`WhatsApp ${enr.studentName}`}
                              className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-ink-primary/12 bg-white text-brand-text"
                            >
                              <MessageCircle className="h-3.5 w-3.5" />
                            </a>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </div>
          );
        })() : section === "batches" ? (
          <div className="space-y-3 sm:space-y-5">
            <div className="flex items-center justify-between gap-3 px-3 pt-3 sm:px-0 sm:pt-0 lg:hidden">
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
              <div className="rounded-none border-y border-ink-primary/10 bg-white px-4 py-8 text-center text-sm text-ink-muted sm:rounded-2xl sm:border sm:p-8">
                No studio batches created yet. Click <strong>Create Studio Batch</strong> to get
                started.
              </div>
            ) : (
              <div className="grid gap-3 sm:gap-4 md:grid-cols-2 xl:grid-cols-3">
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
                      className="card-lift flex flex-col justify-between rounded-none border-y border-ink-primary/10 bg-white px-3.5 py-4 transition hover:border-brand-primary sm:rounded-2xl sm:border sm:p-5"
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
          <div className="space-y-3 sm:space-y-5">
            <div className="flex items-center justify-between gap-3 px-3 pt-3 sm:px-0 sm:pt-0 lg:hidden">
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
              <div className="rounded-none border-y border-ink-primary/10 bg-white px-4 py-8 text-center text-sm text-ink-muted sm:rounded-2xl sm:border sm:p-8">
                No course tracks yet. Click &ldquo;Add Course Track&rdquo; to create your first
                course.
              </div>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2 sm:gap-5 xl:grid-cols-3">
                {metrics.courses.map((course) => (
                  <div
                    key={course.id}
                    className="card-lift flex flex-col justify-between rounded-none border-y border-ink-primary/10 bg-white px-3.5 py-5 transition hover:border-brand-primary/40 sm:rounded-2xl sm:border sm:p-6"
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

                    <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-ink-primary/10 pt-3">
                      <Link
                        href={`/admin/classes/${course.id}`}
                        className="inline-flex h-8 flex-1 items-center justify-center gap-1 rounded-lg bg-brand-deep px-3 text-xs font-semibold text-white transition hover:bg-brand-darkest"
                      >
                        <BookOpen className="h-3.5 w-3.5" />
                        Manage Syllabus
                      </Link>
                      <button
                        type="button"
                        onClick={() => setCourseModal({ open: true, item: course })}
                        className="inline-flex h-8 items-center justify-center gap-1 rounded-lg border border-ink-primary/15 px-3 text-xs font-semibold text-ink-primary hover:bg-brand-wash"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => void deleteCourse(course)}
                        className="inline-flex h-8 items-center justify-center rounded-lg border border-red-200 px-2.5 text-xs font-semibold text-red-700 hover:bg-red-50"
                        aria-label={`Delete ${course.title}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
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
                <div className="rounded-none border-y border-ink-primary/10 bg-white px-4 py-8 text-center sm:rounded-2xl sm:border sm:p-8">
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
              <div className="space-y-3 sm:space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-3 px-3 pt-3 sm:px-0 sm:pt-0">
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
                <div className="rounded-none border-y border-ink-primary/10 bg-white px-3.5 py-5 sm:rounded-2xl sm:border sm:p-6">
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

                {/* Stitch Syllabus Modules */}
                <div className="rounded-none border-y border-ink-primary/12 bg-white px-3.5 py-5 shadow-2xs sm:rounded-2xl sm:border sm:p-6">
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-ink-primary/10 pb-4">
                    <div>
                      <h3 className="text-base font-bold text-ink-primary">
                        Stitch Syllabus ({course.modules.length} modules)
                      </h3>
                      <p className="mt-0.5 text-xs text-ink-muted">
                        {course.modules.reduce((sum, m) => sum + m.stitchCount, 0)} total stitches · Synced directly with the Student Portal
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
                      className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-brand-deep px-3.5 text-xs font-semibold text-white transition hover:bg-brand-darkest"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Add Module
                    </button>
                  </div>

                  {course.modules.length === 0 ? (
                    <p className="py-8 text-center text-xs text-ink-muted">
                      No syllabus modules yet. Click &ldquo;Add Module&rdquo; to create the first one.
                    </p>
                  ) : (
                    <div className="mt-3 divide-y divide-ink-primary/8">
                      {course.modules.map((mod) => (
                        <div
                          key={mod.id}
                          className="flex flex-col justify-between gap-3 py-3.5 sm:flex-row sm:items-center"
                        >
                          <div className="flex min-w-0 items-start gap-3">
                            <span className="tabular-nums inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-brand-wash text-[11px] font-bold text-brand-text">
                              M{mod.moduleOrder}
                            </span>
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-2">
                                <p className="text-sm font-semibold text-ink-primary">
                                  {mod.title}
                                </p>
                                <span className="tabular-nums rounded-md bg-brand-canvas px-2 py-0.5 text-[10px] font-semibold text-ink-primary">
                                  {mod.stitchCount} stitches
                                </span>
                                {mod.youtubeTutorialUrl && (
                                  <a
                                    href={mod.youtubeTutorialUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-0.5 rounded-md bg-red-50 px-2 py-0.5 text-[10px] font-semibold text-red-700 hover:bg-red-100"
                                  >
                                    Tutorial
                                    <ArrowUpRight className="h-2.5 w-2.5" />
                                  </a>
                                )}
                              </div>
                              <p className="mt-0.5 text-xs text-ink-muted">{mod.description}</p>
                            </div>
                          </div>
                          <div className="flex shrink-0 gap-1.5 pl-11 sm:pl-0">
                            <button
                              type="button"
                              onClick={() =>
                                setModuleModal({
                                  courseId: course.id,
                                  item: mod,
                                  nextOrder: mod.moduleOrder,
                                })
                              }
                              className="inline-flex h-8 items-center gap-1 rounded-lg border border-ink-primary/12 bg-white px-2.5 text-xs font-semibold text-ink-primary hover:bg-brand-wash"
                            >
                              <Pencil className="h-3 w-3" />
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => void deleteModule(mod)}
                              className="inline-flex h-8 items-center gap-1 rounded-lg border border-red-200 bg-white px-2.5 text-xs font-semibold text-red-700 hover:bg-red-50"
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
                <div className="rounded-none border-y border-ink-primary/10 bg-white px-3.5 py-5 sm:rounded-2xl sm:border sm:p-6">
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
          <div className="grid gap-3 sm:grid-cols-2 sm:gap-4">
            {metrics.submissions.length === 0 ? (
              <div className="rounded-none border-y border-ink-primary/10 bg-white px-4 py-6 text-sm text-ink-muted sm:col-span-2 sm:rounded-2xl sm:border sm:p-6">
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
        ) : section === "orders" ? (() => {
          const orderQuery = deferredOrderSearch.trim().toLowerCase();
          const filteredOrders = metrics.orders.filter((o) => {
            if (orderFilter !== "all" && o.courierStatus !== orderFilter) return false;
            if (!orderQuery) return true;
            return (searchIndexes.orders.get(o.id) ?? "").includes(orderQuery);
          });
          const filteredKits = metrics.kitDispatches.filter((k) => {
            if (orderFilter !== "all" && k.dispatchStatus !== orderFilter) return false;
            if (!orderQuery) return true;
            return (searchIndexes.kits.get(k.id) ?? "").includes(orderQuery);
          });
          const statusTabs =
            ordersTab === "store"
              ? (["all", "pending", "packed", "shipped", "delivered"] as const)
              : (["all", "pending", "packed", "handed_over", "shipped", "delivered"] as const);

          return (
            <div className="overflow-hidden rounded-none border-y border-ink-primary/12 bg-white sm:rounded-2xl sm:border sm:shadow-xs">
              {/* TOP TAB BAR: STORE ORDERS VS CLASS KIT DISPATCHES */}
              <div className="flex flex-col gap-3 border-b border-ink-primary/10 bg-white px-3 py-3 sm:px-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div
                    role="tablist"
                    aria-label="Dispatch stream selector"
                    className="inline-flex items-center gap-1 rounded-lg border border-ink-primary/10 bg-brand-canvas/60 p-0.5"
                  >
                    <button
                      type="button"
                      role="tab"
                      aria-selected={ordersTab === "store"}
                      onClick={() => {
                        setOrdersTab("store");
                        setOrderFilter("all");
                      }}
                      className={`inline-flex h-7 items-center gap-1.5 rounded-md px-3 text-xs transition ${
                        ordersTab === "store"
                          ? "bg-white font-semibold text-ink-primary shadow-2xs"
                          : "font-medium text-ink-muted hover:text-ink-primary"
                      }`}
                    >
                      <span>Store Orders</span>
                      <span className="rounded bg-brand-wash px-1.5 py-0.5 text-[10px] leading-none font-semibold text-brand-text tabular-nums">
                        {metrics.orders.length}
                      </span>
                    </button>
                    <button
                      type="button"
                      role="tab"
                      aria-selected={ordersTab === "kits"}
                      onClick={() => {
                        setOrdersTab("kits");
                        setOrderFilter("all");
                      }}
                      className={`inline-flex h-7 items-center gap-1.5 rounded-md px-3 text-xs transition ${
                        ordersTab === "kits"
                          ? "bg-white font-semibold text-ink-primary shadow-2xs"
                          : "font-medium text-ink-muted hover:text-ink-primary"
                      }`}
                    >
                      <span>Class Kit Dispatches</span>
                      <span className="rounded bg-brand-wash px-1.5 py-0.5 text-[10px] leading-none font-semibold text-brand-text tabular-nums">
                        {metrics.kitDispatches.length}
                      </span>
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      href="/admin/inventory"
                      className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-ink-primary/12 bg-white px-3 text-xs font-medium text-ink-primary hover:bg-brand-canvas/60"
                    >
                      <Boxes className="h-3.5 w-3.5 text-ink-muted" />
                      Inventory ({metrics.materials.length})
                    </Link>
                    <button
                      type="button"
                      onClick={() => setIssueKitOpen(true)}
                      className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-brand-primary px-3 text-xs font-semibold text-brand-on-primary shadow-2xs transition hover:bg-brand-hover lg:hidden"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Issue Kit
                    </button>
                  </div>
                </div>

                <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex flex-wrap items-center gap-1">
                    {statusTabs.map((st) => {
                      const active = orderFilter === st;
                      return (
                        <button
                          key={st}
                          type="button"
                          onClick={() => setOrderFilter(st)}
                          className={`h-7 rounded-md px-2.5 text-[11px] capitalize transition ${
                            active
                              ? "bg-brand-primary font-semibold text-brand-on-primary"
                              : "bg-brand-canvas/60 font-medium text-ink-muted hover:text-ink-primary"
                          }`}
                        >
                          {st.replace("_", " ")}
                        </button>
                      );
                    })}
                  </div>

                  <div className="relative w-full sm:w-56">
                    <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-ink-muted" />
                    <input
                      type="search"
                      value={orderSearch}
                      onChange={(e) => setOrderSearch(e.target.value)}
                      placeholder={
                        ordersTab === "store"
                          ? "Search order, customer, tracking..."
                          : "Search kit, student, batch..."
                      }
                      aria-label="Search orders or dispatches"
                      className="h-8 w-full rounded-lg border border-ink-primary/12 bg-brand-canvas/40 pr-2.5 pl-8 text-xs text-ink-primary placeholder:text-ink-muted/75 focus:border-brand-primary focus:bg-white focus:outline-none"
                    />
                  </div>
                </div>
              </div>

              {ordersTab === "store" ? (
                filteredOrders.length === 0 ? (
                  <div className="p-8 text-center text-xs text-ink-muted">
                    No store material orders match this filter.
                  </div>
                ) : (
                  <>
                    <div className="hidden overflow-x-auto md:block">
                      <table className="w-full border-collapse text-left text-xs">
                        <thead>
                          <tr className="border-b border-ink-primary/10 bg-brand-wash-soft/60 text-[10px] font-bold tracking-wider text-ink-muted uppercase">
                            <th className="py-2.5 pr-3 pl-4">Order &amp; Customer</th>
                            <th className="px-3 py-2.5">Items</th>
                            <th className="px-3 py-2.5">Total</th>
                            <th className="px-3 py-2.5">Status</th>
                            <th className="px-3 py-2.5">Courier &amp; Tracking</th>
                            <th className="py-2.5 pr-4 pl-3 text-right">Save</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-ink-primary/10">
                          {filteredOrders.map((ord) => (
                            <OrderTableRow key={ord.id} order={ord} onUpdate={updateOrder} />
                          ))}
                        </tbody>
                      </table>
                    </div>
                    <div className="divide-y divide-ink-primary/10 md:hidden">
                      {filteredOrders.map((ord) => (
                        <OrderAdminCard key={ord.id} order={ord} onUpdate={updateOrder} />
                      ))}
                    </div>
                  </>
                )
              ) : filteredKits.length === 0 ? (
                <div className="p-8 text-center text-xs text-ink-muted">
                  No student class kit dispatches yet. Use <strong>Issue Class Kit</strong> or issue
                  directly from a student batch roster.
                </div>
              ) : (
                <>
                  <div className="hidden overflow-x-auto md:block">
                    <table className="w-full border-collapse text-left text-xs">
                      <thead>
                        <tr className="border-b border-ink-primary/10 bg-brand-wash-soft/60 text-[10px] font-bold tracking-wider text-ink-muted uppercase">
                          <th className="py-2.5 pr-3 pl-4">Dispatch &amp; Student</th>
                          <th className="px-3 py-2.5">Class Kit &amp; Batch</th>
                          <th className="px-3 py-2.5">Delivery</th>
                          <th className="px-3 py-2.5">Status</th>
                          <th className="px-3 py-2.5">Tracking ID</th>
                          <th className="py-2.5 pr-4 pl-3 text-right">Save</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-ink-primary/10">
                        {filteredKits.map((kd) => (
                          <KitDispatchTableRow
                            key={kd.id}
                            dispatch={kd}
                            onUpdate={updateKitDispatch}
                          />
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <div className="divide-y divide-ink-primary/10 md:hidden">
                    {filteredKits.map((kd) => (
                      <KitDispatchMobileCard
                        key={kd.id}
                        dispatch={kd}
                        onUpdate={updateKitDispatch}
                      />
                    ))}
                  </div>
                </>
              )}
            </div>
          );
        })() : section === "inventory" ? (() => {
          const invQ = deferredInventorySearch.trim().toLowerCase();
          const filteredMaterials = metrics.materials.filter((m) => {
            if (!invQ) return true;
            return (searchIndexes.materials.get(m.id) ?? "").includes(invQ);
          });

          return (
            <div className="space-y-3 sm:space-y-4">
              <div className="flex flex-col gap-2.5 border-y border-ink-primary/10 bg-white px-3 py-3 sm:flex-row sm:items-center sm:justify-between sm:rounded-2xl sm:border sm:px-4">
                <div className="relative w-full sm:w-64">
                  <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-ink-muted" />
                  <input
                    type="search"
                    value={inventorySearch}
                    onChange={(e) => setInventorySearch(e.target.value)}
                    placeholder="Search kit, thread, category..."
                    aria-label="Search inventory"
                    className="h-8 w-full rounded-lg border border-ink-primary/12 bg-brand-canvas/40 pr-2.5 pl-8 text-xs text-ink-primary placeholder:text-ink-muted/75 focus:border-brand-primary focus:bg-white focus:outline-none"
                  />
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Link
                    href="/admin/orders"
                    className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-ink-primary/12 bg-white px-3 text-xs font-medium text-ink-primary hover:bg-brand-canvas/60"
                  >
                    <Truck className="h-3.5 w-3.5 text-ink-muted" />
                    Orders &amp; Kits
                  </Link>
                  <button
                    type="button"
                    onClick={() => setCategoryScopeModal("material")}
                    className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-ink-primary/12 bg-white px-3 text-xs font-medium text-ink-primary hover:bg-brand-wash"
                  >
                    <Settings2 className="h-3.5 w-3.5 text-ink-muted" />
                    Manage Categories
                  </button>
                  <button
                    type="button"
                    onClick={() => setMaterialModal({ open: true, item: null })}
                    className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-brand-primary px-3 text-xs font-semibold text-brand-on-primary transition hover:bg-brand-hover lg:hidden"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add Material
                  </button>
                </div>
              </div>

              {filteredMaterials.length === 0 ? (
                <div className="rounded-none border-y border-ink-primary/10 bg-white px-4 py-8 text-center text-xs text-ink-muted sm:rounded-2xl sm:border">
                  No store inventory items match your search.
                </div>
              ) : (
                <div className="grid gap-3 sm:gap-4 md:grid-cols-2">
                  {filteredMaterials.map((mat) => (
                    <MaterialStockCard
                      key={mat.id}
                      material={mat}
                      onSave={updateMaterialStock}
                      onEdit={() => setMaterialModal({ open: true, item: mat })}
                      onDelete={() => void deleteMaterial(mat)}
                    />
                  ))}
                </div>
              )}
            </div>
          );
        })() : (
          <div className="grid gap-4 sm:gap-6 lg:grid-cols-12">
            <form
              onSubmit={publishPortfolio}
              className="space-y-3 self-start rounded-none border-y border-ink-primary/10 bg-white px-3.5 py-5 sm:rounded-2xl sm:border sm:p-6 lg:col-span-5"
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

            <div className="grid gap-3 sm:grid-cols-2 sm:gap-4 lg:col-span-7">
              {metrics.portfolio.map((item) => (
                <div
                  key={item.id}
                  className="flex flex-col justify-between overflow-hidden rounded-none border-y border-ink-primary/10 bg-white sm:rounded-2xl sm:border"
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

      {issueKitOpen && (
        <IssueKitModal
          enrollments={metrics.enrollments}
          materials={metrics.materials}
          onClose={() => setIssueKitOpen(false)}
          onCreated={async (msg) => {
            setIssueKitOpen(false);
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
  tone = "brand",
  linkLabel = "Open list",
}: {
  title: string;
  count: number;
  emptyText: string;
  items: Array<{
    id: string;
    badge: string;
    title: string;
    sub: string;
    done: boolean;
    rightMeta?: string;
    rightMetaTone?: "normal" | "warn";
    itemHref?: string;
  }>;
  href: string;
  tone?: "amber" | "emerald" | "blue" | "brand";
  linkLabel?: string;
}) {
  const dotClass =
    tone === "amber"
      ? "bg-amber-500"
      : tone === "emerald"
        ? "bg-emerald-500"
        : tone === "blue"
          ? "bg-sky-500"
          : "bg-brand-primary";

  const remaining = Math.max(0, count - items.length);

  return (
    <div className="flex flex-col justify-between rounded-none border-y border-ink-primary/12 bg-white px-3.5 py-4 shadow-2xs sm:rounded-2xl sm:border sm:p-4">
      <div>
        <div className="flex items-center justify-between border-b border-ink-primary/8 pb-2.5">
          <div className="flex items-center gap-2">
            <span className={`h-2 w-2 rounded-full ${dotClass}`} />
            <h3 className="text-xs font-bold tracking-wide text-ink-primary uppercase">
              {title}
            </h3>
          </div>
          <span className="tabular-nums rounded-md bg-brand-canvas px-2 py-0.5 text-[11px] font-bold text-ink-primary">
            {count}
          </span>
        </div>

        {items.length === 0 ? (
          <p className="py-7 text-center text-xs text-ink-muted">{emptyText}</p>
        ) : (
          <div className="mt-2.5 space-y-2">
            {items.map((item) => {
              const rowClass =
                "flex items-center justify-between gap-2.5 rounded-lg border border-ink-primary/8 bg-brand-canvas/45 px-2.5 py-2 transition hover:border-brand-primary/30 hover:bg-brand-wash/35";
              const inner = (
                <>
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-white text-[10px] font-bold text-brand-text shadow-2xs ring-1 ring-ink-primary/10">
                      {item.badge}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold text-ink-primary">
                        {item.title}
                      </p>
                      <p className="truncate text-[11px] text-ink-muted">{item.sub}</p>
                    </div>
                  </div>
                  {item.rightMeta ? (
                    <span
                      className={`tabular-nums shrink-0 rounded-md px-1.5 py-0.5 text-[10px] font-semibold ${
                        item.rightMetaTone === "warn"
                          ? "bg-amber-50 text-amber-700 ring-1 ring-amber-200"
                          : "bg-white text-ink-primary ring-1 ring-ink-primary/10"
                      }`}
                    >
                      {item.rightMeta}
                    </span>
                  ) : item.done ? (
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
                  ) : (
                    <Clock className="h-3.5 w-3.5 shrink-0 text-ink-muted" />
                  )}
                </>
              );

              return item.itemHref ? (
                <Link key={item.id} href={item.itemHref} className={rowClass}>
                  {inner}
                </Link>
              ) : (
                <div key={item.id} className={rowClass}>
                  {inner}
                </div>
              );
            })}
          </div>
        )}
      </div>

      <div className="mt-3 flex items-center justify-between border-t border-ink-primary/8 pt-2.5 text-[11px]">
        <span className="text-ink-muted">
          {remaining > 0 ? `+${remaining} more` : items.length > 0 ? `Showing all ${items.length}` : ""}
        </span>
        <Link
          href={href}
          className="inline-flex items-center gap-0.5 font-semibold text-brand-text hover:underline"
        >
          {linkLabel}
          <ArrowUpRight className="h-3 w-3" />
        </Link>
      </div>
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
    <div className="min-w-0 rounded-none border-y border-ink-primary/10 bg-white px-3.5 py-4 sm:rounded-2xl sm:border sm:p-5">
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

function OrderTableRow({
  order,
  onUpdate,
}: {
  order: AdminOverviewResponse["orders"][number];
  onUpdate: (
    id: number,
    courierStatus: "pending" | "packed" | "shipped" | "delivered",
    trackingNumber: string,
    courierPartner?: string
  ) => Promise<void>;
}) {
  const [status, setStatus] = useState(order.courierStatus);
  const [tracking, setTracking] = useState(order.trackingNumber ?? "");
  const [partner, setPartner] = useState(order.courierPartner ?? "");

  return (
    <tr className="transition-colors even:bg-brand-tint-alt/50 hover:bg-brand-wash/25">
      <td className="py-2.5 pr-3 pl-4 align-middle">
        <p className="font-semibold text-ink-primary">{order.customerName}</p>
        <p className="mt-0.5 text-[11px] text-ink-muted tabular-nums">
          {order.orderCode} · {order.whatsappPhone} · {order.pincode}
        </p>
      </td>
      <td className="max-w-[230px] px-3 py-2.5 align-middle text-[11px] text-ink-muted">
        <p className="line-clamp-2">
          {order.items.map((it) => `${it.materialName} ×${it.quantity}`).join(", ")}
        </p>
      </td>
      <td className="px-3 py-2.5 align-middle font-bold text-ink-primary tabular-nums">
        ₹{order.totalInr.toLocaleString("en-IN")}
      </td>
      <td className="px-3 py-2.5 align-middle">
        <select
          value={status}
          onChange={(e) =>
            setStatus(e.target.value as "pending" | "packed" | "shipped" | "delivered")
          }
          className="h-7 rounded-md border border-ink-primary/15 bg-brand-canvas/60 px-2 text-[11px] font-semibold capitalize outline-none"
        >
          <option value="pending">pending</option>
          <option value="packed">packed</option>
          <option value="shipped">shipped</option>
          <option value="delivered">delivered</option>
        </select>
      </td>
      <td className="px-3 py-2.5 align-middle">
        <div className="flex items-center gap-1.5">
          <input
            value={partner}
            onChange={(e) => setPartner(e.target.value)}
            placeholder="Courier"
            className="h-7 w-24 rounded-md border border-ink-primary/15 px-2 text-[11px] outline-none focus:border-brand-primary"
          />
          <input
            value={tracking}
            onChange={(e) => setTracking(e.target.value)}
            placeholder="Tracking ID"
            className="h-7 w-28 rounded-md border border-ink-primary/15 px-2 text-[11px] outline-none focus:border-brand-primary"
          />
        </div>
      </td>
      <td className="py-2.5 pr-4 pl-3 text-right align-middle">
        <button
          type="button"
          onClick={() => void onUpdate(order.id, status, tracking, partner)}
          className="h-7 rounded-md bg-brand-primary px-3 text-[11px] font-semibold text-brand-on-primary transition hover:bg-brand-hover"
        >
          Save
        </button>
      </td>
    </tr>
  );
}

function KitDispatchTableRow({
  dispatch,
  onUpdate,
}: {
  dispatch: NonNullable<AdminOverviewResponse["kitDispatches"]>[number];
  onUpdate: (
    id: number,
    payload: {
      dispatchStatus: "pending" | "packed" | "handed_over" | "shipped" | "delivered";
      courierPartner?: string;
      trackingNumber?: string;
    }
  ) => Promise<void>;
}) {
  const [status, setStatus] = useState(dispatch.dispatchStatus);
  const [partner, setPartner] = useState(dispatch.courierPartner ?? "");
  const [tracking, setTracking] = useState(dispatch.trackingNumber ?? "");

  return (
    <tr className="transition-colors even:bg-brand-tint-alt/50 hover:bg-brand-wash/25">
      <td className="py-2.5 pr-3 pl-4 align-middle">
        <p className="font-semibold text-ink-primary">{dispatch.recipientName}</p>
        <p className="mt-0.5 text-[11px] text-ink-muted tabular-nums">
          {dispatch.dispatchCode} · {dispatch.enrollmentRef || dispatch.whatsappPhone}
        </p>
      </td>
      <td className="px-3 py-2.5 align-middle">
        <p className="max-w-[220px] truncate font-medium text-ink-primary">{dispatch.kitTitle}</p>
        <p className="mt-0.5 text-[11px] text-ink-muted">
          {dispatch.batchName ?? dispatch.courseTitle}
          {dispatch.stockDeducted ? " · Stock deducted" : ""}
        </p>
      </td>
      <td className="px-3 py-2.5 align-middle">
        <span className="rounded-md bg-brand-wash px-2 py-0.5 text-[11px] font-semibold text-brand-deep">
          {dispatch.deliveryMode === "studio_handover" ? "Studio Handover" : "Courier"}
        </span>
        {dispatch.pincode && (
          <p className="mt-0.5 text-[11px] text-ink-muted tabular-nums">{dispatch.pincode}</p>
        )}
      </td>
      <td className="px-3 py-2.5 align-middle">
        <select
          value={status}
          onChange={(e) =>
            setStatus(
              e.target.value as "pending" | "packed" | "handed_over" | "shipped" | "delivered"
            )
          }
          className="h-7 rounded-md border border-ink-primary/15 bg-brand-canvas/60 px-2 text-[11px] font-semibold capitalize outline-none"
        >
          <option value="pending">pending</option>
          <option value="packed">packed</option>
          <option value="handed_over">handed over</option>
          <option value="shipped">shipped</option>
          <option value="delivered">delivered</option>
        </select>
      </td>
      <td className="px-3 py-2.5 align-middle">
        <div className="flex items-center gap-1.5">
          <input
            value={partner}
            onChange={(e) => setPartner(e.target.value)}
            placeholder="Courier"
            className="h-7 w-24 rounded-md border border-ink-primary/15 px-2 text-[11px] outline-none focus:border-brand-primary"
          />
          <input
            value={tracking}
            onChange={(e) => setTracking(e.target.value)}
            placeholder="Tracking ID"
            className="h-7 w-28 rounded-md border border-ink-primary/15 px-2 text-[11px] outline-none focus:border-brand-primary"
          />
        </div>
      </td>
      <td className="py-2.5 pr-4 pl-3 text-right align-middle">
        <button
          type="button"
          onClick={() =>
            void onUpdate(dispatch.id, {
              dispatchStatus: status,
              courierPartner: partner,
              trackingNumber: tracking,
            })
          }
          className="h-7 rounded-md bg-brand-primary px-3 text-[11px] font-semibold text-brand-on-primary transition hover:bg-brand-hover"
        >
          Save
        </button>
      </td>
    </tr>
  );
}

function KitDispatchMobileCard({
  dispatch,
  onUpdate,
}: {
  dispatch: NonNullable<AdminOverviewResponse["kitDispatches"]>[number];
  onUpdate: (
    id: number,
    payload: {
      dispatchStatus: "pending" | "packed" | "handed_over" | "shipped" | "delivered";
      courierPartner?: string;
      trackingNumber?: string;
    }
  ) => Promise<void>;
}) {
  const [status, setStatus] = useState(dispatch.dispatchStatus);
  const [tracking, setTracking] = useState(dispatch.trackingNumber ?? "");

  return (
    <div className="space-y-2.5 px-3 py-3">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-xs font-bold text-brand-text tabular-nums">
            {dispatch.dispatchCode} ·{" "}
            {dispatch.deliveryMode === "studio_handover" ? "Studio Handover" : "Courier"}
          </p>
          <p className="truncate text-sm font-semibold text-ink-primary">
            {dispatch.recipientName}
          </p>
          <p className="truncate text-[11px] text-ink-muted">
            {dispatch.kitTitle} · {dispatch.batchName ?? dispatch.courseTitle}
          </p>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-1.5">
        <input
          value={tracking}
          onChange={(e) => setTracking(e.target.value)}
          placeholder="Tracking ID"
          className="h-8 min-w-0 flex-1 rounded-lg border border-ink-primary/15 px-2.5 text-xs outline-none focus:border-brand-primary"
        />
        <select
          value={status}
          onChange={(e) =>
            setStatus(
              e.target.value as "pending" | "packed" | "handed_over" | "shipped" | "delivered"
            )
          }
          className="h-8 rounded-lg border border-ink-primary/15 bg-brand-canvas/60 px-2 text-xs font-semibold capitalize"
        >
          <option value="pending">pending</option>
          <option value="packed">packed</option>
          <option value="handed_over">handed over</option>
          <option value="shipped">shipped</option>
          <option value="delivered">delivered</option>
        </select>
        <button
          type="button"
          onClick={() =>
            void onUpdate(dispatch.id, {
              dispatchStatus: status,
              trackingNumber: tracking,
            })
          }
          className="h-8 rounded-lg bg-brand-primary px-3 text-xs font-semibold text-brand-on-primary"
        >
          Save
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
    trackingNumber: string,
    courierPartner?: string
  ) => Promise<void>;
}) {
  const [status, setStatus] = useState(order.courierStatus);
  const [tracking, setTracking] = useState(order.trackingNumber ?? "");
  return (
    <div className="flex min-w-0 flex-col justify-between gap-3 rounded-none border-y border-ink-primary/10 bg-white px-3.5 py-4 sm:flex-row sm:items-center sm:rounded-2xl sm:border sm:p-5">
      <div className="min-w-0">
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
    <div className="flex min-w-0 flex-col justify-between gap-3 rounded-none border-y border-ink-primary/10 bg-white px-3.5 py-4 sm:rounded-2xl sm:border sm:p-4">
      <div className="flex min-w-0 items-start gap-3">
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
        <div className="flex flex-wrap items-center gap-1.5">
          <input
            type="number"
            value={priceInr}
            onChange={(e) => setPriceInr(Number(e.target.value))}
            aria-label="Price INR"
            className="tabular-nums h-8 w-18 rounded-xl border border-ink-primary/15 px-2 text-xs sm:w-20"
          />
          <input
            type="number"
            value={stockQty}
            onChange={(e) => setStockQty(Number(e.target.value))}
            aria-label="Stock quantity"
            className="tabular-nums h-8 w-14 rounded-xl border border-ink-primary/15 px-2 text-xs sm:w-16"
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
