/**
 * Shared test utilities: mock providers, mock auth, mock router.
 */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, type RenderResult } from "@testing-library/react";
import type { ReactNode } from "react";
import { vi } from "vitest";

import type { UserRole } from "@/lib/constants";

/* ------------------------------------------------------------------ */
/* Mock next/navigation                                               */
/* ------------------------------------------------------------------ */

export const mockPush = vi.fn();
export const mockReplace = vi.fn();
export const mockPathname = vi.fn<() => string>().mockReturnValue("/");

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: mockPush, replace: mockReplace, back: vi.fn() }),
  usePathname: () => mockPathname(),
}));

/* ------------------------------------------------------------------ */
/* Mock next/link (render as plain <a>)                               */
/* ------------------------------------------------------------------ */

vi.mock("next/link", () => ({
  __esModule: true,
  default: ({ href, children }: { href: string; children: ReactNode }) => (
    <a href={href}>{children}</a>
  ),
}));

/* ------------------------------------------------------------------ */
/* Mock firebase                                                      */
/* ------------------------------------------------------------------ */

vi.mock("@/lib/firebase", () => ({
  getFirebaseApp: vi.fn(),
  getFirebaseAuth: vi.fn(() => ({ currentUser: null })),
}));

vi.mock("firebase/auth", () => ({
  onAuthStateChanged: vi.fn((_auth: unknown, cb: (user: null) => void) => {
    cb(null);
    return vi.fn();
  }),
  signInWithEmailAndPassword: vi.fn(),
  signOut: vi.fn(),
  getAuth: vi.fn(),
  sendPasswordResetEmail: vi.fn(),
}));

/* ------------------------------------------------------------------ */
/* Mock useAuth hook                                                  */
/* ------------------------------------------------------------------ */

export interface MockAuthState {
  uid: string;
  email: string;
  role: UserRole;
}

const defaultMockAuth: MockAuthState = {
  uid: "mock-uid",
  email: "admin@scanmark.test",
  role: "admin",
};

let currentMockAuth: MockAuthState | null = defaultMockAuth;
let authLoading = false;

export function setMockAuth(auth: MockAuthState | null, loading = false) {
  currentMockAuth = auth;
  authLoading = loading;
}

vi.mock("@/hooks/use-auth", () => ({
  useAuth: () => ({
    user: currentMockAuth ? { uid: currentMockAuth.uid, email: currentMockAuth.email } : null,
    role: currentMockAuth?.role ?? null,
    loading: authLoading,
    signIn: vi.fn().mockResolvedValue(currentMockAuth?.role ?? null),
    signOut: vi.fn().mockResolvedValue(undefined),
    getIdToken: vi.fn().mockResolvedValue("mock-token"),
  }),
}));

/* ------------------------------------------------------------------ */
/* Mock useCurrentUser hook                                           */
/* ------------------------------------------------------------------ */

vi.mock("@/hooks/use-current-user", () => ({
  useCurrentUser: () => ({
    data: currentMockAuth
      ? {
          uid: currentMockAuth.uid,
          email: currentMockAuth.email,
          full_name: "Test User",
          role: currentMockAuth.role,
          is_active: true,
          created_at: "2026-01-01T00:00:00Z",
        }
      : undefined,
    isLoading: authLoading,
    isError: false,
  }),
}));

/* ------------------------------------------------------------------ */
/* QueryClient wrapper for tests                                      */
/* ------------------------------------------------------------------ */

function createTestQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: { retry: false, gcTime: 0 },
      mutations: { retry: false },
    },
  });
}

export function TestProviders({ children }: { children: ReactNode }) {
  const qc = createTestQueryClient();
  return <QueryClientProvider client={qc}>{children}</QueryClientProvider>;
}

export function renderWithProviders(ui: ReactNode): RenderResult {
  return render(<TestProviders>{ui}</TestProviders>);
}

/* ------------------------------------------------------------------ */
/* Reset helpers                                                      */
/* ------------------------------------------------------------------ */

export function resetMocks() {
  mockPush.mockClear();
  mockReplace.mockClear();
  mockPathname.mockReturnValue("/");
  currentMockAuth = defaultMockAuth;
  authLoading = false;
}
