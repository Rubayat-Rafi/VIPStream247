import { useState } from "react";
import { Link } from "react-router";
import Container from "../../components/container/Container";
import { useApp } from "../../context/AppContext";
import { useSiteSettings } from "../../hooks/useSiteSettings";

const AccountPage = () => {
  const { user, authLoading, logout } = useApp();
  const { brand } = useSiteSettings();
  const [now] = useState(() => Date.now());

  if (authLoading) {
    return (
      <Container>
        <div className="mx-auto max-w-2xl py-10 sm:py-12 space-y-6 animate-pulse">
          <div className="space-y-2">
            <div className="h-8 w-36 rounded-lg bg-slate-200 dark:bg-white/10" />
            <div className="h-4 w-64 rounded-lg bg-slate-200 dark:bg-white/10" />
          </div>
          <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#11151e] divide-y divide-slate-200 dark:divide-white/[0.06]">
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
            className="inline-block rounded-full bg-[#16c75a] px-6 py-2.5 text-xs font-bold text-slate-950"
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

        <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#11151e] divide-y divide-slate-200 dark:divide-white/[0.06] text-sm">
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
              <span className="rounded-full bg-emerald-500/15 px-3 py-1 text-xs font-bold text-[#16c75a]">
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
            className="rounded-full bg-[#16c75a] hover:bg-[#19d863] px-5 py-2.5 text-xs font-bold text-slate-950 transition-colors"
          >
            {isPassActive ? "Change Plan" : isExpired ? "Renew Plan" : "Get a Pass"}
          </Link>
          {user.role === "admin" && (
            <Link
              to="/dashboard"
              className="rounded-full border border-emerald-500/40 px-5 py-2.5 text-xs font-semibold text-[#16c75a] hover:bg-emerald-500/10 transition-colors"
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
      </div>
    </Container>
  );
};

export default AccountPage;
