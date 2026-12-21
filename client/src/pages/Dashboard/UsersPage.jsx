import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useApp } from "../../context/AppContext";
import { useAxiosPublic } from "../../hooks/useAxiosPublic";
import { useAxiosSecure } from "../../hooks/useAxiosSecure";

function toLocalDateTimeInput(dateVal) {
  if (!dateVal) return "";
  const d = new Date(dateVal);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
}

function addDaysToLocalInput(days) {
  const num = Number(days);
  if (!Number.isFinite(num) || num <= 0) return "";
  return toLocalDateTimeInput(new Date(Date.now() + num * 24 * 60 * 60 * 1000));
}

function applyPlanToFields(planId, plans) {
  if (!planId || planId === "free") {
    return {
      planId: "free",
      hasPass: false,
      plan: "Free",
      durationDays: "",
      planExpiresAt: "",
    };
  }
  const found = plans.find((p) => String(p.id) === String(planId));
  if (!found) {
    return {
      planId,
      hasPass: true,
      plan: "",
      durationDays: "30",
      planExpiresAt: addDaysToLocalInput(30),
    };
  }
  const days = Number(found.durationDays) || 30;
  return {
    planId: String(found.id),
    hasPass: true,
    plan: found.name,
    durationDays: String(days),
    planExpiresAt: addDaysToLocalInput(days),
  };
}

function getUserStatus(u, nowMs) {
  if (u.isSuspended) return "suspended";
  if (u.hasPass) {
    if (u.planExpiresAt && new Date(u.planExpiresAt).getTime() <= nowMs) return "expired";
    return "active";
  }
  if (u.planExpiresAt && new Date(u.planExpiresAt).getTime() <= nowMs) return "expired";
  return "free";
}

function PlanFieldsSection({ plans, state, setState, showToggle = true }) {
  const handlePlanPick = (planId) => {
    const filled = applyPlanToFields(planId, plans);
    setState((prev) => ({ ...prev, ...filled }));
  };

  const handleDurationChange = (val) => {
    setState((prev) => ({
      ...prev,
      durationDays: val,
      hasPass: Number(val) > 0 ? true : prev.hasPass,
      planExpiresAt:
        Number(val) > 0 ? addDaysToLocalInput(Number(val)) : prev.planExpiresAt,
    }));
  };

  return (
    <div className="rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#0b0f17] p-3.5 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-semibold text-slate-700 dark:text-slate-200">
          Subscription Plan (Auto-fills Editable Fields)
        </span>
        {showToggle && (
          <label className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-600 dark:text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={Boolean(state.hasPass)}
              onChange={(e) =>
                setState((prev) => ({
                  ...prev,
                  hasPass: e.target.checked,
                  ...(!e.target.checked
                    ? { planId: "free", plan: "Free", durationDays: "", planExpiresAt: "" }
                    : {}),
                }))
              }
              className="accent-[#16c75a]"
            />
            Active Pass
          </label>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        <div>
          <label className="block text-[11px] text-slate-500 mb-1">Select Plan Template</label>
          <select
            value={state.planId || "free"}
            onChange={(e) => handlePlanPick(e.target.value)}
            className="w-full rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#161b26] px-2.5 py-2 text-slate-900 dark:text-white focus:border-[#16c75a] focus:outline-none"
          >
            <option value="free">Free / No Active Plan</option>
            {plans.map((p) => (
              <option key={p.id} value={String(p.id)}>
                {p.name} ({p.durationDays || 30}d · ${Number(p.price).toFixed(2)})
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-[11px] text-slate-500 mb-1">Plan Name (editable)</label>
          <input
            value={state.plan}
            onChange={(e) => setState((prev) => ({ ...prev, plan: e.target.value }))}
            placeholder="e.g. 1 Month Pass"
            className="w-full rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#161b26] px-2.5 py-2 text-slate-900 dark:text-white focus:border-[#16c75a] focus:outline-none"
          />
        </div>

        <div>
          <label className="block text-[11px] text-slate-500 mb-1">
            Duration Days (editable)
          </label>
          <input
            type="number"
            min={0}
            value={state.durationDays}
            onChange={(e) => handleDurationChange(e.target.value)}
            placeholder="e.g. 30"
            className="w-full rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#161b26] px-2.5 py-2 text-slate-900 dark:text-white focus:border-[#16c75a] focus:outline-none"
          />
        </div>

        <div>
          <label className="block text-[11px] text-slate-500 mb-1">
            Expires At (editable)
          </label>
          <input
            type="datetime-local"
            value={state.planExpiresAt}
            onChange={(e) =>
              setState((prev) => ({
                ...prev,
                planExpiresAt: e.target.value,
                hasPass: e.target.value ? true : prev.hasPass,
              }))
            }
            className="w-full rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#161b26] px-2.5 py-2 text-slate-900 dark:text-white focus:border-[#16c75a] focus:outline-none"
          />
        </div>
      </div>
    </div>
  );
}

const UsersPage = () => {
  const { user: currentUser } = useApp();
  const axiosPublic = useAxiosPublic();
  const axiosSecure = useAxiosSecure();
  const queryClient = useQueryClient();

  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 30000);
    return () => clearInterval(id);
  }, []);
  const [feedback, setFeedback] = useState({ type: "", text: "" });
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  // Quick Grant Form state (auto-filled when plan selected)
  const [grantForm, setGrantForm] = useState({
    email: "",
    planId: "free",
    hasPass: true,
    plan: "",
    durationDays: "",
    planExpiresAt: "",
  });

  // Modals state
  const [createOpen, setCreateOpen] = useState(false);
  const [createForm, setCreateForm] = useState({
    name: "",
    email: "",
    password: "",
    role: "user",
    isSuspended: false,
    notes: "",
    planId: "free",
    hasPass: false,
    plan: "Free",
    durationDays: "",
    planExpiresAt: "",
  });

  const [viewingUser, setViewingUser] = useState(null);
  const [editingUser, setEditingUser] = useState(null);
  const [editForm, setEditForm] = useState(null);

  const showToast = (type, text) => {
    setFeedback({ type, text });
    setTimeout(() => setFeedback({ type: "", text: "" }), 3000);
  };

  const { data: users = [], isLoading } = useQuery({
    queryKey: ["admin-users"],
    queryFn: async () => (await axiosSecure.get("/admin/users")).data?.users || [],
  });

  const { data: settings } = useQuery({
    queryKey: ["site-settings"],
    queryFn: async () => (await axiosPublic.get("/site-settings")).data,
  });

  const plans = settings?.pricingPlans || [];

  const createUserMutation = useMutation({
    mutationFn: (payload) => axiosSecure.post("/admin/users", payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-users"] });
      setCreateOpen(false);
      setCreateForm({
        name: "",
        email: "",
        password: "",
        role: "user",
        isSuspended: false,
        notes: "",
        planId: "free",
        hasPass: false,
        plan: "Free",
        durationDays: "",
        planExpiresAt: "",
      });
      showToast("success", "User account created!");
    },
    onError: (err) => {
      showToast("error", err?.response?.data?.error || "Failed to create user.");
    },
  });

  const updateUserMutation = useMutation({
    mutationFn: ({ id, updates }) => axiosSecure.patch(`/admin/users/${id}`, updates),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-users"] });
      setEditingUser(null);
      setEditForm(null);
      showToast("success", "User updated.");
    },
    onError: (err) => {
      showToast("error", err?.response?.data?.error || "Failed to update user.");
    },
  });

  const deleteUserMutation = useMutation({
    mutationFn: (id) => axiosSecure.delete(`/admin/users/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-users"] });
      showToast("success", "User deleted.");
    },
    onError: (err) => {
      showToast("error", err?.response?.data?.error || "Failed to delete user.");
    },
  });

  const grantByEmailMutation = useMutation({
    mutationFn: (payload) => axiosSecure.post("/admin/users/grant-subscription", payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-users"] });
      setGrantForm({
        email: "",
        planId: "free",
        hasPass: true,
        plan: "",
        durationDays: "",
        planExpiresAt: "",
      });
      showToast("success", "Subscription granted successfully!");
    },
    onError: (err) => {
      showToast("error", err?.response?.data?.error || "Failed to grant subscription.");
    },
  });

  const stats = useMemo(() => {
    let active = 0;
    let suspended = 0;
    let admins = 0;
    for (const u of users) {
      if (getUserStatus(u, now) === "active") active += 1;
      if (u.isSuspended) suspended += 1;
      if (u.role === "admin") admins += 1;
    }
    return { total: users.length, active, suspended, admins };
  }, [users, now]);

  const filteredUsers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return users.filter((u) => {
      const status = getUserStatus(u, now);
      if (statusFilter === "active" && status !== "active") return false;
      if (statusFilter === "expired" && status !== "expired") return false;
      if (statusFilter === "suspended" && !u.isSuspended) return false;
      if (statusFilter === "admins" && u.role !== "admin") return false;
      if (!q) return true;
      return [u.name, u.email, u.plan, u.role]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(q));
    });
  }, [users, search, statusFilter, now]);

  const openEditModal = (u) => {
    const matchedPlan = plans.find((p) => p.name === u.plan);
    setEditingUser(u);
    setEditForm({
      name: u.name || "",
      email: u.email || "",
      password: "",
      role: u.role || "user",
      isSuspended: Boolean(u.isSuspended),
      notes: u.notes || "",
      planId: matchedPlan ? String(matchedPlan.id) : "free",
      hasPass: Boolean(u.hasPass),
      plan: u.plan || "Free",
      durationDays: matchedPlan ? String(matchedPlan.durationDays || 30) : "",
      planExpiresAt: toLocalDateTimeInput(u.planExpiresAt),
    });
  };

  const handleGrantSubmit = (e) => {
    e.preventDefault();
    grantByEmailMutation.mutate({
      email: grantForm.email,
      plan: grantForm.plan || "1 Month Pass",
      durationDays: Number(grantForm.durationDays) || 30,
      planExpiresAt: grantForm.planExpiresAt
        ? new Date(grantForm.planExpiresAt).toISOString()
        : undefined,
    });
  };

  const handleCreateSubmit = (e) => {
    e.preventDefault();
    createUserMutation.mutate({
      name: createForm.name,
      email: createForm.email,
      password: createForm.password,
      role: createForm.role,
      isSuspended: createForm.isSuspended,
      notes: createForm.notes,
      hasPass: createForm.hasPass,
      plan: createForm.plan,
      durationDays: Number(createForm.durationDays) || undefined,
      planExpiresAt: createForm.planExpiresAt
        ? new Date(createForm.planExpiresAt).toISOString()
        : undefined,
    });
  };

  const handleEditSubmit = (e) => {
    e.preventDefault();
    if (!editingUser || !editForm) return;
    updateUserMutation.mutate({
      id: editingUser._id,
      updates: {
        name: editForm.name,
        email: editForm.email,
        ...(editForm.password ? { password: editForm.password } : {}),
        role: editForm.role,
        isSuspended: editForm.isSuspended,
        notes: editForm.notes,
        hasPass: editForm.hasPass,
        plan: editForm.hasPass ? editForm.plan || "Custom Pass" : "Free",
        durationDays: editForm.durationDays ? Number(editForm.durationDays) : undefined,
        planExpiresAt: editForm.hasPass
          ? editForm.planExpiresAt
            ? new Date(editForm.planExpiresAt).toISOString()
            : ""
          : null,
      },
    });
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">Manage Users</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Create, view, edit, suspend, or delete accounts and customize plan durations freely.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setCreateOpen(true)}
          className="rounded-full bg-[#16c75a] hover:bg-[#19d863] px-5 py-2.5 text-xs font-bold text-slate-950 cursor-pointer"
        >
          + Create User
        </button>
      </div>

      {/* Stats Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          { label: "Total Users", value: stats.total, cls: "text-slate-900 dark:text-white" },
          { label: "Active Passes", value: stats.active, cls: "text-[#16c75a]" },
          { label: "Suspended", value: stats.suspended, cls: "text-red-400" },
          { label: "Admins", value: stats.admins, cls: "text-blue-400" },
        ].map((card) => (
          <div
            key={card.label}
            className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#11151e] px-4 py-3"
          >
            <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              {card.label}
            </div>
            <div className={`text-xl font-extrabold ${card.cls}`}>{card.value}</div>
          </div>
        ))}
      </div>

      {feedback.text && (
        <div
          className={`rounded-xl border px-4 py-2.5 text-xs ${
            feedback.type === "error"
              ? "border-red-500/30 bg-red-500/10 text-red-400"
              : "border-emerald-500/30 bg-emerald-500/10 text-emerald-400"
          }`}
        >
          {feedback.text}
        </div>
      )}

      {/* Manual Subscription Grant by Email (with Auto-Filled Editable Fields) */}
      <form
        onSubmit={handleGrantSubmit}
        className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#11151e] p-5 space-y-4 text-xs"
      >
        <h2 className="text-sm font-bold text-slate-900 dark:text-white">
          Quick Grant / Customize Subscription
        </h2>
        <div>
          <label className="block text-[11px] text-slate-500 mb-1">User Email *</label>
          <input
            type="email"
            required
            value={grantForm.email}
            onChange={(e) => setGrantForm((prev) => ({ ...prev, email: e.target.value }))}
            placeholder="user@example.com"
            className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#161b26] px-3.5 py-2.5 text-slate-900 dark:text-white focus:border-[#16c75a] focus:outline-none"
          />
        </div>
        <PlanFieldsSection
          plans={plans}
          state={grantForm}
          setState={setGrantForm}
          showToggle={false}
        />
        <div className="flex justify-end">
          <button
            type="submit"
            disabled={grantByEmailMutation.isPending}
            className="rounded-full bg-[#16c75a] hover:bg-[#19d863] disabled:opacity-60 px-6 py-2.5 text-xs font-bold text-slate-950 cursor-pointer"
          >
            {grantByEmailMutation.isPending ? "Granting..." : "Give Subscription"}
          </button>
        </div>
      </form>

      {/* Search & Status Filters */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {[
            { id: "all", label: "All" },
            { id: "active", label: "Active Pass" },
            { id: "expired", label: "Expired" },
            { id: "suspended", label: "Suspended" },
            { id: "admins", label: "Admins" },
          ].map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setStatusFilter(f.id)}
              className={`rounded-full px-3.5 py-1.5 text-[11px] font-semibold cursor-pointer ${
                statusFilter === f.id
                  ? "bg-[#16c75a] text-slate-950 font-bold"
                  : "border border-slate-200 dark:border-white/10 bg-white dark:bg-[#11151e] text-slate-600 dark:text-slate-300 hover:border-[#16c75a]/60"
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search name, email, or plan..."
          className="sm:w-64 rounded-full border border-slate-200 dark:border-white/10 bg-white dark:bg-[#11151e] px-4 py-1.5 text-xs text-slate-900 dark:text-white focus:border-[#16c75a] focus:outline-none"
        />
      </div>

      {/* Users List */}
      <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#11151e] overflow-hidden">
        <div className="border-b border-slate-200 dark:border-white/10 px-5 py-3.5 text-sm font-bold text-slate-900 dark:text-white">
          Registered Users ({filteredUsers.length})
        </div>

        {isLoading ? (
          <div className="p-6 text-xs text-slate-400">Loading users...</div>
        ) : filteredUsers.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-400">
            No users match your current filter.
          </div>
        ) : (
          <div className="divide-y divide-slate-200 dark:divide-white/[0.06]">
            {filteredUsers.map((u) => {
              const status = getUserStatus(u, now);
              const isSelf = String(u._id) === String(currentUser?.id || "");
              return (
                <div
                  key={u._id}
                  className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 px-5 py-3.5 text-xs"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-slate-900 dark:text-white truncate">
                        {u.name}
                      </span>
                      <span className="text-slate-400 font-normal truncate">({u.email})</span>
                      {u.role === "admin" && (
                        <span className="rounded-full bg-blue-500/15 px-2 py-0.5 text-[10px] font-bold text-blue-400">
                          Admin
                        </span>
                      )}
                      {status === "suspended" ? (
                        <span className="rounded-full bg-red-500/15 px-2 py-0.5 text-[10px] font-bold text-red-400">
                          Suspended
                        </span>
                      ) : status === "active" ? (
                        <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-[#16c75a]">
                          Active
                        </span>
                      ) : status === "expired" ? (
                        <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold text-amber-400">
                          Expired
                        </span>
                      ) : null}
                    </div>
                    <div className="text-[11px] text-slate-400">
                      Plan: {u.hasPass ? u.plan : "No active plan"}
                      {u.planExpiresAt
                        ? ` · Expires: ${new Date(u.planExpiresAt).toLocaleString()}`
                        : ""}
                    </div>
                    {u.lastSelectedPlan?.planName && (
                      <div className="text-[11px] text-emerald-500/90">
                        Last Clicked: {u.lastSelectedPlan.planName}
                        {u.lastSelectedPlan.offerId
                          ? ` (Offer ${u.lastSelectedPlan.offerId})`
                          : ""}
                        {` · a=${u.lastSelectedPlan.a || "-"} · sub3=${u.lastSelectedPlan.aff_sub3 || "-"}`}
                      </div>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => setViewingUser(u)}
                      className="rounded-full border border-slate-200 dark:border-white/15 px-3 py-1 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:border-[#16c75a] cursor-pointer"
                    >
                      View
                    </button>
                    <button
                      type="button"
                      onClick={() => openEditModal(u)}
                      className="rounded-full bg-[#16c75a]/15 px-3 py-1 text-[11px] font-bold text-[#16c75a] hover:bg-[#16c75a]/25 cursor-pointer"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      disabled={isSelf || updateUserMutation.isPending}
                      onClick={() =>
                        updateUserMutation.mutate({
                          id: u._id,
                          updates: { isSuspended: !u.isSuspended },
                        })
                      }
                      className={`rounded-full px-3 py-1 text-[11px] font-semibold cursor-pointer disabled:opacity-40 ${
                        u.isSuspended
                          ? "border border-emerald-500/40 text-[#16c75a] hover:bg-emerald-500/10"
                          : "border border-amber-500/40 text-amber-400 hover:bg-amber-500/10"
                      }`}
                    >
                      {u.isSuspended ? "Unsuspend" : "Suspend"}
                    </button>
                    <button
                      type="button"
                      disabled={isSelf || deleteUserMutation.isPending}
                      onClick={() => {
                        if (window.confirm(`Delete user "${u.email}" permanently?`)) {
                          deleteUserMutation.mutate(u._id);
                        }
                      }}
                      className="rounded-full border border-red-500/30 px-3 py-1 text-[11px] font-semibold text-red-400 hover:bg-red-500/10 cursor-pointer disabled:opacity-40"
                    >
                      Delete
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* CREATE USER MODAL */}
      {createOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm px-4 py-6 overflow-y-auto"
          onClick={() => setCreateOpen(false)}
        >
          <form
            onSubmit={handleCreateSubmit}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xl rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#11151e] p-6 space-y-4 text-xs shadow-2xl my-auto"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900 dark:text-white">Create User</h2>
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="text-slate-400 hover:text-white cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-slate-500 mb-1">Full Name</label>
                <input
                  value={createForm.name}
                  onChange={(e) => setCreateForm((p) => ({ ...p, name: e.target.value }))}
                  placeholder="John Doe"
                  className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#161b26] px-3 py-2 text-slate-900 dark:text-white focus:border-[#16c75a] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-slate-500 mb-1">Email *</label>
                <input
                  type="email"
                  required
                  value={createForm.email}
                  onChange={(e) => setCreateForm((p) => ({ ...p, email: e.target.value }))}
                  placeholder="user@example.com"
                  className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#161b26] px-3 py-2 text-slate-900 dark:text-white focus:border-[#16c75a] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-slate-500 mb-1">Password * (min 6 chars)</label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={createForm.password}
                  onChange={(e) => setCreateForm((p) => ({ ...p, password: e.target.value }))}
                  placeholder="••••••"
                  className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#161b26] px-3 py-2 text-slate-900 dark:text-white focus:border-[#16c75a] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-slate-500 mb-1">Role</label>
                <select
                  value={createForm.role}
                  onChange={(e) => setCreateForm((p) => ({ ...p, role: e.target.value }))}
                  className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#161b26] px-3 py-2 text-slate-900 dark:text-white focus:border-[#16c75a] focus:outline-none"
                >
                  <option value="user">User</option>
                  <option value="admin">Admin</option>
                </select>
              </div>
            </div>

            <PlanFieldsSection plans={plans} state={createForm} setState={setCreateForm} />

            <div className="space-y-2">
              <label className="block text-slate-500">Admin Notes (optional)</label>
              <input
                value={createForm.notes}
                onChange={(e) => setCreateForm((p) => ({ ...p, notes: e.target.value }))}
                placeholder="e.g. Manual payment via PayPal"
                className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#161b26] px-3 py-2 text-slate-900 dark:text-white focus:border-[#16c75a] focus:outline-none"
              />
            </div>

            <label className="flex items-center gap-2 text-slate-700 dark:text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={createForm.isSuspended}
                onChange={(e) => setCreateForm((p) => ({ ...p, isSuspended: e.target.checked }))}
                className="accent-red-500"
              />
              Create as suspended
            </label>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="rounded-full border border-slate-200 dark:border-white/15 px-4 py-2 text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={createUserMutation.isPending}
                className="rounded-full bg-[#16c75a] hover:bg-[#19d863] px-5 py-2 text-xs font-bold text-slate-950 cursor-pointer"
              >
                {createUserMutation.isPending ? "Creating..." : "Create User"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* VIEW USER MODAL */}
      {viewingUser && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm px-4"
          onClick={() => setViewingUser(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#11151e] p-6 space-y-4 text-xs shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900 dark:text-white">User Details</h2>
              <button
                type="button"
                onClick={() => setViewingUser(null)}
                className="text-slate-400 hover:text-white cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="divide-y divide-slate-200 dark:divide-white/[0.06]">
              {[
                ["Name", viewingUser.name],
                ["Email", viewingUser.email],
                ["Role", viewingUser.role || "user"],
                ["Account Status", viewingUser.isSuspended ? "Suspended" : "Active"],
                [
                  "Subscription",
                  viewingUser.hasPass ? viewingUser.plan || "Active Pass" : "No active plan",
                ],
                [
                  "Expires At",
                  viewingUser.planExpiresAt
                    ? new Date(viewingUser.planExpiresAt).toLocaleString()
                    : "—",
                ],
                [
                  "Joined",
                  viewingUser.createdAt
                    ? new Date(viewingUser.createdAt).toLocaleString()
                    : "—",
                ],
                ["Admin Notes", viewingUser.notes || "—"],
                [
                  "Last Clicked Plan",
                  viewingUser.lastSelectedPlan?.planName
                    ? `${viewingUser.lastSelectedPlan.planName} (a=${viewingUser.lastSelectedPlan.a || "-"}, sub3=${viewingUser.lastSelectedPlan.aff_sub3 || "-"})`
                    : "—",
                ],
              ].map(([label, val]) => (
                <div key={label} className="flex items-start justify-between gap-4 py-2.5">
                  <span className="text-slate-500 shrink-0">{label}</span>
                  <span className="text-right font-medium text-slate-900 dark:text-white break-all capitalize">
                    {val}
                  </span>
                </div>
              ))}
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => {
                  const target = viewingUser;
                  setViewingUser(null);
                  openEditModal(target);
                }}
                className="rounded-full bg-[#16c75a] px-4 py-2 text-xs font-bold text-slate-950 cursor-pointer"
              >
                Edit User
              </button>
              <button
                type="button"
                onClick={() => setViewingUser(null)}
                className="rounded-full border border-slate-200 dark:border-white/15 px-4 py-2 text-xs font-semibold cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* EDIT USER MODAL */}
      {editingUser && editForm && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm px-4 py-6 overflow-y-auto"
          onClick={() => {
            setEditingUser(null);
            setEditForm(null);
          }}
        >
          <form
            onSubmit={handleEditSubmit}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xl rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#11151e] p-6 space-y-4 text-xs shadow-2xl my-auto"
          >
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-white">Edit User</h2>
                <p className="text-[11px] text-slate-400">{editingUser.email}</p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setEditingUser(null);
                  setEditForm(null);
                }}
                className="text-slate-400 hover:text-white cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-slate-500 mb-1">Full Name</label>
                <input
                  value={editForm.name}
                  onChange={(e) => setEditForm((p) => ({ ...p, name: e.target.value }))}
                  className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#161b26] px-3 py-2 text-slate-900 dark:text-white focus:border-[#16c75a] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-slate-500 mb-1">Email</label>
                <input
                  type="email"
                  required
                  value={editForm.email}
                  onChange={(e) => setEditForm((p) => ({ ...p, email: e.target.value }))}
                  className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#161b26] px-3 py-2 text-slate-900 dark:text-white focus:border-[#16c75a] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-slate-500 mb-1">
                  New Password (leave blank to keep)
                </label>
                <input
                  type="password"
                  minLength={6}
                  value={editForm.password}
                  onChange={(e) => setEditForm((p) => ({ ...p, password: e.target.value }))}
                  placeholder="Optional"
                  className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#161b26] px-3 py-2 text-slate-900 dark:text-white focus:border-[#16c75a] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-slate-500 mb-1">Role</label>
                <select
                  value={editForm.role}
                  disabled={String(editingUser._id) === String(currentUser?.id || "")}
                  onChange={(e) => setEditForm((p) => ({ ...p, role: e.target.value }))}
                  className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#161b26] px-3 py-2 text-slate-900 dark:text-white focus:border-[#16c75a] focus:outline-none disabled:opacity-50"
                >
                  <option value="user">User</option>
                  <option value="admin">Admin</option>
                </select>
              </div>
            </div>

            <PlanFieldsSection plans={plans} state={editForm} setState={setEditForm} />

            <div className="space-y-2">
              <label className="block text-slate-500">Admin Notes</label>
              <input
                value={editForm.notes}
                onChange={(e) => setEditForm((p) => ({ ...p, notes: e.target.value }))}
                placeholder="Internal note..."
                className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#161b26] px-3 py-2 text-slate-900 dark:text-white focus:border-[#16c75a] focus:outline-none"
              />
            </div>

            <label className="flex items-center gap-2 text-slate-700 dark:text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                disabled={String(editingUser._id) === String(currentUser?.id || "")}
                checked={editForm.isSuspended}
                onChange={(e) => setEditForm((p) => ({ ...p, isSuspended: e.target.checked }))}
                className="accent-red-500"
              />
              Suspend account (blocks login &amp; revokes active sessions)
            </label>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => {
                  setEditingUser(null);
                  setEditForm(null);
                }}
                className="rounded-full border border-slate-200 dark:border-white/15 px-4 py-2 text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={updateUserMutation.isPending}
                className="rounded-full bg-[#16c75a] hover:bg-[#19d863] px-5 py-2 text-xs font-bold text-slate-950 cursor-pointer"
              >
                {updateUserMutation.isPending ? "Saving..." : "Save Changes"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

export default UsersPage;
