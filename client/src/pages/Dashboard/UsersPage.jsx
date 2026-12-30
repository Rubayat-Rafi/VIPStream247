import { useEffect, useState } from "react";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useApp } from "../../context/AppContext";
import { useAxiosPublic } from "../../hooks/useAxiosPublic";
import { useAxiosSecure } from "../../hooks/useAxiosSecure";
import ConfirmDeleteModal from "../../components/ConfirmDeleteModal/ConfirmDeleteModal";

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
      price: "0",
      deviceLimit: "0",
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
      price: "",
      deviceLimit: "1",
      durationDays: "30",
      planExpiresAt: addDaysToLocalInput(30),
    };
  }
  const days = Number(found.durationDays) || 30;
  return {
    planId: String(found.id),
    hasPass: true,
    plan: found.name,
    price: found.price !== undefined && found.price !== null ? String(found.price) : "",
    deviceLimit: String(Math.max(1, Number(found.deviceLimit) || 1)),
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
              className="accent-[var(--accent)]"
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
            className="w-full rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#161b26] px-2.5 py-2 text-slate-900 dark:text-white focus:border-[var(--accent)] focus:outline-none"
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
            className="w-full rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#161b26] px-2.5 py-2 text-slate-900 dark:text-white focus:border-[var(--accent)] focus:outline-none"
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
            className="w-full rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#161b26] px-2.5 py-2 text-slate-900 dark:text-white focus:border-[var(--accent)] focus:outline-none"
          />
        </div>

        <div>
          <label className="block text-[11px] text-slate-500 mb-1">
            Device Limit (editable)
          </label>
          <input
            type="number"
            min={0}
            max={50}
            value={state.deviceLimit ?? ""}
            onChange={(e) => setState((prev) => ({ ...prev, deviceLimit: e.target.value }))}
            placeholder="e.g. 3, 5, 10"
            className="w-full rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#161b26] px-2.5 py-2 text-slate-900 dark:text-white focus:border-[var(--accent)] focus:outline-none"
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
            className="w-full rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#161b26] px-2.5 py-2 text-slate-900 dark:text-white focus:border-[var(--accent)] focus:outline-none"
          />
        </div>

        <div>
          <label className="block text-[11px] text-slate-500 mb-1">
            Price Paid ($ USD)
          </label>
          <input
            type="number"
            step="0.01"
            min={0}
            value={state.price ?? ""}
            onChange={(e) => setState((prev) => ({ ...prev, price: e.target.value }))}
            placeholder="Auto from plan"
            className="w-full rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#161b26] px-2.5 py-2 text-slate-900 dark:text-white focus:border-[var(--accent)] focus:outline-none"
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
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [roleFilter, setRoleFilter] = useState("all");
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);

  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedSearch(search.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [search]);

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
    deviceLimit: "0",
    durationDays: "",
    price: "",
    planExpiresAt: "",
  });

  const [grantOpen, setGrantOpen] = useState(false);
  const [grantForm, setGrantForm] = useState({
    email: "",
    planId: "free",
    hasPass: true,
    plan: "",
    deviceLimit: "1",
    durationDays: "",
    planExpiresAt: "",
  });

  const [viewingUser, setViewingUser] = useState(null);
  const [editingUser, setEditingUser] = useState(null);
  const [editForm, setEditForm] = useState(null);
  const [deleteUserTarget, setDeleteUserTarget] = useState(null);

  const showToast = (type, text) => {
    setFeedback({ type, text });
    setTimeout(() => setFeedback({ type: "", text: "" }), 3000);
  };

  const {
    data: usersData = {
      users: [],
      total: 0,
      page: 1,
      limit: 20,
      totalPages: 1,
      stats: { total: 0, active: 0, expired: 0, suspended: 0, admins: 0 },
    },
    isLoading,
    isFetching,
  } = useQuery({
    queryKey: ["admin-users", page, limit, debouncedSearch, statusFilter, roleFilter],
    queryFn: async () => {
      const params = new URLSearchParams({
        page: String(page),
        limit: String(limit),
        status: statusFilter,
        role: roleFilter,
      });
      if (debouncedSearch) params.set("q", debouncedSearch);
      return (await axiosSecure.get(`/admin/users?${params.toString()}`)).data;
    },
    placeholderData: keepPreviousData,
  });

  const users = usersData.users || [];
  const total = usersData.total ?? users.length;
  const totalPages = usersData.totalPages || 1;

  useEffect(() => {
    if (page > totalPages) {
      setPage(totalPages);
    }
  }, [page, totalPages]);
  const stats = usersData.stats || {
    total: 0,
    active: 0,
    expired: 0,
    suspended: 0,
    admins: 0,
  };

  const { data: settings } = useQuery({
    queryKey: ["site-settings"],
    queryFn: async () => (await axiosPublic.get("/site-settings")).data,
  });

  const plans = settings?.pricingPlans || [];

  const createUserMutation = useMutation({
    mutationFn: (payload) => axiosSecure.post("/admin/users", payload),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ["admin-users"] });
      queryClient.invalidateQueries({ queryKey: ["admin-live-overview"] });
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
        price: "0",
        deviceLimit: "0",
        durationDays: "",
        planExpiresAt: "",
      });
      if (res?.data?.emailSent === false && res?.data?.emailError) {
        showToast("error", `User created, but email failed: ${res.data.emailError}`);
      } else {
        showToast("success", "User account created!");
      }
    },
    onError: (err) => {
      showToast("error", err?.response?.data?.error || "Failed to create user.");
    },
  });

  const updateUserMutation = useMutation({
    mutationFn: ({ id, updates }) => axiosSecure.patch(`/admin/users/${id}`, updates),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ["admin-users"] });
      queryClient.invalidateQueries({ queryKey: ["admin-live-overview"] });
      setEditingUser(null);
      setEditForm(null);
      if (res?.data?.emailSent === false && res?.data?.emailError) {
        showToast("error", `User updated, but email failed: ${res.data.emailError}`);
      } else {
        showToast("success", "User updated.");
      }
    },
    onError: (err) => {
      showToast("error", err?.response?.data?.error || "Failed to update user.");
    },
  });

  const deleteUserMutation = useMutation({
    mutationFn: (id) => axiosSecure.delete(`/admin/users/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-users"] });
      queryClient.invalidateQueries({ queryKey: ["admin-live-overview"] });
      setDeleteUserTarget(null);
      showToast("success", "User deleted.");
    },
    onError: (err) => {
      showToast("error", err?.response?.data?.error || "Failed to delete user.");
    },
  });

  const grantByEmailMutation = useMutation({
    mutationFn: (payload) => axiosSecure.post("/admin/users/grant-subscription", payload),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ["admin-users"] });
      queryClient.invalidateQueries({ queryKey: ["admin-live-overview"] });
      setGrantOpen(false);
      setGrantForm({
        email: "",
        planId: "free",
        hasPass: true,
        plan: "",
        price: "",
        deviceLimit: "1",
        durationDays: "",
        planExpiresAt: "",
      });
      if (res?.data?.emailSent === false && res?.data?.emailError) {
        showToast(
          "error",
          `Subscription granted, but email failed: ${res.data.emailError}`
        );
      } else {
        showToast("success", "Subscription granted & confirmation email sent!");
      }
    },
    onError: (err) => {
      showToast("error", err?.response?.data?.error || "Failed to grant subscription.");
    },
  });

  const openEditModal = (u) => {
    const matchedPlan = plans.find((p) => p.name === u.plan);
    const revs = Array.isArray(u.revenues) ? u.revenues : [];
    const latestRev = revs.length > 0 ? revs[revs.length - 1] : null;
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
      price:
        latestRev && latestRev.amount !== undefined
          ? String(latestRev.amount)
          : matchedPlan?.price !== undefined
            ? String(matchedPlan.price)
            : "",
      deviceLimit: String(u.deviceLimit ?? (matchedPlan?.deviceLimit || (u.hasPass ? 1 : 0))),
      durationDays: matchedPlan ? String(matchedPlan.durationDays || 30) : "",
      planExpiresAt: toLocalDateTimeInput(u.planExpiresAt),
    });
  };

  const openGrantModal = (prefillEmail = "") => {
    setGrantForm({
      email: prefillEmail,
      planId: "free",
      hasPass: true,
      plan: "",
      price: "",
      deviceLimit: "1",
      durationDays: "",
      planExpiresAt: "",
    });
    setGrantOpen(true);
  };

  const handleGrantSubmit = (e) => {
    e.preventDefault();
    grantByEmailMutation.mutate({
      email: grantForm.email,
      plan: grantForm.plan || "1 Month Pass",
      amount: grantForm.price !== "" ? Number(grantForm.price) : undefined,
      deviceLimit: Number(grantForm.deviceLimit) || undefined,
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
      amount: createForm.price !== "" ? Number(createForm.price) : undefined,
      deviceLimit: Number(createForm.deviceLimit) || undefined,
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
        amount: editForm.price !== "" ? Number(editForm.price) : undefined,
        deviceLimit: editForm.hasPass
          ? Number(editForm.deviceLimit) || 1
          : 0,
        durationDays: editForm.durationDays ? Number(editForm.durationDays) : undefined,
        planExpiresAt: editForm.hasPass
          ? editForm.planExpiresAt
            ? new Date(editForm.planExpiresAt).toISOString()
            : ""
          : null,
      },
    });
  };

  const startItem = total === 0 ? 0 : (page - 1) * limit + 1;
  const endItem = Math.min(page * limit, total);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">Manage Users</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Create users, grant subscriptions, filter by role/status, and manage accounts.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => openGrantModal("")}
            className="rounded-full border border-[var(--accent)]/50 bg-[var(--accent)]/10 hover:bg-[var(--accent)]/20 px-4 py-2.5 text-xs font-bold text-[var(--accent)] cursor-pointer"
          >
            Give Subscription
          </button>
          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="rounded-full bg-[var(--accent)] hover:bg-[var(--accent-hover)] px-5 py-2.5 text-xs font-bold text-slate-950 cursor-pointer"
          >
            + Create User
          </button>
        </div>
      </div>

      {/* Stats Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          { label: "Total Users", value: stats.total, cls: "text-slate-900 dark:text-white" },
          { label: "Active Passes", value: stats.active, cls: "text-[var(--accent)]" },
          { label: "Suspended", value: stats.suspended, cls: "text-red-400" },
          { label: "Admins", value: stats.admins, cls: "text-blue-400" },
        ].map((card) => (
          <div
            key={card.label}
            className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[var(--bg-surface)] px-4 py-3"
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
              : "border-[var(--accent)]/30 bg-[var(--accent)]/10 text-[var(--accent)]"
          }`}
        >
          {feedback.text}
        </div>
      )}

      {/* Search, Status & Role Filters */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {[
            { id: "all", label: "All" },
            { id: "active", label: "Active Pass" },
            { id: "expired", label: "Expired" },
            { id: "free", label: "Free" },
            { id: "suspended", label: "Suspended" },
            { id: "admins", label: "Admins" },
          ].map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => {
                setStatusFilter(f.id);
                setPage(1);
              }}
              className={`rounded-full px-3.5 py-1.5 text-[11px] font-semibold cursor-pointer ${
                statusFilter === f.id
                  ? "bg-[var(--accent)] text-slate-950 font-bold"
                  : "border border-slate-200 dark:border-white/10 bg-white dark:bg-[var(--bg-surface)] text-slate-600 dark:text-slate-300 hover:border-[var(--accent)]/60"
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={roleFilter}
            onChange={(e) => {
              setRoleFilter(e.target.value);
              setPage(1);
            }}
            className="rounded-full border border-slate-200 dark:border-white/10 bg-white dark:bg-[var(--bg-surface)] px-3.5 py-1.5 text-xs text-slate-900 dark:text-white focus:border-[var(--accent)] focus:outline-none"
          >
            <option value="all">All Roles</option>
            <option value="user">User</option>
            <option value="admin">Admin</option>
          </select>

          <select
            value={limit}
            onChange={(e) => {
              setLimit(Number(e.target.value));
              setPage(1);
            }}
            className="rounded-full border border-slate-200 dark:border-white/10 bg-white dark:bg-[var(--bg-surface)] px-3 py-1.5 text-xs text-slate-900 dark:text-white focus:border-[var(--accent)] focus:outline-none"
          >
            <option value={10}>10 / page</option>
            <option value={20}>20 / page</option>
            <option value={50}>50 / page</option>
          </select>

          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name, email, or plan..."
            className="sm:w-60 rounded-full border border-slate-200 dark:border-white/10 bg-white dark:bg-[var(--bg-surface)] px-4 py-1.5 text-xs text-slate-900 dark:text-white focus:border-[var(--accent)] focus:outline-none"
          />
        </div>
      </div>

      {/* Users Table */}
      <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[var(--bg-surface)] overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-200 dark:border-white/10 px-5 py-3.5 text-sm font-bold text-slate-900 dark:text-white">
          <span>Registered Users ({total})</span>
          {isFetching && !isLoading && (
            <span className="text-[11px] font-medium text-[var(--accent)]">Refreshing...</span>
          )}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 dark:border-white/10 bg-slate-50/70 dark:bg-[#0b0f17] text-[11px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
              <tr>
                <th className="px-5 py-3 font-semibold">Name</th>
                <th className="px-4 py-3 font-semibold">Email</th>
                <th className="px-4 py-3 font-semibold">Role</th>
                <th className="px-4 py-3 font-semibold">Subscription / Plan</th>
                <th className="px-4 py-3 font-semibold">Expires</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-5 py-3 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-white/[0.06]">
              {isLoading ? (
                [1, 2, 3, 4, 5, 6].map((n) => (
                  <tr key={n} className="animate-pulse">
                    <td className="px-5 py-3.5">
                      <div className="h-3.5 w-28 rounded bg-slate-200 dark:bg-white/10" />
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="h-3.5 w-40 rounded bg-slate-200 dark:bg-white/10" />
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="h-5 w-12 rounded-full bg-slate-200 dark:bg-white/10" />
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="h-3.5 w-24 rounded bg-slate-200 dark:bg-white/10" />
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="h-3.5 w-24 rounded bg-slate-200 dark:bg-white/10" />
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="h-5 w-14 rounded-full bg-slate-200 dark:bg-white/10" />
                    </td>
                    <td className="px-5 py-3.5">
                      <div className="ml-auto h-6 w-36 rounded-full bg-slate-200 dark:bg-white/10" />
                    </td>
                  </tr>
                ))
              ) : users.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-5 py-10 text-center text-xs text-slate-400">
                    No users match your current search or filter.
                  </td>
                </tr>
              ) : (
                users.map((u) => {
                  const status = getUserStatus(u, now);
                  const isSelf = String(u._id) === String(currentUser?.id || "");
                  return (
                    <tr
                      key={u._id}
                      className="hover:bg-slate-50/60 dark:hover:bg-white/[0.02] transition-colors"
                    >
                      <td className="px-5 py-3.5 font-semibold text-slate-900 dark:text-white whitespace-nowrap">
                        {u.name}
                      </td>
                      <td className="px-4 py-3.5 text-slate-500 dark:text-slate-300 whitespace-nowrap">
                        {u.email}
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold capitalize ${
                            u.role === "admin"
                              ? "bg-blue-500/15 text-blue-400"
                              : "bg-slate-100 dark:bg-white/10 text-slate-600 dark:text-slate-300"
                          }`}
                        >
                          {u.role || "user"}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-slate-700 dark:text-slate-200 whitespace-nowrap">
                        {u.hasPass ? u.plan || "Active Pass" : "Free"}
                      </td>
                      <td className="px-4 py-3.5 text-slate-400 whitespace-nowrap">
                        {u.planExpiresAt
                          ? new Date(u.planExpiresAt).toLocaleDateString()
                          : "—"}
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        {status === "suspended" ? (
                          <span className="rounded-full bg-red-500/15 px-2.5 py-0.5 text-[10px] font-bold text-red-400">
                            Suspended
                          </span>
                        ) : status === "active" ? (
                          <span className="rounded-full bg-[var(--accent)]/15 px-2.5 py-0.5 text-[10px] font-bold text-[var(--accent)]">
                            Active
                          </span>
                        ) : status === "expired" ? (
                          <span className="rounded-full bg-amber-500/15 px-2.5 py-0.5 text-[10px] font-bold text-amber-400">
                            Expired
                          </span>
                        ) : (
                          <span className="rounded-full bg-slate-100 dark:bg-white/10 px-2.5 py-0.5 text-[10px] font-semibold text-slate-500 dark:text-slate-300">
                            Free
                          </span>
                        )}
                      </td>
                      <td className="px-5 py-3.5 whitespace-nowrap">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => setViewingUser(u)}
                            className="rounded-full border border-slate-200 dark:border-white/15 px-2.5 py-1 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:border-[var(--accent)] cursor-pointer"
                          >
                            View
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditModal(u)}
                            className="rounded-full bg-[var(--accent)]/15 px-2.5 py-1 text-[11px] font-bold text-[var(--accent)] hover:bg-[var(--accent)]/25 cursor-pointer"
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
                            className={`rounded-full px-2.5 py-1 text-[11px] font-semibold cursor-pointer disabled:opacity-40 ${
                              u.isSuspended
                                ? "border border-[var(--accent)]/40 text-[var(--accent)] hover:bg-[var(--accent)]/10"
                                : "border border-amber-500/40 text-amber-400 hover:bg-amber-500/10"
                            }`}
                          >
                            {u.isSuspended ? "Unsuspend" : "Suspend"}
                          </button>
                          <button
                            type="button"
                            disabled={isSelf || deleteUserMutation.isPending}
                            onClick={() => setDeleteUserTarget(u)}
                            className="rounded-full border border-red-500/30 px-2.5 py-1 text-[11px] font-semibold text-red-400 hover:bg-red-500/10 cursor-pointer disabled:opacity-40"
                          >
                            Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 dark:border-white/10 px-5 py-3 text-xs text-slate-500 dark:text-slate-400">
          <span>
            Showing {startItem}–{endItem} of {total}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={page <= 1 || isFetching}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="rounded-full border border-slate-200 dark:border-white/15 px-3.5 py-1 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:border-[var(--accent)] disabled:opacity-40 cursor-pointer"
            >
              Prev
            </button>
            <span className="text-[11px] font-semibold text-slate-700 dark:text-slate-200">
              Page {page} of {totalPages}
            </span>
            <button
              type="button"
              disabled={page >= totalPages || isFetching}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="rounded-full border border-slate-200 dark:border-white/15 px-3.5 py-1 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:border-[var(--accent)] disabled:opacity-40 cursor-pointer"
            >
              Next
            </button>
          </div>
        </div>
      </div>

      {/* GIVE SUBSCRIPTION MODAL */}
      {grantOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm px-4 py-6 overflow-y-auto"
          onClick={() => setGrantOpen(false)}
        >
          <form
            onSubmit={handleGrantSubmit}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xl rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[var(--bg-surface)] p-6 space-y-4 text-xs shadow-2xl my-auto"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                Give / Customize Subscription
              </h2>
              <button
                type="button"
                onClick={() => setGrantOpen(false)}
                className="text-slate-400 hover:text-white cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div>
              <label className="block text-slate-500 mb-1">User Email *</label>
              <input
                type="email"
                required
                value={grantForm.email}
                onChange={(e) => setGrantForm((prev) => ({ ...prev, email: e.target.value }))}
                placeholder="user@example.com"
                className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#161b26] px-3.5 py-2.5 text-slate-900 dark:text-white focus:border-[var(--accent)] focus:outline-none"
              />
            </div>

            <PlanFieldsSection
              plans={plans}
              state={grantForm}
              setState={setGrantForm}
              showToggle={false}
            />

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setGrantOpen(false)}
                className="rounded-full border border-slate-200 dark:border-white/15 px-4 py-2 text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={grantByEmailMutation.isPending}
                className="rounded-full bg-[var(--accent)] hover:bg-[var(--accent-hover)] disabled:opacity-60 px-6 py-2 text-xs font-bold text-slate-950 cursor-pointer"
              >
                {grantByEmailMutation.isPending ? "Granting..." : "Give Subscription"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* CREATE USER MODAL */}
      {createOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm px-4 py-6 overflow-y-auto"
          onClick={() => setCreateOpen(false)}
        >
          <form
            onSubmit={handleCreateSubmit}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xl rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[var(--bg-surface)] p-6 space-y-4 text-xs shadow-2xl my-auto"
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
                  className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#161b26] px-3 py-2 text-slate-900 dark:text-white focus:border-[var(--accent)] focus:outline-none"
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
                  className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#161b26] px-3 py-2 text-slate-900 dark:text-white focus:border-[var(--accent)] focus:outline-none"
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
                  className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#161b26] px-3 py-2 text-slate-900 dark:text-white focus:border-[var(--accent)] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-slate-500 mb-1">Role</label>
                <select
                  value={createForm.role}
                  onChange={(e) => setCreateForm((p) => ({ ...p, role: e.target.value }))}
                  className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#161b26] px-3 py-2 text-slate-900 dark:text-white focus:border-[var(--accent)] focus:outline-none"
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
                className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#161b26] px-3 py-2 text-slate-900 dark:text-white focus:border-[var(--accent)] focus:outline-none"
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
                className="rounded-full bg-[var(--accent)] hover:bg-[var(--accent-hover)] px-5 py-2 text-xs font-bold text-slate-950 cursor-pointer"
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
            className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[var(--bg-surface)] p-6 space-y-4 text-xs shadow-2xl"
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
                  "Device Limit",
                  viewingUser.hasPass ? `${Number(viewingUser.deviceLimit) || 1} total` : "—",
                ],
                [
                  "Shared Devices",
                  (() => {
                    const list = (Array.isArray(viewingUser.deviceConnection)
                      ? viewingUser.deviceConnection
                      : []
                    ).filter((d) => d?.sharedEmail);
                    return list.length > 0
                      ? list.map((d) => d.sharedEmail).join(", ")
                      : "None";
                  })(),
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
                  viewingUser.lastSelectedPlan?.planName || "—",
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
                className="rounded-full bg-[var(--accent)] px-4 py-2 text-xs font-bold text-slate-950 cursor-pointer"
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
            className="w-full max-w-xl rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[var(--bg-surface)] p-6 space-y-4 text-xs shadow-2xl my-auto"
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
                  className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#161b26] px-3 py-2 text-slate-900 dark:text-white focus:border-[var(--accent)] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-slate-500 mb-1">Email</label>
                <input
                  type="email"
                  required
                  value={editForm.email}
                  onChange={(e) => setEditForm((p) => ({ ...p, email: e.target.value }))}
                  className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#161b26] px-3 py-2 text-slate-900 dark:text-white focus:border-[var(--accent)] focus:outline-none"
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
                  className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#161b26] px-3 py-2 text-slate-900 dark:text-white focus:border-[var(--accent)] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-slate-500 mb-1">Role</label>
                <select
                  value={editForm.role}
                  disabled={String(editingUser._id) === String(currentUser?.id || "")}
                  onChange={(e) => setEditForm((p) => ({ ...p, role: e.target.value }))}
                  className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#161b26] px-3 py-2 text-slate-900 dark:text-white focus:border-[var(--accent)] focus:outline-none disabled:opacity-50"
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
                className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#161b26] px-3 py-2 text-slate-900 dark:text-white focus:border-[var(--accent)] focus:outline-none"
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
                className="rounded-full bg-[var(--accent)] hover:bg-[var(--accent-hover)] px-5 py-2 text-xs font-bold text-slate-950 cursor-pointer"
              >
                {updateUserMutation.isPending ? "Saving..." : "Save Changes"}
              </button>
            </div>
          </form>
        </div>
      )}
      <ConfirmDeleteModal
        open={Boolean(deleteUserTarget)}
        title="Delete User"
        description={`Delete user "${deleteUserTarget?.email || ""}" permanently? This action cannot be undone.`}
        isPending={deleteUserMutation.isPending}
        onCancel={() => setDeleteUserTarget(null)}
        onConfirm={() => deleteUserTarget && deleteUserMutation.mutate(deleteUserTarget._id)}
      />
    </div>
  );
};

export default UsersPage;
