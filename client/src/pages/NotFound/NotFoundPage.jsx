import { Link } from "react-router";
import { usePageMeta } from "../../hooks/usePageMeta";

const NotFoundPage = () => {
  usePageMeta({ title: "404 — Page Not Found", noIndex: true });

  return (
    <div className="min-h-[75vh] flex items-center justify-center bg-[var(--bg-primary)] text-[var(--text-primary)] px-4 py-16">
      <div className="max-w-md w-full rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[var(--bg-surface)] p-8 text-center space-y-4 shadow-xl">
        <div className="text-5xl font-black tracking-tight text-[var(--accent)]">404</div>
        <h1 className="text-xl font-extrabold text-slate-900 dark:text-white">
          Page Not Found
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          The page you are looking for doesn&apos;t exist or has been moved.
        </p>
        <div className="pt-2">
          <Link
            to="/"
            className="inline-block rounded-full bg-[var(--accent)] hover:bg-[var(--accent-hover)] px-6 py-2.5 text-xs font-bold text-slate-950 transition-colors"
          >
            Back to Home
          </Link>
        </div>
      </div>
    </div>
  );
};

export default NotFoundPage;
