import { useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { Outlet, useLocation } from "react-router";
import Footer from "../components/Footer/Footer";
import Navbar from "../components/Navbar/Navbar";
import SearchModal from "../components/SearchModal/SearchModal";
import { useAxiosPublic } from "../hooks/useAxiosPublic";
import { usePresenceHeartbeat } from "../hooks/usePresenceHeartbeat";

const MainLayout = () => {
  const location = useLocation();
  const axiosPublic = useAxiosPublic();
  usePresenceHeartbeat({ enabled: !location.pathname.startsWith("/match/") });

  const { data: siteSettings } = useQuery({
    queryKey: ["site-settings"],
    queryFn: async () => (await axiosPublic.get("/site-settings")).data,
    staleTime: 10 * 60 * 1000,
  });

  const defaultA = siteSettings?.affiliateConfig?.defaultAffiliateA || "";

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const storeA = params.get("a");
    const urlAff = params.get("aff_sub3");

    if (storeA) {
      localStorage.setItem("a", storeA);
    } else if (!localStorage.getItem("a") && defaultA) {
      localStorage.setItem("a", String(defaultA));
    }

    if (urlAff) {
      localStorage.setItem("aff_sub3", urlAff);
    }
  }, [location.search, defaultA]);

  return (
    <div className="bg-[var(--bg-primary)] text-[var(--text-primary)]">
      <Navbar />
      <SearchModal />
      <main className=" min-h-[calc(100vh-254px)] ">
        <Outlet />
      </main>
      <Footer />
    </div>
  );
};

export default MainLayout;
