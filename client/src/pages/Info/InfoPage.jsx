import { useState } from "react";
import { Link } from "react-router";
import Container from "../../components/container/Container";
import { useSiteSettings } from "../../hooks/useSiteSettings";
import { useApp } from "../../context/AppContext";
import {
  ABOUT_AT_A_GLANCE,
  ABOUT_SECTIONS,
  FAQ_CATEGORIES,
  PRIVACY_SECTIONS,
  REFUND_SECTIONS,
} from "./infoData";

function applyBrand(text, brand) {
  if (typeof text !== "string") return text;
  return text.replace(/\bCent\s?Go\b/gi, brand);
}

const COMPARISON_ROWS = [
  { service: "Live streams?", centgo: "✓", free: "Yes", official: "✕" },
  {
    service: "Quality",
    centgo: "Your choice, from 240p to 1080p",
    free: "Varies",
    official: "Your choice",
  },
  { service: "Reliability?", centgo: "Great", free: "Bad", official: "Great" },
  { service: "No Flash required?", centgo: "✓", free: "✕", official: "✕" },
  { service: "Multi-source feeds", centgo: "✓", free: "✕", official: "✕" },
  { service: "No blackouts?", centgo: "✓", free: "✕", official: "✕" },
  { service: "Feeds", centgo: "All official", free: "Varies", official: "All official" },
  { service: "24/7 channels", centgo: "Live TV included", free: "✓", official: "None" },
];

function renderCellValue(val, isCentGo = false) {
  if (val === "✓") {
    return (
      <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-[var(--accent)]/15 text-[var(--accent)] font-bold">
        ✓
      </span>
    );
  }
  if (val === "✕") {
    return (
      <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-red-500/10 text-red-400 font-bold">
        ✕
      </span>
    );
  }
  return (
    <span className={isCentGo ? "font-semibold text-slate-900 dark:text-white" : ""}>
      {val}
    </span>
  );
}

function PolicySections({ title, subtitle, sections, brand }) {
  return (
    <Container>
      <div className="mx-auto max-w-4xl py-10 sm:py-12 space-y-6">
        <div className="space-y-2">
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">
            {title}
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">{subtitle}</p>
        </div>

        <div className="space-y-4">
          {sections.map((sec) => (
            <section
              key={sec.title}
              className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[var(--bg-surface)] p-4 sm:p-5 space-y-2.5"
            >
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                {applyBrand(sec.title, brand)}
              </h2>
              {sec.bullets && (
                <ul className="space-y-1.5 text-xs text-slate-600 dark:text-slate-300">
                  {sec.bullets.map((b) => (
                    <li key={b} className="flex items-start gap-2.5">
                      <span className="mt-2 h-1.5 w-1.5 rounded-full bg-[var(--accent)] shrink-0" />
                      <span>{applyBrand(b, brand)}</span>
                    </li>
                  ))}
                </ul>
              )}
              {sec.paragraphs?.map((p) => (
                <p key={p} className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                  {applyBrand(p, brand)}
                </p>
              ))}
            </section>
          ))}
        </div>
      </div>
    </Container>
  );
}

const InfoPage = ({ pageKey = "why-us" }) => {
  const [openFaq, setOpenFaq] = useState("0-0");
  const { brand } = useSiteSettings();
  const { user } = useApp();

  if (pageKey === "why-us") {
    return (
      <Container>
        <div className="mx-auto max-w-4xl py-12 space-y-8">
          <div className="text-center space-y-2">
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">
              Why choose {brand}?
            </h1>
            <p className="text-sm text-slate-500 dark:text-slate-400">Let&apos;s compare.</p>
          </div>

          <div className="overflow-x-auto rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[var(--bg-surface)] shadow-xl">
            <table className="w-full min-w-[520px] text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-white/10 text-xs uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  <th className="px-4 py-3 font-semibold">Service</th>
                  <th className="px-4 py-3 font-bold text-[var(--accent)] bg-[var(--accent)]/10">{brand}</th>
                  <th className="px-4 py-3 font-semibold">Free sites</th>
                  <th className="px-4 py-3 font-semibold">Official apps</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-white/[0.06] text-xs">
                {COMPARISON_ROWS.map((row) => (
                  <tr
                    key={row.service}
                    className="hover:bg-slate-50 dark:hover:bg-white/[0.02] transition-colors"
                  >
                    <td className="px-4 py-2.5 font-medium text-slate-800 dark:text-slate-200">
                      {row.service}
                    </td>
                    <td className="px-4 py-2.5 bg-[var(--accent)]/5">{renderCellValue(row.centgo, true)}</td>
                    <td className="px-4 py-2.5 text-slate-600 dark:text-slate-400">
                      {renderCellValue(row.free)}
                    </td>
                    <td className="px-4 py-2.5 text-slate-600 dark:text-slate-400">
                      {renderCellValue(row.official)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3">
            <Link
              to="/price"
              className="rounded-full bg-[var(--accent)] hover:bg-[var(--accent-hover)] px-5 py-2 text-xs font-bold text-slate-950 transition-colors"
            >
              See plans
            </Link>
            {user ? (
              <Link
                to="/account"
                className="rounded-full border border-slate-300 dark:border-white/15 px-5 py-2 text-xs font-semibold text-slate-800 dark:text-white hover:border-[var(--accent)] transition-colors"
              >
                My account
              </Link>
            ) : (
              <Link
                to="/auth/register"
                className="rounded-full border border-slate-300 dark:border-white/15 px-5 py-2 text-xs font-semibold text-slate-800 dark:text-white hover:border-[var(--accent)] transition-colors"
              >
                Create account
              </Link>
            )}
          </div>
        </div>
      </Container>
    );
  }

  if (pageKey === "about-us") {
    return (
      <Container>
        <div className="mx-auto max-w-4xl py-10 sm:py-12 space-y-8">
          <div className="space-y-2">
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">
              About {brand}
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Independent browser-based live sports &amp; TV streaming since 2021.
            </p>
          </div>

          <div className="space-y-4">
            {ABOUT_SECTIONS.map((sec) => (
              <section
                key={sec.heading}
                className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[var(--bg-surface)] p-4 sm:p-5 space-y-2.5"
              >
                <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                  {applyBrand(sec.heading, brand)}
                </h2>
                {sec.paragraphs?.map((p) => (
                  <p key={p} className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                    {applyBrand(p, brand)}
                  </p>
                ))}
                {sec.bullets && (
                  <ul className="space-y-1.5 text-xs text-slate-600 dark:text-slate-300">
                    {sec.bullets.map((b) => (
                      <li key={b} className="flex items-start gap-2.5">
                        <span className="mt-2 h-1.5 w-1.5 rounded-full bg-[var(--accent)] shrink-0" />
                        <span>{applyBrand(b, brand)}</span>
                      </li>
                    ))}
                  </ul>
                )}
                {sec.footerNote && (
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {applyBrand(sec.footerNote, brand)}{" "}
                    {sec.footerLink && (
                      <Link to={sec.footerLink.to} className="text-[var(--accent)] font-semibold hover:underline">
                        {sec.footerLink.label}
                      </Link>
                    )}
                  </p>
                )}
              </section>
            ))}
          </div>

          {/* At a glance */}
          <section className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[var(--bg-surface)] overflow-hidden">
            <div className="border-b border-slate-200 dark:border-white/10 px-6 py-3 text-sm font-bold text-slate-900 dark:text-white">
              At a glance
            </div>
            <div className="divide-y divide-slate-200 dark:divide-white/[0.06] text-xs">
              {ABOUT_AT_A_GLANCE.map((row) => (
                <div
                  key={row.label}
                  className="flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-5 px-5 py-2.5"
                >
                  <div className="sm:w-32 shrink-0 font-semibold text-slate-500 dark:text-slate-400">
                    {row.label}
                  </div>
                  <div className="text-slate-900 dark:text-white">{applyBrand(row.value, brand)}</div>
                </div>
              ))}
            </div>
          </section>
        </div>
      </Container>
    );
  }

  if (pageKey === "faq") {
    return (
      <Container>
        <div className="mx-auto max-w-4xl py-10 sm:py-12 space-y-8">
          <div className="space-y-2">
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">
              Frequently Asked Questions
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Still need help? Live chat 24/7, or email{" "}
              <a href="mailto:support@centgo.to" className="text-[var(--accent)] hover:underline">
                support@centgo.to
              </a>
              .
            </p>
          </div>

          <div className="space-y-6">
            {FAQ_CATEGORIES.map((group, gIdx) => (
              <section key={group.category} className="space-y-2.5">
                <h2 className="text-sm font-bold text-[var(--accent)] px-1">{group.category}</h2>
                <div className="divide-y divide-slate-200 dark:divide-white/[0.06] rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[var(--bg-surface)] overflow-hidden">
                  {group.items.map((item, iIdx) => {
                    const key = `${gIdx}-${iIdx}`;
                    const isOpen = openFaq === key;
                    return (
                      <div key={item.q}>
                        <button
                          type="button"
                          onClick={() => setOpenFaq(isOpen ? "" : key)}
                          className="flex w-full items-center justify-between gap-4 px-4 py-3 text-left text-xs font-semibold text-slate-900 dark:text-white hover:bg-slate-50 dark:hover:bg-white/[0.02] cursor-pointer"
                        >
                          <span>{applyBrand(item.q, brand)}</span>
                          <svg
                            className={`h-4 w-4 shrink-0 text-slate-400 transition-transform ${
                              isOpen ? "rotate-180 text-[var(--accent)]" : ""
                            }`}
                            fill="none"
                            viewBox="0 0 24 24"
                            stroke="currentColor"
                            strokeWidth={2}
                          >
                            <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
                          </svg>
                        </button>
                        {isOpen && (
                          <div className="px-4 pb-3 text-xs leading-relaxed text-slate-600 dark:text-slate-300 space-y-2">
                            <p>{applyBrand(item.a, brand)}</p>
                            {item.link && (
                              <Link
                                to={item.link.to}
                                className="inline-block text-xs font-semibold text-[var(--accent)] hover:underline"
                              >
                                {item.link.label} →
                              </Link>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </section>
            ))}
          </div>
        </div>
      </Container>
    );
  }

  if (pageKey === "privacy-policy") {
    return (
      <PolicySections
        title="Privacy Policy"
        subtitle={`How ${brand} collects, uses, and protects your information.`}
        sections={PRIVACY_SECTIONS}
        brand={brand}
      />
    );
  }

  return (
    <PolicySections
      title="Refund Policy"
      subtitle="Transparent 24-hour no-questions-asked and 7-day fault-based refund coverage."
      sections={REFUND_SECTIONS}
      brand={brand}
    />
  );
};

export default InfoPage;
