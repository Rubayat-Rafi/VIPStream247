import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useAxiosPublic } from "../../hooks/useAxiosPublic";
import { useAxiosSecure } from "../../hooks/useAxiosSecure";

const CategoriesPage = () => {
  const axiosPublic = useAxiosPublic();
  const axiosSecure = useAxiosSecure();
  const queryClient = useQueryClient();

  const [catName, setCatName] = useState("");
  const [catSlug, setCatSlug] = useState("");
  const [catDbSport, setCatDbSport] = useState("");
  const [catIcon, setCatIcon] = useState("🏆");
  const [catPrimary, setCatPrimary] = useState(true);

  const { data: sports = [] } = useQuery({
    queryKey: ["sports"],
    queryFn: async () => (await axiosPublic.get("/sports")).data?.sports || [],
  });

  const createMutation = useMutation({
    mutationFn: (payload) => axiosSecure.post("/admin/sports", payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["sports"] });
      setCatName("");
      setCatSlug("");
      setCatDbSport("");
      setCatIcon("🏆");
    },
  });

  const togglePrimaryMutation = useMutation({
    mutationFn: ({ id, primary }) => axiosSecure.put(`/admin/sports/${id}`, { primary }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["sports"] }),
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => axiosSecure.delete(`/admin/sports/${id}`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["sports"] }),
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">Categories (Sports)</h1>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Create and organize sports categories shown in the Navbar and More dropdown.
        </p>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createMutation.mutate({
              name: catName,
              slug: catSlug || undefined,
              dbSport: catDbSport || catName,
              icon: catIcon,
              primary: catPrimary,
            });
          }}
          className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#11151e] p-5 space-y-4 h-fit"
        >
          <h2 className="text-sm font-bold text-slate-900 dark:text-white">Create Category</h2>
          <div className="space-y-3 text-xs">
            <div>
              <label className="block text-slate-500 mb-1">Display Name *</label>
              <input
                required
                value={catName}
                onChange={(e) => setCatName(e.target.value)}
                placeholder="e.g. Cricket"
                className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#161b26] px-3 py-2 text-slate-900 dark:text-white focus:border-[#16c75a] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-slate-500 mb-1">URL Slug (optional)</label>
              <input
                value={catSlug}
                onChange={(e) => setCatSlug(e.target.value)}
                placeholder="e.g. cricket"
                className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#161b26] px-3 py-2 text-slate-900 dark:text-white focus:border-[#16c75a] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-slate-500 mb-1">TheSportsDB Sport Name</label>
              <input
                value={catDbSport}
                onChange={(e) => setCatDbSport(e.target.value)}
                placeholder="e.g. Cricket"
                className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#161b26] px-3 py-2 text-slate-900 dark:text-white focus:border-[#16c75a] focus:outline-none"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-slate-500 mb-1">Icon (Emoji)</label>
                <input
                  value={catIcon}
                  onChange={(e) => setCatIcon(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#161b26] px-3 py-2 text-slate-900 dark:text-white focus:border-[#16c75a] focus:outline-none"
                />
              </div>
              <div className="flex items-end pb-2">
                <label className="flex items-center gap-2 text-slate-700 dark:text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={catPrimary}
                    onChange={(e) => setCatPrimary(e.target.checked)}
                    className="accent-[#16c75a]"
                  />
                  Primary Navbar
                </label>
              </div>
            </div>
          </div>

          <button
            type="submit"
            disabled={createMutation.isPending}
            className="w-full rounded-full bg-[#16c75a] hover:bg-[#19d863] py-2.5 text-xs font-bold text-slate-950 cursor-pointer"
          >
            {createMutation.isPending ? "Creating..." : "Add Category"}
          </button>
        </form>

        <div className="xl:col-span-2 rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#11151e] overflow-hidden">
          <div className="border-b border-slate-200 dark:border-white/10 px-5 py-3.5 text-sm font-bold text-slate-900 dark:text-white">
            All Categories ({sports.length})
          </div>
          <div className="divide-y divide-slate-200 dark:divide-white/[0.06]">
            {sports.map((s) => (
              <div key={s._id || s.slug} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3 text-xs">
                <div className="flex items-center gap-3 min-w-0">
                  <span className="text-lg">{s.icon || "🏆"}</span>
                  <div className="min-w-0">
                    <div className="font-semibold text-slate-900 dark:text-white truncate">{s.name}</div>
                    <div className="text-[11px] text-slate-400">
                      /cate/{s.slug} · API: {s.dbSport}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => togglePrimaryMutation.mutate({ id: s._id, primary: !s.primary })}
                    className={`rounded-full px-2.5 py-1 text-[11px] font-semibold cursor-pointer ${
                      s.primary !== false
                        ? "bg-emerald-500/15 text-[#16c75a]"
                        : "bg-slate-200 dark:bg-white/10 text-slate-500 dark:text-slate-300"
                    }`}
                  >
                    {s.primary !== false ? "Primary" : "In More"}
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteMutation.mutate(s._id)}
                    className="rounded-full border border-red-500/30 px-2.5 py-1 text-[11px] font-semibold text-red-400 hover:bg-red-500/10 cursor-pointer"
                  >
                    Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

export default CategoriesPage;
