import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useAxiosPublic } from "../../hooks/useAxiosPublic";
import { useAxiosSecure } from "../../hooks/useAxiosSecure";

const LeaguesPage = () => {
  const axiosPublic = useAxiosPublic();
  const axiosSecure = useAxiosSecure();
  const queryClient = useQueryClient();

  const [leagueSport, setLeagueSport] = useState("soccer");
  const [leagueName, setLeagueName] = useState("");
  const [leagueCountry, setLeagueCountry] = useState("");
  const [leagueBadge, setLeagueBadge] = useState("");
  const [leagueTopRank, setLeagueTopRank] = useState("");

  const { data: sports = [] } = useQuery({
    queryKey: ["sports"],
    queryFn: async () => (await axiosPublic.get("/sports")).data?.sports || [],
  });

  const { data: leagueData = { leagues: [] } } = useQuery({
    queryKey: ["leagues", leagueSport],
    queryFn: async () => (await axiosPublic.get(`/leagues?sport=${encodeURIComponent(leagueSport)}`)).data,
  });

  const createMutation = useMutation({
    mutationFn: (payload) => axiosSecure.post("/admin/leagues", payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["leagues", leagueSport] });
      setLeagueName("");
      setLeagueCountry("");
      setLeagueBadge("");
      setLeagueTopRank("");
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => axiosSecure.delete(`/admin/leagues/${id}`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["leagues", leagueSport] }),
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">Leagues</h1>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Add and manage leagues per sport category.
        </p>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createMutation.mutate({
              sport: leagueSport,
              name: leagueName,
              country: leagueCountry,
              badge: leagueBadge,
              topRank: leagueTopRank || undefined,
            });
          }}
          className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#11151e] p-5 space-y-4 h-fit"
        >
          <h2 className="text-sm font-bold text-slate-900 dark:text-white">Add League</h2>
          <div className="space-y-3 text-xs">
            <div>
              <label className="block text-slate-500 mb-1">Category</label>
              <select
                value={leagueSport}
                onChange={(e) => setLeagueSport(e.target.value)}
                className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#161b26] px-3 py-2 text-slate-900 dark:text-white focus:border-[#16c75a] focus:outline-none"
              >
                {sports.map((s) => (
                  <option key={s.slug} value={s.slug}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-slate-500 mb-1">League Name *</label>
              <input
                required
                value={leagueName}
                onChange={(e) => setLeagueName(e.target.value)}
                placeholder="e.g. UEFA Europa League"
                className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#161b26] px-3 py-2 text-slate-900 dark:text-white focus:border-[#16c75a] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-slate-500 mb-1">Country</label>
              <input
                value={leagueCountry}
                onChange={(e) => setLeagueCountry(e.target.value)}
                placeholder="e.g. Europe"
                className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#161b26] px-3 py-2 text-slate-900 dark:text-white focus:border-[#16c75a] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-slate-500 mb-1">Badge URL (optional)</label>
              <input
                value={leagueBadge}
                onChange={(e) => setLeagueBadge(e.target.value)}
                placeholder="https://..."
                className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#161b26] px-3 py-2 text-slate-900 dark:text-white focus:border-[#16c75a] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-slate-500 mb-1">Top Rank (1-6 optional)</label>
              <input
                type="number"
                min="1"
                max="10"
                value={leagueTopRank}
                onChange={(e) => setLeagueTopRank(e.target.value)}
                className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#161b26] px-3 py-2 text-slate-900 dark:text-white focus:border-[#16c75a] focus:outline-none"
              />
            </div>
          </div>
          <button
            type="submit"
            disabled={createMutation.isPending}
            className="w-full rounded-full bg-[#16c75a] hover:bg-[#19d863] py-2.5 text-xs font-bold text-slate-950 cursor-pointer"
          >
            {createMutation.isPending ? "Saving..." : "Add League"}
          </button>
        </form>

        <div className="xl:col-span-2 rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#11151e] overflow-hidden">
          <div className="border-b border-slate-200 dark:border-white/10 px-5 py-3.5 text-sm font-bold text-slate-900 dark:text-white">
            Leagues in {leagueSport} ({(leagueData.leagues || []).length})
          </div>
          <div className="divide-y divide-slate-200 dark:divide-white/[0.06]">
            {(leagueData.leagues || []).map((l) => (
              <div key={l._id || l.id} className="flex items-center justify-between gap-3 px-5 py-3 text-xs">
                <div className="flex items-center gap-3 min-w-0">
                  {l.badge && <img src={l.badge} alt={l.name} className="h-5 w-5 object-contain shrink-0" />}
                  <div className="min-w-0">
                    <div className="font-semibold text-slate-900 dark:text-white truncate">{l.name}</div>
                    <div className="text-[11px] text-slate-400">
                      {l.country} {l.topRank ? `· Top #${l.topRank}` : ""}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => deleteMutation.mutate(l._id)}
                  className="rounded-full border border-red-500/30 px-2.5 py-1 text-[11px] font-semibold text-red-400 hover:bg-red-500/10 cursor-pointer shrink-0"
                >
                  Delete
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

export default LeaguesPage;
