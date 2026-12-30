import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router";
import { useApp } from "../../context/AppContext";
import { useAxiosSecure } from "../../hooks/useAxiosSecure";
import { useSiteSettings } from "../../hooks/useSiteSettings";
import { buildAffiliateUrl, recordSelectedPlan } from "../../utils/checkoutUrl";
import "./pricingTable.css";

export const DEFAULT_PRICING_HIGHLIGHTS = [];

export const PricingHighlights = ({ className = "" }) => {
  const { settings, isLoading } = useSiteSettings();
  const rawHighlights = settings?.pricingContent?.highlights;
  const highlights = Array.isArray(rawHighlights)
    ? rawHighlights.filter(Boolean)
    : [];

  if (isLoading) {
    return (
      <div
        className={`rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[var(--bg-surface)] p-4 space-y-2.5 animate-pulse ${className}`}
      >
        <div className="h-4 w-32 rounded bg-slate-200 dark:bg-white/10" />
        {[1, 2, 3, 4, 5, 6].map((n) => (
          <div key={n} className="h-3.5 w-full rounded bg-slate-200 dark:bg-white/5" />
        ))}
      </div>
    );
  }

  if (highlights.length === 0) return null;

  return (
    <div
      className={`rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[var(--bg-surface)] p-4 shadow-sm ${className}`}
    >
      <h2 className="text-sm font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-3">
        What&apos;s Included
      </h2>
      <div className="space-y-2.5">
        {highlights.map((item, idx) => (
          <p
            key={idx}
            className="flex items-start gap-2.5 text-xs leading-snug text-slate-700 dark:text-slate-200"
          >
            <span className="mt-[2px] flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[var(--accent)]/15 text-[var(--accent)] text-xs font-bold">
              ✓
            </span>
            <span>{item}</span>
          </p>
        ))}
      </div>
    </div>
  );
};

const DEFAULT_COMPARE_COLUMNS = ["Basic", "Plus", "Premium"];

const DEFAULT_COMPARE_ROWS = [
  { feature: "Picture quality", values: ["HD", "Full HD", "4K Ultra HD"] },
  { feature: "Live TV channels", values: ["100+", "300+", "500+"] },
  { feature: "Screens at a time", values: ["1", "2", "4"] },
  { feature: "Movies & series", values: ["—", "✓", "✓"] },
  { feature: "Sports channels", values: ["—", "—", "✓"] },
  { feature: "Devices", values: ["Mobile & Smart TV", "Mobile, Smart TV & TV Box", "All devices"] },
  { feature: "Support", values: ["Email", "24/7 live chat", "Priority"] },
];

const DEFAULT_PRICING_CONTENT = {
  heading: "",
  description: "",
  orderButtonText: "",
  highlights: [],
  trustLine1: "",
  trustLine2: "",
  trustLine3: "",
  showPerks: true,
  perks: [],
  showSteps: true,
  stepsTitle: "",
  steps: [],
  showCompare: true,
  compareTitle: "Compare Plans",
  compareFeatureHeader: "",
  compareColumns: DEFAULT_COMPARE_COLUMNS,
  compareRows: DEFAULT_COMPARE_ROWS,
  showFaq: true,
  faqTitle: "",
  faqs: [],
  showCta: true,
  ctaTitle: "",
  ctaDescription: "",
  ctaButtonText: "",
};

function getBillingOptions(plan) {
  if (plan?.showBillingDropdown === false) return [];
  if (!Array.isArray(plan?.billingOptions) || plan.billingOptions.length === 0) {
    return [];
  }
  return plan.billingOptions
    .map((o) => ({
      months: Math.max(1, Number(o?.months) || 1),
      price: Number(o?.price) || 0,
      label: String(o?.label || "").trim(),
    }))
    .filter((o) => o.price >= 0);
}

function getPlanMeta(plan, idx) {
  const duration = Number(plan.durationDays ?? plan.duration) || 30;
  const price = Number(plan.price ?? plan.offerPrice ?? 0);
  const originalPrice = plan.originalPrice ?? plan.regularPrice ?? null;
  const deviceLimit = Math.max(1, Number(plan.deviceLimit) || 1);
  const discountPct =
    plan.discount ||
    (originalPrice && Number(originalPrice) > price
      ? Math.round(((Number(originalPrice) - price) / Number(originalPrice)) * 100)
      : null);
  const periodLabel = plan.period ? String(plan.period) : `${duration} days`;
  const rawFeatures = Array.isArray(plan.features)
    ? plan.features.map((f) => String(f || "").trim()).filter(Boolean)
    : [];

  const rawBoldFeatures = Array.isArray(plan.boldFeatures)
    ? plan.boldFeatures.map((f) => String(f || "").trim()).filter(Boolean)
    : [];

  return {
    key: String(plan?.id || plan?._id || idx),
    name: plan.name || plan.label || "",
    tagline: String(plan.tagline || "").trim(),
    duration,
    price,
    originalPrice: originalPrice ? Number(originalPrice) : null,
    saveAmount: plan.saveAmount ? Number(plan.saveAmount) : null,
    deviceLimit,
    discountPct,
    periodLabel,
    badge: String(plan.badge || "").trim(),
    buttonText: String(plan.buttonText || "").trim(),
    pictureQuality: String(plan.pictureQuality || "").trim(),
    supportText: String(plan.supportText || "").trim(),
    boldFeatures: rawBoldFeatures,
    features: rawFeatures,
    billingOptions: getBillingOptions(plan),
  };
}

const PricingPlan = ({ isModal = false, onClose, heading, description }) => {
  const { user } = useApp();
  const axiosSecure = useAxiosSecure();
  const { settings, isLoading } = useSiteSettings();
  const navigate = useNavigate();

  const [selectedPeriodByPlan, setSelectedPeriodByPlan] = useState({});
  const [checkoutNotice, setCheckoutNotice] = useState({ type: "", text: "" });
  const [redirectUrl, setRedirectUrl] = useState("");
  const [isExtendingEarly, setIsExtendingEarly] = useState(false);

  const progressRef = useRef(null);
  const scrollBtnRef = useRef(null);

  const plans = settings?.pricingPlans || [];
  const affiliateConfig = settings?.affiliateConfig || {};
  const pricingContent = {
    ...DEFAULT_PRICING_CONTENT,
    ...(settings?.pricingContent || {}),
  };
  const effectiveHeading = String(heading ?? pricingContent.heading ?? "").trim();
  const effectiveDescription = String(
    description ?? pricingContent.description ?? ""
  ).trim();
  const orderButtonText = String(pricingContent.orderButtonText || "").trim() || "Order Now";
  const perks = Array.isArray(pricingContent.perks) ? pricingContent.perks : [];
  const steps = Array.isArray(pricingContent.steps) ? pricingContent.steps : [];
  const hasSavedCompareColumns = Array.isArray(settings?.pricingContent?.compareColumns);
  const compareTitle =
    settings?.pricingContent?.compareTitle !== undefined
      ? String(settings.pricingContent.compareTitle).trim()
      : "Compare Plans";
  const compareFeatureHeader = String(
    pricingContent.compareFeatureHeader || ""
  ).trim();
  const compareColumns = hasSavedCompareColumns
    ? settings.pricingContent.compareColumns
    : DEFAULT_COMPARE_COLUMNS;
  const compareRows =
    Array.isArray(pricingContent.compareRows) &&
    (pricingContent.compareRows.length > 0 || hasSavedCompareColumns)
      ? pricingContent.compareRows
      : DEFAULT_COMPARE_ROWS;
  const faqs = Array.isArray(pricingContent.faqs) ? pricingContent.faqs : [];

  const hasExplicitBadge = plans.some((p) => Boolean(p?.badge || p?.popular));
  const isPlanPopular = (plan, idx) => {
    if (plan?.popular || plan?.badge) return true;
    if (!hasExplicitBadge && plans.length === 3 && idx === 1) return true;
    return false;
  };

  const parsedPlans = plans.map((plan, idx) => ({
    raw: plan,
    meta: getPlanMeta(plan, idx),
    popular: isPlanPopular(plan, idx),
  }));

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
    }, 400);
    return () => clearTimeout(timer);
  }, [redirectUrl]);

  useEffect(() => {
    if (!isModal) return undefined;
    const handleKeyDown = (e) => {
      if (e.key === "Escape" && onClose) {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isModal, onClose]);

  useEffect(() => {
    if (isModal) return undefined;
    const updateScrollUi = () => {
      const bar = progressRef.current;
      const btn = scrollBtnRef.current;
      const max = document.documentElement.scrollHeight - window.innerHeight;
      const y = window.pageYOffset;
      if (bar) {
        bar.style.transform = `scaleX(${max > 0 ? Math.min(y / max, 1) : 0})`;
      }
      if (btn) {
        btn.classList.toggle("is-hidden", y > 80 || max < 80);
      }
    };
    updateScrollUi();
    window.addEventListener("scroll", updateScrollUi, { passive: true });
    window.addEventListener("resize", updateScrollUi);
    return () => {
      window.removeEventListener("scroll", updateScrollUi);
      window.removeEventListener("resize", updateScrollUi);
    };
  }, [isModal, plans.length, isLoading]);

  const handleOrderPlan = (plan) => {
    setCheckoutNotice({ type: "", text: "" });

    const token = localStorage.getItem("centgo_token");
    if (!user || !token) {
      if (onClose) onClose();
      navigate("/auth/register?next=/price");
      return;
    }

    const subEnd = user?.planExpiresAt ? new Date(user.planExpiresAt) : null;
    const isGenuinelyActive = Boolean(
      user?.hasPass && (!subEnd || subEnd > new Date())
    );

    const paymentUrl = buildAffiliateUrl(plan, user.email, affiliateConfig);
    if (!paymentUrl) {
      setCheckoutNotice({
        type: "error",
        text: "Checkout URL is not configured yet. Please set the Affiliate Base URL in Admin Dashboard → Pricing Plans.",
      });
      return;
    }

    recordSelectedPlan(axiosSecure, plan);
    setIsExtendingEarly(isGenuinelyActive);
    setRedirectUrl(paymentUrl);
  };

  if (isLoading) {
    const skeleton = (
      <div className="tvp animate-pulse">
        <div className="h-20 rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[var(--bg-surface)]" />
        <div className="mt-7 grid grid-cols-1 md:grid-cols-3 gap-5">
          {[1, 2, 3].map((n) => (
            <div
              key={n}
              className="h-[420px] rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[var(--bg-surface)]"
            />
          ))}
        </div>
      </div>
    );

    if (isModal) {
      return (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
          <div className="w-full max-w-[1000px]">{skeleton}</div>
        </div>
      );
    }
    return skeleton;
  }

  const gridModifier =
    parsedPlans.length === 1
      ? "tvp-grid--1"
      : parsedPlans.length === 2
      ? "tvp-grid--2"
      : "";

  const content = (
    <div className="tvp" style={isModal ? { padding: 0 } : undefined}>
      {/* Banner */}
      {(effectiveHeading || effectiveDescription || (isModal && onClose)) && (
        <div className="tvp-banner">
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M6 2h12v2h4v3a5 5 0 0 1-4.6 5A6 6 0 0 1 13 15.9V19h4v3H7v-3h4v-3.1A6 6 0 0 1 6.6 12 5 5 0 0 1 2 7V4h4zm0 4H4v1a3 3 0 0 0 2 2.8zm12 0v3.8A3 3 0 0 0 20 7V6z" />
          </svg>
          <div style={{ flex: 1, minWidth: 0 }}>
            {effectiveHeading &&
              (isModal ? <h2>{effectiveHeading}</h2> : <h1>{effectiveHeading}</h1>)}
            {effectiveDescription && <p>{effectiveDescription}</p>}
          </div>
          {isModal && onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close modal"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20 transition-colors cursor-pointer text-sm"
            >
              ✕
            </button>
          )}
        </div>
      )}

      {user?.hasPass && (
        <div className="tvp-alert tvp-alert--accent">
          Active plan: {user.plan}
          {user.planExpiresAt
            ? ` (expires ${new Date(user.planExpiresAt).toISOString().slice(0, 10)})`
            : ""}
        </div>
      )}

      {checkoutNotice.text && (
        <div
          className={`tvp-alert ${
            checkoutNotice.type === "error" ? "tvp-alert--error" : "tvp-alert--accent"
          }`}
        >
          {checkoutNotice.text}
        </div>
      )}

      {!user && (
        <div className="tvp-alert tvp-alert--accent tvp-alert--row">
          <span>Sign up or log in to choose a plan and start streaming.</span>
          <Link to="/auth/register?next=/price" onClick={() => onClose && onClose()}>
            Sign up now
          </Link>
        </div>
      )}

      {/* Plans Grid */}
      {parsedPlans.length === 0 ? (
        <div className="tvp-alert" style={{ textAlign: "center", padding: "36px 20px" }}>
          No pricing plans configured yet.
        </div>
      ) : (
        <div
          id="tvp"
          className={`tvp-grid ${gridModifier} ${isModal ? "tvp-grid--modal" : ""}`}
        >
          {parsedPlans.map(({ raw, meta, popular }) => {
            const badgeText = meta.badge;
            const billingOptions = meta.billingOptions;
            const hasBillingDropdown = billingOptions.length > 0;
            const matchedDefaultIdx = billingOptions.findIndex(
              (o) => Math.abs(o.price - meta.price) < 0.01
            );
            const defaultOptIdx = matchedDefaultIdx >= 0 ? matchedDefaultIdx : 0;
            const rawIdx = selectedPeriodByPlan[meta.key] ?? defaultOptIdx;
            const selectedIdx =
              rawIdx >= 0 && rawIdx < billingOptions.length ? rawIdx : defaultOptIdx;
            const activeOpt = hasBillingDropdown ? billingOptions[selectedIdx] : null;
            const lowestOptPrice = hasBillingDropdown
              ? Math.min(...billingOptions.map((o) => o.price))
              : meta.price;
            const displayPrice = activeOpt ? activeOpt.price : meta.price;
            const displayPeriod = activeOpt
              ? activeOpt.months === 1
                ? "1 month"
                : `${activeOpt.months} months`
              : meta.periodLabel;

            const saveText = meta.discountPct
              ? `Save ${meta.discountPct}%`
              : meta.saveAmount
              ? `Save $${meta.saveAmount.toFixed(2)}`
              : "";

            return (
              <div key={meta.key} className={`tvp-card${popular ? " popular" : ""}`}>
                <div className="tvp-head">
                  {badgeText && <span className="tvp-badge">{badgeText}</span>}
                  {isModal ? <h3>{meta.name}</h3> : <h2>{meta.name}</h2>}
                  {meta.tagline && <p>{meta.tagline}</p>}
                </div>

                <div className="tvp-body">
                  <div className="tvp-price" aria-live="polite">
                    {meta.originalPrice && meta.originalPrice > displayPrice && (
                      <span className="tvp-orig">${meta.originalPrice.toFixed(2)}</span>
                    )}
                    <span className="tvp-amount">${displayPrice.toFixed(2)}</span>
                    <small>/{displayPeriod}</small>
                    {hasBillingDropdown && billingOptions.length > 1 && (
                      <span className="tvp-note">
                        {displayPrice > lowestOptPrice
                          ? `As low as $${lowestOptPrice.toFixed(2)} on longer plans`
                          : "Our lowest price"}
                      </span>
                    )}
                  </div>

                  {hasBillingDropdown && (
                    <label className="tvp-label">
                      Choose billing period
                      <div className="tvp-select-wrap">
                        <select
                          aria-label={`Billing period for ${meta.name}`}
                          value={selectedIdx}
                          onChange={(e) =>
                            setSelectedPeriodByPlan((prev) => ({
                              ...prev,
                              [meta.key]: Number(e.target.value),
                            }))
                          }
                        >
                          {billingOptions.map((opt, optIdx) => (
                            <option key={optIdx} value={optIdx}>
                              {opt.label ||
                                `$${opt.price.toFixed(2)} per month (${opt.months} ${
                                  opt.months === 1 ? "month" : "months"
                                })`}
                            </option>
                          ))}
                        </select>
                        <svg
                          className="tvp-select-arrow"
                          viewBox="0 0 12 8"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2"
                          aria-hidden="true"
                        >
                          <path strokeLinecap="round" strokeLinejoin="round" d="M1 1l5 5 5-5" />
                        </svg>
                      </div>
                    </label>
                  )}

                  {saveText && (
                    <div className="tvp-save" aria-live="polite">
                      {saveText}
                    </div>
                  )}

                  <button
                    type="button"
                    className="tvp-btn"
                    onClick={() => handleOrderPlan(raw)}
                  >
                    {meta.buttonText || orderButtonText}
                  </button>

                  {(meta.boldFeatures.length > 0 || meta.features.length > 0) && (
                    <ul>
                      {meta.boldFeatures.map((feat, i) => (
                        <li key={`b-${i}`} className="bold">
                          {feat}
                        </li>
                      ))}
                      {meta.features.map((feat, i) => (
                        <li key={`f-${i}`}>{feat}</li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Extra sections (full pricing page only) */}
      {!isModal && (
        <>
          {pricingContent.showPerks !== false && perks.length > 0 && (
            <section className="tvp-section">
              <div className="tvp-perks">
                {perks.map((perk, idx) => (
                  <div key={idx} className="tvp-box">
                    <b>{perk.title}</b>
                    <span>{perk.subtitle}</span>
                  </div>
                ))}
              </div>
            </section>
          )}

          {pricingContent.showSteps !== false && steps.length > 0 && (
            <section className="tvp-section">
              {pricingContent.stepsTitle && (
                <h2 className="tvp-title">{pricingContent.stepsTitle}</h2>
              )}
              <div className="tvp-steps">
                {steps.map((step, idx) => (
                  <div key={idx} className="tvp-box">
                    <i className="tvp-num">{idx + 1}</i>
                    <b>{step.title}</b>
                    <span>{step.subtitle}</span>
                  </div>
                ))}
              </div>
            </section>
          )}

          {pricingContent.showCompare !== false &&
            compareColumns.length > 0 &&
            compareRows.length > 0 && (
              <section className="tvp-section">
                {compareTitle && <h2 className="tvp-title">{compareTitle}</h2>}
                <div className="tvp-compare-wrap">
                  <table className="tvp-compare">
                    <thead>
                      <tr>
                        <th scope="col" className="tvp-compare-feature-head">
                          {compareFeatureHeader || <span hidden>Feature</span>}
                        </th>
                        {compareColumns.map((col, colIdx) => (
                          <th
                            key={`${col}-${colIdx}`}
                            scope="col"
                            className={
                              colIdx === 1 && compareColumns.length === 3
                                ? "is-popular"
                                : undefined
                            }
                          >
                            {col}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {compareRows.map((row, rIdx) => (
                        <tr key={rIdx}>
                          <th scope="row">{row.feature}</th>
                          {compareColumns.map((_, colIdx) => (
                            <td key={colIdx}>{row.values?.[colIdx] || "—"}</td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            )}

          {pricingContent.showFaq !== false && faqs.length > 0 && (
            <section className="tvp-section">
              {pricingContent.faqTitle && (
                <h2 className="tvp-title">{pricingContent.faqTitle}</h2>
              )}
              <div className="tvp-faq">
                {faqs.map((item, idx) => (
                  <details key={idx}>
                    <summary>{item.q}</summary>
                    <p>{item.a}</p>
                  </details>
                ))}
              </div>
            </section>
          )}

          {pricingContent.showCta !== false &&
            (pricingContent.ctaTitle ||
              pricingContent.ctaDescription ||
              pricingContent.ctaButtonText) && (
              <div className="tvp-cta">
                {pricingContent.ctaTitle && <h2>{pricingContent.ctaTitle}</h2>}
                {pricingContent.ctaDescription && (
                  <p>{pricingContent.ctaDescription}</p>
                )}
                {pricingContent.ctaButtonText && (
                  <a href="#tvp">{pricingContent.ctaButtonText}</a>
                )}
              </div>
            )}

          <div ref={progressRef} className="tvp-progress" aria-hidden="true" />
          <button
            ref={scrollBtnRef}
            type="button"
            className="tvp-scroll"
            onClick={() => window.scrollBy({ top: window.innerHeight * 0.8, behavior: "smooth" })}
          >
            Scroll for more
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M5 9l7 7 7-7" />
            </svg>
          </button>
        </>
      )}

      {/* Checkout Redirect Overlay */}
      {redirectUrl && (
        <div className="fixed inset-0 z-[70] flex flex-col items-center justify-center bg-[#090e1a] px-4 text-center text-white">
          <div className="relative mb-5 flex h-20 w-24 items-center justify-center">
            <div className="absolute inset-0 rounded-full bg-orange-500/15 blur-xl" />
            <div
              style={{ animation: "fly-trail 0.8s ease-in-out infinite" }}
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
              style={{ animation: "fly-glide 0.8s ease-in-out infinite" }}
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
            <a href={redirectUrl} className="font-semibold text-orange-400 hover:underline">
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
    </div>
  );

  if (isModal) {
    return (
      <div
        className="fixed inset-0 z-[60] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 overflow-y-auto"
        onClick={onClose}
      >
        <div
          className="relative w-full max-w-[1000px] my-auto rounded-2xl border border-slate-200 dark:border-white/10 bg-[var(--bg-primary)] p-4 sm:p-6 shadow-2xl max-h-[90vh] overflow-y-auto"
          onClick={(e) => e.stopPropagation()}
        >
          {content}
        </div>
      </div>
    );
  }

  return content;
};

export default PricingPlan;
