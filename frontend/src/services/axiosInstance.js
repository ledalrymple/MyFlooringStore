import axios from 'axios';

const envUrl = import.meta.env.VITE_API_URL?.trim();
const axiosInstance = axios.create({
  baseURL: envUrl || window.location.origin,
  withCredentials: true,
});

export default axiosInstance;
