"use client";

import { useEffect, useState } from "react";
import { useRouter, usePathname } from "next/navigation";
import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut as firebaseSignOut,
  type User,
} from "firebase/auth";

import { getFirebaseAuth } from "@/lib/firebase";
import { ROLES, ROUTES, ROLE_HOME_ROUTE, type UserRole } from "@/lib/constants";

function isValidRole(value: unknown): value is UserRole {
  return value === ROLES.ADMIN || value === ROLES.LECTURER || value === ROLES.STUDENT;
}

export interface AuthState {
  user: User | null;
  role: UserRole | null;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<UserRole | null>;
  signOut: () => Promise<void>;
  getIdToken: () => Promise<string | null>;
}

export function useAuth(): AuthState {
  const [user, setUser] = useState<User | null>(null);
  const [role, setRole] = useState<UserRole | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    const auth = getFirebaseAuth();
    const unsubscribe = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      if (nextUser) {
        const tokenResult = await nextUser.getIdTokenResult();
        const resolvedRole = isValidRole(tokenResult.claims.role) ? tokenResult.claims.role : null;
        setRole(resolvedRole);
      } else {
        setRole(null);
      }
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  useEffect(() => {
    if (loading) return;

    const isLoginPage = pathname === ROUTES.LOGIN || pathname === "/";

    if (!user) {
      if (!isLoginPage) {
        router.replace(ROUTES.LOGIN);
      }
      return;
    }

    if (role && isLoginPage) {
      router.replace(ROLE_HOME_ROUTE[role]);
    }
  }, [user, role, loading, pathname, router]);

  async function signIn(email: string, password: string): Promise<UserRole | null> {
    const auth = getFirebaseAuth();
    const credential = await signInWithEmailAndPassword(auth, email, password);
    const tokenResult = await credential.user.getIdTokenResult(true);
    const resolvedRole = isValidRole(tokenResult.claims.role) ? tokenResult.claims.role : null;
    setUser(credential.user);
    setRole(resolvedRole);
    return resolvedRole;
  }

  async function signOut(): Promise<void> {
    await firebaseSignOut(getFirebaseAuth());
    setUser(null);
    setRole(null);
  }

  async function getIdToken(): Promise<string | null> {
    const current = getFirebaseAuth().currentUser;
    if (!current) return null;
    return current.getIdToken();
  }

  return { user, role, loading, signIn, signOut, getIdToken };
}
