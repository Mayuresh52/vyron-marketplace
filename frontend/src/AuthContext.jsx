import { createContext, useContext, useEffect, useState } from "react";
import { api } from "./api";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null); // { user, gym, role } or null
  const [loading, setLoading] = useState(true);

  // On every page load, ask the server who we are (the cookie does the proof).
  useEffect(() => {
    api("/auth/me/")
      .then(setSession)
      .catch(() => setSession(null))
      .finally(() => setLoading(false));
  }, []);

  async function login(email, password, role) {
    const data = await api("/auth/login/", {
      method: "POST",
      body: { email, password, role },
    });
    setSession(data);
  }

  async function logout() {
    await api("/auth/logout/", { method: "POST" });
    setSession(null);
  }

  return (
    <AuthContext.Provider value={{ session, loading, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);