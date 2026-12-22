import { useQuery } from "@tanstack/react-query";
import { useAxiosPublic } from "./useAxiosPublic";

export function useSiteSettings() {
  const axiosPublic = useAxiosPublic();
  const { data, isLoading } = useQuery({
    queryKey: ["site-settings"],
    queryFn: async () => (await axiosPublic.get("/site-settings")).data,
    staleTime: 15 * 1000,
    refetchInterval: 30 * 1000,
    refetchOnWindowFocus: true,
  });

  const defaultBrand = import.meta.env.VITE_APP_NAME || "ViaPlayCast";
  const brand = data?.brand?.trim() || defaultBrand;
  const tagline = data?.tagline?.trim() || `${brand} Live Sports`;
  const logoUrl = data?.logoUrl?.trim() || "";
  const lightLogoUrl = data?.lightLogoUrl?.trim() || "";
  const faviconUrl = data?.faviconUrl?.trim() || "";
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
    showBrandText,
    matchDurationHours,
    brandInitial,
    themeColors,
    isLoading,
  };
}
