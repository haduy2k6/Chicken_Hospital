import { create } from "zustand";
import type { Role, Session } from "@/src/shared/api/httpClient";

export interface UserSession {
  userId: string;
  role: Role;
  name: string;
  email?: string;
  avatar?: string;
}

interface AuthState {
  user: UserSession | null;
  authReady: boolean;
}

const INITIAL: AuthState = { user: null, authReady: false };
export const useAuthStore = create<AuthState>(() => INITIAL);

const sameUser = (a: UserSession | null, b: UserSession | null) =>
  a === b || (!!a && !!b && a.userId === b.userId && a.role === b.role && a.name === b.name && a.email === b.email && a.avatar === b.avatar);

export function syncAuthStore(session: Session | null | undefined, ready: boolean): void {
  const nextUser: UserSession | null = session
    ? {
        userId: session.userId,
        role: session.role,
        name: session.name || (session.email ? session.email.split("@")[0] : session.role === "doctor" ? "Bác sĩ" : "Bệnh nhân"),
        email: session.email,
        avatar: session.avatar,
      }
    : null;

  const s = useAuthStore.getState();
  if (s.authReady === ready && sameUser(s.user, nextUser)) return;
  useAuthStore.setState({ user: nextUser, authReady: ready });
}
