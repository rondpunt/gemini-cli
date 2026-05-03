import { createContext } from "react";
import type { AuthState } from "./auth-context-internal-types";

export const AuthCtx = createContext<AuthState | null>(null);
