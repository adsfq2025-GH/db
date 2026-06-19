import axios from "axios";

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
export const API = `${BACKEND_URL}/api`;

export const LOGO_HEAD = "https://customer-assets.emergentagent.com/job_e168c7d8-627b-42d1-be81-32001d1de1df/artifacts/b6v6m7m3_Logo_head.png";
export const LOGO_HEADER_WHITE = "https://customer-assets.emergentagent.com/job_e168c7d8-627b-42d1-be81-32001d1de1df/artifacts/atfie1fi_header-logo-white-.webp";
export const LOGO_VERTICAL = "https://customer-assets.emergentagent.com/job_e168c7d8-627b-42d1-be81-32001d1de1df/artifacts/slqathic_Vertical-new-logo.webp";
export const LOGO_VIDEO = "https://customer-assets.emergentagent.com/job_e168c7d8-627b-42d1-be81-32001d1de1df/artifacts/0oxxzcf4_animated%20spining%20logo.mp4";

const api = axios.create({ baseURL: API });

api.interceptors.request.use((config) => {
  const token = localStorage.getItem("db_token");
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  (r) => r,
  (err) => {
    if (err.response?.status === 401 && !window.location.pathname.startsWith("/login")) {
      // let route guards handle redirect
    }
    return Promise.reject(err);
  }
);

export const setToken = (t) => {
  if (t) localStorage.setItem("db_token", t);
  else localStorage.removeItem("db_token");
};

export default api;
