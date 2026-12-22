import { useEffect, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { Link } from "react-router";
import Container from "../../components/container/Container";
import { useApp } from "../../context/AppContext";
import { useAxiosSecure } from "../../hooks/useAxiosSecure";
import { useSiteSettings } from "../../hooks/useSiteSettings";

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
          <div className="flex items-center justify-between px-6 py-4">
            <span className="text-slate-500 dark:text-slate-400">Subscription</span>
            {isPassActive ? (
              <span className="rounded-full bg-[var(--accent)]/15 px-3 py-1 text-xs font-bold text-[var(--accent)]">
                {user.plan}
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
    </Container>
  );
};

export default AccountPage;
