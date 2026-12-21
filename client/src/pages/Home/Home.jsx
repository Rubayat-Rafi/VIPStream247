import { Navigate } from "react-router";
import { useApp } from "../../context/AppContext";
import CategoryPage from "../Category/CategoryPage";

const Home = () => {
  const { user, authLoading } = useApp();

  if (authLoading) {
    return (
      <div className="mx-auto max-w-7xl px-4 sm:px-6 py-12">
        <div className="h-64 rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#111827] animate-pulse" />
      </div>
    );
  }

  // Matches centgo.to behavior: unauthenticated visitors at `/` are sent to `/auth/login`
  if (!user) {
    return <Navigate to="/auth/login" replace />;
  }

  return <CategoryPage />;
};

export default Home;
