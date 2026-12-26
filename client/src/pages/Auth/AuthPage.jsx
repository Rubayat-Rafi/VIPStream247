import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { Link, useNavigate, useSearchParams } from "react-router";
import Container from "../../components/container/Container";
import { useApp } from "../../context/AppContext";
import { useAxiosPublic } from "../../hooks/useAxiosPublic";
import { useSiteSettings } from "../../hooks/useSiteSettings";


const AuthPage = ({ mode = "login" }) => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const rawNext = searchParams.get("next") || "";
  const nextPath = rawNext.startsWith("/") && !rawNext.startsWith("//") ? rawNext : "/cate/soccer";
  const axiosPublic = useAxiosPublic();
  const { loginSuccess } = useApp();
  const { brand } = useSiteSettings();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");
  const resetToken = searchParams.get("token") || "";

  const authMutation = useMutation({
    mutationFn: async () => {
      if (mode === "forgot") {
        const res = await axiosPublic.post("/auth/forgot-password", { email });
        return res.data;
      }
      if (mode === "reset") {
        const res = await axiosPublic.post("/auth/reset-password", {
          token: resetToken,
          password,
        });
        return res.data;
      }
      const endpoint = mode === "register" ? "/auth/register" : "/auth/login";
      const res = await axiosPublic.post(endpoint, { name, email, password });
      return res.data;
    },
    onSuccess: (data) => {
      if (mode === "forgot") {
        setInfo(data?.message || "If an account exists for that email, a reset link has been sent.");
        return;
      }
      if (mode === "reset") {
        setInfo(data?.message || "Password updated. You can now sign in.");
        setPassword("");
        setConfirmPassword("");
        return;
      }
      loginSuccess(data.token, data.user);
      navigate(nextPath);
    },
    onError: (err) => {
      setError(err?.response?.data?.error || "Authentication failed");
    },
  });

  const handleSubmit = (e) => {
    e.preventDefault();
    setError("");
    setInfo("");

    if (mode === "reset") {
      if (!resetToken) {
        setError("Reset token is missing. Please request a new reset link.");
        return;
      }
      if (password !== confirmPassword) {
        setError("Passwords do not match.");
        return;
      }
    }

    authMutation.mutate();
  };

  return (
    <div className="relative -mb-16 min-h-[calc(100vh-6rem)] w-full overflow-hidden">

        <img
          src={"https://cdn.postandhost.site/uploads/292713605edae61798d0.jpg"}
          alt=""
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 h-full w-full object-cover"
        />
 <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-black/60 backdrop-blur-[2px]"
      />
      <Container className="relative z-10">
        <div className="relative mx-auto flex min-h-[calc(100vh-6rem)] max-w-sm items-center justify-center py-12">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute h-64 w-64 rounded-full bg-[var(--accent)]/15 blur-3xl"
          />
          <div className="relative overflow-hidden w-full rounded-2xl border border-white/60 dark:border-white/15 bg-gradient-to-br from-white/95 via-white/85 to-slate-100/90 dark:from-white/[0.09] dark:via-[var(--bg-surface)]/70 dark:to-[#0b0f17]/60 backdrop-blur-xl p-5 sm:p-6 shadow-[0_20px_60px_-15px_rgba(0,0,0,0.55),inset_0_1px_0_0_rgba(255,255,255,0.22)] space-y-4">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/60 to-transparent"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-20 -right-20 h-44 w-44 rounded-full bg-white/10 dark:bg-white/[0.06] blur-2xl"
          />
          <div className="text-center space-y-1.5">
            <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">
              {mode === "register"
                ? "Create an Account"
                : mode === "forgot"
                ? "Reset your password"
                : mode === "reset"
                ? "Set a new password"
                : `Sign in to ${brand}`}
            </h1>
            <p className="text-xs text-slate-700 dark:text-slate-400">
              {mode === "forgot"
                ? "Enter your email and we will send recovery instructions."
                : mode === "reset"
                ? "Enter your new password below."
                : "Access live sports streams, schedules, and More."}
            </p>
          </div>

          {error && (
            <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-3.5 py-2.5 text-xs text-red-400">
              {error}
            </div>
          )}
          {info && (
            <div className="rounded-xl border border-[var(--accent)]/30 bg-[var(--accent)]/10 px-3.5 py-2.5 text-xs text-[var(--accent)]">
              {info}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === "register" && (
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  Name
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Your name"
                  className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#0b0f17] px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:border-[var(--accent)] focus:outline-none"
                />
              </div>
            )}

            {mode !== "reset" && (
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  Email
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#0b0f17] px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:border-[var(--accent)] focus:outline-none"
                />
              </div>
            )}

            {mode !== "forgot" && (
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                    {mode === "reset" ? "New Password" : "Password"}
                  </label>
                  {mode === "login" && (
                    <Link
                      to="/auth/forgot"
                      className="text-[11px] font-semibold text-[color-mix(in_srgb,var(--accent)_70%,#000)] dark:text-[var(--accent)] hover:underline"
                    >
                      Forgot your password?
                    </Link>
                  )}
                </div>
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#0b0f17] px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:border-[var(--accent)] focus:outline-none"
                />
              </div>
            )}

            {mode === "reset" && (
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  Confirm Password
                </label>
                <input
                  type="password"
                  required
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#0b0f17] px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:border-[var(--accent)] focus:outline-none"
                />
              </div>
            )}

            <button
              type="submit"
              disabled={authMutation.isPending}
              className="w-full rounded-full bg-[var(--accent)] hover:bg-[var(--accent-hover)] disabled:opacity-60 py-2.5 text-sm font-bold text-slate-950 transition-colors cursor-pointer"
            >
              {authMutation.isPending
                ? "Please wait..."
                : mode === "register"
                ? "Create account"
                : mode === "forgot"
                ? "Send reset link"
                : mode === "reset"
                ? "Update password"
                : "Sign in"}
            </button>
          </form>

          <div className="text-center text-xs text-slate-700 dark:text-slate-400 space-y-2">
            {mode === "login" ? (
              <p>
                New to {brand}?{" "}
                <Link
                  to={
                    searchParams.get("next")
                      ? `/auth/register?next=${encodeURIComponent(searchParams.get("next"))}`
                      : "/auth/register"
                  }
                  className="text-[color-mix(in_srgb,var(--accent)_70%,#000)] dark:text-[var(--accent)] font-semibold hover:underline"
                >
                  Create an account
                </Link>
              </p>
            ) : (
              <p>
                Already have an account?{" "}
                <Link
                  to={
                    searchParams.get("next")
                      ? `/auth/login?next=${encodeURIComponent(searchParams.get("next"))}`
                      : "/auth/login"
                  }
                  className="text-[color-mix(in_srgb,var(--accent)_70%,#000)] dark:text-[var(--accent)] font-semibold hover:underline"
                >
                  Sign in
                </Link>
              </p>
            )}
            {/* <p>
              <Link to="/cate/soccer" className="text-slate-400 hover:text-[var(--accent)] underline">
                Browse Football Schedule without signing in
              </Link>
            </p> */}
          </div>
        </div>
      </div>
    </Container>
    </div>
  );
};

export default AuthPage;
