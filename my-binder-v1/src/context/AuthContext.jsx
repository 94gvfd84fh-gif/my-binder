import { createContext, useEffect, useState } from "react";
import { supabase } from "../lib/supabaseClient";

// eslint-disable-next-line react-refresh/only-export-components
export const AuthContext = createContext();

const linkFailed = [window.location.search, window.location.hash].some(part =>
  new URLSearchParams(part.slice(1)).has("error")
);

function AuthProvider({ children }) {
  const [recovering, setRecovering] = useState(false);
  const [user, setUser] = useState(null);
  const [session, setSession] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);

  useEffect(() => {
    async function getCurrentSession() {
      const { data, error } = await supabase.auth.getSession();

      if (!error) {
        setSession(data.session || null);
        setUser(data.session?.user || null);
      }

      setAuthLoading(false);
    }

    getCurrentSession();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, currentSession) => {
      if (_event === "PASSWORD_RECOVERY") setRecovering(true);
      if (!currentSession) setRecovering(false);
      setSession(currentSession || null);
      setUser(currentSession?.user || null);
      setAuthLoading(false);
    });

    return () => {
      subscription.unsubscribe();
    };
  }, []);

  return (
    <AuthContext.Provider key={user?.id || "guest"} value={{ user, session, authLoading, recovering, setRecovering, linkFailed }}>
      {children}
    </AuthContext.Provider>
  );
}

export default AuthProvider;