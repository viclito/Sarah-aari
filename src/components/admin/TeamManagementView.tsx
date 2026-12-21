"use client";

import { useState } from "react";
import { CheckCircle2, Lock, Pencil, Plus, ShieldCheck, UserCheck, UserX } from "lucide-react";
import type { AdminPermission } from "@/db/schema";
import {
  ADMIN_ROLE_PRESETS,
  ALL_ADMIN_PERMISSIONS,
  PERMISSION_LABELS,
} from "@/lib/roles";
import { ModalShell } from "./AdminModals";

export interface TeamMemberRow {
  id: number;
  email: string;
  fullName: string;
  avatarUrl: string | null;
  role: "student" | "admin" | "super_admin";
  adminStatus: "none" | "pending" | "approved" | "rejected";
  adminRoleName: string | null;
  adminPermissions: string[];
  adminRequestNote: string | null;
}

type EditablePermission = Exclude<AdminPermission, "team">;

function sanitizePermissions(perms: string[]): EditablePermission[] {
  return perms.filter((p): p is EditablePermission =>
    (ALL_ADMIN_PERMISSIONS as string[]).includes(p)
  );
}

export function TeamManagementView({
  members,
  onChanged,
  onError,
}: {
  members: TeamMemberRow[];
  onChanged: (msg: string) => Promise<void>;
  onError: (err: string) => void;
}) {
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteName, setInviteName] = useState("");
  const [inviteRoleName, setInviteRoleName] = useState(ADMIN_ROLE_PRESETS[1].name);
  const [invitePerms, setInvitePerms] = useState<EditablePermission[]>(
    ADMIN_ROLE_PRESETS[1].permissions as EditablePermission[]
  );
  const [inviting, setInviting] = useState(false);

  const [approvingMember, setApprovingMember] = useState<TeamMemberRow | null>(null);
  const [modalRoleName, setModalRoleName] = useState(ADMIN_ROLE_PRESETS[0].name);
  const [modalPerms, setModalPerms] = useState<EditablePermission[]>(
    ADMIN_ROLE_PRESETS[0].permissions as EditablePermission[]
  );
  const [savingDecision, setSavingDecision] = useState(false);

  const superAdmins = members.filter((m) => m.role === "super_admin");
  const pendingRequests = members.filter((m) => m.adminStatus === "pending");
  const approvedAdmins = members.filter(
    (m) => m.role === "admin" && m.adminStatus === "approved"
  );

  function applyPreset(
    presetId: string,
    setName: (n: string) => void,
    setPerms: (p: EditablePermission[]) => void
  ) {
    const found = ADMIN_ROLE_PRESETS.find((p) => p.id === presetId);
    if (!found) return;
    setName(found.name);
    setPerms(found.permissions as EditablePermission[]);
  }

  function togglePerm(
    perm: EditablePermission,
    current: EditablePermission[],
    setPerms: (p: EditablePermission[]) => void
  ) {
    if (current.includes(perm)) {
      setPerms(current.filter((p) => p !== perm));
    } else {
      setPerms([...current, perm]);
    }
  }

  async function handleInvite(e: React.FormEvent) {
    e.preventDefault();
    if (invitePerms.length === 0) {
      onError("Select at least one permission for this admin.");
      return;
    }
    setInviting(true);
    try {
      const res = await fetch("/api/admin/team", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: inviteEmail,
          fullName: inviteName,
          adminRoleName: inviteRoleName,
          adminPermissions: invitePerms,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        onError(json.error || "Could not add admin");
        return;
      }
      setInviteEmail("");
      setInviteName("");
      await onChanged(`Added ${json.member.email} as ${inviteRoleName}.`);
    } finally {
      setInviting(false);
    }
  }

  function openRoleModal(member: TeamMemberRow) {
    const existingPerms = sanitizePermissions(member.adminPermissions);
    setApprovingMember(member);
    setModalRoleName(member.adminRoleName || ADMIN_ROLE_PRESETS[1].name);
    setModalPerms(
      existingPerms.length > 0
        ? existingPerms
        : (ADMIN_ROLE_PRESETS[1].permissions as EditablePermission[])
    );
  }

  async function handleApproveOrUpdate(e: React.FormEvent) {
    e.preventDefault();
    if (!approvingMember) return;
    if (modalPerms.length === 0) {
      onError("Select at least one permission before approving.");
      return;
    }
    setSavingDecision(true);
    try {
      const res = await fetch(`/api/admin/team/${approvingMember.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "approve",
          adminRoleName: modalRoleName,
          adminPermissions: modalPerms,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        onError(json.error || "Could not save admin role");
        return;
      }
      setApprovingMember(null);
      await onChanged(`Approved ${approvingMember.email} as ${modalRoleName}.`);
    } finally {
      setSavingDecision(false);
    }
  }

  async function handleRejectOrRevoke(
    member: TeamMemberRow,
    action: "reject" | "revoke"
  ) {
    const label = action === "reject" ? "reject this request" : "revoke admin access";
    if (!window.confirm(`Are you sure you want to ${label} for ${member.email}?`)) return;
    const res = await fetch(`/api/admin/team/${member.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action }),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      onError(json.error || "Action failed");
      return;
    }
    await onChanged(
      action === "reject"
        ? `Declined admin request from ${member.email}.`
        : `Revoked admin access for ${member.email}.`
    );
  }

  return (
    <div className="space-y-3 sm:space-y-6">
      {/* Super Admin Badge Card */}
      <div className="rounded-none bg-brand-deep px-4 py-5 text-white sm:rounded-2xl sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="flex items-center gap-1.5 text-xs font-bold text-brand-on-dark uppercase">
              <Lock className="h-3.5 w-3.5" />
              Single Super Admin Policy
            </p>
            <h2 className="font-display mt-1 text-3xl font-bold uppercase">
              Studio Owner &amp; Admin Approvals
            </h2>
            <p className="mt-1 text-xs text-brand-on-dark">
              Only one Super Admin exists. Every other admin must be approved and assigned specific
              permissions here.
            </p>
          </div>
          {superAdmins[0] && (
            <div className="rounded-xl bg-white/10 px-4 py-3 text-xs">
              <p className="font-bold">{superAdmins[0].fullName}</p>
              <p className="text-brand-on-dark">{superAdmins[0].email}</p>
            </div>
          )}
        </div>
      </div>

      <div className="grid gap-3 sm:gap-6 lg:grid-cols-12">
        {/* Left: Add / Invite Admin Directly */}
        <form
          onSubmit={handleInvite}
          className="space-y-4 self-start rounded-none border-y border-ink-primary/10 bg-white px-3.5 py-5 sm:rounded-2xl sm:border sm:p-6 lg:col-span-5"
        >
          <div>
            <h3 className="font-display text-2xl font-bold text-ink-primary uppercase">
              Add &amp; Assign New Admin
            </h3>
            <p className="mt-1 text-xs text-ink-muted">
              Pre-approve a Google email with a specific role before they sign in.
            </p>
          </div>

          <input
            required
            type="email"
            value={inviteEmail}
            onChange={(e) => setInviteEmail(e.target.value)}
            placeholder="Google Email *"
            className="h-10 w-full rounded-xl border border-ink-primary/15 px-3 text-xs outline-none focus:border-brand-primary"
          />
          <input
            value={inviteName}
            onChange={(e) => setInviteName(e.target.value)}
            placeholder="Staff Name (optional)"
            className="h-10 w-full rounded-xl border border-ink-primary/15 px-3 text-xs outline-none focus:border-brand-primary"
          />

          <div>
            <label className="mb-1 block text-xs font-semibold text-ink-primary">
              Role Preset
            </label>
            <select
              onChange={(e) => applyPreset(e.target.value, setInviteRoleName, setInvitePerms)}
              defaultValue={ADMIN_ROLE_PRESETS[1].id}
              className="h-10 w-full rounded-xl border border-ink-primary/15 px-3 text-xs"
            >
              {ADMIN_ROLE_PRESETS.map((preset) => (
                <option key={preset.id} value={preset.id}>
                  {preset.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-ink-primary">
              Role Title
            </label>
            <input
              required
              value={inviteRoleName}
              onChange={(e) => setInviteRoleName(e.target.value)}
              className="h-10 w-full rounded-xl border border-ink-primary/15 px-3 text-xs"
            />
          </div>

          <div className="space-y-2 rounded-xl bg-brand-canvas p-3.5">
            <p className="text-[11px] font-bold text-ink-primary uppercase">
              Assigned Permissions
            </p>
            {(ALL_ADMIN_PERMISSIONS as EditablePermission[]).map((perm) => (
              <label
                key={perm}
                className="flex items-center gap-2 text-xs font-medium text-ink-primary"
              >
                <input
                  type="checkbox"
                  checked={invitePerms.includes(perm)}
                  onChange={() => togglePerm(perm, invitePerms, setInvitePerms)}
                />
                {PERMISSION_LABELS[perm]}
              </label>
            ))}
          </div>

          <button
            type="submit"
            disabled={inviting}
            className="inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-full bg-brand-primary text-xs font-semibold text-brand-on-primary transition hover:bg-brand-hover disabled:opacity-60"
          >
            <Plus className="h-4 w-4" />
            {inviting ? "Adding Admin..." : "Approve & Assign Role"}
          </button>
        </form>

        {/* Right: Pending Requests + Approved Admins */}
        <div className="space-y-3 sm:space-y-6 lg:col-span-7">
          {/* Pending Requests */}
          <div className="rounded-none border-y border-ink-primary/10 bg-white px-3.5 py-5 sm:rounded-2xl sm:border sm:p-6">
            <div className="flex items-center justify-between border-b border-ink-primary/10 pb-3">
              <h3 className="font-display text-2xl font-bold text-ink-primary uppercase">
                Pending Admin Requests ({pendingRequests.length})
              </h3>
            </div>

            {pendingRequests.length === 0 ? (
              <p className="py-6 text-center text-xs text-ink-muted">
                No pending admin requests right now.
              </p>
            ) : (
              <div className="mt-4 space-y-3">
                {pendingRequests.map((req) => (
                  <div
                    key={req.id}
                    className="flex flex-col justify-between gap-3 rounded-xl bg-brand-canvas p-4 sm:flex-row sm:items-center"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-ink-primary">{req.fullName}</p>
                      <p className="text-xs text-brand-text">{req.email}</p>
                      {req.adminRequestNote && (
                        <p className="mt-1 text-xs text-ink-muted">
                          &ldquo;{req.adminRequestNote}&rdquo;
                        </p>
                      )}
                    </div>
                    <div className="flex shrink-0 gap-2">
                      <button
                        type="button"
                        onClick={() => openRoleModal(req)}
                        className="inline-flex h-9 items-center gap-1.5 rounded-full bg-brand-primary px-4 text-xs font-semibold text-brand-on-primary transition hover:bg-brand-hover"
                      >
                        <UserCheck className="h-3.5 w-3.5" />
                        Approve &amp; Assign
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleRejectOrRevoke(req, "reject")}
                        className="inline-flex h-9 items-center gap-1 rounded-full border border-red-200 bg-white px-3.5 text-xs font-semibold text-red-700 hover:bg-red-50"
                      >
                        <UserX className="h-3.5 w-3.5" />
                        Reject
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Approved Admins */}
          <div className="rounded-none border-y border-ink-primary/10 bg-white px-3.5 py-5 sm:rounded-2xl sm:border sm:p-6">
            <div className="flex items-center justify-between border-b border-ink-primary/10 pb-3">
              <h3 className="font-display text-2xl font-bold text-ink-primary uppercase">
                Approved Admins ({approvedAdmins.length})
              </h3>
            </div>

            {approvedAdmins.length === 0 ? (
              <p className="py-6 text-center text-xs text-ink-muted">
                No additional admins assigned yet.
              </p>
            ) : (
              <div className="mt-4 space-y-3">
                {approvedAdmins.map((adm) => (
                  <div
                    key={adm.id}
                    className="flex flex-col justify-between gap-3 rounded-xl border border-ink-primary/10 bg-brand-canvas p-4 sm:flex-row sm:items-center"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-sm font-bold text-ink-primary">{adm.fullName}</p>
                        <span className="inline-flex items-center gap-1 rounded-full bg-brand-wash px-2.5 py-0.5 text-[10px] font-bold text-brand-text uppercase">
                          <ShieldCheck className="h-3 w-3" />
                          {adm.adminRoleName || "Admin"}
                        </span>
                      </div>
                      <p className="text-xs text-ink-muted">{adm.email}</p>
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {sanitizePermissions(adm.adminPermissions).map((p) => (
                          <span
                            key={p}
                            className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-0.5 text-[10px] font-semibold text-ink-primary"
                          >
                            <CheckCircle2 className="h-2.5 w-2.5 text-brand-text" />
                            {PERMISSION_LABELS[p]}
                          </span>
                        ))}
                      </div>
                    </div>
                    <div className="flex shrink-0 gap-2">
                      <button
                        type="button"
                        onClick={() => openRoleModal(adm)}
                        className="inline-flex h-9 items-center gap-1 rounded-full border border-ink-primary/15 bg-white px-3.5 text-xs font-semibold text-ink-primary hover:bg-brand-wash"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                        Edit Role
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleRejectOrRevoke(adm, "revoke")}
                        className="inline-flex h-9 items-center gap-1 rounded-full border border-red-200 bg-white px-3.5 text-xs font-semibold text-red-700 hover:bg-red-50"
                      >
                        Revoke
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Approve / Edit Role Modal */}
      {approvingMember && (
        <ModalShell
          subtitle={approvingMember.email}
          title={
            approvingMember.adminStatus === "pending"
              ? "Approve & Assign Role"
              : "Edit Admin Role"
          }
          onClose={() => setApprovingMember(null)}
        >
          <form onSubmit={handleApproveOrUpdate} className="space-y-4 p-6">
            <div>
              <label className="mb-1 block text-xs font-semibold text-ink-primary">
                Role Preset
              </label>
              <select
                onChange={(e) => applyPreset(e.target.value, setModalRoleName, setModalPerms)}
                className="h-10 w-full rounded-xl border border-ink-primary/15 px-3 text-xs"
              >
                <option value="">Choose preset (optional)</option>
                {ADMIN_ROLE_PRESETS.map((preset) => (
                  <option key={preset.id} value={preset.id}>
                    {preset.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-ink-primary">
                Role Title
              </label>
              <input
                required
                value={modalRoleName}
                onChange={(e) => setModalRoleName(e.target.value)}
                className="h-10 w-full rounded-xl border border-ink-primary/15 px-3 text-xs"
              />
            </div>

            <div className="space-y-2 rounded-xl bg-brand-canvas p-3.5">
              <p className="text-[11px] font-bold text-ink-primary uppercase">
                Permissions
              </p>
              {(ALL_ADMIN_PERMISSIONS as EditablePermission[]).map((perm) => (
                <label
                  key={perm}
                  className="flex items-center gap-2 text-xs font-medium text-ink-primary"
                >
                  <input
                    type="checkbox"
                    checked={modalPerms.includes(perm)}
                    onChange={() => togglePerm(perm, modalPerms, setModalPerms)}
                  />
                  {PERMISSION_LABELS[perm]}
                </label>
              ))}
            </div>

            <div className="flex gap-2">
              <button
                type="submit"
                disabled={savingDecision}
                className="h-10 flex-1 rounded-full bg-brand-primary text-xs font-semibold text-brand-on-primary transition hover:bg-brand-hover"
              >
                {savingDecision ? "Saving..." : "Confirm & Save Role"}
              </button>
              <button
                type="button"
                onClick={() => setApprovingMember(null)}
                className="h-10 rounded-full border border-ink-primary/15 px-5 text-xs font-semibold"
              >
                Cancel
              </button>
            </div>
          </form>
        </ModalShell>
      )}
    </div>
  );
}
