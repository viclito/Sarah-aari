"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  CalendarDays,
  Check,
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  History,
  MessageCircle,
  Package,
  Pencil,
  Plus,
  Trash2,
  UserMinus,
  Users,
  X,
} from "lucide-react";
import type {
  AttendanceAuditLogRow,
  Course,
  Enrollment,
  Material,
  StudentAttendanceRow,
  StudentKitDispatchRow,
  StudioBatch,
  StudioSlot,
} from "@/db/schema";
import {
  addDaysIso,
  defaultScheduledDaysForSlot,
  formatShortDate,
  formatWeekdayShort,
  getIsoWeekdayCode,
  getStudentEffectiveJoinDate,
  getWeekDatesMonToSun,
  resolveBatchScheduledDays,
  sortWeekdayCodes,
  WEEKDAY_CODES,
  type WeekdayCode,
} from "@/lib/dates";
import { ATTENDANCE_CORRECTION_REASONS } from "@/lib/roles";
import { buildWhatsAppUrl } from "@/lib/whatsapp";
import { ModalShell } from "./AdminModals";
import { IssueKitModal } from "./IssueKitModal";

type AttendanceStatus = "present" | "absent" | "late" | "excused";

interface EnrichedBatch extends StudioBatch {
  courseTitle: string;
  courseFeeInr: number;
  slotLabel: string;
  slotTimeRange: string;
  slotDayGroup?: string;
  enrolledCount: number;
}

interface BatchDetailPayload {
  todayIso: string;
  batch: EnrichedBatch;
  students: Enrollment[];
  attendance: StudentAttendanceRow[];
  auditLogs: AttendanceAuditLogRow[];
  unassignedEnrollments: Enrollment[];
  courses: Course[];
  slots: StudioSlot[];
  kitDispatches?: StudentKitDispatchRow[];
  materials?: Material[];
}

function statusShortLabel(status?: string): string {
  if (status === "present") return "Present";
  if (status === "absent") return "Absent";
  if (status === "late") return "Late";
  if (status === "excused") return "Excused";
  return "Unmarked";
}

function nextQuickStatus(current?: AttendanceStatus): AttendanceStatus {
  if (current === "present") return "absent";
  return "present";
}

export function BatchDetailClient({
  batchId,
  actorName,
  onGlobalMessage,
  onGlobalError,
}: {
  batchId: number;
  actorName: string;
  onGlobalMessage: (msg: string) => void;
  onGlobalError: (err: string) => void;
}) {
  const [payload, setPayload] = useState<BatchDetailPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<"attendance" | "students" | "logs">("attendance");
  const [anchorDate, setAnchorDate] = useState<string>("");
  const [mobileSelectedDate, setMobileSelectedDate] = useState<string>("");
  const [busyCell, setBusyCell] = useState<string | null>(null);
  const [bulkBusy, setBulkBusy] = useState(false);

  // Modals
  const [correctionModal, setCorrectionModal] = useState<{
    student: Enrollment;
    attendanceDate: string;
    previousStatus?: AttendanceStatus;
    targetStatus: AttendanceStatus;
  } | null>(null);
  const [corrReason, setCorrReason] = useState<string>(ATTENDANCE_CORRECTION_REASONS[0]);
  const [corrCustomReason, setCorrCustomReason] = useState("");
  const [corrSaving, setCorrSaving] = useState(false);

  const [editBatchOpen, setEditBatchOpen] = useState(false);
  const [addStudentOpen, setAddStudentOpen] = useState(false);
  const [editingStudent, setEditingStudent] = useState<Enrollment | null>(null);
  const [issueKitStudent, setIssueKitStudent] = useState<Enrollment | null>(null);

  const loadBatch = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/admin/batches/${batchId}`);
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        onGlobalError(json.error || "Failed to load batch");
        return;
      }
      setPayload(json);
      setAnchorDate((prev) => prev || json.todayIso);
      setMobileSelectedDate((prev) => prev || json.todayIso);
    } finally {
      setLoading(false);
    }
  }, [batchId, onGlobalError]);

  useEffect(() => {
    void loadBatch();
  }, [loadBatch]);

  const weekDates = useMemo(() => {
    if (!anchorDate) return [];
    return getWeekDatesMonToSun(anchorDate);
  }, [anchorDate]);

  const scheduledDays = useMemo(
    () =>
      resolveBatchScheduledDays(
        payload?.batch.scheduledDays,
        payload?.batch.slotDayGroup
      ),
    [payload?.batch.scheduledDays, payload?.batch.slotDayGroup]
  );

  const visibleWeekDates = useMemo(
    () => weekDates.filter((d) => scheduledDays.includes(getIsoWeekdayCode(d))),
    [weekDates, scheduledDays]
  );

  const attendanceMap = useMemo(() => {
    const map = new Map<string, StudentAttendanceRow>();
    for (const row of payload?.attendance ?? []) {
      map.set(`${row.enrollmentId}_${row.attendanceDate}`, row);
    }
    return map;
  }, [payload?.attendance]);

  const auditMap = useMemo(() => {
    const map = new Set<string>();
    for (const log of payload?.auditLogs ?? []) {
      map.add(`${log.enrollmentId}_${log.attendanceDate}`);
    }
    return map;
  }, [payload?.auditLogs]);

  const studentStats = useMemo(() => {
    const stats = new Map<
      number,
      { present: number; late: number; absent: number; excused: number; total: number; pct: number | null }
    >();
    const batchStart = payload?.batch.startDate;
    for (const stu of payload?.students ?? []) {
      const joinDate = getStudentEffectiveJoinDate(stu, batchStart);
      const rows = (payload?.attendance ?? []).filter(
        (a) =>
          a.enrollmentId === stu.id &&
          a.attendanceDate >= joinDate &&
          scheduledDays.includes(getIsoWeekdayCode(a.attendanceDate))
      );
      const present = rows.filter((a) => a.status === "present").length;
      const late = rows.filter((a) => a.status === "late").length;
      const absent = rows.filter((a) => a.status === "absent").length;
      const excused = rows.filter((a) => a.status === "excused").length;
      const total = rows.length;
      const pct = total > 0 ? Math.round(((present + late) / total) * 100) : null;
      stats.set(stu.id, { present, late, absent, excused, total, pct });
    }
    return stats;
  }, [payload?.students, payload?.attendance, payload?.batch.startDate, scheduledDays]);

  async function submitAttendance(
    student: Enrollment,
    attendanceDate: string,
    status: AttendanceStatus,
    reasonCategory?: string,
    customReason?: string
  ) {
    const cellKey = `${student.id}_${attendanceDate}`;
    setBusyCell(cellKey);
    try {
      const res = await fetch(`/api/admin/batches/${batchId}/attendance`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          enrollmentId: student.id,
          attendanceDate,
          status,
          reasonCategory: reasonCategory || "",
          customReason: customReason || "",
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        onGlobalError(json.error || "Could not update attendance");
        return false;
      }
      await loadBatch();
      return true;
    } finally {
      setBusyCell(null);
    }
  }

  function handleCellInteraction(
    student: Enrollment,
    dateIso: string,
    explicitStatus?: AttendanceStatus
  ) {
    if (!payload) return;
    if (dateIso > payload.todayIso) {
      onGlobalError("Future date attendance cannot be marked ahead of time.");
      return;
    }
    const weekday = getIsoWeekdayCode(dateIso);
    if (!scheduledDays.includes(weekday)) {
      onGlobalError(`No class scheduled on ${weekday} for this batch.`);
      return;
    }
    const studentJoinDate = getStudentEffectiveJoinDate(student, payload.batch.startDate);
    if (dateIso < studentJoinDate) {
      onGlobalError(
        `${student.studentName} joined on ${formatShortDate(studentJoinDate)}. Dates before joining are disabled.`
      );
      return;
    }
    if (payload.batch.endDate && dateIso > payload.batch.endDate) {
      onGlobalError(`Batch ended on ${formatShortDate(payload.batch.endDate)}.`);
      return;
    }
    const existing = attendanceMap.get(`${student.id}_${dateIso}`);
    const currentStatus = existing?.status as AttendanceStatus | undefined;
    const targetStatus = explicitStatus ?? nextQuickStatus(currentStatus);

    if (dateIso < payload.todayIso) {
      setCorrReason(ATTENDANCE_CORRECTION_REASONS[0]);
      setCorrCustomReason("");
      setCorrectionModal({
        student,
        attendanceDate: dateIso,
        previousStatus: currentStatus,
        targetStatus,
      });
      return;
    }

    void submitAttendance(student, dateIso, targetStatus);
  }

  async function handleConfirmCorrection(e: React.FormEvent) {
    e.preventDefault();
    if (!correctionModal) return;
    if (corrReason === "Other" && corrCustomReason.trim().length < 3) {
      onGlobalError("Please write a brief reason when selecting Other.");
      return;
    }
    setCorrSaving(true);
    try {
      const ok = await submitAttendance(
        correctionModal.student,
        correctionModal.attendanceDate,
        correctionModal.targetStatus,
        corrReason,
        corrCustomReason
      );
      if (ok) {
        onGlobalMessage(
          `Updated ${correctionModal.student.studentName}'s attendance for ${formatShortDate(correctionModal.attendanceDate)} (${corrReason}).`
        );
        setCorrectionModal(null);
      }
    } finally {
      setCorrSaving(false);
    }
  }

  async function handleMarkAllPresentToday() {
    if (!payload) return;
    setBulkBusy(true);
    try {
      const res = await fetch(`/api/admin/batches/${batchId}/attendance`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          attendanceDate: payload.todayIso,
          status: "present",
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        onGlobalError(json.error || "Could not mark all students present");
        return;
      }
      onGlobalMessage(
        `Marked today's attendance (${json.updatedCount} updated out of ${json.totalStudents} students).`
      );
      await loadBatch();
    } finally {
      setBulkBusy(false);
    }
  }

  async function handleRemoveStudentFromBatch(student: Enrollment) {
    if (!window.confirm(`Remove ${student.studentName} from this batch roster?`)) return;
    const res = await fetch(
      `/api/admin/batches/${batchId}/students?enrollmentId=${student.id}`,
      { method: "DELETE" }
    );
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      onGlobalError(json.error || "Could not remove student");
      return;
    }
    onGlobalMessage(`${student.studentName} removed from batch.`);
    await loadBatch();
  }

  async function handleDeleteBatch() {
    if (!payload) return;
    if (
      !window.confirm(
        `Delete batch "${payload.batch.name}"? Enrolled students will remain in Registrations (unassigned from this batch).`
      )
    ) {
      return;
    }
    const res = await fetch(`/api/admin/batches/${batchId}`, { method: "DELETE" });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      onGlobalError(json.error || "Could not delete batch");
      return;
    }
    window.location.href = "/admin/batches";
  }

  if (loading && !payload) {
    return (
      <div className="space-y-4">
        <div className="h-32 animate-pulse rounded-2xl bg-white" />
        <div className="h-72 animate-pulse rounded-2xl bg-white" />
      </div>
    );
  }

  if (!payload) {
    return (
      <div className="rounded-none border-y border-ink-primary/10 bg-white px-4 py-8 text-center sm:rounded-2xl sm:border">
        <p className="text-sm font-semibold text-ink-primary">Batch not found.</p>
        <Link
          href="/admin/batches"
          className="mt-4 inline-flex h-9 items-center gap-1.5 rounded-full bg-brand-primary px-4 text-xs font-semibold text-brand-on-primary transition hover:bg-brand-hover"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Batches
        </Link>
      </div>
    );
  }

  const { batch, students, auditLogs, unassignedEnrollments, courses, slots, todayIso } = payload;
  const isBatchFull = students.length >= batch.maxCapacity;
  const isTodayScheduled =
    scheduledDays.includes(getIsoWeekdayCode(todayIso)) &&
    todayIso >= batch.startDate &&
    (!batch.endDate || todayIso <= batch.endDate);
  const presentTodayCount = students.filter((s) => {
    const row = attendanceMap.get(`${s.id}_${todayIso}`);
    return row?.status === "present" || row?.status === "late";
  }).length;

  return (
    <div className="space-y-3">
      {/* COMPACT BATCH HEADER STRIP */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-none bg-gradient-to-r from-brand-deep to-brand-primary px-3.5 py-2.5 text-white shadow-sm sm:rounded-xl sm:px-4">
        <div className="flex min-w-0 items-center gap-3">
          <Link
            href="/admin/batches"
            title="All Batches"
            aria-label="Back to All Batches"
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white/15 text-white transition hover:bg-white/25"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-display truncate text-lg font-bold text-white sm:text-xl">
                {batch.name}
              </h2>
              <span className="rounded-md bg-white/15 px-2 py-0.5 text-[10px] font-bold text-brand-on-dark">
                {batch.batchCode}
              </span>
            </div>
            <p className="truncate text-[11px] text-brand-on-dark">
              {batch.courseTitle} · {batch.slotLabel}
              {batch.slotTimeRange ? ` (${batch.slotTimeRange})` : ""} · Days:{" "}
              <strong className="text-white">{scheduledDays.join(", ")}</strong> ·{" "}
              {batch.learningMode}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-2.5 rounded-lg border border-white/15 bg-white/10 px-2.5 py-1 text-[11px]">
            <span className={`tabular-nums font-bold ${isBatchFull ? "text-red-200" : "text-white"}`}>
              Seats {students.length}/{batch.maxCapacity}
            </span>
            <span className="text-white/40">·</span>
            <span className="tabular-nums text-brand-on-dark">
              Present <strong className="text-white">{presentTodayCount}</strong>/{students.length}
            </span>
          </div>
          <button
            type="button"
            onClick={() => setEditBatchOpen(true)}
            className="inline-flex h-7 items-center gap-1 rounded-full bg-white px-3 text-[11px] font-semibold text-ink-primary hover:bg-brand-wash"
          >
            <Pencil className="h-3 w-3" />
            Edit
          </button>
          <button
            type="button"
            onClick={() => void handleDeleteBatch()}
            aria-label="Delete batch"
            className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-white/25 bg-white/10 text-white hover:bg-red-600"
          >
            <Trash2 className="h-3 w-3" />
          </button>
        </div>
      </div>

      {/* COMPACT TABS & ADD ACTION */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 sm:px-0">
        <div className="inline-flex flex-wrap gap-1 rounded-xl border border-ink-primary/10 bg-white p-0.5 shadow-2xs">
          <button
            type="button"
            onClick={() => setActiveTab("attendance")}
            className={`inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold transition ${
              activeTab === "attendance"
                ? "bg-brand-primary text-brand-on-primary"
                : "text-ink-muted hover:bg-brand-wash-soft hover:text-ink-primary"
            }`}
          >
            <CheckSquare className="h-3.5 w-3.5" />
            Daily Attendance
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("students")}
            className={`inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold transition ${
              activeTab === "students"
                ? "bg-brand-primary text-brand-on-primary"
                : "text-ink-muted hover:bg-brand-wash-soft hover:text-ink-primary"
            }`}
          >
            <Users className="h-3.5 w-3.5" />
            Students &amp; Fees ({students.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("logs")}
            className={`inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold transition ${
              activeTab === "logs"
                ? "bg-brand-primary text-brand-on-primary"
                : "text-ink-muted hover:bg-brand-wash-soft hover:text-ink-primary"
            }`}
          >
            <History className="h-3.5 w-3.5" />
            History ({auditLogs.length})
          </button>
        </div>

        <button
          type="button"
          onClick={() => setAddStudentOpen(true)}
          disabled={isBatchFull}
          className="inline-flex h-8 items-center gap-1.5 rounded-full bg-brand-deep px-3.5 text-xs font-semibold text-white transition hover:bg-brand-darkest disabled:opacity-50"
          title={isBatchFull ? "Increase batch max capacity to add more students" : ""}
        >
          <Plus className="h-3.5 w-3.5" />
          {isBatchFull ? "Batch Full" : "Add Student"}
        </button>
      </div>

      {/* TAB 1: DAILY ATTENDANCE REGISTER */}
      {activeTab === "attendance" && (
        <div className="overflow-hidden rounded-none border-y border-ink-primary/15 bg-white shadow-xs sm:rounded-2xl sm:border">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-ink-primary/10 bg-brand-wash-soft px-3 py-2 sm:px-4">
            <div className="flex flex-wrap items-baseline gap-2">
              <h3 className="font-display text-sm font-bold text-ink-primary">
                Daily Checkbox Register
              </h3>
              <span className="text-[11px] text-ink-muted">
                {scheduledDays.join(", ")} · Today: {formatShortDate(todayIso)}
                {!isTodayScheduled ? " (Off day)" : ""} · Pre-join &amp; off days disabled
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex items-center rounded-full border border-ink-primary/15 bg-white p-0.5">
                <button
                  type="button"
                  onClick={() => setAnchorDate((d) => addDaysIso(d || todayIso, -7))}
                  className="inline-flex h-6 w-6 items-center justify-center rounded-full hover:bg-brand-wash-soft"
                  aria-label="Previous week"
                >
                  <ChevronLeft className="h-3 w-3" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAnchorDate(todayIso);
                    setMobileSelectedDate(todayIso);
                  }}
                  className="px-2 text-[11px] font-semibold text-ink-primary"
                >
                  This Week
                </button>
                <button
                  type="button"
                  onClick={() => setAnchorDate((d) => addDaysIso(d || todayIso, 7))}
                  className="inline-flex h-6 w-6 items-center justify-center rounded-full hover:bg-brand-wash-soft"
                  aria-label="Next week"
                >
                  <ChevronRight className="h-3 w-3" />
                </button>
              </div>

              {students.length > 0 && isTodayScheduled && (
                <button
                  type="button"
                  disabled={bulkBusy}
                  onClick={() => void handleMarkAllPresentToday()}
                  className="inline-flex h-7 items-center gap-1 rounded-full bg-brand-primary px-3 text-[11px] font-semibold text-brand-on-primary transition hover:bg-brand-hover disabled:opacity-60"
                >
                  <Check className="h-3 w-3" />
                  {bulkBusy ? "Marking..." : "Mark All Present"}
                </button>
              )}
            </div>
          </div>

          <div className="p-2.5 sm:p-3">
            {students.length === 0 ? (
              <div className="rounded-xl bg-brand-wash-soft p-6 text-center text-xs text-ink-muted">
                No students are assigned to this batch yet. Use{" "}
                <strong>Add Student to Batch</strong> to enroll students and start daily attendance.
              </div>
            ) : (
              <>
                {/* DESKTOP COMPACT WEEKLY MATRIX (Only batch scheduled days shown) */}
                <div className="hidden overflow-x-auto lg:block">
                  <table className="w-full min-w-[540px] border-collapse text-left text-xs">
                    <thead>
                      <tr className="border-b border-ink-primary/15 bg-brand-tint-alt text-[10px] font-bold text-ink-muted uppercase">
                        <th className="py-2 pl-3 pr-2">Student &amp; Attendance %</th>
                        {visibleWeekDates.map((d) => {
                          const isToday = d === todayIso;
                          const isFuture = d > todayIso;
                          return (
                            <th key={d} className="px-1 py-1.5 text-center">
                              <span
                                className={`inline-flex flex-col items-center rounded-md px-2 py-0.5 ${
                                  isToday
                                    ? "bg-brand-primary text-brand-on-primary"
                                    : isFuture
                                    ? "text-ink-muted/45"
                                    : "text-ink-primary"
                                }`}
                              >
                                <span className="text-[9px] leading-tight">
                                  {formatWeekdayShort(d)}
                                </span>
                                <span className="tabular-nums text-[10px] leading-tight font-bold">
                                  {formatShortDate(d)}
                                </span>
                              </span>
                            </th>
                          );
                        })}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-ink-primary/10">
                      {students.map((stu) => {
                        const stat = studentStats.get(stu.id);
                        const effectiveJoinDate = getStudentEffectiveJoinDate(stu, batch.startDate);
                        return (
                          <tr
                            key={stu.id}
                            className="even:bg-brand-tint-alt hover:bg-brand-wash/45 transition-colors"
                          >
                            <td className="py-1.5 pl-3 pr-2">
                              <div className="flex items-center justify-between gap-2">
                                <div className="flex min-w-0 items-center gap-2">
                                  <span className="truncate font-semibold text-ink-primary">
                                    {stu.studentName}
                                  </span>
                                  <span className="hidden truncate text-[10px] text-ink-muted xl:inline">
                                    Joined {formatShortDate(effectiveJoinDate)}
                                  </span>
                                </div>
                                <span className="shrink-0 rounded-full bg-brand-wash px-2 py-0.5 text-[10px] font-bold text-brand-deep tabular-nums">
                                  {stat?.pct !== null && stat?.pct !== undefined
                                    ? `${stat.pct}% (${(stat?.present ?? 0) + (stat?.late ?? 0)}/${stat?.total ?? 0})`
                                    : "0/0"}
                                </span>
                              </div>
                            </td>
                            {visibleWeekDates.map((d) => {
                              const rec = attendanceMap.get(`${stu.id}_${d}`);
                              const status = rec?.status as AttendanceStatus | undefined;
                              const isPast = d < todayIso;
                              const isFuture = d > todayIso;
                              const isBeforeJoin = d < effectiveJoinDate;
                              const isAfterEnd = Boolean(batch.endDate && d > batch.endDate);
                              const isDisabled = isFuture || isBeforeJoin || isAfterEnd;
                              const hasAudit = auditMap.has(`${stu.id}_${d}`);
                              const cellBusy = busyCell === `${stu.id}_${d}`;

                              return (
                                <td key={d} className="px-1 py-1.5 text-center">
                                  <div className="inline-flex items-center justify-center gap-1">
                                    <button
                                      type="button"
                                      disabled={isDisabled || cellBusy}
                                      onClick={() => handleCellInteraction(stu, d)}
                                      title={
                                        isBeforeJoin
                                          ? `Joined ${formatShortDate(effectiveJoinDate)} — disabled`
                                          : isAfterEnd
                                          ? `Batch ended ${formatShortDate(batch.endDate!)}`
                                          : isFuture
                                          ? "Future date"
                                          : isPast
                                          ? `Past date (${statusShortLabel(status)}) — click to correct with reason`
                                          : `Click to toggle Present/Absent (currently ${statusShortLabel(status)})`
                                      }
                                      className={`relative inline-flex h-6 w-6 items-center justify-center rounded-md border text-[11px] font-bold transition ${
                                        isDisabled
                                          ? "cursor-not-allowed border-ink-primary/10 bg-brand-canvas text-ink-muted/35"
                                          : status === "present"
                                          ? "border-brand-primary bg-brand-primary text-brand-on-primary"
                                          : status === "absent"
                                          ? "border-red-300 bg-red-50 text-red-700"
                                          : status === "late"
                                          ? "border-brand-deep bg-brand-wash text-brand-deep"
                                          : status === "excused"
                                          ? "border-ink-primary/30 bg-white text-ink-primary"
                                          : "border-ink-primary/20 bg-white text-ink-muted hover:border-brand-primary"
                                      }`}
                                    >
                                      {isBeforeJoin || isAfterEnd ? (
                                        "—"
                                      ) : status === "present" ? (
                                        <Check className="h-3.5 w-3.5" />
                                      ) : status === "absent" ? (
                                        <X className="h-3.5 w-3.5" />
                                      ) : status === "late" ? (
                                        "L"
                                      ) : status === "excused" ? (
                                        "E"
                                      ) : (
                                        ""
                                      )}
                                      {hasAudit && (
                                        <span
                                          className="absolute -right-1 -top-1 h-2 w-2 rounded-full border border-white bg-brand-deep"
                                          title="Past-date correction logged"
                                        />
                                      )}
                                    </button>

                                    {!isDisabled && (
                                      <div className="flex flex-col gap-px">
                                        {(["late", "excused"] as const).map((tag) => (
                                          <button
                                            key={tag}
                                            type="button"
                                            disabled={cellBusy}
                                            onClick={() => handleCellInteraction(stu, d, tag)}
                                            className={`h-[11px] w-3.5 rounded-[3px] text-[8px] leading-none font-bold uppercase ${
                                              status === tag
                                                ? "bg-brand-deep text-white"
                                                : "text-ink-muted/70 hover:bg-brand-wash hover:text-ink-primary"
                                            }`}
                                            title={`Mark ${tag}`}
                                          >
                                            {tag === "late" ? "L" : "E"}
                                          </button>
                                        ))}
                                      </div>
                                    )}
                                  </div>
                                </td>
                              );
                            })}
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

              {/* MOBILE DEDICATED ATTENDANCE REGISTER (Only scheduled days shown) */}
              <div className="space-y-3 lg:hidden">
                <div className="flex gap-1.5 overflow-x-auto pb-1">
                  {visibleWeekDates.map((d) => {
                    const chosenPreview = visibleWeekDates.includes(mobileSelectedDate)
                      ? mobileSelectedDate
                      : visibleWeekDates.find((x) => x <= todayIso) ?? visibleWeekDates[0];
                    const active = chosenPreview === d;
                    const isFuture = d > todayIso;
                    return (
                      <button
                        key={d}
                        type="button"
                        disabled={isFuture}
                        onClick={() => setMobileSelectedDate(d)}
                        className={`flex min-w-[66px] shrink-0 flex-col items-center rounded-xl border px-2.5 py-2 text-center transition ${
                          active
                            ? "border-brand-primary bg-brand-primary text-brand-on-primary"
                            : isFuture
                            ? "border-ink-primary/10 bg-brand-canvas text-ink-muted/40"
                            : "border-ink-primary/10 bg-brand-canvas text-ink-primary"
                        }`}
                      >
                        <span className="text-[10px] font-semibold uppercase">
                          {d === todayIso ? "Today" : formatWeekdayShort(d)}
                        </span>
                        <span className="tabular-nums text-xs font-bold">
                          {formatShortDate(d)}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {(() => {
                  const chosenDate = visibleWeekDates.includes(mobileSelectedDate)
                    ? mobileSelectedDate
                    : visibleWeekDates.find((x) => x <= todayIso) ?? visibleWeekDates[0] ?? "";
                  if (!chosenDate) return null;
                  const isPast = chosenDate < todayIso;
                  return (
                    <div className="space-y-2.5">
                      {isPast && (
                        <p className="rounded-xl bg-brand-wash px-3 py-2 text-[11px] font-semibold text-brand-deep">
                          Viewing past date ({formatShortDate(chosenDate)}). Any change opens the
                          Correction Reason modal.
                        </p>
                      )}
                      {students.map((stu) => {
                        const stat = studentStats.get(stu.id);
                        const rec = attendanceMap.get(`${stu.id}_${chosenDate}`);
                        const status = rec?.status as AttendanceStatus | undefined;
                        const effectiveJoinDate = getStudentEffectiveJoinDate(stu, batch.startDate);
                        const isBeforeJoin = chosenDate < effectiveJoinDate;
                        const isAfterEnd = Boolean(batch.endDate && chosenDate > batch.endDate);
                        const isFuture = chosenDate > todayIso;
                        const isDisabled = isFuture || isBeforeJoin || isAfterEnd;
                        return (
                          <div
                            key={stu.id}
                            className="rounded-xl border border-ink-primary/10 bg-brand-canvas p-3.5"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div>
                                <p className="text-sm font-bold text-ink-primary">
                                  {stu.studentName}
                                </p>
                                <p className="text-[11px] text-ink-muted">
                                  Joined {formatShortDate(effectiveJoinDate)} · Overall:{" "}
                                  <strong>
                                    {stat?.pct !== null && stat?.pct !== undefined
                                      ? `${stat.pct}% (${(stat?.present ?? 0) + (stat?.late ?? 0)}/${stat?.total ?? 0})`
                                      : "No sessions"}
                                  </strong>
                                </p>
                              </div>
                              <span className="rounded-full bg-white px-2.5 py-0.5 text-[11px] font-bold text-brand-text capitalize">
                                {isBeforeJoin ? "Not joined" : statusShortLabel(status)}
                              </span>
                            </div>

                            {isDisabled ? (
                              <p className="mt-2.5 rounded-lg bg-white/80 px-3 py-2 text-[11px] text-ink-muted">
                                {isBeforeJoin
                                  ? `Disabled — attendance opens from ${formatShortDate(effectiveJoinDate)}.`
                                  : isAfterEnd
                                  ? `Batch ended on ${formatShortDate(batch.endDate!)}.`
                                  : "Future date — attendance opens on class day."}
                              </p>
                            ) : (
                              <div className="mt-3 grid grid-cols-4 gap-1.5">
                                {(["present", "absent", "late", "excused"] as const).map((opt) => (
                                  <button
                                    key={opt}
                                    type="button"
                                    onClick={() => handleCellInteraction(stu, chosenDate, opt)}
                                    className={`h-9 rounded-lg border text-[11px] font-semibold capitalize ${
                                      status === opt
                                        ? opt === "absent"
                                          ? "border-red-600 bg-red-600 text-white"
                                          : "border-brand-primary bg-brand-primary text-brand-on-primary"
                                        : "border-ink-primary/15 bg-white text-ink-primary"
                                    }`}
                                  >
                                    {opt}
                                  </button>
                                ))}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  );
                })()}
              </div>
            </>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: STUDENTS & FEES ROSTER */}
      {activeTab === "students" && (
        <div className="space-y-3">
          {students.length === 0 ? (
            <div className="rounded-none border-y border-ink-primary/10 bg-white px-4 py-8 text-center text-sm text-ink-muted sm:rounded-2xl sm:border sm:p-8">
              No students added to this batch yet. Click <strong>Add Student</strong> to admit a
              new student or assign an existing registration.
            </div>
          ) : (
            <>
              {/* DESKTOP COMPACT TABLE */}
              <div className="hidden overflow-hidden rounded-none border-y border-ink-primary/15 bg-white shadow-xs sm:rounded-2xl sm:border md:block">
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse text-left text-xs">
                    <thead>
                      <tr className="border-b border-ink-primary/10 bg-brand-wash-soft text-[10px] font-bold tracking-wider text-ink-muted uppercase">
                        <th className="py-2.5 pl-4 pr-3">Student</th>
                        <th className="px-3 py-2.5">WhatsApp</th>
                        <th className="px-3 py-2.5">Attendance</th>
                        <th className="px-3 py-2.5">Balance</th>
                        <th className="px-3 py-2.5">Status</th>
                        <th className="py-2.5 pl-3 pr-4 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-ink-primary/10">
                      {students.map((stu) => {
                        const stat = studentStats.get(stu.id);
                        const totalFee = stu.feeTotalInr ?? 0;
                        const paidFee = stu.feePaidInr ?? 0;
                        const balance = Math.max(0, totalFee - paidFee);
                        const latestKit = (payload.kitDispatches ?? []).find(
                          (k) => k.enrollmentId === stu.id
                        );
                        return (
                          <tr
                            key={stu.id}
                            onClick={() => setEditingStudent(stu)}
                            className="cursor-pointer even:bg-brand-tint-alt hover:bg-brand-wash/45 transition-colors"
                          >
                            <td className="py-2.5 pl-4 pr-3 font-semibold text-ink-primary">
                              {stu.studentName}
                            </td>
                            <td className="tabular-nums px-3 py-2.5 text-ink-muted">
                              {stu.whatsappPhone}
                            </td>
                            <td className="tabular-nums px-3 py-2.5">
                              <span className="rounded-full bg-brand-wash px-2 py-0.5 text-[11px] font-bold text-brand-deep">
                                {stat?.pct !== null && stat?.pct !== undefined
                                  ? `${stat.pct}%`
                                  : "—"}
                              </span>
                            </td>
                            <td className="tabular-nums px-3 py-2.5 font-semibold">
                              <span className={balance > 0 ? "text-red-700" : "text-brand-text"}>
                                {balance > 0 ? `₹${balance.toLocaleString("en-IN")}` : "Paid"}
                              </span>
                            </td>
                            <td className="px-3 py-2.5">
                              <span className="rounded-full bg-brand-canvas px-2 py-0.5 text-[11px] font-semibold capitalize text-ink-primary">
                                {stu.status}
                              </span>
                            </td>
                            <td
                              className="py-2.5 pl-3 pr-4 text-right"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => setIssueKitStudent(stu)}
                                  title={latestKit ? `${latestKit.dispatchCode}: ${latestKit.dispatchStatus}` : "Issue Class Kit"}
                                  className="inline-flex h-7 items-center gap-1 rounded-full border border-ink-primary/15 bg-white px-2.5 text-[11px] font-semibold text-ink-primary hover:bg-brand-wash"
                                >
                                  <Package className="h-3 w-3 text-brand-text" />
                                  {latestKit ? latestKit.dispatchStatus.replace("_", " ") : "Issue Kit"}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setEditingStudent(stu)}
                                  className="inline-flex h-7 items-center gap-1 rounded-full border border-ink-primary/15 bg-white px-2.5 text-[11px] font-semibold text-ink-primary hover:bg-brand-wash"
                                >
                                  <Pencil className="h-3 w-3" />
                                  Details
                                </button>
                                <a
                                  href={buildWhatsAppUrl(
                                    stu.whatsappPhone.replace(/\D/g, ""),
                                    `Hello ${stu.studentName}, greeting from Sarah Ann Aari Studio regarding ${batch.name}.`
                                  )}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  aria-label={`WhatsApp ${stu.studentName}`}
                                  title="WhatsApp"
                                  className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-ink-primary/15 bg-white text-brand-text hover:bg-brand-wash"
                                >
                                  <MessageCircle className="h-3.5 w-3.5" />
                                </a>
                                <button
                                  type="button"
                                  onClick={() => void handleRemoveStudentFromBatch(stu)}
                                  aria-label={`Remove ${stu.studentName}`}
                                  title="Remove from batch"
                                  className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-red-200 bg-white text-red-700 hover:bg-red-50"
                                >
                                  <UserMinus className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* MOBILE COMPACT FULL-WIDTH LIST */}
              <div className="divide-y divide-ink-primary/10 border-y border-ink-primary/10 bg-white md:hidden">
                {students.map((stu) => {
                  const stat = studentStats.get(stu.id);
                  const totalFee = stu.feeTotalInr ?? 0;
                  const paidFee = stu.feePaidInr ?? 0;
                  const balance = Math.max(0, totalFee - paidFee);
                  return (
                    <div
                      key={stu.id}
                      className="px-3.5 py-3.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="text-sm font-bold text-ink-primary">{stu.studentName}</p>
                          <p className="tabular-nums text-[11px] text-ink-muted">
                            {stu.whatsappPhone}
                          </p>
                        </div>
                        <div className="text-right">
                          <span className="rounded-full bg-brand-wash px-2 py-0.5 text-[10px] font-bold text-brand-deep tabular-nums">
                            {stat?.pct !== null && stat?.pct !== undefined
                              ? `${stat.pct}%`
                              : "—"}
                          </span>
                          <p
                            className={`tabular-nums mt-1 text-[11px] font-bold ${
                              balance > 0 ? "text-red-700" : "text-brand-text"
                            }`}
                          >
                            {balance > 0 ? `Due ₹${balance.toLocaleString("en-IN")}` : "Paid"}
                          </p>
                        </div>
                      </div>
                      <div className="mt-3 flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setIssueKitStudent(stu)}
                          className="inline-flex h-8 items-center justify-center gap-1 rounded-full border border-ink-primary/15 px-3 text-xs font-semibold text-ink-primary"
                        >
                          <Package className="h-3 w-3 text-brand-text" />
                          Kit
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingStudent(stu)}
                          className="inline-flex h-8 flex-1 items-center justify-center gap-1 rounded-full border border-ink-primary/15 text-xs font-semibold text-ink-primary"
                        >
                          <Pencil className="h-3 w-3" />
                          Details &amp; Fees
                        </button>
                        <a
                          href={buildWhatsAppUrl(
                            stu.whatsappPhone.replace(/\D/g, ""),
                            `Hello ${stu.studentName}, greeting from Sarah Ann Aari Studio regarding ${batch.name}.`
                          )}
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label={`WhatsApp ${stu.studentName}`}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-ink-primary/15 text-brand-text"
                        >
                          <MessageCircle className="h-3.5 w-3.5" />
                        </a>
                        <button
                          type="button"
                          onClick={() => void handleRemoveStudentFromBatch(stu)}
                          aria-label={`Remove ${stu.studentName}`}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-red-200 text-red-700"
                        >
                          <UserMinus className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </div>
      )}

      {/* TAB 3: CORRECTION HISTORY AUDIT LOG */}
      {activeTab === "logs" && (
        <div className="rounded-none border-y border-ink-primary/10 bg-white px-3.5 py-5 sm:rounded-2xl sm:border sm:p-6">
          <h3 className="font-display text-xl font-bold text-ink-primary uppercase">
            Past-Date Attendance Correction Log
          </h3>
          <p className="mt-1 text-xs text-ink-muted">
            Every past-date attendance modification stores the corrected date, reason, and staff
            member permanently.
          </p>

          {auditLogs.length === 0 ? (
            <div className="mt-4 rounded-xl bg-brand-canvas p-6 text-center text-xs text-ink-muted">
              No past-date corrections recorded for this batch yet.
            </div>
          ) : (
            <div className="mt-4 space-y-2.5">
              {auditLogs.map((log) => {
                const stu = students.find((s) => s.id === log.enrollmentId);
                return (
                  <div
                    key={log.id}
                    className="flex flex-col justify-between gap-2 rounded-xl border border-ink-primary/10 bg-brand-canvas p-3.5 sm:flex-row sm:items-center"
                  >
                    <div>
                      <div className="flex flex-wrap items-center gap-2 text-xs font-bold text-ink-primary">
                        <CalendarDays className="h-3.5 w-3.5 text-brand-text" />
                        <span>Class Date: {log.attendanceDate}</span>
                        <span>·</span>
                        <span>{stu?.studentName ?? `Student #${log.enrollmentId}`}</span>
                      </div>
                      <p className="mt-1 text-xs text-ink-muted">
                        Changed from{" "}
                        <strong className="capitalize text-ink-primary">{log.previousStatus}</strong>{" "}
                        to <strong className="capitalize text-brand-text">{log.newStatus}</strong> ·
                        Reason: <strong className="text-ink-primary">{log.reasonCategory}</strong>
                        {log.customReason ? ` — "${log.customReason}"` : ""}
                      </p>
                    </div>
                    <div className="text-[11px] text-ink-muted sm:text-right">
                      <p className="font-semibold text-ink-primary">{log.changedByName}</p>
                      <p className="tabular-nums">
                        {new Date(log.changedAt).toLocaleString("en-IN", {
                          timeZone: "Asia/Kolkata",
                          day: "2-digit",
                          month: "short",
                          year: "numeric",
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {issueKitStudent && (
        <IssueKitModal
          enrollments={students}
          fixedStudent={issueKitStudent}
          materials={payload.materials ?? []}
          defaultCourseTitle={batch.courseTitle}
          onClose={() => setIssueKitStudent(null)}
          onCreated={async (msg) => {
            setIssueKitStudent(null);
            onGlobalMessage(msg);
            await loadBatch();
          }}
          onError={(err) => onGlobalError(err)}
        />
      )}

      {/* QUICK MODAL: PAST-DATE CORRECTION REASON */}
      {correctionModal && (
        <ModalShell
          subtitle={`Class Date: ${correctionModal.attendanceDate} · Audited Edit`}
          title="Attendance Correction Reason"
          onClose={() => setCorrectionModal(null)}
        >
          <form onSubmit={handleConfirmCorrection} className="space-y-4 p-6">
            <div className="rounded-xl bg-brand-wash-soft p-3 text-xs text-ink-primary">
              <p>
                Student: <strong>{correctionModal.student.studentName}</strong>
              </p>
              <p className="mt-0.5 text-ink-muted">
                Previous mark:{" "}
                <strong className="capitalize text-ink-primary">
                  {statusShortLabel(correctionModal.previousStatus)}
                </strong>
              </p>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-ink-primary">
                Corrected Attendance Status
              </label>
              <div className="grid grid-cols-4 gap-2">
                {(["present", "absent", "late", "excused"] as const).map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() =>
                      setCorrectionModal((prev) =>
                        prev ? { ...prev, targetStatus: st } : null
                      )
                    }
                    className={`h-9 rounded-xl border text-xs font-semibold capitalize ${
                      correctionModal.targetStatus === st
                        ? st === "absent"
                          ? "border-red-600 bg-red-600 text-white"
                          : "border-brand-primary bg-brand-primary text-brand-on-primary"
                        : "border-ink-primary/15 bg-white text-ink-primary"
                    }`}
                  >
                    {st}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-ink-primary">
                Reason for Change *
              </label>
              <select
                required
                value={corrReason}
                onChange={(e) => setCorrReason(e.target.value)}
                className="h-10 w-full rounded-xl border border-ink-primary/15 px-3 text-xs text-ink-primary"
              >
                {ATTENDANCE_CORRECTION_REASONS.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-ink-primary">
                {corrReason === "Other"
                  ? "Write Correction Reason *"
                  : "Optional Note (Recorded in Log)"}
              </label>
              <textarea
                rows={2}
                required={corrReason === "Other"}
                value={corrCustomReason}
                onChange={(e) => setCorrCustomReason(e.target.value)}
                placeholder="Explain why this past attendance record was updated..."
                className="w-full rounded-xl border border-ink-primary/15 p-3 text-xs text-ink-primary"
              />
            </div>

            <div className="flex items-center justify-between rounded-xl border border-ink-primary/10 bg-brand-canvas px-3 py-2 text-[11px] text-ink-muted">
              <span>Corrected On: {todayIso}</span>
              <span>By: {actorName}</span>
            </div>

            <button
              type="submit"
              disabled={corrSaving}
              className="h-11 w-full rounded-full bg-brand-primary text-xs font-semibold text-brand-on-primary transition hover:bg-brand-hover disabled:opacity-60"
            >
              {corrSaving ? "Saving Correction..." : "Save Correction & Record Log"}
            </button>
          </form>
        </ModalShell>
      )}

      {/* MODAL: EDIT BATCH */}
      {editBatchOpen && (
        <BatchFormModal
          batch={batch}
          courses={courses}
          slots={slots}
          onClose={() => setEditBatchOpen(false)}
          onSaved={async (msg) => {
            setEditBatchOpen(false);
            onGlobalMessage(msg);
            await loadBatch();
          }}
          onError={onGlobalError}
        />
      )}

      {/* MODAL: ADD / ASSIGN STUDENT TO BATCH */}
      {addStudentOpen && (
        <AddBatchStudentModal
          batch={batch}
          unassignedEnrollments={unassignedEnrollments}
          onClose={() => setAddStudentOpen(false)}
          onSaved={async (msg) => {
            setAddStudentOpen(false);
            onGlobalMessage(msg);
            await loadBatch();
          }}
          onError={onGlobalError}
        />
      )}

      {/* MODAL: EDIT DETAILED STUDENT PROFILE & FEES */}
      {editingStudent && (
        <StudentProfileModal
          student={editingStudent}
          batches={[batch]}
          onClose={() => setEditingStudent(null)}
          onSaved={async (msg) => {
            setEditingStudent(null);
            onGlobalMessage(msg);
            await loadBatch();
          }}
          onError={onGlobalError}
        />
      )}
    </div>
  );
}

export function BatchFormModal({
  batch,
  courses,
  slots,
  onClose,
  onSaved,
  onError,
}: {
  batch: StudioBatch | null;
  courses: Course[];
  slots: StudioSlot[];
  onClose: () => void;
  onSaved: (msg: string) => Promise<void>;
  onError: (err: string) => void;
}) {
  const initialSlotDayGroup =
    slots.find((s) => String(s.id) === (batch?.slotId ? String(batch.slotId) : ""))?.dayGroup ??
    null;
  const [name, setName] = useState(batch?.name ?? "");
  const [courseId, setCourseId] = useState(batch?.courseId ? String(batch.courseId) : "");
  const [slotId, setSlotId] = useState(batch?.slotId ? String(batch.slotId) : "");
  const [scheduledDays, setScheduledDays] = useState<WeekdayCode[]>(
    resolveBatchScheduledDays(batch?.scheduledDays, initialSlotDayGroup)
  );
  const [learningMode, setLearningMode] = useState<"Online Live" | "Chennai Studio" | "Hybrid">(
    batch?.learningMode === "Online Live" || batch?.learningMode === "Chennai Studio"
      ? batch.learningMode
      : "Hybrid"
  );
  const [instructorName, setInstructorName] = useState(
    batch?.instructorName ?? "Dyana Benjamin"
  );
  const [startDate, setStartDate] = useState(
    batch?.startDate ?? new Date().toISOString().slice(0, 10)
  );
  const [endDate, setEndDate] = useState(batch?.endDate ?? "");
  const [maxCapacity, setMaxCapacity] = useState(batch?.maxCapacity ?? 15);
  const [status, setStatus] = useState<"upcoming" | "active" | "completed">(
    (batch?.status as "upcoming" | "active" | "completed") || "active"
  );
  const [saving, setSaving] = useState(false);

  function toggleDay(day: WeekdayCode) {
    setScheduledDays((prev) => {
      if (prev.includes(day)) {
        return prev.length > 1 ? prev.filter((d) => d !== day) : prev;
      }
      return sortWeekdayCodes([...prev, day]);
    });
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (scheduledDays.length === 0) {
      onError("Select at least one class day for this batch.");
      return;
    }
    setSaving(true);
    try {
      const endpoint = batch ? `/api/admin/batches/${batch.id}` : "/api/admin/batches";
      const method = batch ? "PATCH" : "POST";
      const res = await fetch(endpoint, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          courseId: courseId ? Number(courseId) : null,
          slotId: slotId ? Number(slotId) : null,
          scheduledDays,
          learningMode,
          instructorName,
          startDate,
          endDate,
          maxCapacity: Number(maxCapacity),
          status,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        onError(json.error || "Could not save batch");
        return;
      }
      await onSaved(batch ? "Batch settings updated." : `Created batch "${name}".`);
    } finally {
      setSaving(false);
    }
  }

  return (
    <ModalShell
      subtitle="Studio Batch Configuration"
      title={batch ? `Edit ${batch.batchCode}` : "Create Studio Batch"}
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="space-y-3.5 p-6">
        <div>
          <label className="mb-1 block text-xs font-semibold text-ink-primary">Batch Name *</label>
          <input
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g., Dec Morning Basic Aari Batch"
            className="h-10 w-full rounded-xl border border-ink-primary/15 px-3 text-xs"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <div className="mb-1 flex items-center justify-between">
              <label className="block text-xs font-semibold text-ink-primary">Course Track</label>
              <Link
                href="/admin/classes"
                onClick={onClose}
                className="text-[11px] font-semibold text-brand-text hover:underline"
              >
                Add / Edit Tracks →
              </Link>
            </div>
            <select
              value={courseId}
              onChange={(e) => setCourseId(e.target.value)}
              className="h-10 w-full rounded-xl border border-ink-primary/15 px-3 text-xs"
            >
              <option value="">General Aari Track</option>
              {courses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.title}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-ink-primary">Time Slot</label>
            <select
              value={slotId}
              onChange={(e) => {
                const nextSlotId = e.target.value;
                setSlotId(nextSlotId);
                const found = slots.find((s) => String(s.id) === nextSlotId);
                if (found) {
                  setScheduledDays(defaultScheduledDaysForSlot(found.dayGroup));
                }
              }}
              className="h-10 w-full rounded-xl border border-ink-primary/15 px-3 text-xs"
            >
              <option value="">Flexible</option>
              {slots.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.label} ({s.timeRange})
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="rounded-xl border border-ink-primary/10 bg-brand-canvas p-3">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <label className="text-xs font-semibold text-ink-primary">
              Scheduled Class Days *
            </label>
            <div className="flex gap-1.5">
              <button
                type="button"
                onClick={() => setScheduledDays(["Mon", "Tue", "Wed", "Thu", "Fri"])}
                className="rounded-full border border-ink-primary/15 bg-white px-2.5 py-0.5 text-[10px] font-semibold text-ink-primary hover:bg-brand-wash"
              >
                Mon–Fri
              </button>
              <button
                type="button"
                onClick={() => setScheduledDays(["Sat", "Sun"])}
                className="rounded-full border border-ink-primary/15 bg-white px-2.5 py-0.5 text-[10px] font-semibold text-ink-primary hover:bg-brand-wash"
              >
                Sat–Sun
              </button>
              <button
                type="button"
                onClick={() => setScheduledDays([...WEEKDAY_CODES])}
                className="rounded-full border border-ink-primary/15 bg-white px-2.5 py-0.5 text-[10px] font-semibold text-ink-primary hover:bg-brand-wash"
              >
                Daily
              </button>
            </div>
          </div>
          <div className="grid grid-cols-7 gap-1.5">
            {WEEKDAY_CODES.map((day) => {
              const active = scheduledDays.includes(day);
              return (
                <button
                  key={day}
                  type="button"
                  onClick={() => toggleDay(day)}
                  className={`h-8 rounded-lg border text-[11px] font-bold transition ${
                    active
                      ? "border-brand-primary bg-brand-primary text-brand-on-primary"
                      : "border-ink-primary/15 bg-white text-ink-muted hover:border-brand-primary"
                  }`}
                >
                  {day}
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-3 gap-3">
          <div>
            <label className="mb-1 block text-xs font-semibold text-ink-primary">Mode</label>
            <select
              value={learningMode}
              onChange={(e) =>
                setLearningMode(e.target.value as "Online Live" | "Chennai Studio" | "Hybrid")
              }
              className="h-10 w-full rounded-xl border border-ink-primary/15 px-3 text-xs"
            >
              <option value="Chennai Studio">Chennai Studio</option>
              <option value="Online Live">Online Live</option>
              <option value="Hybrid">Hybrid</option>
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-ink-primary">
              Max Students *
            </label>
            <input
              type="number"
              required
              min={1}
              max={200}
              value={maxCapacity}
              onChange={(e) => setMaxCapacity(Number(e.target.value))}
              className="h-10 w-full rounded-xl border border-ink-primary/15 px-3 text-xs tabular-nums"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-ink-primary">Status</label>
            <select
              value={status}
              onChange={(e) =>
                setStatus(e.target.value as "upcoming" | "active" | "completed")
              }
              className="h-10 w-full rounded-xl border border-ink-primary/15 px-3 text-xs"
            >
              <option value="upcoming">upcoming</option>
              <option value="active">active</option>
              <option value="completed">completed</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-3">
          <div>
            <label className="mb-1 block text-xs font-semibold text-ink-primary">Instructor *</label>
            <input
              required
              value={instructorName}
              onChange={(e) => setInstructorName(e.target.value)}
              className="h-10 w-full rounded-xl border border-ink-primary/15 px-3 text-xs"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-ink-primary">Start Date *</label>
            <input
              type="date"
              required
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="h-10 w-full rounded-xl border border-ink-primary/15 px-3 text-xs"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-ink-primary">End Date</label>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="h-10 w-full rounded-xl border border-ink-primary/15 px-3 text-xs"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="h-11 w-full rounded-full bg-brand-primary text-xs font-semibold text-brand-on-primary transition hover:bg-brand-hover disabled:opacity-60"
        >
          {saving ? "Saving..." : batch ? "Save Batch Changes" : "Create Batch"}
        </button>
      </form>
    </ModalShell>
  );
}

function AddBatchStudentModal({
  batch,
  unassignedEnrollments,
  onClose,
  onSaved,
  onError,
}: {
  batch: EnrichedBatch;
  unassignedEnrollments: Enrollment[];
  onClose: () => void;
  onSaved: (msg: string) => Promise<void>;
  onError: (err: string) => void;
}) {
  const [mode, setMode] = useState<"new" | "existing">("new");
  const [existingId, setExistingId] = useState(
    unassignedEnrollments[0] ? String(unassignedEnrollments[0].id) : ""
  );
  const [studentName, setStudentName] = useState("");
  const [whatsappPhone, setWhatsappPhone] = useState("");
  const [alternatePhone, setAlternatePhone] = useState("");
  const [email, setEmail] = useState("");
  const [dateOfBirth, setDateOfBirth] = useState("");
  const [city, setCity] = useState("Chennai");
  const [pincode, setPincode] = useState("");
  const [address, setAddress] = useState("");
  const [guardianName, setGuardianName] = useState("");
  const [guardianPhone, setGuardianPhone] = useState("");
  const [feeTotalInr, setFeeTotalInr] = useState(batch.courseFeeInr || 4500);
  const [feePaidInr, setFeePaidInr] = useState(0);
  const [paymentMode, setPaymentMode] = useState("UPI");
  const [saving, setSaving] = useState(false);

  const selectedExisting = unassignedEnrollments.find(
    (e) => String(e.id) === existingId
  );

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const body =
        mode === "existing"
          ? {
              existingEnrollmentId: Number(existingId),
              ...(email.trim() ? { email: email.trim().toLowerCase() } : {}),
            }
          : {
              studentName,
              whatsappPhone,
              alternatePhone,
              email: email.trim().toLowerCase(),
              dateOfBirth,
              address,
              city,
              pincode,
              guardianName,
              guardianPhone,
              feeTotalInr: Number(feeTotalInr),
              feePaidInr: Number(feePaidInr),
              paymentMode,
            };

      const res = await fetch(`/api/admin/batches/${batch.id}/students`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        onError(json.error || "Could not add student to batch");
        return;
      }
      await onSaved(`Added ${json.student?.studentName ?? "student"} to ${batch.name}.`);
    } finally {
      setSaving(false);
    }
  }

  return (
    <ModalShell
      subtitle={`${batch.name} (${batch.enrolledCount}/${batch.maxCapacity} seats)`}
      title="Admit / Assign Student"
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="space-y-3.5 p-6">
        {unassignedEnrollments.length > 0 && (
          <div className="grid grid-cols-2 gap-2 rounded-full bg-brand-canvas p-1">
            <button
              type="button"
              onClick={() => setMode("new")}
              className={`h-8 rounded-full text-xs font-semibold ${
                mode === "new" ? "bg-brand-primary text-brand-on-primary" : "text-ink-muted"
              }`}
            >
              New Detailed Admission
            </button>
            <button
              type="button"
              onClick={() => setMode("existing")}
              className={`h-8 rounded-full text-xs font-semibold ${
                mode === "existing" ? "bg-brand-primary text-brand-on-primary" : "text-ink-muted"
              }`}
            >
              Assign Existing ({unassignedEnrollments.length})
            </button>
          </div>
        )}

        {mode === "existing" ? (
          <div className="space-y-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-ink-primary">
                Select Unassigned Registration
              </label>
              <select
                required
                value={existingId}
                onChange={(e) => setExistingId(e.target.value)}
                className="h-10 w-full rounded-xl border border-ink-primary/15 px-3 text-xs"
              >
                {unassignedEnrollments.map((enr) => (
                  <option key={enr.id} value={enr.id}>
                    {enr.studentName} · {enr.referenceCode} ·{" "}
                    {enr.email ? enr.email : "No email yet"}
                  </option>
                ))}
              </select>
            </div>
            {(!selectedExisting?.email || email.length > 0) && (
              <div>
                <label className="mb-1 block text-xs font-semibold text-ink-primary">
                  Student Portal Email (Required for Portal Sign-in) *
                </label>
                <input
                  type="email"
                  required={!selectedExisting?.email}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="student@gmail.com"
                  className="h-10 w-full rounded-xl border border-ink-primary/15 px-3 text-xs"
                />
              </div>
            )}
          </div>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-2.5">
              <input
                required
                value={studentName}
                onChange={(e) => setStudentName(e.target.value)}
                placeholder="Student Full Name *"
                className="h-10 rounded-xl border border-ink-primary/15 px-3 text-xs"
              />
              <input
                required
                value={whatsappPhone}
                onChange={(e) => setWhatsappPhone(e.target.value)}
                placeholder="WhatsApp Phone *"
                className="h-10 rounded-xl border border-ink-primary/15 px-3 text-xs"
              />
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              <input
                value={alternatePhone}
                onChange={(e) => setAlternatePhone(e.target.value)}
                placeholder="Alternate Phone"
                className="h-10 rounded-xl border border-ink-primary/15 px-3 text-xs"
              />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Student Gmail (Portal Access) *"
                className="h-10 rounded-xl border border-ink-primary/15 px-3 text-xs"
              />
              <input
                type="date"
                value={dateOfBirth}
                onChange={(e) => setDateOfBirth(e.target.value)}
                title="Date of Birth"
                className="h-10 rounded-xl border border-ink-primary/15 px-3 text-xs"
              />
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <input
                value={guardianName}
                onChange={(e) => setGuardianName(e.target.value)}
                placeholder="Guardian / Emergency Contact"
                className="h-10 rounded-xl border border-ink-primary/15 px-3 text-xs"
              />
              <input
                value={guardianPhone}
                onChange={(e) => setGuardianPhone(e.target.value)}
                placeholder="Guardian Phone"
                className="h-10 rounded-xl border border-ink-primary/15 px-3 text-xs"
              />
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              <input
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="Street Address"
                className="col-span-2 h-10 rounded-xl border border-ink-primary/15 px-3 text-xs"
              />
              <input
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="City"
                className="h-10 rounded-xl border border-ink-primary/15 px-3 text-xs"
              />
            </div>

            <div className="grid grid-cols-4 gap-2.5">
              <input
                value={pincode}
                onChange={(e) => setPincode(e.target.value)}
                placeholder="Pincode"
                className="h-10 rounded-xl border border-ink-primary/15 px-3 text-xs"
              />
              <input
                type="number"
                value={feeTotalInr}
                onChange={(e) => setFeeTotalInr(Number(e.target.value))}
                placeholder="Total Fee ₹"
                title="Total Course Fee (INR)"
                className="h-10 rounded-xl border border-ink-primary/15 px-3 text-xs tabular-nums"
              />
              <input
                type="number"
                value={feePaidInr}
                onChange={(e) => setFeePaidInr(Number(e.target.value))}
                placeholder="Paid ₹"
                title="Fee Paid (INR)"
                className="h-10 rounded-xl border border-ink-primary/15 px-3 text-xs tabular-nums"
              />
              <select
                value={paymentMode}
                onChange={(e) => setPaymentMode(e.target.value)}
                className="h-10 rounded-xl border border-ink-primary/15 px-2 text-xs"
              >
                <option value="UPI">UPI</option>
                <option value="Cash">Cash</option>
                <option value="Bank Transfer">Bank</option>
                <option value="Card">Card</option>
              </select>
            </div>
          </>
        )}

        <button
          type="submit"
          disabled={saving}
          className="h-11 w-full rounded-full bg-brand-primary text-xs font-semibold text-brand-on-primary transition hover:bg-brand-hover disabled:opacity-60"
        >
          {saving ? "Saving Student..." : "Confirm Batch Admission"}
        </button>
      </form>
    </ModalShell>
  );
}

export function StudentProfileModal({
  student,
  batches = [],
  onClose,
  onSaved,
  onError,
}: {
  student: Enrollment;
  batches?: Array<StudioBatch & { enrolledCount?: number }>;
  onClose: () => void;
  onSaved: (msg: string) => Promise<void>;
  onError: (err: string) => void;
}) {
  const [batchId, setBatchId] = useState(student.batchId ? String(student.batchId) : "");
  const [studentName, setStudentName] = useState(student.studentName);
  const [whatsappPhone, setWhatsappPhone] = useState(student.whatsappPhone);
  const [alternatePhone, setAlternatePhone] = useState(student.alternatePhone ?? "");
  const [email, setEmail] = useState(student.email ?? "");
  const [dateOfBirth, setDateOfBirth] = useState(student.dateOfBirth ?? "");
  const [address, setAddress] = useState(student.address ?? "");
  const [city, setCity] = useState(student.city ?? "");
  const [pincode, setPincode] = useState(student.pincode ?? "");
  const [guardianName, setGuardianName] = useState(student.guardianName ?? "");
  const [guardianPhone, setGuardianPhone] = useState(student.guardianPhone ?? "");
  const [admissionDate, setAdmissionDate] = useState(student.admissionDate ?? "");
  const [feeTotalInr, setFeeTotalInr] = useState(student.feeTotalInr ?? 0);
  const [feePaidInr, setFeePaidInr] = useState(student.feePaidInr ?? 0);
  const [paymentMode, setPaymentMode] = useState(student.paymentMode ?? "UPI");
  const [status, setStatus] = useState(
    student.batchId && student.status === "pending" ? "active" : student.status
  );
  const [saving, setSaving] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (batchId && !email.trim()) {
      onError("Portal email is required when assigning a student to a batch.");
      return;
    }
    setSaving(true);
    try {
      const nextStatus =
        batchId && !student.batchId && status === "pending" ? "active" : status;
      const res = await fetch(`/api/admin/enrollments/${student.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          batchId: batchId ? Number(batchId) : null,
          studentName,
          whatsappPhone,
          alternatePhone,
          email: email.trim().toLowerCase(),
          dateOfBirth,
          address,
          city,
          pincode,
          guardianName,
          guardianPhone,
          admissionDate,
          feeTotalInr: Number(feeTotalInr),
          feePaidInr: Number(feePaidInr),
          paymentMode,
          status: nextStatus,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        onError(json.error || "Could not update student record");
        return;
      }
      await onSaved(`Updated profile and fee details for ${studentName}.`);
    } finally {
      setSaving(false);
    }
  }

  return (
    <ModalShell
      subtitle={student.referenceCode}
      title="Student Registration, Batch & Fees"
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="space-y-3 p-6">
        {batches.length > 0 && (
          <div className="rounded-xl border border-brand-primary/20 bg-brand-wash-soft p-3">
            <label className="mb-1 block text-[11px] font-bold text-brand-deep uppercase">
              Assign Studio Batch (Unlocks Student Portal for Email)
            </label>
            <select
              value={batchId}
              onChange={(e) => setBatchId(e.target.value)}
              className="h-9 w-full rounded-xl border border-ink-primary/15 bg-white px-3 text-xs font-semibold text-ink-primary"
            >
              <option value="">Unassigned (Pending Approval)</option>
              {batches.map((b) => {
                const countLabel =
                  typeof b.enrolledCount === "number"
                    ? ` (${b.enrolledCount}/${b.maxCapacity} seats)`
                    : ` (Max ${b.maxCapacity})`;
                const isOtherAndFull =
                  typeof b.enrolledCount === "number" &&
                  b.enrolledCount >= b.maxCapacity &&
                  student.batchId !== b.id;
                return (
                  <option key={b.id} value={b.id} disabled={isOtherAndFull}>
                    {b.batchCode} · {b.name}
                    {countLabel}
                    {isOtherAndFull ? " — Full" : ""}
                  </option>
                );
              })}
            </select>
          </div>
        )}

        <div className="grid grid-cols-2 gap-2.5">
          <div>
            <label className="mb-1 block text-[11px] font-semibold text-ink-primary">Full Name *</label>
            <input
              required
              value={studentName}
              onChange={(e) => setStudentName(e.target.value)}
              className="h-9 w-full rounded-xl border border-ink-primary/15 px-3 text-xs"
            />
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-semibold text-ink-primary">WhatsApp *</label>
            <input
              required
              value={whatsappPhone}
              onChange={(e) => setWhatsappPhone(e.target.value)}
              className="h-9 w-full rounded-xl border border-ink-primary/15 px-3 text-xs"
            />
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2.5">
          <div>
            <label className="mb-1 block text-[11px] font-semibold text-ink-primary">Alt Phone</label>
            <input
              value={alternatePhone}
              onChange={(e) => setAlternatePhone(e.target.value)}
              className="h-9 w-full rounded-xl border border-ink-primary/15 px-3 text-xs"
            />
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-semibold text-ink-primary">
              Portal Email {batchId ? "*" : ""}
            </label>
            <input
              type="email"
              required={Boolean(batchId)}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="student@gmail.com"
              className="h-9 w-full rounded-xl border border-ink-primary/15 px-3 text-xs"
            />
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-semibold text-ink-primary">DOB</label>
            <input
              type="date"
              value={dateOfBirth}
              onChange={(e) => setDateOfBirth(e.target.value)}
              className="h-9 w-full rounded-xl border border-ink-primary/15 px-3 text-xs"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <div>
            <label className="mb-1 block text-[11px] font-semibold text-ink-primary">
              Guardian Name
            </label>
            <input
              value={guardianName}
              onChange={(e) => setGuardianName(e.target.value)}
              className="h-9 w-full rounded-xl border border-ink-primary/15 px-3 text-xs"
            />
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-semibold text-ink-primary">
              Guardian Phone
            </label>
            <input
              value={guardianPhone}
              onChange={(e) => setGuardianPhone(e.target.value)}
              className="h-9 w-full rounded-xl border border-ink-primary/15 px-3 text-xs"
            />
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2.5">
          <div className="col-span-2">
            <label className="mb-1 block text-[11px] font-semibold text-ink-primary">Address</label>
            <input
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              className="h-9 w-full rounded-xl border border-ink-primary/15 px-3 text-xs"
            />
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-semibold text-ink-primary">City</label>
            <input
              value={city}
              onChange={(e) => setCity(e.target.value)}
              className="h-9 w-full rounded-xl border border-ink-primary/15 px-3 text-xs"
            />
          </div>
        </div>

        <div className="grid grid-cols-4 gap-2.5">
          <div>
            <label className="mb-1 block text-[11px] font-semibold text-ink-primary">Pincode</label>
            <input
              value={pincode}
              onChange={(e) => setPincode(e.target.value)}
              className="h-9 w-full rounded-xl border border-ink-primary/15 px-3 text-xs"
            />
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-semibold text-ink-primary">Admission</label>
            <input
              type="date"
              value={admissionDate}
              onChange={(e) => setAdmissionDate(e.target.value)}
              className="h-9 w-full rounded-xl border border-ink-primary/15 px-3 text-xs"
            />
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-semibold text-ink-primary">Fee ₹</label>
            <input
              type="number"
              value={feeTotalInr}
              onChange={(e) => setFeeTotalInr(Number(e.target.value))}
              className="h-9 w-full rounded-xl border border-ink-primary/15 px-3 text-xs tabular-nums"
            />
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-semibold text-ink-primary">Paid ₹</label>
            <input
              type="number"
              value={feePaidInr}
              onChange={(e) => setFeePaidInr(Number(e.target.value))}
              className="h-9 w-full rounded-xl border border-ink-primary/15 px-3 text-xs tabular-nums"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <div>
            <label className="mb-1 block text-[11px] font-semibold text-ink-primary">
              Payment Mode
            </label>
            <select
              value={paymentMode}
              onChange={(e) => setPaymentMode(e.target.value)}
              className="h-9 w-full rounded-xl border border-ink-primary/15 px-3 text-xs"
            >
              <option value="UPI">UPI</option>
              <option value="Cash">Cash</option>
              <option value="Bank Transfer">Bank Transfer</option>
              <option value="Card">Card</option>
            </select>
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-semibold text-ink-primary">Status</label>
            <select
              value={status}
              onChange={(e) =>
                setStatus(
                  e.target.value as "pending" | "confirmed" | "active" | "completed"
                )
              }
              className="h-9 w-full rounded-xl border border-ink-primary/15 px-3 text-xs"
            >
              <option value="pending">pending</option>
              <option value="confirmed">confirmed</option>
              <option value="active">active</option>
              <option value="completed">completed</option>
            </select>
          </div>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="h-11 w-full rounded-full bg-brand-primary text-xs font-semibold text-brand-on-primary transition hover:bg-brand-hover disabled:opacity-60"
        >
          {saving ? "Saving..." : "Save Student Record"}
        </button>
      </form>
    </ModalShell>
  );
}
