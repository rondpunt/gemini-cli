import type { User } from "firebase/auth";

export interface AuthState {
  user: User | null;
  loading: boolean;
  firebaseReady: boolean;
  signInGoogle: () => Promise<void>;
  logOut: () => Promise<void>;
}
