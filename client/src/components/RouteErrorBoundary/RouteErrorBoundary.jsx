import { useEffect } from "react";
import { useRouteError } from "react-router";

const CHUNK_RELOAD_KEY = "viaplaycast_chunk_reload";

function isChunkLoadError(error) {
  const message = String(error?.message || error || "");
  return (
    error?.name === "ChunkLoadError" ||
    /Failed to fetch dynamically imported module|Importing a module script failed|Loading chunk/i.test(
      message
    )
  );
}

const RouteErrorBoundary = () => {
  const error = useRouteError();
  const isChunkError = isChunkLoadError(error);

  useEffect(() => {
    if (!isChunkError) return;
    try {
      const lastReload = Number(window.sessionStorage.getItem(CHUNK_RELOAD_KEY) || 0);
      if (!lastReload || Date.now() - lastReload > 10000) {
        window.sessionStorage.setItem(CHUNK_RELOAD_KEY, String(Date.now()));
        window.location.reload();
      }
    } catch {
      // Ignore storage errors in restricted browsing contexts
    }
  }, [isChunkError]);

  const handleReload = () => {
    try {
      window.sessionStorage.removeItem(CHUNK_RELOAD_KEY);
    } catch {
      // Ignore storage errors
    }
    window.location.reload();
  };

  return (
    <div className="min-h-screen w-full flex items-center justify-center bg-[var(--bg-primary)] px-4 py-12 text-slate-900 dark:text-white">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-white/10 bg-[var(--bg-surface)] p-6 sm:p-8 text-center shadow-2xl space-y-4">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[var(--accent)]/15 text-[var(--accent)]">
          <svg
            aria-hidden="true"
            className="h-6 w-6"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth={2}
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M12 9v3.75m9-.75a9 9 0 11-18 0 9 9 0 0118 0zm-9 3.75h.008v.008H12v-.008z"
            />
          </svg>
        </div>

        <div className="space-y-1.5">
          <h1 className="text-xl font-extrabold text-slate-900 dark:text-white">
            Something went wrong
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            {isChunkError
              ? "A newer version of the site is available. Please reload the page to continue."
              : "We ran into an unexpected issue loading this page. Try reloading or return home."}
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          <button
            type="button"
            onClick={handleReload}
            className="rounded-xl bg-[var(--accent)] px-4 py-2 text-sm font-bold text-slate-950 transition-opacity hover:opacity-90 cursor-pointer"
          >
            Reload Page
          </button>
          <button
            type="button"
            onClick={() => window.location.assign("/")}
            className="rounded-xl border border-slate-200 dark:border-white/15 bg-transparent px-4 py-2 text-sm font-semibold text-slate-700 dark:text-slate-200 transition-colors hover:bg-slate-100 dark:hover:bg-white/5 cursor-pointer"
          >
            Go Home
          </button>
        </div>
      </div>
    </div>
  );
};

export default RouteErrorBoundary;
