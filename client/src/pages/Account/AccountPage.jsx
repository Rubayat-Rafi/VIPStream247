import { useEffect, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { Link } from "react-router";
import Container from "../../components/container/Container";
import { useApp } from "../../context/AppContext";
import { useAxiosSecure } from "../../hooks/useAxiosSecure";
import { useSiteSettings } from "../../hooks/useSiteSettings";
import ConfirmDeleteModal from "../../components/ConfirmDeleteModal/ConfirmDeleteModal";

const AccountPage = () => {
  const { user, authLoading, logout, updateUser } = useApp();
  const axiosSecure = useAxiosSecure();
  const { brand } = useSiteSettings();
  const [now] = useState(() => Date.now());

  const [nameInput, setNameInput] = useState("");
  const [nameStatus, setNameStatus] = useState({ type: "", text: "" });

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [passwordStatus, setPasswordStatus] = useState({ type: "", text: "" });

  const [deviceEmail, setDeviceEmail] = useState("");
  const [deviceStatus, setDeviceStatus] = useState({ type: "", text: "" });
  const [removeDeviceTarget, setRemoveDeviceTarget] = useState(null);

  useEffect(() => {
    if (user?.name !== undefined) {
      setNameInput(user.name || "");
    }
  }, [user?.name]);

  const updateNameMutation = useMutation({
    mutationFn: (name) => axiosSecure.patch("/auth/profile", { name }),
    onSuccess: (res) => {
      if (res?.data?.user) {
        updateUser(res.data.user);
      }
      setNameStatus({ type: "success", text: "Name updated!" });
      setTimeout(() => setNameStatus({ type: "", text: "" }), 3000);
    },
    onError: (err) => {
      setNameStatus({
        type: "error",
        text: err?.response?.data?.error || "Failed to update name.",
      });
    },
  });

  const changePasswordMutation = useMutation({
    mutationFn: (payload) => axiosSecure.patch("/auth/password", payload),
    onSuccess: (res) => {
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setPasswordStatus({
        type: "success",
        text: res?.data?.message || "Password updated!",
      });
      setTimeout(() => setPasswordStatus({ type: "", text: "" }), 3500);
    },
    onError: (err) => {
      setPasswordStatus({
        type: "error",
        text: err?.response?.data?.error || "Failed to update password.",
      });
    },
  });

  const addDeviceMutation = useMutation({
    mutationFn: (email) => axiosSecure.post("/auth/devices", { email }),
    onSuccess: (res) => {
      if (res?.data?.user) {
        updateUser(res.data.user);
      }
      setDeviceEmail("");
      setDeviceStatus({
        type: "success",
        text: res?.data?.message || "Device added successfully.",
      });
      setTimeout(() => setDeviceStatus({ type: "", text: "" }), 3500);
    },
    onError: (err) => {
      setDeviceStatus({
        type: "error",
        text: err?.response?.data?.error || "Failed to add device.",
      });
    },
  });

  const removeDeviceMutation = useMutation({
    mutationFn: (email) => axiosSecure.delete("/auth/devices", { data: { email } }),
    onSuccess: (res) => {
      if (res?.data?.user) {
        updateUser(res.data.user);
      }
      setRemoveDeviceTarget(null);
      setDeviceStatus({
        type: "success",
        text: res?.data?.message || "Device removed.",
      });
      setTimeout(() => setDeviceStatus({ type: "", text: "" }), 3500);
    },
    onError: (err) => {
      setDeviceStatus({
        type: "error",
        text: err?.response?.data?.error || "Failed to remove device.",
      });
    },
  });

  if (authLoading) {
    return (
      <Container>
        <div className="mx-auto max-w-2xl py-10 sm:py-12 space-y-6 animate-pulse">
          <div className="space-y-2">
            <div className="h-8 w-36 rounded-lg bg-slate-200 dark:bg-white/10" />
            <div className="h-4 w-64 rounded-lg bg-slate-200 dark:bg-white/10" />
          </div>
          <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[var(--bg-surface)] divide-y divide-slate-200 dark:divide-white/[0.06]">
            {[1, 2, 3, 4].map((row) => (
              <div key={row} className="flex items-center justify-between px-6 py-4">
                <div className="h-4 w-24 rounded bg-slate-200 dark:bg-white/10" />
                <div className="h-4 w-40 rounded bg-slate-200 dark:bg-white/10" />
              </div>
            ))}
          </div>
        </div>
      </Container>
    );
  }

  if (!user) {
    return (
      <Container>
        <div className="mx-auto max-w-md py-16 text-center space-y-4">
          <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">Account</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Please sign in to view your account and subscription status.
          </p>
          <Link
            to="/auth/login?next=/account"
            className="inline-block rounded-full bg-[var(--accent)] px-6 py-2.5 text-xs font-bold text-slate-950"
          >
            Sign in
          </Link>
        </div>
      </Container>
    );
  }

  const isExpired = Boolean(
    (user.planExpiresAt && new Date(user.planExpiresAt).getTime() <= now) || user.isExpired
  );
  const isPassActive = Boolean(user.hasPass && !isExpired);
  const deviceLimit = Math.max(1, Number(user.deviceLimit) || 1);
  const maxShared = Math.max(0, deviceLimit - 1);
  const sharedDevices = (Array.isArray(user.deviceConnection)
    ? user.deviceConnection
    : []
  ).filter((d) => d && d.sharedEmail);

  const handleAddDeviceSubmit = (e) => {
    e.preventDefault();
    setDeviceStatus({ type: "", text: "" });
    const trimmed = deviceEmail.trim().toLowerCase();
    if (!trimmed) {
      setDeviceStatus({ type: "error", text: "Please enter an email address." });
      return;
    }
    addDeviceMutation.mutate(trimmed);
  };

  const handleNameSubmit = (e) => {
    e.preventDefault();
    setNameStatus({ type: "", text: "" });
    const trimmed = nameInput.trim();
    if (!trimmed) {
      setNameStatus({ type: "error", text: "Name cannot be empty." });
      return;
    }
    updateNameMutation.mutate(trimmed);
  };

  const handlePasswordSubmit = (e) => {
    e.preventDefault();
    setPasswordStatus({ type: "", text: "" });
    if (newPassword.length < 6) {
      setPasswordStatus({ type: "error", text: "New password must be at least 6 characters." });
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordStatus({ type: "error", text: "New passwords do not match." });
      return;
    }
    changePasswordMutation.mutate({ currentPassword, newPassword });
  };

  return (
    <Container>
      <div className="mx-auto max-w-2xl py-10 sm:py-12 space-y-6">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white">
            Account
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
            Manage your profile and active {brand} pass.
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[var(--bg-surface)] divide-y divide-slate-200 dark:divide-white/[0.06] text-sm">
          <div className="flex items-center justify-between px-6 py-4">
            <span className="text-slate-500 dark:text-slate-400">Name</span>
            <span className="font-semibold text-slate-900 dark:text-white">{user.name}</span>
          </div>
          <div className="flex items-center justify-between px-6 py-4">
            <span className="text-slate-500 dark:text-slate-400">Email</span>
            <span className="font-semibold text-slate-900 dark:text-white">{user.email}</span>
          </div>
          <div className="flex items-center justify-between px-6 py-4">
            <span className="text-slate-500 dark:text-slate-400">Role</span>
            <span className="capitalize font-semibold text-slate-900 dark:text-white">
              {user.role || "user"}
            </span>
          </div>
          <div className="flex items-center justify-between px-6 py-4 gap-3">
            <span className="text-slate-500 dark:text-slate-400">Subscription</span>
            {isPassActive ? (
              <span className="rounded-full bg-[var(--accent)]/15 px-3 py-1 text-xs font-bold text-[var(--accent)] text-right">
                {user.isSharedAccess && user.sharedBy
                  ? `Shared by ${user.sharedBy} · ${user.plan}`
                  : user.plan}
                {user.planExpiresAt
                  ? ` (expires ${new Date(user.planExpiresAt).toISOString().slice(0, 10)})`
                  : " (Active)"}
              </span>
            ) : isExpired ? (
              <span className="rounded-full bg-red-500/15 px-3 py-1 text-xs font-semibold text-red-400">
                Subscription Expired
              </span>
            ) : (
              <span className="rounded-full bg-slate-200 dark:bg-white/10 px-3 py-1 text-xs font-semibold text-slate-500 dark:text-slate-300">
                No active plan
              </span>
            )}
          </div>
          <div className="flex items-center justify-between px-6 py-4">
            <span className="text-slate-500 dark:text-slate-400">Devices</span>
            <span className="font-semibold text-slate-900 dark:text-white">
              {isPassActive
                ? user.isSharedAccess
                  ? "Shared device"
                  : `${1 + sharedDevices.length} / ${deviceLimit} device${
                      deviceLimit === 1 ? "" : "s"
                    }`
                : "—"}
            </span>
          </div>
          {!user.isSharedAccess && user.lastPayment && (
            <div className="flex items-center justify-between px-6 py-4">
              <span className="text-slate-500 dark:text-slate-400">Last Payment</span>
              <span className="font-semibold text-[var(--accent)]">
                ${Number(user.lastPayment.amount || 0).toFixed(2)}{" "}
                {user.lastPayment.currency || "USD"}
              </span>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <Link
            to="/price"
            className="rounded-full bg-[var(--accent)] hover:bg-[var(--accent-hover)] px-5 py-2.5 text-xs font-bold text-slate-950 transition-colors"
          >
            {isPassActive ? "Change Plan" : isExpired ? "Renew Plan" : "Get a Pass"}
          </Link>
          {user.role === "admin" && (
            <Link
              to="/dashboard"
              className="rounded-full border border-[var(--accent)]/40 px-5 py-2.5 text-xs font-semibold text-[var(--accent)] hover:bg-[var(--accent)]/10 transition-colors"
            >
              Open Admin Dashboard
            </Link>
          )}
          <button
            type="button"
            onClick={logout}
            className="rounded-full border border-red-500/30 px-5 py-2.5 text-xs font-semibold text-red-400 hover:bg-red-500/10 cursor-pointer"
          >
            Sign out
          </button>
        </div>

        {/* Payment History (Main pass owners with recorded payments) */}
        {!user.isSharedAccess && Array.isArray(user.revenues) && user.revenues.length > 0 && (
          <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[var(--bg-surface)] p-5 space-y-3">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              Payment History
            </h2>
            <div className="divide-y divide-slate-200 dark:divide-white/[0.06] text-xs">
              {user.revenues.map((rev, idx) => (
                <div
                  key={rev.transactionId || idx}
                  className="flex items-center justify-between gap-3 py-2.5"
                >
                  <div className="min-w-0">
                    <div className="font-semibold text-slate-900 dark:text-white truncate">
                      {rev.plan || user.plan || "Pass"}
                    </div>
                    <div className="text-[11px] text-slate-400">
                      {rev.date ? new Date(rev.date).toISOString().slice(0, 10) : "—"}
                    </div>
                  </div>
                  <span className="font-bold text-[var(--accent)] shrink-0">
                    ${Number(rev.amount || 0).toFixed(2)} {rev.currency || "USD"}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Shared Devices Management Card (Active main pass owners only) */}
        {isPassActive && !user.isSharedAccess && (
          <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[var(--bg-surface)] p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                  Shared Devices ({sharedDevices.length} / {maxShared} extra slot
                  {maxShared === 1 ? "" : "s"} · {deviceLimit} total)
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Your account uses 1 device slot. Share remaining slots with registered user emails.
                </p>
              </div>
            </div>

            {maxShared === 0 ? (
              <div className="rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#0b0f17] px-4 py-3 text-xs text-slate-600 dark:text-slate-300 flex flex-wrap items-center justify-between gap-2">
                <span>
                  Your current plan includes 1 device. Upgrade to a multi-device plan to share
                  with family or extra devices.
                </span>
                <Link
                  to="/price"
                  className="font-bold text-[var(--accent)] hover:underline shrink-0"
                >
                  Upgrade Plan
                </Link>
              </div>
            ) : (
              <>
                {deviceStatus.text && (
                  <div
                    className={`rounded-xl border px-3 py-2 text-xs ${
                      deviceStatus.type === "error"
                        ? "border-red-500/30 bg-red-500/10 text-red-400"
                        : "border-[var(--accent)]/30 bg-[var(--accent)]/10 text-[var(--accent)]"
                    }`}
                  >
                    {deviceStatus.text}
                  </div>
                )}

                <form
                  onSubmit={handleAddDeviceSubmit}
                  className="flex flex-col sm:flex-row gap-2.5"
                >
                  <input
                    type="email"
                    required
                    disabled={
                      sharedDevices.length >= maxShared || addDeviceMutation.isPending
                    }
                    value={deviceEmail}
                    onChange={(e) => setDeviceEmail(e.target.value)}
                    placeholder="Enter registered user's email..."
                    className="flex-1 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#0b0f17] px-3.5 py-2 text-sm text-slate-900 dark:text-white focus:border-[var(--accent)] focus:outline-none disabled:opacity-50"
                  />
                  <button
                    type="submit"
                    disabled={
                      sharedDevices.length >= maxShared || addDeviceMutation.isPending
                    }
                    className="rounded-full bg-[var(--accent)] hover:bg-[var(--accent-hover)] disabled:opacity-50 px-5 py-2 text-xs font-bold text-slate-950 transition-colors cursor-pointer shrink-0"
                  >
                    {addDeviceMutation.isPending ? "Adding..." : "Add Device"}
                  </button>
                </form>

                {sharedDevices.length === 0 ? (
                  <p className="text-xs text-slate-400">
                    No shared devices added yet.
                  </p>
                ) : (
                  <div className="divide-y divide-slate-200 dark:divide-white/[0.06] rounded-xl border border-slate-200 dark:border-white/10 overflow-hidden">
                    {sharedDevices.map((d) => (
                      <div
                        key={d.sharedEmail}
                        className="flex items-center justify-between gap-3 px-4 py-2.5 text-xs bg-slate-50/50 dark:bg-[#0b0f17]/60"
                      >
                        <div className="min-w-0">
                          <div className="font-semibold text-slate-900 dark:text-white truncate">
                            {d.sharedEmail}
                          </div>
                          {d.createdAt && (
                            <div className="text-[11px] text-slate-400">
                              Added {new Date(d.createdAt).toLocaleDateString()}
                            </div>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => setRemoveDeviceTarget(d.sharedEmail)}
                          className="rounded-full border border-red-500/30 px-3 py-1 text-[11px] font-semibold text-red-400 hover:bg-red-500/10 cursor-pointer shrink-0"
                        >
                          Remove
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </>
            )}
          </div>
        )}

        {/* Profile Name & Password Forms */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-2">
          <form
            onSubmit={handleNameSubmit}
            className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[var(--bg-surface)] p-5 space-y-4 h-fit"
          >
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">Change Name</h2>
            {nameStatus.text && (
              <div
                className={`rounded-xl border px-3 py-2 text-xs ${
                  nameStatus.type === "error"
                    ? "border-red-500/30 bg-red-500/10 text-red-400"
                    : "border-[var(--accent)]/30 bg-[var(--accent)]/10 text-[var(--accent)]"
                }`}
              >
                {nameStatus.text}
              </div>
            )}
            <div className="text-xs">
              <label className="block text-slate-500 dark:text-slate-400 mb-1.5">
                Display Name
              </label>
              <input
                type="text"
                required
                maxLength={80}
                value={nameInput}
                onChange={(e) => setNameInput(e.target.value)}
                placeholder="Your name"
                className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#0b0f17] px-3.5 py-2 text-sm text-slate-900 dark:text-white focus:border-[var(--accent)] focus:outline-none"
              />
            </div>
            <button
              type="submit"
              disabled={updateNameMutation.isPending}
              className="w-full rounded-full bg-[var(--accent)] hover:bg-[var(--accent-hover)] disabled:opacity-60 py-2.5 text-xs font-bold text-slate-950 transition-colors cursor-pointer"
            >
              {updateNameMutation.isPending ? "Saving..." : "Save Name"}
            </button>
          </form>

          <form
            onSubmit={handlePasswordSubmit}
            className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[var(--bg-surface)] p-5 space-y-4 h-fit"
          >
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">Change Password</h2>
            {passwordStatus.text && (
              <div
                className={`rounded-xl border px-3 py-2 text-xs ${
                  passwordStatus.type === "error"
                    ? "border-red-500/30 bg-red-500/10 text-red-400"
                    : "border-[var(--accent)]/30 bg-[var(--accent)]/10 text-[var(--accent)]"
                }`}
              >
                {passwordStatus.text}
              </div>
            )}
            <div className="space-y-3 text-xs">
              <div>
                <label className="block text-slate-500 dark:text-slate-400 mb-1">
                  Current Password
                </label>
                <input
                  type="password"
                  required
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#0b0f17] px-3.5 py-2 text-sm text-slate-900 dark:text-white focus:border-[var(--accent)] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-slate-500 dark:text-slate-400 mb-1">
                  New Password
                </label>
                <input
                  type="password"
                  required
                  minLength={6}
                  maxLength={128}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="At least 6 characters"
                  className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#0b0f17] px-3.5 py-2 text-sm text-slate-900 dark:text-white focus:border-[var(--accent)] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-slate-500 dark:text-slate-400 mb-1">
                  Confirm New Password
                </label>
                <input
                  type="password"
                  required
                  minLength={6}
                  maxLength={128}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#0b0f17] px-3.5 py-2 text-sm text-slate-900 dark:text-white focus:border-[var(--accent)] focus:outline-none"
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={changePasswordMutation.isPending}
              className="w-full rounded-full bg-[var(--accent)] hover:bg-[var(--accent-hover)] disabled:opacity-60 py-2.5 text-xs font-bold text-slate-950 transition-colors cursor-pointer"
            >
              {changePasswordMutation.isPending ? "Updating..." : "Update Password"}
            </button>
          </form>
        </div>
      </div>
      <ConfirmDeleteModal
        open={Boolean(removeDeviceTarget)}
        title="Remove Shared Device"
        description={`Remove "${removeDeviceTarget || ""}" from your shared devices? They will lose access to your subscription immediately.`}
        confirmLabel="Remove"
        isPending={removeDeviceMutation.isPending}
        onCancel={() => setRemoveDeviceTarget(null)}
        onConfirm={() =>
          removeDeviceTarget && removeDeviceMutation.mutate(removeDeviceTarget)
        }
      />
    </Container>
  );
};

export default AccountPage;
