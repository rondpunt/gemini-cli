import { useContext } from "react";
import { AuthCtx } from "./auth-context-value";

export function useAuth() {
  const ctx = useContext(AuthCtx);
  if (!ctx) throw new Error("useAuth outside AuthProvider");
  return ctx;
}

/** When AuthProvider may be omitted (Firebase env not configured). */
export function useOptionalAuth() {
  return useContext(AuthCtx);
}
