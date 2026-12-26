"use client";

import { useQuery } from "@tanstack/react-query";

import { useAuth } from "@/hooks/use-auth";
import { queryKeys } from "@/hooks/use-api";
import { api } from "@/lib/api";
import type { UserProfile } from "@/types/user";

/**
 * Fetch the authenticated user's Firestore profile via GET /api/users/me.
 *
 * The query is enabled only when Firebase Auth reports an authenticated user,
 * preventing 401 errors on cold load. The result is cached under the
 * `queryKeys.users.me` key so subsequent consumers receive instant data
 * without a redundant network request.
 */
export function useCurrentUser() {
  const { user, loading: authLoading } = useAuth();

  return useQuery<UserProfile>({
    queryKey: queryKeys.users.me,
    queryFn: () => api.get<UserProfile>("/api/users/me"),
    enabled: !authLoading && !!user,
    staleTime: 5 * 60_000,
  });
}
