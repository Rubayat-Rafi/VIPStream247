import axios from "axios";

const axiosPublic = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || "/api",
});

export function useAxiosPublic() {
  return axiosPublic;
}

export default axiosPublic;
