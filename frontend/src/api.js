import axios from "axios";

export const API_ORIGIN = (process.env.REACT_APP_API_URL || "http://localhost:5000").replace(/\/+$/, "");
export const API_BASE_URL = `${API_ORIGIN}/api`;

const api = axios.create({
  baseURL: API_BASE_URL,
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem("nyumbaiq-auth-token");
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

export default api;