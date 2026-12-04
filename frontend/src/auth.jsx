import { createContext, useContext, useMemo, useState } from "react";
import { api, loadSession, saveSession } from "./lib";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [session, setSession] = useState(loadSession);

  const value = useMemo(() => {
    const token = session?.token;
    const store = (s) => {
      saveSession(s);
      setSession(s);
      return s.user;
    };
    return {
      user: session?.user || null,
      token,
      isOperator: ["OPERATOR", "ADMIN"].includes(session?.user?.role),
      login: async (email, password) => store(await api("/api/auth/login", { method: "POST", body: { email, password } })),
      register: async (name, email, password) =>
        store(await api("/api/auth/register", { method: "POST", body: { name, email, password } })),
      logout: () => {
        saveSession(null);
        setSession(null);
      },
      // Authenticated API call; logs out automatically when the session has expired.
      call: async (path, opts = {}) => {
        try {
          return await api(path, { ...opts, token });
        } catch (e) {
          if (e.status === 401) {
            saveSession(null);
            setSession(null);
          }
          throw e;
        }
      },
    };
  }, [session]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  return useContext(AuthContext);
}
