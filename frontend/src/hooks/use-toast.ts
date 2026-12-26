"use client";

import { useCallback, useSyncExternalStore } from "react";

export type ToastVariant = "error" | "warning";

export interface ToastItem {
  id: string;
  variant: ToastVariant;
  message: string;
}

interface ToastOptions {
  variant?: ToastVariant;
  message: string;
  duration?: number;
}

let nextId = 0;
let toasts: ToastItem[] = [];
const listeners = new Set<() => void>();

function emit(): void {
  for (const listener of listeners) {
    listener();
  }
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function getSnapshot(): ToastItem[] {
  return toasts;
}

function addToast(opts: ToastOptions): string {
  const id = String(++nextId);
  const item: ToastItem = {
    id,
    variant: opts.variant ?? "error",
    message: opts.message,
  };
  toasts = [...toasts, item];
  emit();

  const duration = opts.duration ?? 5_000;
  setTimeout(() => dismissToast(id), duration);

  return id;
}

function dismissToast(id: string): void {
  const prev = toasts;
  toasts = toasts.filter((t) => t.id !== id);
  if (toasts !== prev) emit();
}

export function useToast() {
  const items = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);

  const toast = useCallback((opts: ToastOptions) => addToast(opts), []);
  const dismiss = useCallback((id: string) => dismissToast(id), []);

  return { items, toast, dismiss };
}
