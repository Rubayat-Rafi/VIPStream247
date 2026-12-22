import { useEffect, useState } from "react";
import { useNavigate } from "react-router";
import Container from "../../components/container/Container";
import { useApp } from "../../context/AppContext";
import { useAxiosSecure } from "../../hooks/useAxiosSecure";
import { useSiteSettings } from "../../hooks/useSiteSettings";
import { usePageMeta } from "../../hooks/usePageMeta";
import { buildAffiliateUrl, recordSelectedPlan } from "../../utils/checkoutUrl";

const SHARED_FEATURES = [
  { text: "Instant Account Activation", color: "bg-[var(--accent)]" },
  { text: "Access to Over 321+ TV Channels", color: "bg-blue-500" },
  { text: "Pay-Per-View (PPV) Events", color: "bg-amber-500" },
  { text: "No Geo-restriction", color: "bg-red-500" },
  { text: "Easy Setup on All Your Devices", color: "bg-teal-500" },
];

const PricingPage = () => {
  const axiosSecure = useAxiosSecure();
  const { user } = useApp();
  const { brand, settings, isLoading } = useSiteSettings();
  usePageMeta({
    title: `Plans & Pricing — ${brand}`,
    description: `Choose your live sports streaming pass on ${brand}. Instant activation, multi-device access, and PPV events included.`,
  });
  const navigate = useNavigate();
  const [selectedId, setSelectedId] = useState(null);
  const [checkoutNotice, setCheckoutNotice] = useState({ type: "", text: "" });
  const [redirectUrl, setRedirectUrl] = useState("");
  const [isExtendingEarly, setIsExtendingEarly] = useState(false);

  useEffect(() => {
    const onPageShow = (e) => {
      if (e.persisted) setRedirectUrl("");
    };
    window.addEventListener("pageshow", onPageShow);
    return () => window.removeEventListener("pageshow", onPageShow);
  }, []);

  useEffect(() => {
    if (!redirectUrl) return undefined;
    const timer = setTimeout(() => {
      window.location.assign(redirectUrl);
    }, 1200);
    return () => clearTimeout(timer);
  }, [redirectUrl]);

  const plans = settings?.pricingPlans || [];
  const affiliateConfig = settings?.affiliateConfig || {};

  const selectedPlan =
    plans.find((p) => p.id === selectedId) ||
    plans.find((p) => p.badge?.toUpperCase() === "MOST POPULAR") ||
    plans[0];

  const handleCheckout = () => {
    if (!selectedPlan) return;
    setCheckoutNotice({ type: "", text: "" });

    const token = localStorage.getItem("centgo_token");
    if (!user || !token) {
      navigate("/auth/register?next=/price");
      return;
    }

    const subEnd = user?.planExpiresAt ? new Date(user.planExpiresAt) : null;
    const isGenuinelyActive = Boolean(
      user?.hasPass && (!subEnd || subEnd > new Date())
    );

    const paymentUrl = buildAffiliateUrl(selectedPlan, user.email, affiliateConfig);
    if (!paymentUrl) {
      setCheckoutNotice({
        type: "error",
        text: "Checkout URL is not configured yet. Please set the Affiliate Base URL in Admin Dashboard → Pricing Plans.",
      });
      return;
    }

    // Fire-and-forget plan click tracking (never blocks checkout redirect)
    recordSelectedPlan(axiosSecure, selectedPlan);

    setIsExtendingEarly(isGenuinelyActive);
    setRedirectUrl(paymentUrl);
  };

  return (
    <Container>
      <div className="mx-auto max-w-4xl py-8 sm:py-12 space-y-6">
        {/* Heading */}
        <div className="text-center space-y-1.5">
          <h1 className="text-2xl sm:text-3xl font-extrabold uppercase tracking-wide text-slate-900 dark:text-white">
            CHOOSE YOUR PASS
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
            Secure checkout • Instant access
          </p>
        </div>

        {/* Active Plan Status Banner */}
        <div className="rounded-xl border border-[var(--accent)]/20 bg-[var(--accent)]/10 px-4 py-3 text-xs sm:text-sm font-medium text-slate-800 dark:text-[var(--accent)]">
          {user?.hasPass
            ? `Active plan: ${user.plan}${
                user.planExpiresAt
                  ? ` (expires ${new Date(user.planExpiresAt).toISOString().slice(0, 10)})`
                  : ""
              }`
            : "No active plan"}
        </div>

        {isLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-5">
            {[1, 2, 3].map((n) => (
              <div key={n} className="h-64 rounded-2xl bg-slate-200 dark:bg-white/5 animate-pulse" />
            ))}
          </div>
        ) : plans.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[var(--bg-surface)] p-8 text-center text-sm text-slate-400">
            No pricing plans configured yet.
          </div>
        ) : (
          <>
            {/* Dynamic Selectable Plan Cards */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-5 pt-2">
              {plans.map((plan) => {
                const isSelected = selectedPlan?.id === plan.id;
                const badgeIsRed =
                  plan.badgeColor === "red" || plan.badge?.toUpperCase() === "BEST VALUE";

                return (
                  <button
                    key={plan.id}
                    type="button"
                    onClick={() => {
                      setSelectedId(plan.id);
                      setCheckoutNotice({ type: "", text: "" });
                    }}
                    className={`relative flex flex-col items-center text-center rounded-2xl border-2 p-6 transition-all cursor-pointer bg-white dark:bg-[var(--bg-surface)] ${
                      isSelected
                        ? "border-red-500 shadow-lg shadow-red-500/10"
                        : "border-[var(--accent)]/70 hover:border-[var(--accent)]"
                    }`}
                  >
                    {plan.badge && (
                      <span
                        className={`absolute -top-3 rounded-full px-3 py-0.5 text-[10px] font-extrabold uppercase tracking-wider ${
                          badgeIsRed
                            ? "bg-red-500 text-white"
                            : "bg-[var(--accent)] text-slate-950"
                        }`}
                      >
                        {plan.badge}
                      </span>
                    )}

                    <div className="text-sm font-bold text-slate-900 dark:text-white">
                      {plan.label || plan.name}
                    </div>

                    <div className="mt-2 flex items-baseline justify-center gap-2">
                      <span
                        className={`text-3xl font-extrabold ${
                          isSelected ? "text-red-500" : "text-slate-900 dark:text-white"
                        }`}
                      >
                        ${Number(plan.price).toFixed(2)}
                      </span>
                      {plan.originalPrice && (
                        <span className="text-sm text-slate-400 line-through">
                          ${Number(plan.originalPrice).toFixed(2)}
                        </span>
                      )}
                    </div>

                    {plan.saveAmount && (
                      <div className="mt-1 text-xs font-bold text-[var(--accent)]">
                        save ${Number(plan.saveAmount).toFixed(2)}
                      </div>
                    )}

                    <div className="mt-3 flex flex-col items-center gap-1.5">
                      <span className="rounded-md bg-slate-100 dark:bg-white/10 px-2.5 py-0.5 text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                        Live
                      </span>
                      <span className="rounded-md bg-slate-100 dark:bg-white/10 px-2.5 py-0.5 text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                        PPV
                      </span>
                    </div>

                    <div className="mt-4 space-y-1 text-xs">
                      <div className="flex items-center justify-center gap-1.5 font-medium text-[var(--accent)]">
                        <span className="flex h-4 w-4 items-center justify-center rounded-full bg-[var(--accent)] text-[10px] text-white font-bold">
                          ✓
                        </span>
                        <span>One-time payment</span>
                      </div>
                      {plan.monthlyNote && (
                        <div className="flex items-center justify-center gap-1.5 text-slate-500 dark:text-slate-400">
                          <span className="flex h-4 w-4 items-center justify-center rounded-full bg-slate-400/30 text-[10px] font-bold">
                            ✓
                          </span>
                          <span>{plan.monthlyNote}</span>
                        </div>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Bottom 2-Column Features + Checkout Box */}
            {selectedPlan && (
              <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start pt-2">
                <ul className="md:col-span-7 space-y-3 text-xs sm:text-sm text-slate-700 dark:text-slate-200">
                  <li className="flex items-start gap-3">
                    <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-purple-600 text-[11px] font-bold text-white">
                      ✓
                    </span>
                    <span>
                      <strong className="text-red-500">{selectedPlan.label || selectedPlan.name}</strong>{" "}
                      Premium Pass: 24/7 Free Customer Support
                    </span>
                  </li>
                  {SHARED_FEATURES.map((f) => (
                    <li key={f.text} className="flex items-start gap-3">
                      <span
                        className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full ${f.color} text-[11px] font-bold text-white`}
                      >
                        ✓
                      </span>
                      <span>{f.text}</span>
                    </li>
                  ))}
                </ul>

                <div className="md:col-span-5 rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[var(--bg-surface)] p-5 space-y-3 shadow-sm">
                  <div className="text-sm font-medium text-slate-700 dark:text-slate-200">
                    {selectedPlan.label || selectedPlan.name} ·{" "}
                    <strong className="text-slate-900 dark:text-white">
                      ${Number(selectedPlan.price).toFixed(2)}
                    </strong>
                  </div>

                  <button
                    type="button"
                    onClick={handleCheckout}
                    className="w-full rounded-full bg-[var(--accent)] hover:bg-[var(--accent-hover)] py-2.5 text-sm font-bold text-slate-950 transition-colors cursor-pointer"
                  >
                    Pay with card
                  </button>

                  {checkoutNotice.text && (
                    <div
                      className={`rounded-xl border px-3 py-2 text-[11px] leading-relaxed ${
                        checkoutNotice.type === "error"
                          ? "border-red-500/30 bg-red-500/10 text-red-400"
                          : checkoutNotice.type === "info"
                          ? "border-amber-500/30 bg-amber-500/10 text-amber-400"
                          : "border-[var(--accent)]/30 bg-[var(--accent)]/10 text-[var(--accent)]"
                      }`}
                    >
                      {checkoutNotice.text}
                    </div>
                  )}

                  <p className="text-[11px] leading-relaxed text-slate-400">
                    Secure card checkout on our payment partner&apos;s site.
                  </p>
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {redirectUrl && (
        <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#090e1a] px-4 text-center text-white">
          {/* Fly-type animation */}
          <div className="relative mb-5 flex h-20 w-24 items-center justify-center">
            <div className="absolute inset-0 rounded-full bg-orange-500/15 blur-xl" />
            <div
              style={{ animation: "fly-trail 1.4s ease-in-out infinite" }}
              className="mr-1 flex flex-col items-end gap-1.5"
            >
              <span className="h-0.5 w-6 rounded-full bg-orange-400/80" />
              <span className="h-0.5 w-4 rounded-full bg-orange-400/50" />
              <span className="h-0.5 w-2.5 rounded-full bg-orange-400/30" />
            </div>
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth={1.8}
              style={{ animation: "fly-glide 1.4s ease-in-out infinite" }}
              className="relative h-10 w-10 text-orange-400 drop-shadow-[0_0_12px_rgba(251,146,60,0.45)]"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M22 2L11 13M22 2l-7 20-4-9-9-4 20-7z"
              />
            </svg>
          </div>

          <h2 className="text-lg sm:text-xl font-bold tracking-tight text-white">
            Redirecting you...
          </h2>
          <p className="mt-1.5 text-xs sm:text-sm text-slate-400">
            Please wait while we take you to your destination.
          </p>
          {isExtendingEarly && (
            <p className="mt-1 text-xs text-[var(--accent)]">
              Extending early: your remaining days will be added to the new plan.
            </p>
          )}
          <p className="mt-4 text-xs sm:text-sm text-slate-400">
            If you are not redirected,{" "}
            <a
              href={redirectUrl}
              className="font-semibold text-orange-400 hover:underline"
            >
              click here
            </a>
            .
          </p>
          <button
            type="button"
            onClick={() => setRedirectUrl("")}
            className="mt-5 rounded-full border border-white/15 px-4 py-1.5 text-xs text-slate-400 hover:text-white cursor-pointer"
          >
            Back to plans
          </button>
        </div>
      )}
    </Container>
  );
};

export default PricingPage;
