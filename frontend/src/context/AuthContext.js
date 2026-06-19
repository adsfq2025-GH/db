import React, { createContext, useContext, useEffect, useState, useCallback } from "react";
import api, { setToken } from "../lib/api";

const AuthContext = createContext(null);

export const useAuth = () => useContext(AuthContext);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [impersonating, setImpersonating] = useState(() => {
    const raw = localStorage.getItem("db_impersonate");
    return raw ? JSON.parse(raw) : null;
  });

  const checkAuth = useCallback(async () => {
    if (window.location.hash?.includes("session_id=")) {
      setLoading(false);
      return;
    }
    const token = localStorage.getItem("db_token");
    if (!token) {
      setLoading(false);
      return;
    }
    try {
      const res = await api.get("/auth/me");
      setUser(res.data.data);
    } catch (e) {
      setToken(null);
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    checkAuth();
  }, [checkAuth]);

  const login = (token, userData) => {
    setToken(token);
    setUser(userData);
  };

  const logout = async () => {
    try { await api.post("/auth/logout"); } catch (e) {}
    setToken(null);
    setUser(null);
    setImpersonating(null);
    localStorage.removeItem("db_impersonate");
    localStorage.removeItem("db_admin_token");
    window.location.href = "/login";
  };

  const startImpersonation = (token, impUser, businessName) => {
    const adminToken = localStorage.getItem("db_token");
    localStorage.setItem("db_admin_token", adminToken);
    localStorage.setItem("db_impersonate", JSON.stringify({ businessName }));
    setToken(token);
    setUser(impUser);
    setImpersonating({ businessName });
    window.location.href = "/dashboard";
  };

  const exitImpersonation = () => {
    const adminToken = localStorage.getItem("db_admin_token");
    setToken(adminToken);
    localStorage.removeItem("db_admin_token");
    localStorage.removeItem("db_impersonate");
    setImpersonating(null);
    window.location.href = "/superadmin";
  };

  return (
    <AuthContext.Provider value={{ user, setUser, loading, login, logout, refresh: checkAuth, impersonating, startImpersonation, exitImpersonation }}>
      {children}
    </AuthContext.Provider>
  );
};
