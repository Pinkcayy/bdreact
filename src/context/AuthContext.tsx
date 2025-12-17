import React, { ReactNode, useEffect } from "react";
import { useAuthStore } from "../store/authStore";

export function AuthProvider({ children }: { children: ReactNode }) {
  const initialize = useAuthStore((state) => state.initialize);

  useEffect(() => {
    initialize();
  }, [initialize]);

  return <>{children}</>;
}

// useAuth simplemente es un alias de useAuthStore
export const useAuth = useAuthStore;
