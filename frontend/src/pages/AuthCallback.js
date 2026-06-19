import React, { useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import api, { setToken } from "../lib/api";
import { useAuth } from "../context/AuthContext";
import { PageLoader } from "../components/common";

export default function AuthCallback() {
  const navigate = useNavigate();
  const { setUser } = useAuth();
  const processed = useRef(false);

  useEffect(() => {
    if (processed.current) return;
    processed.current = true;
    const hash = window.location.hash || "";
    const match = hash.match(/session_id=([^&]+)/);
    const sessionId = match ? match[1] : null;
    if (!sessionId) { navigate("/login"); return; }
    (async () => {
      try {
        const res = await api.post("/auth/session", { session_id: sessionId });
        const { token, user } = res.data.data;
        setToken(token);
        setUser(user);
        window.history.replaceState(null, "", window.location.pathname);
        if (user.role === "SUPER_ADMIN") navigate("/superadmin");
        else if (!user.business_id) navigate("/onboarding");
        else navigate("/dashboard");
      } catch (e) {
        navigate("/login");
      }
    })();
  }, [navigate, setUser]);

  return <PageLoader />;
}
