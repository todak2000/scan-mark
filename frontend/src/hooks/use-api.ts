"use client";

import {
  useMutation,
  useQueryClient,
  type QueryKey,
  type UseMutationOptions,
} from "@tanstack/react-query";

import { useToast } from "@/hooks/use-toast";
import { ApiError } from "@/lib/api";

/* ------------------------------------------------------------------ */
/*  Centralised query key factories                                    */
/* ------------------------------------------------------------------ */

export const queryKeys = {
  users: {
    me: ["users", "me"] as const,
  },
  students: {
    all: ["students"] as const,
    list: (filters: Record<string, unknown>) => ["students", "list", filters] as const,
    detail: (id: string) => ["students", "detail", id] as const,
  },
  lecturers: {
    all: ["lecturers"] as const,
    list: (filters: Record<string, unknown>) => ["lecturers", "list", filters] as const,
    detail: (id: string) => ["lecturers", "detail", id] as const,
  },
  barcodes: {
    detail: (studentId: string) => ["barcodes", studentId] as const,
  },
  courses: {
    all: ["courses"] as const,
    list: (filters: Record<string, unknown>) => ["courses", "list", filters] as const,
    detail: (id: string) => ["courses", "detail", id] as const,
  },
  enrolments: {
    all: ["enrolments"] as const,
    list: (filters: Record<string, unknown>) => ["enrolments", "list", filters] as const,
    byStudent: (studentId: string) => ["enrolments", "student", studentId] as const,
  },
  sessions: {
    all: ["sessions"] as const,
    list: (filters: Record<string, unknown>) => ["sessions", "list", filters] as const,
    detail: (id: string) => ["sessions", "detail", id] as const,
  },
  attendance: {
    byCourse: (courseId: string) => ["attendance", "course", courseId] as const,
    byStudent: (studentId: string) => ["attendance", "student", studentId] as const,
  },
  reports: {
    course: (courseId: string) => ["reports", "course", courseId] as const,
  },
} as const;

/* ------------------------------------------------------------------ */
/*  Optimistic mutation helper                                         */
/* ------------------------------------------------------------------ */

interface OptimisticMutationOptions<TData, TVariables> {
  /** The query key whose cache entry to snapshot and update optimistically. */
  queryKey: QueryKey;
  /** The async function that performs the actual API call. */
  mutationFn: (variables: TVariables) => Promise<unknown>;
  /**
   * Pure function that produces the optimistic cache state.
   * Receives the current cached data and the mutation variables.
   * Return the new cache value.
   */
  optimisticUpdate: (oldData: TData, variables: TVariables) => TData;
  /**
   * Optional additional query keys to invalidate on settled (after success or error).
   * Useful for related lists that should refresh.
   */
  invalidateKeys?: QueryKey[];
  /** Override the default error message extraction. */
  formatError?: (error: unknown) => string;
}

/**
 * Generic optimistic mutation following the project-wide contract:
 *   - onMutate: snapshot cache, apply optimistic update.
 *   - onSuccess: silent (no toast, no UI change).
 *   - onError: revert cache to snapshot, show failure toast.
 *   - onSettled: invalidate related queries for background consistency.
 */
export function useOptimisticMutation<TData, TVariables>(
  opts: OptimisticMutationOptions<TData, TVariables>,
) {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const mutationOptions: UseMutationOptions<unknown, unknown, TVariables, { previous: TData | undefined }> = {
    mutationFn: opts.mutationFn,

    onMutate: async (variables) => {
      await queryClient.cancelQueries({ queryKey: opts.queryKey });
      const previous = queryClient.getQueryData<TData>(opts.queryKey);
      if (previous !== undefined) {
        queryClient.setQueryData<TData>(opts.queryKey, opts.optimisticUpdate(previous, variables));
      }
      return { previous };
    },

    onSuccess: () => {
      // Silent on success: the optimistic state is already correct.
    },

    onError: (error, _variables, context) => {
      if (context?.previous !== undefined) {
        queryClient.setQueryData<TData>(opts.queryKey, context.previous);
      }
      const message = opts.formatError
        ? opts.formatError(error)
        : error instanceof ApiError
          ? error.message
          : "Something went wrong. Please try again.";
      toast({ variant: "error", message });
    },

    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: opts.queryKey });
      if (opts.invalidateKeys) {
        for (const key of opts.invalidateKeys) {
          void queryClient.invalidateQueries({ queryKey: key });
        }
      }
    },
  };

  return useMutation(mutationOptions);
}
