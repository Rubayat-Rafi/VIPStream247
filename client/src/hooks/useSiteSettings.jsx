import { useQuery } from "@tanstack/react-query";
import { useAxiosPublic } from "./useAxiosPublic";

const SETTINGS_CACHE_KEY = "viaplaycast_site_settings";

function readCachedSettings() {
  if (typeof window === "undefined") return undefined;
  try {
    const raw = localStorage.getItem(SETTINGS_CACHE_KEY);
    if (!raw) return undefined;
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? parsed : undefined;
  } catch {
    return undefined;
  }
}

export function useSiteSettings() {
  const axiosPublic = useAxiosPublic();

  const { data, isLoading } = useQuery({
    queryKey: ["site-settings"],
    queryFn: async () => {
      const res = (await axiosPublic.get("/site-settings")).data;
      try {
        if (res && typeof res === "object") {
          localStorage.setItem(SETTINGS_CACHE_KEY, JSON.stringify(res));
        }
      } catch {
        // ignore storage quota errors
      }
      return res;
    },
    initialData: () => readCachedSettings(),
    initialDataUpdatedAt: 0,
    staleTime: 5 * 60 * 1000,
    refetchInterval: 5 * 60 * 1000,
    refetchOnWindowFocus: false,
  });

  const hasLoadedSettings = Boolean(data);
  const defaultBrand = import.meta.env.VITE_APP_NAME || "ViaPlayCast";
  const brand = data?.brand?.trim() || defaultBrand;
  const tagline = data?.tagline?.trim() || `${brand} Live Sports`;
  const logoUrl = data?.logoUrl?.trim() || "";
  const lightLogoUrl = data?.lightLogoUrl?.trim() || "";
  const faviconUrl = data?.faviconUrl?.trim() || "";
  const homeIcon = data?.homeIcon?.trim() || "🏠";
  const homeImageUrl = data?.homeImageUrl?.trim() || "";
  const homeBannerUrl = data?.homeBannerUrl?.trim() || "";
  const showBrandText = Boolean(data?.showBrandText);
  const matchDurationHours = Number(data?.matchDurationHours) || 3;
  const brandInitial = brand.charAt(0).toUpperCase() || "V";
  const themeColors = data?.themeColors || {};

  return {
    settings: data,
    brand,
    tagline,
    logoUrl,
    lightLogoUrl,
    faviconUrl,
    homeIcon,
    homeImageUrl,
    homeBannerUrl,
    showBrandText,
    matchDurationHours,
    brandInitial,
    themeColors,
    hasLoadedSettings,
    isLoading,
  };
}
