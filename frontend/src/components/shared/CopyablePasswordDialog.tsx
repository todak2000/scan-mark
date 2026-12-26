"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";

import { Button } from "@/components/ui/button";

export interface CopyablePasswordDialogProps {
  open: boolean;
  accountName: string;
  email: string;
  tempPassword: string;
  onClose: () => void;
}

export function CopyablePasswordDialog({
  open,
  accountName,
  email,
  tempPassword,
  onClose,
}: CopyablePasswordDialogProps) {
  const [copied, setCopied] = useState(false);

  if (!open) return null;

  async function handleCopy(): Promise<void> {
    await navigator.clipboard.writeText(tempPassword);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="temp-password-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
    >
      <div className="w-full max-w-md rounded-md border border-border bg-card p-6">
        <h2 id="temp-password-title" className="text-lg font-semibold text-foreground">
          Account Created
        </h2>
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
          Share this temporary password with <span className="font-medium text-foreground">{accountName}</span> ({email}). It will not be shown again.
        </p>

        <div className="mt-4 flex items-center justify-between gap-2 rounded-md border border-border bg-muted px-3 py-2">
          <code className="font-mono text-sm font-medium text-foreground">{tempPassword}</code>
          <Button variant="outline" size="sm" onClick={handleCopy} className="gap-1.5">
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5 text-success" />
                Copied
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" />
                Copy
              </>
            )}
          </Button>
        </div>

        <div className="mt-6 flex justify-end">
          <Button onClick={onClose}>Done</Button>
        </div>
      </div>
    </div>
  );
}
